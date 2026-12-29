/** 企业请求协议适配（Pro §5.1 / `API-01`）：作为宿主 `env.fetcher` 注入，不改 `defaultFetcher` 默认兼容语义。 */

import type { ApiObject, PlainObject } from '../types'

export type ProtocolErrorCategory =
  | 'http_error'
  | 'unauthorized'
  | 'forbidden'
  | 'timeout'
  | 'network'
  | 'unexpected_html'
  | 'empty_body'
  | 'invalid_json'
  | 'invalid_envelope'
  | 'unmapped_code'
  | 'business_error'
  | 'invalid_list'

export interface ProtocolServiceConfig {
  /** `vamis`（默认 `{status:0,data}`）或 `code-msg-data`（必须显式声明 `successCode`）。 */
  format?: 'vamis' | 'code-msg-data'
  /** 成功码；`vamis` 默认数字 `0`，`code-msg-data` 必填。严格区分数字与字符串。 */
  successCode?: number | string
  /** 成功码字段名；默认 `vamis` 为 `'status'`，`code-msg-data` 为 `'code'`。 */
  codeField?: string
  /** 成功布尔/标记字段路径（如 `'success'`）；单独配置且未显式给 `codeField`/`successCode` 时不要求报文含 `code` 字段。 */
  successField?: string
  /** `successField` 的期望成功值，默认布尔 `true`（字符串/数字按精确相等）。 */
  successValue?: string | number | boolean
  /** 消息字段名，默认 `'msg'`（缺省时回退 `message`）。 */
  msgField?: string
  /** 业务数据字段路径（支持点路径），默认 `'data'`。 */
  dataField?: string
  /** 列表 items 路径（相对业务数据，支持点路径），默认 `'items'`。 */
  itemsPath?: string
  /** 列表 total 路径（相对业务数据，支持点路径），默认 `'total'`。 */
  totalPath?: string
  /** 是否按列表契约校验 `items` 数组与 `total` 非负整数。 */
  isList?: boolean | ((api: ApiObject) => boolean)
  /** 是否允许无内容 204（列表操作永不接受 204）。 */
  allowNoContent?: boolean | ((api: ApiObject) => boolean)
  /** 401 续期成功后是否允许重放该请求；非 GET/HEAD 永远不重放（本回调只能进一步收窄读取重放）。 */
  canReplayAfterRefresh?: (api: ApiObject) => boolean
}

export type ProtocolMessageKey =
  | 'timeout'
  | 'network'
  | 'unauthorized'
  | 'unauthorizedReplay'
  | 'forbidden'
  | 'httpError'
  | 'emptyBody'
  | 'unexpectedHtml'
  | 'invalidContentType'
  | 'readFailed'
  | 'invalidJson'
  | 'invalidEnvelope'
  | 'missingCode'
  | 'unsupportedCodeType'
  | 'unmappedCodeFallback'
  | 'businessErrorFallback'
  | 'invalidList'

export interface ProtocolFetcherOptions {
  /** 默认服务配置。 */
  defaultService?: ProtocolServiceConfig
  /** 命名服务配置（按服务隔离成功码类型与字段映射）。 */
  services?: Record<string, ProtocolServiceConfig>
  /** 服务选择器；未提供时也尝试读取 `api.service` 字符串。 */
  resolveService?: (api: ApiObject) => string | undefined
  /** 宿主附加请求头（如鉴权头，由宿主闭包注入，模板不写 token）。 */
  headers?: (api: ApiObject) => Record<string, string>
  /** HTTP 传输函数（测试/沙箱回放注入）；未传时走全局 fetch。 */
  transport?: (url: string, init: RequestInit) => Promise<Response>
  /** 超时毫秒，默认 15000；`<= 0` 关闭超时。 */
  timeoutMs?: number
  /** 内置协议错误提示文案覆盖（支持多语言）；默认中文，`httpError` 支持 `{status}` 占位。 */
  messages?: Partial<Record<ProtocolMessageKey, string>>
  /** 401 续期回调：返回 true 成功，false/抛错为失败。 */
  refreshSession?: () => Promise<boolean>
  /** 会话续期彻底失败时清理本地会话（每次失效周期最多一次）。 */
  onClearSession?: () => void
  /** 会话失效时跳转登录（每次失效周期最多一次）。 */
  onRedirectLogin?: () => void
  /** 403 回调（永不触发续期）。 */
  onForbidden?: (info: { url: string; requestId?: string }) => void
}

function isPlainObject(value: unknown): value is PlainObject {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key)
}

