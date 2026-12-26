import type { TranslateFn } from '@maxid-open/vamis-core'

export type ApiDialogTabKey = 'interface' | 'http' | 'messages'

export const API_DIALOG_TABS: ReadonlyArray<{ value: ApiDialogTabKey; label: string }> = [
  { value: 'interface', label: '接口设置' },
  { value: 'http', label: 'HTTP配置' },
  { value: 'messages', label: '提示信息' },
]

export const API_METHOD_OPTIONS = [
  { label: 'GET', value: 'get' },
  { label: 'POST', value: 'post' },
  { label: 'PUT', value: 'put' },
  { label: 'PATCH', value: 'patch' },
  { label: 'DELETE', value: 'delete' },
] as const

export function localizeApiDialogTabs(translate: TranslateFn): Array<{ value: ApiDialogTabKey; label: string }> {
  const keys: Record<ApiDialogTabKey, string> = {
    interface: 'Editor.api.tabInterface',
    http: 'Editor.api.tabHttp',
    messages: 'Editor.api.tabMessages',
  }
  return API_DIALOG_TABS.map((tab) => ({ value: tab.value, label: translate(keys[tab.value]) }))
}

export const DATA_TYPE_OPTIONS = [
  { label: 'JSON', value: 'json' },
  { label: 'FormData', value: 'form-data' },
  { label: 'Form', value: 'form' },
] as const

export const INTERFACE_TAB_FIELDS = [
  { name: 'method', label: '发送方式', type: 'button-group-select' },
  { name: 'url', label: '接口地址', type: 'input-text', required: true },
  { name: 'sendOn', label: '发送条件', type: 'input-text' },
  { name: 'dataType', label: '数据格式', type: 'button-group-select' },
  { name: 'silent', label: '静默请求', type: 'switch' },
  { name: 'cache', label: '是否设置缓存', type: 'switch' },
  { name: 'responseType', label: '文件下载', type: 'switch' },
  { name: 'replaceData', label: '数据替换', type: 'switch' },
] as const

export const HTTP_TAB_FIELDS = [
  { name: 'headers', label: '请求头', type: 'key-value' },
  { name: 'data', label: '发送数据', type: 'key-value' },
  { name: 'requestAdaptor', label: '发送适配器', type: 'adaptor' },
  { name: 'responseData', label: '返回数据', type: 'key-value' },
  { name: 'adaptor', label: '返回适配器', type: 'adaptor' },
  { name: 'query', label: '查询参数', type: 'key-value' },
] as const

export const MESSAGES_TAB_FIELDS = [
  { name: 'messages.success', label: '请求成功', type: 'input-text' },
  { name: 'messages.failed', label: '请求失败', type: 'input-text' },
] as const

export const DATA_SEND_HELP =
  '开启后发送数据切换为白名单模式，配置啥发送啥，如 {"a": "${a}", "b": 2}。如需在默认数据基础上定制，请添加 Key 为 &、Value 为 $$ 的首行；当值为 __undefined 时表示删除对应字段（可结合 {"&": "$$"} 实现黑名单效果）。'

export const DATA_RECEIVE_HELP =
  '对返回结果中的 data 做额外数据映射；如需保留其余返回字段，可配置 Key 为 &、Value 为 $$。'

export const ADAPTOR_TRUSTED_TIP =
  '安全提示：适配器字符串代码仅在 env.trusted === true（受信任模式）下执行，非受信任环境会自动跳过。'

export const DEFAULT_REQUEST_ADAPTOR_CODE = [
  '// 参数: api, context',
  '// 必须将修改好的 api 对象 return 出去。',
  'return api;',
].join('\n')

export const DEFAULT_RESPONSE_ADAPTOR_CODE = [
  '// 参数: payload, response, api, context',
  '// 返回处理后的响应数据。',
  'return payload;',
].join('\n')

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function deepCloneValue<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => deepCloneValue(item)) as T
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(value)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue
      out[key] = deepCloneValue(value[key])
    }
    return out as T
  }
  return value
}

export function cacheSwitchPipeIn(value: unknown): boolean {
  return !!value
}

export function cacheSwitchPipeOut(value: boolean): number | undefined {
  return value ? 3000 : undefined
}

export function responseTypePipeIn(value: unknown): boolean {
  return value === 'blob'
}

