import {
  createDefaultEnv,
  isPlainObject,
  normalizePayload,
  type ApiObject,
  type OperationHandler,
  type PlainObject,
  type RendererEnv,
} from '@maxid-open/vamis-core'

export interface GhBackendTransport {
  request(api: ApiObject, data: PlainObject, signal?: AbortSignal): Promise<unknown>
}

export interface RecordedTransportCall {
  url: string
  data: PlainObject
}

export function createGhMockTransport(
  routes: Record<string, unknown>,
  fallback?: unknown,
): { transport: GhBackendTransport; calls: RecordedTransportCall[] } {
  const calls: RecordedTransportCall[] = []
  return {
    calls,
    transport: {
      async request(api, data) {
        const url = String(api.url || '')
        calls.push({ url, data: JSON.parse(JSON.stringify(data || {})) as PlainObject })
        const raw = Object.prototype.hasOwnProperty.call(routes, url) ? routes[url] : fallback
        return JSON.parse(JSON.stringify(raw ?? { code: '0', result: null })) as unknown
      },
    },
  }
}

/** 消费方后端信封 { code: '0'|'业务码', message, result } → Vamis 标准 Payload（M3.2 推荐在 fetcher 出口归一）。 */
export function toVamisStandardPayload(raw: unknown): { status: number; msg?: string; data?: unknown } {
  if (isPlainObject(raw) && Object.prototype.hasOwnProperty.call(raw, 'code')) {
    const code = String(raw.code)
    const message = typeof raw.message === 'string' ? raw.message : undefined
    if (code === '0' || code === 'OK') {
      const result = raw.result
      if (isPlainObject(result) && Array.isArray(result.records)) {
        const items = result.records
        const data: PlainObject = {
          items: JSON.parse(JSON.stringify(items)) as unknown[],
          total: typeof result.totalCount === 'number' ? result.totalCount : items.length,
        }
        if (typeof result.pageNum === 'number') data.page = result.pageNum
        if (typeof result.pageSize === 'number') data.pageSize = result.pageSize
        return { status: 0, msg: message, data }
      }
      return { status: 0, msg: message, data: JSON.parse(JSON.stringify(result ?? {})) as unknown }
    }
    return { status: -1, msg: message || `业务失败(${code})`, data: null }
  }
  const normalized = normalizePayload(raw)
  return { status: normalized.status, msg: normalized.msg, data: normalized.data }
}

export interface CreateGhHostEnvOptions {
  transport: GhBackendTransport
  operations?: Record<string, OperationHandler>
  actionHandlers?: Record<string, (input: PlainObject) => unknown | Promise<unknown>>
  translate?: RendererEnv['translate']
}

export function createGhHostEnv(options: CreateGhHostEnvOptions): RendererEnv {
  const fetcher: RendererEnv['fetcher'] = async (api, data = {}, fetcherOpts) => {
    const raw = await options.transport.request(api, data || {}, fetcherOpts?.signal)
    return toVamisStandardPayload(raw)
  }
  return createDefaultEnv({
    fetcher,
    operations: { ...(options.operations || {}) },
    actionHandlers: { ...(options.actionHandlers || {}) },
    ...(options.translate ? { translate: options.translate } : {}),
  })
}
