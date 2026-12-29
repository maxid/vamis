import type {
  ApiEnvelopeConfig,
  ApiObject,
  ApiRequestInterceptor,
  ApiResponseInterceptor,
  ApiResponseInterceptorInput,
  ApiResponseInterceptorStage,
  InterceptorApi,
  OperationApi,
  OperationHandler,
  Payload,
  PlainObject,
  RendererEnv,
  RequestAdaptor,
  ResponseAdaptor,
  SchemaApi,
} from '../types'
import { evalExpression, filterTpl } from '../formula'
import { createObject } from '../context'
import { parseContentDisposition } from './action'
import { dataMapping } from './data-mapping'
import { publicScopeData } from '../scope'
import { reportDiagnostic } from '../diagnostic'
import {
  getCachePartitionKey,
  getCacheScopeEpoch,
  getCacheScopeState,
  registerCachePurgeForState,
  registerInFlightController,
  type CacheScopeState,
} from './cache-scope'

export interface ApiContext {
  env: RendererEnv
  data: PlainObject
  reason?: 'init' | 'submit' | 'reload' | 'action'
}

export interface ApiResult {
  skipped: boolean
  ok: boolean
  payload: Payload
  data: any
  replaceData: boolean
}

export interface RequestApiOptions {
  defaultMethod?: ApiObject['method']
  autoAppend?: boolean
  /** ajax 动作：未写 `data` 时不要把当前数据域当请求体（对齐 Amis AjaxAction）。 */
  emptyDataIfUnset?: boolean
}

type CacheEntry = {
  expires: number
  result: ApiResult
  epoch: number
  partition: string
  kind: 'operation' | 'url'
  operation?: string
  url?: string
}

const apiCache = new Map<string, CacheEntry>()
const purgeRegisteredScopes = new WeakSet<CacheScopeState>()

function ensureCachePurgeRegistered(env: RendererEnv) {
  const state = getCacheScopeState(env)
  if (!purgeRegisteredScopes.has(state)) {
    purgeRegisteredScopes.add(state)
    registerCachePurgeForState(state, () => {
      apiCache.clear()
    })
  }
}
const fnCache = new Map<string, Function>()

function isPlainObject(value: unknown): value is PlainObject {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function compileFn(body: string, args: string[]): Function | null {
  const key = `${args.join(',')}|${body}`
  const cached = fnCache.get(key)
  if (cached) return cached
  try {
    const fn = new Function(...args, body)
    fnCache.set(key, fn)
    return fn
  } catch {
    return null
  }
}

async function runRequestAdaptor(
  adaptor: ApiObject['requestAdaptor'],
  api: InterceptorApi,
  data: PlainObject,
  trusted?: boolean,
): Promise<InterceptorApi> {
  if (!adaptor) return api
  if (typeof adaptor === 'function') return (await adaptor(api, data)) || api
  if (typeof adaptor === 'string' && trusted) {
    const fn = compileFn(adaptor, ['api', 'context']) as RequestAdaptor | null
    if (fn) return (await fn(api, data)) || api
  }
  return api
}

async function runResponseAdaptor(
  adaptor: ApiObject['adaptor'],
  payload: any,
  api: InterceptorApi,
  data: PlainObject,
  trusted?: boolean,
): Promise<any> {
  if (!adaptor) return payload
  const response = { data: payload }
  if (typeof adaptor === 'function') return await adaptor(payload, response, api, data)
  if (typeof adaptor === 'string' && trusted) {
    const fn = compileFn(adaptor, ['payload', 'response', 'api', 'context']) as ResponseAdaptor | null
    if (fn) return await fn(payload, response, api, data)
  }
  return payload
}

// ---------- 通用请求/响应拦截器（实例级优先 + Amis 同名全局入口，设计 §6） ----------

interface InterceptorWithStage {
  fn: ApiResponseInterceptor
  stage: ApiResponseInterceptorStage
}

const globalApiRequestInterceptors: ApiRequestInterceptor[] = []
const globalApiResponseInterceptors: InterceptorWithStage[] = []

/** 添加全局请求拦截器（Amis 6.13 同名兼容：返回注销函数，返回 falsy 时沿用原 api）。 */
export function addApiRequestAdaptor(adaptor: ApiRequestInterceptor): () => void {
  if (typeof adaptor !== 'function') return () => {}
  globalApiRequestInterceptors.push(adaptor)
  return () => removeApiRequestAdaptor(adaptor)
}

/** 移除首个匹配的全局请求拦截器（与 Amis 6.13 findIndex+splice 语义一致）。 */
export function removeApiRequestAdaptor(adaptor: ApiRequestInterceptor): void {
  const idx = globalApiRequestInterceptors.indexOf(adaptor)
  if (idx >= 0) globalApiRequestInterceptors.splice(idx, 1)
}

/** 添加全局响应拦截器（Amis 6.13 同名兼容：返回注销函数；默认 normalized stage，可显式指定 raw）。 */
export function addApiResponseAdaptor(
  adaptor: ApiResponseInterceptor,
  options?: { stage?: ApiResponseInterceptorStage },
): () => void {
  if (typeof adaptor !== 'function') return () => {}
  globalApiResponseInterceptors.push({
    fn: adaptor,
    stage: options?.stage === 'raw' ? 'raw' : 'normalized',
  })
  return () => removeApiResponseAdaptor(adaptor)
}

/** 移除首个匹配的全局响应拦截器（与 Amis 6.13 findIndex+splice 语义一致）。 */
export function removeApiResponseAdaptor(adaptor: ApiResponseInterceptor): void {
  const idx = globalApiResponseInterceptors.findIndex((item) => item.fn === adaptor)
  if (idx >= 0) globalApiResponseInterceptors.splice(idx, 1)
}

function clonePlainData(value: unknown, seen = new WeakMap<object, unknown>()): unknown {
  if (value == null || typeof value !== 'object') return value
  if (seen.has(value as object)) return seen.get(value as object)
  if (Array.isArray(value)) {
    const out: unknown[] = []
    seen.set(value as object, out)
    for (const item of value) out.push(clonePlainData(item, seen))
    return out
  }
  if (isPlainObject(value)) {
    const out: PlainObject = {}
    seen.set(value as object, out)
    for (const key of Object.keys(value)) out[key] = clonePlainData((value as PlainObject)[key], seen)
    return out
  }
  // File / Blob / Date / FormData 等非纯数据对象保持引用不破坏类型
  return value
}

function cloneApiForInterceptor(api: InterceptorApi): InterceptorApi {
  const copy: InterceptorApi = { ...api }
  if (isPlainObject(api.data)) copy.data = clonePlainData(api.data) as PlainObject
  else if (Array.isArray(api.data)) copy.data = clonePlainData(api.data) as unknown as PlainObject
  if (isPlainObject(api.query)) copy.query = clonePlainData(api.query) as PlainObject
  if (isPlainObject(api.headers)) copy.headers = { ...(api.headers as PlainObject) }
  return copy
}

const APPLIED_REQ_INTERCEPTORS = Symbol('vamisAppliedRequestInterceptors')

function decodeUrlPart(raw: string): string {
  try {
    return decodeURIComponent(raw.replace(/\+/g, ' '))
  } catch {
    return raw
  }
}

function parseUrlQueryMap(url: string): Map<string, string> {
  const map = new Map<string, string>()
  const hashIdx = url.indexOf('#')
  const beforeHash = hashIdx >= 0 ? url.slice(0, hashIdx) : url
  const qIdx = beforeHash.indexOf('?')
  if (qIdx < 0) return map
  const qs = beforeHash.slice(qIdx + 1)
  for (const part of qs.split('&')) {
    if (!part) continue
    const eq = part.indexOf('=')
    const rawKey = eq >= 0 ? part.slice(0, eq) : part
    const rawVal = eq >= 0 ? part.slice(eq + 1) : ''
    map.set(decodeUrlPart(rawKey), decodeUrlPart(rawVal))
  }
  return map
}

function sameQueryValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if ((a == null || typeof a !== 'object') && (b == null || typeof b !== 'object')) return false
  try {
    return JSON.stringify(a) === JSON.stringify(b)
  } catch {
    return false
  }
}