export function responseTypePipeOut(value: boolean): 'blob' | undefined {
  return value ? 'blob' : undefined
}

export function mappingSwitchPipeIn(value: unknown): boolean {
  return !!value
}

export function mappingSwitchPipeOut(value: boolean): Record<string, string> | null {
  return value ? { '&': '$$' } : null
}

export function headersSwitchPipeOut(value: boolean): Record<string, string> | null {
  return value ? { '': '' } : null
}

export function dataTypeMime(dataType: unknown): string {
  if (dataType === 'json') return 'application/json'
  if (dataType === 'form-data') return 'multipart/form-data'
  if (dataType === 'form') return 'application/x-www-form-urlencoded'
  return ''
}

export function dataTypeDescription(dataType: unknown, translate?: TranslateFn): string {
  const mime = dataTypeMime(dataType)
  if (translate) return translate('Editor.api.dataTypeDesc', { mime })
  return `发送体格式为：${mime}，当发送内容中存在文件时会自动使用 form-data 格式。`
}

export function parseApiShorthand(value: string): Record<string, unknown> {
  const trimmed = value.trim()
  const match = /^(get|post|put|patch|delete|jsonp|js):/i.exec(trimmed)
  if (match) {
    return { method: match[1].toLowerCase(), url: trimmed.slice(match[0].length).trim() }
  }
  return { method: 'get', url: trimmed }
}

export function migrateLegacyQs(api: Record<string, unknown>): Record<string, unknown> {
  if (isPlainObject(api.qs)) {
    const query = isPlainObject(api.query) ? api.query : {}
    api.query = { ...api.qs, ...query }
  }
  delete api.qs
  return api
}

export function normalizeApiObjectBase(value: unknown): Record<string, unknown> {
  const base =
    typeof value === 'string'
      ? parseApiShorthand(value)
      : isPlainObject(value)
        ? deepCloneValue(value)
        : {}
  return migrateLegacyQs(base)
}

export function formatKvInputValue(value: unknown): string {
  if (value === undefined) return ''
  if (typeof value === 'string') return value
  if (value === null) return 'null'
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value)
    } catch {
      return String(value)
    }
  }
  return String(value)
}

export interface ApiKvRow {
  id?: string
  key: string
  value: string
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export function kvRowsFromObject(source: unknown): ApiKvRow[] {
  if (!isPlainObject(source)) return []
  const rows: ApiKvRow[] = []
  for (const [key, value] of Object.entries(source)) {
    if (key === '$$id' || FORBIDDEN_KEYS.has(key)) continue
    rows.push({ key, value: formatKvInputValue(value) })
  }
  return rows
}

export function parseKvJsonValue(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}

export function kvRowsToObject(
  rows: Array<{ key: string; value: unknown }>,
  options: { parseValue?: boolean } = {},
): Record<string, unknown> {
  const parseValue = options.parseValue !== false
  const result: Record<string, unknown> = {}
  for (const row of rows || []) {
    const key = String(row?.key ?? '').trim()
    if (!key || key === '$$id' || FORBIDDEN_KEYS.has(key)) continue
    const value = parseValue ? parseKvJsonValue(row.value) : row.value
    Object.defineProperty(result, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    })
  }
  return result
}

export function parseJsonObjectText(
  text: string,
  translate?: TranslateFn,
):
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; error: string } {
  const trimmed = String(text ?? '').trim()
  if (!trimmed) return { ok: true, value: {} }
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return { ok: false, error: translate ? translate('Editor.api.jsonInvalid') : 'JSON 格式错误' }
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, error: translate ? translate('Editor.api.jsonNotObject') : 'JSON 格式错误（需为对象）' }
  }
  return { ok: true, value: parsed }
}

const API_ERROR_ZH: Record<string, string> = {
  'Editor.api.urlRequired': '接口地址不能为空（必填）',
  'Editor.api.cacheInvalid': '缓存有效时间需为不小于 0 的数字（单位 ms）',
  'Editor.api.jsonInvalid': 'JSON 格式错误',
  'Editor.api.jsonNotObject': 'JSON 格式错误（需为对象）',
}