function readPath(source: unknown, path: string): unknown {
  const parts = String(path || '').split('.').filter(Boolean)
  let cur: unknown = source
  for (const key of parts) {
    if (!cur || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[key]
  }
  return cur
}

function evalFlag(flag: boolean | ((api: ApiObject) => boolean) | undefined, api: ApiObject, fallback: boolean): boolean {
  if (typeof flag === 'function') return !!flag(api)
  if (typeof flag === 'boolean') return flag
  return fallback
}

/** `finalize` 把 `status === 200` 也视为 ok，因此失败信封绝不能用 0 或 200。 */
function failureStatus(candidate?: unknown): number {
  if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate !== 0 && candidate !== 200) {
    return candidate
  }
  return 6004
}

function safeText(value: unknown, fallback: string, maxLen = 200): string {
  if (typeof value !== 'string' || !value.trim()) return fallback
  return value.trim().slice(0, maxLen)
}

function validateServiceConfig(label: string, cfg?: ProtocolServiceConfig) {
  if (!cfg) return
  if (cfg.format === 'code-msg-data' && (typeof cfg.successCode !== 'number' && typeof cfg.successCode !== 'string')) {
    throw new Error(`createProtocolFetcher: ${label} format 'code-msg-data' requires explicit successCode`)
  }
}