/** 拦截器返回后统一按键级去重合并重建 GET URL：同名参数只出现一次，显式 query/data 改动优先于 URL 改动。 */
function rebuildGetUrlAndQuery(
  current: ApiObject,
  preQuery: PlainObject,
  preData: PlainObject,
  preUrlMap: Map<string, string>,
): void {
  const rawUrl = typeof current.url === 'string' ? current.url : String(current.url ?? '')
  const hashIdx = rawUrl.indexOf('#')
  const hash = hashIdx >= 0 ? rawUrl.slice(hashIdx) : ''
  const beforeHash = hashIdx >= 0 ? rawUrl.slice(0, hashIdx) : rawUrl
  const qIdx = beforeHash.indexOf('?')
  const basePath = qIdx >= 0 ? beforeHash.slice(0, qIdx) : beforeHash

  const postUrlMap = parseUrlQueryMap(rawUrl)
  const postQuery: PlainObject = isPlainObject(current.query) ? current.query : {}
  const postData: PlainObject = isPlainObject(current.data) ? current.data : {}

  const keys: string[] = []
  const seenKeys = new Set<string>()
  for (const k of [...postUrlMap.keys(), ...Object.keys(postQuery), ...Object.keys(postData)]) {
    if (!seenKeys.has(k)) {
      seenKeys.add(k)
      keys.push(k)
    }
  }

  const parts: string[] = []
  const mergedQuery: PlainObject = {}
  for (const key of keys) {
    const inQ = Object.prototype.hasOwnProperty.call(postQuery, key)
    const inUrl = postUrlMap.has(key)
    const inD = Object.prototype.hasOwnProperty.call(postData, key)
    const preInQ = Object.prototype.hasOwnProperty.call(preQuery, key)
    const preInD = Object.prototype.hasOwnProperty.call(preData, key)

    const qChanged = inQ !== preInQ || (inQ && !sameQueryValue(postQuery[key], preQuery[key]))
    const dChanged = inD !== preInD || (inD && !sameQueryValue(postData[key], preData[key]))
    const urlChanged = inUrl !== preUrlMap.has(key) || (inUrl && postUrlMap.get(key) !== preUrlMap.get(key))

    let value: unknown
    let has = false
    if (qChanged && inQ) {
      value = postQuery[key]
      has = true
    } else if (dChanged && inD) {
      value = postData[key]
      has = true
    } else if (urlChanged && inUrl) {
      value = postUrlMap.get(key)
      has = true
    } else if (inQ) {
      value = postQuery[key]
      has = true
    } else if (inUrl) {
      value = postUrlMap.get(key)
      has = true
    } else if (inD) {
      value = postData[key]
      has = true
    }

    if (!has || value === undefined || value === null) continue
    if (typeof value === 'object') continue
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    mergedQuery[key] = value
  }

  current.url = (parts.length ? `${basePath}?${parts.join('&')}` : basePath) + hash
  current.query = mergedQuery
}

async function runRequestInterceptors(
  built: InterceptorApi,
  ctx: ApiContext,
  instList: ApiRequestInterceptor[],
): Promise<InterceptorApi> {
  const globalList = globalApiRequestInterceptors
  if (!instList.length && !globalList.length) return built

  const preQuerySnapshot: PlainObject = isPlainObject(built.query)
    ? (clonePlainData(built.query) as PlainObject)
    : {}
  const preDataSnapshot: PlainObject = isPlainObject(built.data)
    ? (clonePlainData(built.data) as PlainObject)
    : {}
  const preUrlSnapshot = parseUrlQueryMap(String(built.url || ''))
  const prevApplied = (built as unknown as Record<symbol, unknown>)[APPLIED_REQ_INTERCEPTORS]
  const applied = new Set<ApiRequestInterceptor>(
    prevApplied instanceof Set ? (prevApplied as Set<ApiRequestInterceptor>) : [],
  )

  // 实例级（数组顺序）优先，再全局 addApiRequestAdaptor（注册顺序）
  const chain: ApiRequestInterceptor[] = [...instList, ...globalList]
  const publicCtx = publicScopeData(ctx.data)
  let current = cloneApiForInterceptor(built)

  for (const fn of chain) {
    if (typeof fn !== 'function' || applied.has(fn)) continue
    const input = cloneApiForInterceptor(current)
    const ret = await fn(input, publicCtx)
    current = ret && typeof ret === 'object' && !Array.isArray(ret) ? ret : input
    applied.add(fn)
  }

  if (current.method == null) current.method = built.method
  if (typeof current.url !== 'string') current.url = String(current.url ?? '')
  if (!built.operation && String(current.method || built.method || 'get').toLowerCase() === 'get') {
    rebuildGetUrlAndQuery(current, preQuerySnapshot, preDataSnapshot, preUrlSnapshot)
  }
  Object.defineProperty(current, APPLIED_REQ_INTERCEPTORS, {
    value: applied,
    enumerable: false,
    configurable: true,
    writable: true,
  })
  return current
}