export function deepMergeApi(
  base: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const out = isPlainObject(base) ? deepCloneValue(base) : {}
  for (const key of Object.keys(patch || {})) {
    if (FORBIDDEN_KEYS.has(key)) continue
    const value = patch[key]
    if (value === undefined || value === null) {
      delete out[key]
      continue
    }
    if (
      isPlainObject(out[key]) &&
      isPlainObject(value) &&
      key !== 'headers' &&
      key !== 'data' &&
      key !== 'responseData' &&
      key !== 'query'
    ) {
      out[key] = deepMergeApi(out[key] as Record<string, unknown>, value)
    } else {
      out[key] = deepCloneValue(value)
    }
  }
  return out
}

export type KvGroupKey = 'headers' | 'data' | 'responseData' | 'query'
export type AdaptorKey = 'requestAdaptor' | 'adaptor'

export interface ApiKvGroupDraft {
  enabled: boolean
  touched: boolean
  mode: 'kv' | 'json'
  rows: ApiKvRow[]
  jsonText: string
}

export interface ApiAdaptorDraft {
  enabled: boolean
  touched: boolean
  code: string
}

export interface ApiDialogDraft {
  method: string
  url: string
  sendOn: string
  dataType: string
  silent: boolean
  cacheEnabled: boolean
  cacheMs: number | string
  responseBlob: boolean
  replaceData: boolean
  headers: ApiKvGroupDraft
  data: ApiKvGroupDraft
  responseData: ApiKvGroupDraft
  query: ApiKvGroupDraft
  requestAdaptor: ApiAdaptorDraft
  adaptor: ApiAdaptorDraft
  messagesSuccess: string
  messagesFailed: string
}

function makeKvDraft(value: unknown): ApiKvGroupDraft {
  return {
    enabled: mappingSwitchPipeIn(value),
    touched: false,
    mode: 'kv',
    rows: kvRowsFromObject(value),
    jsonText: isPlainObject(value) ? JSON.stringify(value, null, 2) : '',
  }
}

function kvDefaultRows(key: KvGroupKey): ApiKvRow[] {
  if (key === 'data' || key === 'responseData') return [{ key: '&', value: '$$' }]
  return [{ key: '', value: '' }]
}

export function toggleKvGroupDraft(group: ApiKvGroupDraft, key: KvGroupKey, on: boolean): void {
  group.enabled = on
  group.touched = true
  if (on && group.mode === 'kv' && group.rows.length === 0) {
    group.rows = kvDefaultRows(key)
  }
}

export function toggleAdaptorDraft(draft: ApiDialogDraft, key: AdaptorKey, on: boolean): void {
  const group = draft[key]
  group.enabled = on
  group.touched = true
  if (on && !group.code.trim()) {
    group.code = key === 'requestAdaptor' ? DEFAULT_REQUEST_ADAPTOR_CODE : DEFAULT_RESPONSE_ADAPTOR_CODE
  }
}

export function createApiDialogDraft(source: unknown): ApiDialogDraft {
  const base = normalizeApiObjectBase(source)
  const messages = isPlainObject(base.messages) ? base.messages : {}
  const kv = (value: unknown): ApiKvGroupDraft => makeKvDraft(value)
  return {
    method: typeof base.method === 'string' && base.method ? base.method.toLowerCase() : 'get',
    url: base.url == null ? '' : String(base.url),
    sendOn: typeof base.sendOn === 'string' ? base.sendOn : base.sendOn == null ? '' : String(base.sendOn),
    dataType: typeof base.dataType === 'string' ? base.dataType : '',
    silent: base.silent === true,
    cacheEnabled: cacheSwitchPipeIn(base.cache),
    cacheMs:
      typeof base.cache === 'number' && Number.isFinite(base.cache) ? base.cache : (cacheSwitchPipeOut(true) as number),
    responseBlob: responseTypePipeIn(base.responseType),
    replaceData: base.replaceData === true,
    headers: kv(base.headers),
    data: kv(base.data),
    responseData: kv(base.responseData),
    query: kv(base.query),
    requestAdaptor: {
      enabled: !!base.requestAdaptor,
      touched: false,
      code: typeof base.requestAdaptor === 'string' ? base.requestAdaptor : '',
    },
    adaptor: {
      enabled: !!base.adaptor,
      touched: false,
      code: typeof base.adaptor === 'string' ? base.adaptor : '',
    },
    messagesSuccess: typeof messages.success === 'string' ? messages.success : '',
    messagesFailed: typeof messages.failed === 'string' ? messages.failed : '',
  }
}