export function createProtocolFetcher(options: ProtocolFetcherOptions = {}) {
  validateServiceConfig('defaultService', options.defaultService)
  for (const [key, cfg] of Object.entries(options.services || {})) validateServiceConfig(`services.${key}`, cfg)

  const defaultService: ProtocolServiceConfig = options.defaultService || {}
  function msgText(key: ProtocolMessageKey, fallback: string): string {
    const custom = options.messages?.[key]
    return typeof custom === 'string' && custom.length > 0 ? custom : fallback
  }
  const timeoutMs = options.timeoutMs === undefined ? 15000 : options.timeoutMs

  let networkSeq = 0
  let requestSeq = 0
  let refreshInFlight: Promise<boolean> | null = null
  let lastRefreshResult: boolean | null = null
  let lastRefreshDoneNetworkSeq = 0
  let sessionExpiredNotified = false

  function configFor(api: ApiObject): ProtocolServiceConfig {
    const apiWithService = api as ApiObject & { service?: unknown }
    const name = options.resolveService?.(api)
      ?? (typeof apiWithService.service === 'string' ? apiWithService.service : undefined)
    if (name && options.services && options.services[name]) return options.services[name]
    return defaultService
  }

  function isReplayableRead(api: ApiObject, cfg: ProtocolServiceConfig): boolean {
    const method = String(api.method || 'get').toLowerCase()
    if (method !== 'get' && method !== 'head') return false
    return cfg.canReplayAfterRefresh ? cfg.canReplayAfterRefresh(api) !== false : true
  }

  function failureEnvelope(
    status: number,
    msg: string,
    category: ProtocolErrorCategory,
    requestId: string,
    extra: PlainObject = {},
  ): PlainObject {
    return {
      status: failureStatus(status),
      msg,
      data: {
        errorCategory: category,
        requestId,
        ...extra,
      },
    }
  }

  function handleSessionExpiredOnce() {
    if (sessionExpiredNotified) return
    sessionExpiredNotified = true
    try {
      options.onClearSession?.()
    } catch {
      /* ignore host cleanup error */
    }
    try {
      options.onRedirectLogin?.()
    } catch {
      /* ignore host redirect error */
    }
  }

  async function obtainRefresh(startedSeq: number): Promise<boolean> {
    if (!options.refreshSession) return false
    if (refreshInFlight) return refreshInFlight
    if (lastRefreshResult !== null && startedSeq <= lastRefreshDoneNetworkSeq) {
      return lastRefreshResult
    }
    const run = (async () => {
      try {
        return !!(await options.refreshSession!())
      } catch {
        return false
      }
    })()
    refreshInFlight = run
    try {
      const result = await run
      lastRefreshResult = result
      lastRefreshDoneNetworkSeq = networkSeq
      return result
    } finally {
      if (refreshInFlight === run) refreshInFlight = null
    }
  }

  function buildRequest(api: ApiObject, data: PlainObject | undefined, signal: AbortSignal | undefined): { url: string; init: RequestInit } {
    const method = String(api.method || 'get').toUpperCase()
    const isGet = method === 'GET' || method === 'HEAD'
    const headers: Record<string, string> = {
      ...(api.headers || {}),
      ...(options.headers ? options.headers(api) : {}),
    }
    const rawPayload = isPlainObject(api.data) ? api.data : isGet ? undefined : data
    let body: BodyInit | undefined
    if (!isGet && rawPayload && typeof rawPayload === 'object') {
      const dt = api.dataType || 'json'
      if (dt === 'form') {
        const params = new URLSearchParams()
        for (const [k, v] of Object.entries(rawPayload)) {
          if (v != null && k !== '__proto__') params.append(k, String(v))
        }
        if (!headers['Content-Type'] && !headers['content-type']) headers['Content-Type'] = 'application/x-www-form-urlencoded'
        body = params.toString()
      } else if (dt === 'form-data' && typeof FormData !== 'undefined') {
        const fd = new FormData()
        for (const [k, v] of Object.entries(rawPayload)) {
          if (v != null && k !== '__proto__') fd.append(k, typeof v === 'string' ? v : JSON.stringify(v))
        }
        body = fd
      } else {
        if (!headers['Content-Type'] && !headers['content-type']) headers['Content-Type'] = 'application/json'
        body = JSON.stringify(rawPayload)
      }
    }
    return {
      url: api.url,
      init: { method, headers, ...(body !== undefined ? { body } : {}), ...(signal ? { signal } : {}) },
    }
  }

  async function sendTransport(url: string, init: RequestInit) {
    if (options.transport) return options.transport(url, init)
    const base = typeof window !== 'undefined' && window.location ? window.location.origin : 'http://localhost'
    const fullUrl = /^https?:\/\//i.test(url) ? url : new URL(url, base).toString()
    return fetch(fullUrl, init)
  }

  async function execute(
    api: ApiObject,
    data: PlainObject | undefined,
    isRetry: boolean,
    externalSignal?: AbortSignal,
  ): Promise<PlainObject> {
    const cfg = configFor(api)
    const requestId = `req-${++requestSeq}`
    const startedSeq = ++networkSeq
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined
    const timedOut = { value: false }
    const onExternalAbort = () => controller?.abort()
    if (externalSignal) {
      if (externalSignal.aborted) controller?.abort()
      else externalSignal.addEventListener('abort', onExternalAbort, { once: true })
    }
    const timer = controller && timeoutMs > 0
      ? setTimeout(() => {
          timedOut.value = true
          controller.abort()
        }, timeoutMs)
      : undefined

    const { url, init } = buildRequest(api, data, controller?.signal)
    let response: Response
    try {
      response = await sendTransport(url, init)
    } catch {
      if (timedOut.value) {
        return failureEnvelope(504, msgText('timeout', '请求超时，请稍后重试'), 'timeout', requestId)
      }
      return failureEnvelope(6001, msgText('network', '网络连接异常，请检查网络后重试'), 'network', requestId)
    } finally {
      if (timer) clearTimeout(timer)
      externalSignal?.removeEventListener('abort', onExternalAbort)
    }

    const httpStatus = response.status
    if (httpStatus === 401) {
      if (isRetry) {
        handleSessionExpiredOnce()
        return failureEnvelope(401, msgText('unauthorized', '登录状态已失效，请重新登录'), 'unauthorized', requestId, { httpStatus: 401 })
      }
      const refreshed = options.refreshSession ? await obtainRefresh(startedSeq) : false
      if (!refreshed) {
        handleSessionExpiredOnce()
        return failureEnvelope(401, msgText('unauthorized', '登录状态已失效，请重新登录'), 'unauthorized', requestId, { httpStatus: 401 })
      }
      if (isReplayableRead(api, cfg)) {
        return execute(api, data, true, externalSignal)
      }
      return failureEnvelope(401, msgText('unauthorizedReplay', '未授权执行该操作'), 'unauthorized', requestId, { httpStatus: 401 })
    }

    if (httpStatus === 403) {
      try {
        options.onForbidden?.({ url: api.url, requestId })
      } catch {
        /* ignore */
      }
      return failureEnvelope(403, msgText('forbidden', '无权访问该资源'), 'forbidden', requestId, { httpStatus: 403 })
    }

    const okHttp = (response as { ok?: boolean }).ok
    const is2xx = typeof okHttp === 'boolean' ? okHttp : httpStatus >= 200 && httpStatus < 300
    if (!is2xx) {
      return failureEnvelope(httpStatus, msgText('httpError', '请求失败（HTTP {status}）').replace('{status}', String(httpStatus)), 'http_error', requestId, { httpStatus })
    }

    // 2xx 证明当前会话可用，为下一轮失效恢复通知配额。
    sessionExpiredNotified = false

    if (httpStatus === 204) {
      const allowNoContent = evalFlag(cfg.allowNoContent, api, false)
      const isList = evalFlag(cfg.isList, api, false)
      if (allowNoContent && !isList) {
        return { status: 0, msg: '', data: {} }
      }
      return failureEnvelope(6002, msgText('emptyBody', '接口返回空响应'), 'empty_body', requestId, { httpStatus: 204 })
    }

    const contentType = String(response.headers?.get?.('content-type') || '').toLowerCase()
    if (contentType.includes('text/html')) {
      return failureEnvelope(6002, msgText('unexpectedHtml', '接口返回了非预期的页面内容'), 'unexpected_html', requestId, { httpStatus })
    }
    if (contentType && !contentType.includes('json') && !contentType.includes('text/plain')) {
      return failureEnvelope(6002, msgText('invalidContentType', '接口返回了非预期的数据格式'), 'invalid_envelope', requestId, { httpStatus })
    }

    let text: string
    try {
      text = await response.text()
    } catch {
      return failureEnvelope(6001, msgText('readFailed', '读取接口响应失败'), 'network', requestId, { httpStatus })
    }
    if (!text || !text.trim()) {
      return failureEnvelope(6002, msgText('emptyBody', '接口返回空响应'), 'empty_body', requestId, { httpStatus })
    }
    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      return failureEnvelope(6002, msgText('invalidJson', '接口响应格式错误'), 'invalid_json', requestId, { httpStatus })
    }
    if (!isPlainObject(body)) {
      return failureEnvelope(6004, msgText('invalidEnvelope', '接口响应协议格式不正确'), 'invalid_envelope', requestId, { httpStatus })
    }

    const useFlagRule = typeof cfg.successField === 'string' && cfg.successField.length > 0
    const requireCode = !useFlagRule || cfg.codeField !== undefined || cfg.successCode !== undefined
    const codeField = cfg.codeField || (cfg.format === 'code-msg-data' ? 'code' : 'status')
    const msgField = cfg.msgField || 'msg'
    const dataField = cfg.dataField || 'data'
    const successCode = cfg.format === 'code-msg-data' ? cfg.successCode : (cfg.successCode ?? 0)

    if (requireCode && !hasOwn(body, codeField)) {
      return failureEnvelope(6004, msgText('missingCode', '接口响应缺少业务状态码'), 'unmapped_code', requestId, { httpStatus })
    }
    const rawCode = body[codeField]
    if (requireCode && typeof rawCode !== 'number' && typeof rawCode !== 'string') {
      return failureEnvelope(6004, msgText('unsupportedCodeType', '接口业务状态码类型不受支持'), 'unmapped_code', requestId, { httpStatus })
    }
    const codeMatches = requireCode ? (typeof rawCode === typeof successCode && rawCode === successCode) : true
    let flagMatches = true
    if (useFlagRule) {
      const expected = cfg.successValue !== undefined ? cfg.successValue : true
      flagMatches = body[cfg.successField!] === expected
    }
    if (!codeMatches || !flagMatches) {
      const category: ProtocolErrorCategory = requireCode && !codeMatches
        ? (typeof rawCode !== typeof successCode ? 'unmapped_code' : 'business_error')
        : 'business_error'
      const msg = safeText(body[msgField] ?? (cfg.msgField === undefined ? body.message : undefined), category === 'unmapped_code' ? msgText('unmappedCodeFallback', '未识别的业务状态码') : msgText('businessErrorFallback', '请求处理失败'))
      const safeBusinessCode = rawCode !== undefined ? rawCode : (flagMatches ? 1 : 0)
      return failureEnvelope(failureStatus(safeBusinessCode), msg, category, requestId, {
        httpStatus,
        ...(rawCode !== undefined ? { businessCode: rawCode } : {}),
      })
    }

    const msg = typeof body[msgField] === 'string' ? String(body[msgField]) : (cfg.msgField === undefined && typeof body.message === 'string' ? body.message : '')
    const businessData = readPath(body, dataField)
    const isList = evalFlag(cfg.isList, api, false)
    if (isList) {
      if (!isPlainObject(businessData)) {
        return failureEnvelope(6005, msgText('invalidList', '列表数据格式不正确'), 'invalid_list', requestId, { httpStatus, businessCode: rawCode })
      }
      const items = readPath(businessData, cfg.itemsPath || 'items')
      const total = readPath(businessData, cfg.totalPath || 'total')
      if (!Array.isArray(items) || typeof total !== 'number' || !Number.isInteger(total) || total < 0) {
        return failureEnvelope(6005, msgText('invalidList', '列表数据格式不正确'), 'invalid_list', requestId, { httpStatus, businessCode: rawCode })
      }
      return {
        status: 0,
        msg,
        data: {
          ...businessData,
          items,
          total,
        },
      }
    }

    return {
      status: 0,
      msg,
      data: businessData === undefined ? {} : businessData,
    }
  }

  return async function protocolFetcher(
    api: ApiObject,
    data?: PlainObject,
    requestOptions?: { signal?: AbortSignal },
  ): Promise<PlainObject> {
    return execute(api, data, false, requestOptions?.signal)
  }
}