function normalizeResponseEntries(list: ApiResponseInterceptorInput[] | undefined): InterceptorWithStage[] {
  if (!Array.isArray(list)) return []
  const out: InterceptorWithStage[] = []
  for (const item of list) {
    if (typeof item === 'function') out.push({ fn: item, stage: 'normalized' })
    else if (item && typeof item === 'object' && typeof item.fn === 'function') {
      out.push({ fn: item.fn, stage: item.stage === 'raw' ? 'raw' : 'normalized' })
    }
  }
  return out
}

/** 指定 stage 的响应拦截器：同一 stage 内先全局（注册顺序）后实例级（数组顺序）；返回 undefined/null 回退当前 payload。 */
async function runResponseStageInterceptors(
  stage: ApiResponseInterceptorStage,
  payload: unknown,
  api: InterceptorApi,
  ctx: ApiContext,
  isStale: () => boolean,
): Promise<unknown> {
  const items = [...globalApiResponseInterceptors, ...normalizeResponseEntries(ctx.env.apiResponseInterceptors)].filter(
    (item) => item.stage === stage,
  )
  if (!items.length) return payload

  let current = payload
  const responseObj: { data: unknown } = { data: current }
  for (const item of items) {
    if (isStale()) break
    responseObj.data = current
    const ret = await item.fn(current, responseObj, api, publicScopeData(ctx.data))
    if (ret !== undefined && ret !== null) current = ret
  }
  return current
}

function appendQuery(url: string, query: PlainObject): string {
  const parts: string[] = []
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue
    if (typeof value === 'object') continue
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
  }
  if (!parts.length) return url
  return `${url}${url.includes('?') ? '&' : '?'}${parts.join('&')}`
}

let jsonpSeq = 0

function nextJsonpCallback(): string {
  jsonpSeq += 1
  return `axiosJsonpCallback${Date.now().toString(36)}${jsonpSeq.toString(36)}`
}

/** 对齐 Amis `jsonpFetcher`：优先 `api.query.callback`，其次 URL 上的 `callback`，否则 `axiosJsonpCallback<uuid>`。 */
function jsonpCallbackOf(api: ApiObject): string {
  if (api.query && typeof api.query.callback === 'string' && api.query.callback) {
    return api.query.callback
  }
  try {
    const parsed = new URL(
      api.url,
      typeof window !== 'undefined' && window.location ? window.location.href : 'http://localhost',
    )
    const fromUrl = parsed.searchParams.get('callback')
    if (fromUrl) return fromUrl
  } catch {
    /* ignore invalid url, fetch will report */
  }
  return nextJsonpCallback()
}

/** 对齐 Amis `jsonpFetcher`：插入 script 标签，通过 `_callback` 挂到 window，`_` 防缓存。 */
function jsonpRequest(api: ApiObject): Promise<unknown> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      reject(new Error('jsonp 需要浏览器环境'))
      return
    }
    const callback = jsonpCallbackOf(api)
    const win = window as unknown as Record<string, unknown>
    const old = win[callback]
    let script: HTMLScriptElement | null = document.createElement('script')
    let settled = false
    const cleanup = () => {
      if (!script) return
      script.onload = script.onerror = null
      if (script.parentNode) script.parentNode.removeChild(script)
      script = null
    }
    const restore = () => {
      if (old === undefined) delete win[callback]
      else win[callback] = old
    }
    win[callback] = (responseData: unknown) => {
      if (settled) return
      settled = true
      restore()
      cleanup()
      resolve(responseData)
    }
    script.async = true
    script.src = appendQuery(api.url, { _: Date.now(), _callback: callback })
    script.onload = () => {
      if (settled) {
        cleanup()
        return
      }
      settled = true
      restore()
      cleanup()
      reject(new Error('jsonp 回调未执行'))
    }
    script.onerror = () => {
      if (settled) return
      settled = true
      restore()
      cleanup()
      reject(new Error('jsonp 请求失败'))
    }
    document.head.appendChild(script)
  })
}

/** 对齐 Amis `jsFetcher`：GET 下载 JS 源码，`new Function('api', source)(api)` 执行后再走统一响应管线。 */
async function jsRequest(api: ApiObject, ctx: ApiContext): Promise<unknown> {
  const requestApiObject: ApiObject = { ...api, method: 'get' }
  const response = await ctx.env.fetcher(requestApiObject, fetcherPayload(requestApiObject, ctx))
  let source: unknown = response
  if (
    response &&
    typeof response === 'object' &&
    !Array.isArray(response) &&
    typeof (response as Record<string, unknown>).data === 'string'
  ) {
    source = (response as Record<string, unknown>).data
  }
  if (typeof source !== 'string') {
    throw new Error(`must return string: ${String(response)}`)
  }
  const result = new Function('api', source)(requestApiObject)
  return { status: 0, msg: '', data: result }
}



function rawUrlOf(api: SchemaApi): string {
  if (typeof api === 'string') {
    const trimmed = api.trim()
    const match = /^(get|post|put|patch|delete|jsonp|js):/i.exec(trimmed)
    return match ? trimmed.slice(match[0].length).trim() : trimmed
  }
  return typeof api.url === 'string' ? api.url.trim() : ''
}

function hasCustomData(api: SchemaApi): boolean {
  return typeof api === 'object' && !!api.data
}

function hasFile(value: unknown, seen?: WeakSet<object>): boolean {
  if (typeof File !== 'undefined' && value instanceof File) return true
  if (typeof Blob !== 'undefined' && value instanceof Blob) return true
  if (Array.isArray(value)) return value.some((item) => hasFile(item, seen))
  if (!isPlainObject(value)) return false
  const visiting = seen ?? new WeakSet<object>()
  if (visiting.has(value)) return false
  visiting.add(value)
  return Object.entries(value).some(([key, item]) => !key.startsWith('__') && hasFile(item, visiting))
}

type FormQsOptions = { arrayFormat?: 'indices' | 'repeat' | 'brackets' | 'comma'; encodeValuesOnly?: boolean }

function parseQsOptions(raw: ApiObject['qsOptions']): FormQsOptions {
  if (!raw) return {}
  if (typeof raw === 'object') return raw
  if (raw.trim().startsWith('{')) {
    try { return JSON.parse(raw) } catch { return {} }
  }
  const out: PlainObject = {}
  for (const [key, value] of new URLSearchParams(raw).entries()) {
    out[key] = value === 'true' ? true : value === 'false' ? false : value
  }
  return out
}