export type BuildApiDialogResult =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; errors: Record<string, string> }

export function buildApiErrorKeys(draft: ApiDialogDraft): Record<string, string> {
  const keys: Record<string, string> = {}
  if (!draft.url.trim()) keys.url = 'Editor.api.urlRequired'
  if (draft.cacheEnabled) {
    const raw = typeof draft.cacheMs === 'string' ? draft.cacheMs.trim() : draft.cacheMs
    const num = typeof raw === 'number' ? raw : Number(raw)
    if (raw === '' || !Number.isFinite(num) || num < 0) keys.cache = 'Editor.api.cacheInvalid'
  }
  const kvKeys: KvGroupKey[] = ['headers', 'data', 'responseData', 'query']
  for (const key of kvKeys) {
    const group = draft[key]
    if (group.enabled && group.mode === 'json') {
      const trimmed = group.jsonText.trim()
      if (!trimmed) continue
      try {
        const parsed = JSON.parse(trimmed)
        if (!isPlainObject(parsed)) keys[key] = 'Editor.api.jsonNotObject'
      } catch {
        keys[key] = 'Editor.api.jsonInvalid'
      }
    }
  }
  return keys
}

export function buildConfirmedApi(
  original: unknown,
  draft: ApiDialogDraft,
  translate?: TranslateFn,
): BuildApiDialogResult {
  const errorKeys = buildApiErrorKeys(draft)
  const errors: Record<string, string> = {}
  for (const [field, key] of Object.entries(errorKeys)) {
    errors[field] = translate ? translate(key) : API_ERROR_ZH[key]
  }

  const url = draft.url.trim()
  let cacheNumber = 3000
  if (draft.cacheEnabled) {
    const raw = typeof draft.cacheMs === 'string' ? draft.cacheMs.trim() : draft.cacheMs
    cacheNumber = typeof raw === 'number' ? raw : Number(raw)
  }

  const kvKeys: KvGroupKey[] = ['headers', 'data', 'responseData', 'query']
  const parsedJsonGroups: Partial<Record<KvGroupKey, Record<string, unknown>>> = {}
  for (const key of kvKeys) {
    const group = draft[key]
    if (group.enabled && group.mode === 'json' && !errorKeys[key]) {
      const parsed = parseJsonObjectText(group.jsonText, translate)
      if (parsed.ok) parsedJsonGroups[key] = parsed.value
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  const base = normalizeApiObjectBase(original)
  const patch: Record<string, unknown> = {
    url,
    method: String(draft.method || 'get').toLowerCase(),
    sendOn: draft.sendOn.trim() ? draft.sendOn : undefined,
    dataType: draft.dataType.trim() ? draft.dataType : undefined,
    silent: draft.silent ? true : undefined,
    cache: draft.cacheEnabled ? cacheNumber : undefined,
    responseType: responseTypePipeOut(draft.responseBlob),
    replaceData: draft.replaceData ? true : undefined,
  }

  for (const key of kvKeys) {
    const group = draft[key]
    if (!group.enabled) {
      patch[key] = undefined
    } else if (group.mode === 'json') {
      patch[key] = parsedJsonGroups[key] || {}
    } else if (group.touched || !isPlainObject(base[key])) {
      patch[key] = kvRowsToObject(group.rows, { parseValue: key !== 'query' })
    }
  }

  for (const key of ['requestAdaptor', 'adaptor'] as AdaptorKey[]) {
    const group = draft[key]
    if (!group.enabled) {
      patch[key] = undefined
    } else if (group.touched || base[key] === undefined) {
      patch[key] = group.code.trim() ? group.code : undefined
    }
  }

  const result = deepMergeApi(base, patch)

  const nextMessages: Record<string, unknown> = isPlainObject(base.messages)
    ? deepCloneValue(base.messages)
    : {}
  if (draft.messagesSuccess.trim()) nextMessages.success = draft.messagesSuccess
  else delete nextMessages.success
  if (draft.messagesFailed.trim()) nextMessages.failed = draft.messagesFailed
  else delete nextMessages.failed
  if (Object.keys(nextMessages).length > 0) result.messages = nextMessages
  else delete result.messages

  delete result.qs
  return { ok: true, value: result }
}