function formEntries(data: PlainObject, options: FormQsOptions): Array<[string, unknown]> {
  const entries: Array<[string, unknown]> = []
  const visit = (key: string, value: unknown) => {
    if (value === undefined || value === null) return
    if (Array.isArray(value)) {
      const arrayFormat = options.arrayFormat || 'indices'
      if (arrayFormat === 'comma') {
        entries.push([key, value.join(',')])
        return
      }
      value.forEach((item, index) => {
        const suffix = arrayFormat === 'repeat' ? '' : arrayFormat === 'brackets' ? '[]' : `[${index}]`
        visit(`${key}${suffix}`, item)
      })
      return
    }
    if (isPlainObject(value) && !(value instanceof Blob)) {
      for (const [childKey, child] of Object.entries(value)) visit(`${key}[${childKey}]`, child)
      return
    }
    entries.push([key, value])
  }
  for (const [key, value] of Object.entries(data)) visit(key, value)
  return entries
}

function toFormBody(data: PlainObject, dataType: ApiObject['dataType'], rawOptions?: ApiObject['qsOptions']): BodyInit {
  const options = parseQsOptions(rawOptions)
  const entries = formEntries(data, options)
  if (dataType === 'form') {
    if (options.encodeValuesOnly === false) {
      return entries.map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`).join('&')
    }
    const params = new URLSearchParams()
    for (const [key, value] of entries) params.append(key, String(value))
    return params.toString()
  }
  const form = new FormData()
  for (const [key, value] of entries) {
    if (typeof File !== 'undefined' && value instanceof File) form.append(key, value)
    else if (typeof Blob !== 'undefined' && value instanceof Blob) form.append(key, value)
    else form.append(key, String(value))
  }
  return form
}

export function normalizeApiResponseData(data: any): PlainObject {
  if (typeof data === 'undefined') return {}
  if (isPlainObject(data)) return data
  return { [Array.isArray(data) ? 'items' : 'result']: data }
}

/** 按字段是否存在分流，空 operation 或混合 URL 也绝不能落入 HTTP 分支。 */
function hasOperation(api?: SchemaApi | false | null): api is OperationApi {
  return !!api && typeof api === 'object' && 'operation' in api
}

function isOperationMethod(method: ApiObject['method']): method is OperationApi['method'] {
  return method === undefined || method === 'get' || method === 'post' || method === 'put' ||
    method === 'patch' || method === 'delete'
}

function validOperation(api: OperationApi): boolean {
  return !('url' in api) && Object.hasOwn(api, 'operation') &&
    typeof api.operation === 'string' && !!api.operation.trim() &&
    isOperationMethod(api.method) && (api.data === undefined || isPlainObject(api.data))
}

const INVALID_OPERATION = 'Invalid SDK operation: expected a name, object data and no url or script transport'

function operationHandler(env: RendererEnv, name: string): OperationHandler {
  const handlers = env.operations
  const handler = handlers && Object.hasOwn(handlers, name) ? handlers[name] : undefined
  if (typeof handler !== 'function') throw new Error(`Unregistered SDK operation: ${name}`)
  return handler
}

/** HTTP URL 或 SDK 操作均受 initFetch/initFetchOn/sendOn 控制。 */
export function isEffectiveApi(
  api?: SchemaApi | false | null,
  data: PlainObject = {},
  initFetch?: boolean,
  initFetchOn?: string,
): api is SchemaApi {
  if (!api) return false
  if (initFetch === false) return false
  if (initFetchOn && !evalExpression(initFetchOn, data)) return false
  if (typeof api === 'string') return api.length > 0
  if (typeof api === 'object' && (hasOperation(api) ? validOperation(api) : api.url)) {
    if (typeof api.sendOn === 'string' && !evalExpression(api.sendOn, data)) return false
    return true
  }
  return false
}

export function normalizeApi(api: string | ApiObject, data?: PlainObject, defaultMethod?: ApiObject['method']): ApiObject
export function normalizeApi(api: OperationApi, data?: PlainObject, defaultMethod?: ApiObject['method']): OperationApi
export function normalizeApi(api: SchemaApi, data?: PlainObject, defaultMethod?: ApiObject['method']): Exclude<SchemaApi, string>
export function normalizeApi(
  api: SchemaApi,
  data: PlainObject = {},
  defaultMethod: ApiObject['method'] = 'get',
): Exclude<SchemaApi, string> {
  if (typeof api === 'string') {
    const match = /^(get|post|put|patch|delete|jsonp|js):/i.exec(api)
    if (match) {
      return {
        method: match[1].toLowerCase() as ApiObject['method'],
        url: filterTpl(api.slice(match[0].length), data),
      }
    }
    return { method: defaultMethod, url: filterTpl(api, data) }
  }
  if (hasOperation(api)) {
    const method = api.method ?? defaultMethod
    if (!validOperation(api) || !isOperationMethod(method)) throw new Error(INVALID_OPERATION)
    return { ...api, method }
  }
  return {
    ...api,
    method: api.method || defaultMethod,
    url: filterTpl(api.url, data),
    headers: api.headers ? dataMapping(api.headers, data, false) : api.headers,
  }
}

function pathPartOfUrl(value: string): string {
  const s = value.trim()
  if (!s) return '/'
  if (/^https?:\/\//i.test(s)) {
    try {
      return new URL(s).pathname || '/'
    } catch {
      const afterHost = s.replace(/^https?:\/\/[^/]+/i, '')
      const cut = afterHost.search(/[?#]/)
      return (cut >= 0 ? afterHost.slice(0, cut) : afterHost) || '/'
    }
  }
  const cut = s.search(/[?#]/)
  return (cut >= 0 ? s.slice(0, cut) : s) || '/'
}

/** 规范化 URL 匹配前缀：剥离 origin/query/hash，补前导 `/`，去尾部多余 `/`（根 `/` 保留）；空白输入返回 `''`。 */
export function normalizeCacheUrlPrefix(rawPrefix: string): string {
  if (typeof rawPrefix !== 'string' || !rawPrefix.trim()) return ''
  let p = pathPartOfUrl(rawPrefix.trim())
  if (!p.startsWith('/')) p = `/${p}`
  while (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1)
  return p
}

/** 规范化 URL 前缀段边界匹配：`/api/a` 匹配 `/api/a`、`/api/a?x=1`、`/api/a/b`，不匹配 `/api/a-b`；空前缀永不匹配。 */
export function matchCacheUrlPrefix(cachedUrl: string, normalizedPrefix: string): boolean {
  if (!normalizedPrefix || typeof cachedUrl !== 'string' || !cachedUrl) return false
  const path = pathPartOfUrl(cachedUrl)
  if (normalizedPrefix === '/') return path.startsWith('/')
  return path === normalizedPrefix || path.startsWith(`${normalizedPrefix}/`)
}

/**
 * 实例级精确失效 `requestApi` 数字缓存（`api.cache > 0`）：
 * - 只清理传入 `env` 所在缓存分区（`getCachePartitionKey`）中的条目，绝不触碰同页其它实例分区；
 * - `operation` 与 `urlPrefix` 同时给出时为 OR 关系；数组支持多个值；
 * - 显式给出空数组/空白串条件（如 `{ operation: [] }`、`{ urlPrefix: '' }`）视为不匹配任何项（防误全清）；
 * - 不传 `matcher` 或两个字段都未给时，仅清空当前分区全部数字缓存；返回删除条数。
 */
export function invalidateApiCache(
  env: RendererEnv,
  matcher?: import('../types').ApiCacheInvalidateMatcher,
): number {
  if (!env) return 0
  const partition = getCachePartitionKey(env)
  const hasOp = matcher?.operation !== undefined
  const hasUrl = matcher?.urlPrefix !== undefined
  const hasAnyCondition = hasOp || hasUrl

  const opNames: string[] | null = hasOp
    ? (Array.isArray(matcher!.operation) ? matcher!.operation : [matcher!.operation])
        .map((s) => String(s).trim())
        .filter(Boolean)
    : null
  const urlPrefixes: string[] | null = hasUrl
    ? (Array.isArray(matcher!.urlPrefix) ? matcher!.urlPrefix : [matcher!.urlPrefix])
        .map((s) => normalizeCacheUrlPrefix(String(s)))
        .filter(Boolean)
    : null

  let removed = 0
  for (const [key, entry] of apiCache) {
    if (entry.partition !== partition) continue
    let matched = !hasAnyCondition
    if (!matched && opNames && entry.kind === 'operation' && entry.operation && opNames.includes(entry.operation)) {
      matched = true
    }
    if (!matched && urlPrefixes && entry.kind === 'url' && entry.url) {
      matched = urlPrefixes.some((p) => matchCacheUrlPrefix(entry.url!, p))
    }
    if (matched) {
      apiCache.delete(key)
      removed += 1
    }
  }
  return removed
}

function readEnvelopePath(body: PlainObject, path: string): unknown {
  if (Object.prototype.hasOwnProperty.call(body, path)) return body[path]
  let cur: unknown = body
  for (const seg of path.split('.')) {
    if (cur == null || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[seg]
  }
  return cur
}

function matchEnvelopeScalar(expected: unknown, actual: unknown): boolean {
  if (typeof expected === 'boolean' || typeof actual === 'boolean') return expected === actual
  if ((typeof expected === 'string' || typeof expected === 'number') &&
      (typeof actual === 'string' || typeof actual === 'number')) {
    return String(expected) === String(actual)
  }
  return expected === actual
}

function normalizeEnvelopePayload(body: PlainObject, cfg: ApiEnvelopeConfig): Payload {
  const hasCodeRule = cfg.codeField !== undefined || cfg.successCode !== undefined
  const hasFlagRule = cfg.successField !== undefined || cfg.successValue !== undefined
  const codeField = typeof cfg.codeField === 'string' && cfg.codeField ? cfg.codeField : 'status'
  const flagField = typeof cfg.successField === 'string' && cfg.successField ? cfg.successField : 'success'
  const codeValue = readEnvelopePath(body, codeField)
  let codeOk = true
  if (hasCodeRule) {
    const expected = cfg.successCode !== undefined ? cfg.successCode : 0
    const list = Array.isArray(expected) ? expected : [expected]
    codeOk = list.some((item) => matchEnvelopeScalar(item, codeValue))
  }
  let flagOk = true
  if (hasFlagRule) {
    const expected = cfg.successValue !== undefined ? cfg.successValue : true
    flagOk = matchEnvelopeScalar(expected, readEnvelopePath(body, flagField))
  }
  const ok = hasCodeRule || hasFlagRule
    ? codeOk && flagOk
    : typeof body.status === 'number' ? body.status === 0 : true

  const msgField = typeof cfg.msgField === 'string' && cfg.msgField ? cfg.msgField : ''
  const rawMsg = msgField ? readEnvelopePath(body, msgField) : (body.msg ?? body.message)
  const dataField = cfg.dataField !== undefined ? cfg.dataField : 'data'
  const data = dataField === '' ? body : readEnvelopePath(body, dataField)

  if (ok) {
    return {
      status: 0,
      msg: rawMsg != null ? String(rawMsg) : undefined,
      data,
      ok: true,
      defaultMsg: typeof body.defaultMsg === 'string' ? body.defaultMsg : undefined,
    }
  }
  const numCode = typeof codeValue === 'number' ? codeValue : Number(codeValue)
  const failStatus = Number.isFinite(numCode) && numCode !== 0 && numCode !== 200 ? numCode : 1
  return {
    status: failStatus,
    msg: rawMsg != null ? String(rawMsg) : undefined,
    data,
    ok: false,
  }
}

export function normalizePayload(raw: unknown, envelope?: ApiEnvelopeConfig): Payload {
  if (envelope) {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      return normalizeEnvelopePayload(raw as PlainObject, envelope)
    }
    return { status: 0, ok: true, data: raw }
  }
  if (!raw || typeof raw !== 'object') {
    return { status: 0, ok: true, data: raw }
  }
  const body = { ...(raw as PlainObject) }

  if (Object.prototype.hasOwnProperty.call(body, 'errorCode')) {
    body.status = body.errorCode
    body.msg = body.errorMessage || body.errorMsg || body.msg
  } else if (Object.prototype.hasOwnProperty.call(body, 'errno')) {
    body.status = body.errno
    body.msg = body.errmsg || body.errstr || body.msg
  } else if (isPlainObject(body.error) && Object.prototype.hasOwnProperty.call(body.error, 'code')) {
    body.status = body.error.code
    body.msg = body.error.message
  } else if (Object.prototype.hasOwnProperty.call(body, 'error') && typeof body.error !== 'object') {
    body.status = body.error
    body.msg = body.errmsg || body.msg
  }

  if (typeof body.status === 'number') {
    return {
      status: body.status,
      msg: body.msg || body.message,
      defaultMsg: body.defaultMsg,
      data: body.data,
      ok: body.status === 0,
      msgTimeout: body.msgTimeout,
      errors: body.errors,
    }
  }
  if (Array.isArray(body.items) || Array.isArray(body.rows) || Array.isArray(body.list)) {
    return { status: 0, ok: true, defaultMsg: body.defaultMsg, data: body }
  }
  return { status: 0, ok: true, data: body }
}

function cacheKey(api: InterceptorApi, partitionKey: string): string {
  if (api.operation) return `${partitionKey}|sdk:${JSON.stringify([api.method, api.operation, api.data])}`
  return `${partitionKey}|${api.method || 'get'}:${api.url}:${JSON.stringify(api.data ?? null)}`
}

/** 拉取类接口自动刷新的跟踪值。对象形式配了 `data` 则默认不跟踪 url（Amis 同款）。 */
export function apiTrackKey(api: SchemaApi | undefined, data: PlainObject = {}): string {
  if (!api) return ''
  const obj = typeof api === 'string' ? { url: api } : api
  if (obj.autoRefresh === false) return ''
  if (obj.trackExpression) return String(filterTpl(obj.trackExpression, data) ?? '')
  if (hasOperation(obj)) return validOperation(obj) ? `operation:${obj.operation}` : ''
  if (typeof api !== 'string' && obj.data && typeof obj.data === 'object') return ''
  return filterTpl(obj.url, data)
}

/** 对齐 Amis `normalizeApi`：只拆 method 前缀，不插值。 */
function rawApi(api: SchemaApi | false | null | undefined): ApiObject | undefined {
  if (!api || hasOperation(api)) return undefined
  if (typeof api === 'string') {
    const trimmed = api.trim()
    if (!trimmed) return undefined
    const match = /^(get|post|put|patch|delete|jsonp|js):/i.exec(trimmed)
    if (match) {
      return {
        method: match[1].toLowerCase() as ApiObject['method'],
        url: trimmed.slice(match[0].length).trim(),
      }
    }
    return { method: 'get', url: trimmed }
  }
  const url = api.url
  return { ...api, url: typeof url === 'string' ? url.trim() : url }
}

export function isValidApi(url?: string): boolean {
  if (!url || typeof url !== 'string') return false
  const idx = url.indexOf('://')
  if (idx >= 0 && idx + 3 === url.length) return false
  return url.length > 0
}

/**
 * 对齐 Amis `isApiOutdated`：initApi / source 默认只在初始化拉一次。
 * 数据变了不会重拉，除非 url / trackExpression 含 `$` 且插值结果变了，或接口本身换了。
 */
export function isApiOutdated(
  prevApi: SchemaApi | false | null | undefined,
  nextApi: SchemaApi | false | null | undefined,
  prevData: PlainObject = {},
  nextData: PlainObject = {},
): boolean {
  if (!nextApi) return false
  if (hasOperation(nextApi)) {
    if (nextApi.autoRefresh === false || !isEffectiveApi(nextApi, nextData)) return false
    if (!hasOperation(prevApi) || prevApi.operation !== nextApi.operation) return true
    return !!nextApi.trackExpression?.includes('$') &&
      apiTrackKey(prevApi, prevData) !== apiTrackKey(nextApi, nextData)
  }
  if (prevApi === undefined || prevApi === null) return true
  const next = rawApi(nextApi)
  const prev = rawApi(prevApi)
  if (!next) return false
  if (next.autoRefresh === false) return false
  if ((prev && prev.url !== next.url) || !prev) {
    return !!(isValidApi(next.url) && (!next.sendOn || evalExpression(next.sendOn, nextData)))
  }
  const trackExpression = next.trackExpression ?? next.url
  if (typeof trackExpression !== 'string' || !trackExpression.includes('$')) return false
  const modified =
    next.trackExpression || prev.trackExpression
      ? filterTpl(prev.trackExpression || '', prevData) !== filterTpl(next.trackExpression || '', nextData)
      : filterTpl(prev.url, prevData) !== filterTpl(next.url, nextData)
  return !!(modified && isValidApi(next.url) && (!next.sendOn || evalExpression(next.sendOn, nextData)))
}

export function mergeApiData(target: PlainObject, result: ApiResult): void {
  if (result.skipped || result.data == null || typeof result.data !== 'object' || Array.isArray(result.data)) {
    return
  }
  if (result.replaceData) {
    for (const key of Object.keys(target)) delete target[key]
  }
  Object.assign(target, result.data)
}

export async function requestApi(
  api: SchemaApi | false | null | undefined,
  ctx: ApiContext,
  options: RequestApiOptions = {},
): Promise<ApiResult> {
  const empty: ApiResult = {
    skipped: true,
    ok: true,
    payload: { status: 0, ok: true, data: {} },
    data: undefined,
    replaceData: false,
  }
  if (hasOperation(api) && !validOperation(api)) throw new Error(INVALID_OPERATION)
  if (!isEffectiveApi(api, ctx.data)) return empty

  const normalized = normalizeApi(api, ctx.data, options.defaultMethod)
  const operation = normalized.operation
  // 仅给旧拦截器留空字符串 URL；操作不插值、不拼查询串，传输目标由 Schema 固定。
  let built: InterceptorApi = hasOperation(normalized) ? { ...normalized, url: '' } : normalized
  const convertKeyToPath = built.convertKeyToPath
  const customData = hasCustomData(api)
  const method = (built.method || 'get').toLowerCase()
  const payload = publicScopeData(ctx.data)

  if (!operation && built.query && typeof built.query === 'object' && !Array.isArray(built.query)) {
    const mappedQuery = dataMapping(built.query, ctx.data, convertKeyToPath)
    if (isPlainObject(mappedQuery)) built.query = mappedQuery
  }

  if (customData && built.data && typeof built.data === 'object') {
    built.data = dataMapping(built.data, ctx.data, convertKeyToPath)
  } else if (options.emptyDataIfUnset) {
    built.data = {}
  } else if (operation) {
    built.data = payload
  } else if (
    (method === 'post' || method === 'put' || method === 'patch' || method === 'delete') &&
    options.autoAppend &&
    Object.keys(payload).length
  ) {
    built.data = payload
  }

  if (!operation && built.graphql) {
    built.data = {
      query: built.graphql,
      variables: isPlainObject(built.data) ? built.data : {},
    }
  }

  if (!operation && (method === 'get' || method === 'jsonp' || method === 'js')) {
    const raw = rawUrlOf(api)
    const special = method === 'jsonp' || method === 'js'
    if (
      !options.emptyDataIfUnset &&
      !customData &&
      ((raw.indexOf('$') < 0 && options.autoAppend) || built.forceAppendDataToQuery)
    ) {
      built.data = payload
    }
    if (
      isPlainObject(built.data) &&
      Object.keys(built.data).length > 0 &&
      built.attachDataToQuery !== false
    ) {
      const dataToAppend: PlainObject = built.data
      built.query = { ...(built.query || {}), ...dataToAppend }
      built.url = appendQuery(built.url, special ? (built.query as PlainObject) : dataToAppend)
      delete built.data
    } else if (special && built.query && Object.keys(built.query).length) {
      built.url = appendQuery(built.url, built.query)
    }
  }

  // 在途控制器要到实际分发时才创建；异步适配期间发生身份切换也不能继续调用 SDK。
  const operationEpoch = operation ? getCacheScopeEpoch(ctx.env) : undefined
  built = await runRequestAdaptor(built.requestAdaptor, built, ctx.data, ctx.env.trusted)
  built = await runRequestInterceptors(built, ctx, Array.isArray(ctx.env.apiRequestInterceptors) ? ctx.env.apiRequestInterceptors : [])
  if (operation && operationEpoch !== getCacheScopeEpoch(ctx.env)) return staleSkippedResult()
  if (built.operation !== operation || (operation && (built.url !== '' || !isOperationMethod(built.method)))) {
    throw new Error('An interceptor cannot change SDK operation or combine it with a url')
  }
  if (operation) {
    if (!isPlainObject(built.data)) throw new Error('SDK operation data must be an object')
    built.data = publicScopeData(built.data)
  }
  // 先验证当前实例的绑定，再读缓存；移除操作后即使缓存仍在也不能返回旧结果。
  const handler = operation ? operationHandler(ctx.env, operation) : undefined
  built.context = ctx.data
  reportDiagnostic(ctx.env, {
    type: 'api',
    message: `request ${String(built.method || 'get').toUpperCase()} ${operation || built.url}`,
    detail: { api: built },
  })

  if (String(built.method || 'get').toLowerCase() === 'js' && ctx.env.trusted !== true) {
    reportDiagnostic(ctx.env, {
      type: 'api',
      message: 'js: 接口需要 env.trusted，已跳过',
      detail: { api: built },
    })
    return { ...empty, payload: { ...empty.payload } }
  }

  if (!operation && built.mockResponse) {
    const mock = built.mockResponse
    if (mock && typeof mock === 'object' && !Array.isArray(mock) && ('status' in mock || 'data' in mock)) {
      const inner = (mock as PlainObject).data
      // Amis 文档里 mockResponse 有两种写法：裸数据 / 完整响应 {status,data}；
      // 若 data 自身还是 {status,data} 的响应体（既有写法）则解一层。
      // 嵌套响应体判定不能只看 `status`：Tasks 等业务数据本身也常有 `status` 字段。
      if (
        inner &&
        typeof inner === 'object' &&
        !Array.isArray(inner) &&
        'status' in inner &&
        ('data' in inner || 'msg' in inner || 'ok' in inner)
      ) {
        return finalize(inner, built, ctx)
      }
      return finalize(mock, built, ctx)
    }
    const raw = mock?.data ?? mock
    return finalize(raw, built, ctx)
  }

  if (typeof built.cache === 'number' && built.cache > 0) {
    ensureCachePurgeRegistered(ctx.env)
    const partitionKey = getCachePartitionKey(ctx.env)
    const epochAtStart = getCacheScopeEpoch(ctx.env)
    const key = cacheKey(built, partitionKey)
    const hit = apiCache.get(key)
    if (hit && hit.expires > Date.now() && hit.epoch === epochAtStart) return hit.result
    if (hit) apiCache.delete(key)
    const result = await fetchAndFinalize(built, ctx, handler)
    // 失败、skipped 或期间发生过身份失效的结果一律不写入数字缓存（Pro §4.5 / ACL-01）。
    if (result.ok && !result.skipped && getCacheScopeEpoch(ctx.env) === epochAtStart) {
      apiCache.set(key, {
        expires: Date.now() + built.cache,
        result,
        epoch: epochAtStart,
        partition: partitionKey,
        kind: operation ? 'operation' : 'url',
        ...(operation ? { operation } : { url: built.url || '' }),
      })
    }
    return result
  }

  return fetchAndFinalize(built, ctx, handler)
}

function fetcherPayload(api: ApiObject, ctx: ApiContext): PlainObject {
  return isPlainObject(api.data) ? api.data : publicScopeData(ctx.data)
}

const staleSkippedResult = (): ApiResult => ({
  skipped: true,
  ok: true,
  payload: { status: 0, ok: true, data: undefined },
  data: undefined,
  replaceData: false,
})

async function fetchAndFinalize(api: InterceptorApi, ctx: ApiContext, handler?: OperationHandler): Promise<ApiResult> {
  const epochAtStart = getCacheScopeEpoch(ctx.env)
  const method = String(api.method || 'get').toLowerCase()
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : undefined
  const unregisterCtrl = ctrl ? registerInFlightController(ctx.env, ctrl) : undefined
  const isStale = () =>
    getCacheScopeEpoch(ctx.env) !== epochAtStart || (ctrl?.signal.aborted === true)
  try {
    let raw: unknown
    if (handler) {
      const envelope = await handler(fetcherPayload(api, ctx), { signal: ctrl?.signal })
      if (
        !isPlainObject(envelope) || !Number.isFinite(envelope.status) ||
        !Object.hasOwn(envelope, 'data') || (envelope.msg !== undefined && typeof envelope.msg !== 'string')
      ) {
        throw new Error(`Invalid response for SDK operation: ${api.operation}`)
      }
      // 只交付约定信封，避免 HTTP 兼容字段 errno/errorCode 覆盖显式 status。
      raw = { status: envelope.status, msg: envelope.msg, data: envelope.data }
    } else if (method === 'jsonp') {
      raw = await jsonpRequest(api)
    } else if (method === 'js') {
      raw = await jsRequest(api, ctx)
    } else {
      const payload = fetcherPayload(api, ctx)
      // 仅对声明支持第三参的 fetcher 传 signal，保持既有 2 参 env.fetcher 调用签名兼容。
      raw =
        ctrl && ctx.env.fetcher.length >= 3
          ? await ctx.env.fetcher(api, payload, { signal: ctrl.signal })
          : await ctx.env.fetcher(api, payload)
    }
    if (isStale()) return staleSkippedResult()
    // raw 阶段：finalize/normalizePayload 前处理原始报文（用于整体解密还原信封）；非 stale/skipped 才进入。
    const rawProcessed = await runResponseStageInterceptors('raw', raw, api, ctx, isStale)
    if (isStale()) return staleSkippedResult()
    let result = await finalize(rawProcessed, api, ctx)
    if (isStale()) return staleSkippedResult()
    // normalized 阶段（默认）：finalize + responseData 后处理业务 data；失败业务信封不误改写。
    if (result.ok && !result.skipped) {
      const nextData = await runResponseStageInterceptors('normalized', result.data, api, ctx, isStale)
      if (isStale()) return staleSkippedResult()
      if (nextData !== result.data) {
        result = { ...result, data: nextData, payload: { ...result.payload, data: nextData } }
      }
    }
    reportDiagnostic(ctx.env, {
      type: 'api',
      message: `response ${api.operation || api.url}`,
      detail: { status: result.payload.status, data: result.data },
      error: result.ok ? undefined : result.payload,
    })
    return result
  } catch (error) {
    if (isStale()) return staleSkippedResult()
    reportDiagnostic(ctx.env, {
      type: 'api',
      message: `request failed ${api.operation || api.url}`,
      error,
    })
    throw error
  } finally {
    unregisterCtrl?.()
  }
}

async function finalize(raw: unknown, api: InterceptorApi, ctx: ApiContext): Promise<ApiResult> {
  const adapted = await runResponseAdaptor(api.adaptor, raw, api, ctx.data, ctx.env.trusted)
  const envelope = api.envelope ?? (api.mockResponse === undefined ? ctx.env.apiEnvelope : undefined)
  const payload = normalizePayload(adapted, envelope)
  if (api.responseData && (payload.ok || payload.data != null)) {
    payload.data = dataMapping(
      api.responseData,
      createObject({ api }, normalizeApiResponseData(payload.data)),
      api.convertKeyToPath,
    )
  }
  return {
    skipped: false,
    ok: payload.status === 200 || (payload.ok !== false && payload.status === 0),
    payload,
    data: payload.data,
    replaceData: !!api.replaceData,
  }
}

export function apiMessage(api: SchemaApi | undefined, payload: Payload, kind: 'success' | 'failed'): string {
  const obj = api && typeof api === 'object' ? api : undefined
  const custom = obj?.messages?.[kind]
  if (custom) return filterTpl(custom, (payload.data as PlainObject) || {})
  return payload.msg || (kind === 'success' ? '保存成功' : '请求失败')
}

export interface ActionMessageOptions {
  api?: SchemaApi
  action?: PlainObject
  /** 模板插值数据；缺省用 `payload.data`。 */
  data?: PlainObject
  /** 所有来源都没有提示时的兜底；缺省为空字符串（不提示）。 */
  fallback?: string
}

/**
 * 对齐 Amis `AjaxAction.run` / `CRUD.saveRemote` 的消息解析：
 * api.messages[kind] → action.messages[kind] / action.args.messages[kind] → payload.msg →
 * （仅成功）payload.defaultMsg → fallback。`api.messages` 优先于动作级消息。
 */
export function resolveActionMessage(
  kind: 'success' | 'failed',
  payload: Payload | undefined,
  options: ActionMessageOptions = {},
): string {
  const api = options.api && typeof options.api === 'object' ? options.api : undefined
  const data =
    options.data ||
    (payload && payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
      ? (payload.data as PlainObject)
      : {})
  const read = (value: unknown) =>
    value == null || value === '' || value === false ? '' : filterTpl(String(value), data)
  const fromApi = read(api?.messages?.[kind])
  if (fromApi) return fromApi
  const action = options.action
  const actionMessages =
    action && action.messages && typeof action.messages === 'object'
      ? (action.messages as PlainObject)
      : undefined
  const argMessages =
    action && action.args && typeof action.args === 'object'
      ? (action.args as PlainObject).messages
      : undefined
  const argKindMessages =
    argMessages && typeof argMessages === 'object' ? (argMessages as PlainObject)[kind] : undefined
  const fromAction = read(actionMessages?.[kind]) || read(argKindMessages)
  if (fromAction) return fromAction
  if (payload?.msg) return String(payload.msg)
  if (kind === 'success' && payload?.defaultMsg) return String(payload.defaultMsg)
  return options.fallback ?? ''
}

export interface NotifyActionMessageOptions extends ActionMessageOptions {
  silent?: boolean
}

/** 共享动作反馈：解析消息并按 kind 通知；silent 或空消息时不弹。返回最终消息。 */
export function notifyActionMessage(
  env: RendererEnv,
  kind: 'success' | 'failed',
  payload: Payload | undefined,
  options: NotifyActionMessageOptions = {},
): string {
  const message = resolveActionMessage(kind, payload, options)
  if (message && !options.silent) env.notify(kind === 'success' ? 'success' : 'error', message)
  return message
}

export async function defaultFetcher(api: ApiObject, data?: PlainObject, options?: { signal?: AbortSignal }): Promise<unknown> {
  const method = (api.method || 'get').toUpperCase()
  const isGet = method === 'GET' || method === 'HEAD'
  const url = new URL(api.url, typeof window !== 'undefined' ? window.location.origin : 'http://localhost')
  let body: BodyInit | undefined
  const headers: Record<string, string> = { ...(api.headers || {}) }
  const rawPayload = isPlainObject(api.data) ? api.data : isGet ? undefined : data
  const payloadData = isPlainObject(rawPayload) ? publicScopeData(rawPayload) : rawPayload

  if (!isGet && payloadData) {
    const dataType = api.dataType || (hasFile(payloadData) ? 'form-data' : 'json')
    if (dataType === 'form' || dataType === 'form-data') {
      body = toFormBody(payloadData, dataType, api.qsOptions)
      if (dataType === 'form' && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/x-www-form-urlencoded'
      }
    } else {
      if (!headers['Content-Type']) headers['Content-Type'] = 'application/json'
      body = JSON.stringify(payloadData)
    }
  }

  const signalInit = options?.signal ? { signal: options.signal } : {}

  if (api.responseType === 'blob') {
    const response = await fetch(url.toString(), { method, headers, body, ...signalInit })
    const blob = await response.blob()
    const fileName =
      parseContentDisposition(response.headers.get('Content-Disposition') || response.headers.get('content-disposition')) ||
      api.downloadFileName
    return { status: 0, ok: true, data: blob, fileName }
  }

  if (api.responseType === 'arraybuffer') {
    const response = await fetch(url.toString(), { method, headers, body, ...signalInit })
    const data = await response.arrayBuffer()
    const fileName =
      parseContentDisposition(response.headers.get('Content-Disposition') || response.headers.get('content-disposition')) ||
      api.downloadFileName
    const ok = response.ok !== false
    return { status: ok ? 0 : response.status, ok, data, fileName }
  }

  const response = await fetch(url.toString(), { method, headers, body, ...signalInit })
  const contentType = String(response.headers?.get?.('content-type') || '')
  if (api.responseType === 'text' || /(?:javascript|ecmascript)/i.test(contentType)) {
    return await response.text()
  }
  const json = await response.json().catch(() => ({}))
  return normalizePayload(json)
}
