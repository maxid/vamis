/** Service。对齐 Amis：schemaApi 的 data 当作子 schema 渲染；dataProvider 对齐 Service.tsx。 */

import type { ApiObject, PlainObject, SchemaApi, SchemaNode, SchemaObject } from '../types'
import { normalizeApi } from './api'
import { dataMapping } from './data-mapping'

export const SERVICE_PROVIDER_EVENTS = ['inited', 'onApiFetched', 'onSchemaApiFetched', 'onWsFetched'] as const
export type ServiceProviderEvent = (typeof SERVICE_PROVIDER_EVENTS)[number]
export type ServiceDataProviderSetData = (data: PlainObject) => void
export type ServiceDataProviderFn = (
  data: PlainObject,
  setData: ServiceDataProviderSetData,
  env: unknown,
) => unknown | Promise<unknown>
export type ServiceDataProviderCollection = Partial<Record<ServiceProviderEvent, ServiceDataProviderFn>>

export interface ServiceWsApi extends ApiObject {
  responseKey?: string
  [key: string]: any
}

const AsyncFunction = Object.getPrototypeOf(async function provider() {}).constructor as new (
  ...args: string[]
) => ServiceDataProviderFn

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function isServiceProviderEvent(event: string): event is ServiceProviderEvent {
  return (SERVICE_PROVIDER_EVENTS as readonly string[]).includes(event)
}

function compileServiceDataProvider(body: string): ServiceDataProviderFn | null {
  try {
    return new AsyncFunction('data', 'setData', 'env', body)
  } catch {
    return null
  }
}

/** 对齐 Amis `normalizeProvider`。字符串函数体只在 trusted 编译。 */
export function normalizeServiceDataProvider(
  provider: unknown,
  event: ServiceProviderEvent,
  trusted: boolean,
): ServiceDataProviderCollection | null {
  if (!isServiceProviderEvent(event)) return null
  if (typeof provider === 'function') return { [event]: provider as ServiceDataProviderFn }
  if (typeof provider === 'string') {
    if (!trusted || !provider.trim()) return null
    const fn = compileServiceDataProvider(provider)
    return fn ? { [event]: fn } : null
  }
  return null
}

/** 对齐 Amis `initDataProviders`：函数 / 字符串默认挂 inited；对象按事件表。 */
export function initServiceDataProviders(provider: unknown, trusted: boolean): ServiceDataProviderCollection {
  if (!provider) return {}
  if (isPlainObject(provider)) {
    const collection: ServiceDataProviderCollection = {}
    for (const event of Object.keys(provider)) {
      if (!isServiceProviderEvent(event)) continue
      const normalized = normalizeServiceDataProvider(provider[event], event, trusted)
      if (normalized) Object.assign(collection, normalized)
    }
    return collection
  }
  return normalizeServiceDataProvider(provider, 'inited', trusted) || {}
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function toNodes(node: unknown): SchemaNode[] {
  if (node == null || node === false || node === '') return []
  return Array.isArray(node) ? (node as SchemaNode[]) : [node as SchemaNode]
}

/** schemaApi 返回的 data：有 type 就整棵渲染；否则取 body / controls（表单项）。 */
export function serviceRemoteSchema(data: unknown): SchemaNode[] {
  if (data == null || data === false) return []
  if (Array.isArray(data)) return data as SchemaNode[]
  if (typeof data !== 'object') return []
  const rec = asRecord(data)
  if (typeof rec.type === 'string' && rec.type) return [rec as SchemaObject]
  if (rec.body != null) return toNodes(rec.body)
  if (rec.controls != null) return toNodes(rec.controls)
  return []
}

/** 合并 query 到 URL：同名参数按映射值覆盖，避免 `url?name=${name}` 再拼一份 data.name。 */
function mergeQueryParams(url: string, query: PlainObject): string {
  const entries = Object.entries(query).filter(
    ([, value]) => value !== undefined && value !== null && typeof value !== 'object',
  )
  if (!entries.length) return url
  const hashIndex = url.indexOf('#')
  const hash = hashIndex >= 0 ? url.slice(hashIndex) : ''
  const beforeHash = hashIndex >= 0 ? url.slice(0, hashIndex) : url
  const queryIndex = beforeHash.indexOf('?')
  const base = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash
  const existing =
    queryIndex >= 0
      ? beforeHash
          .slice(queryIndex + 1)
          .split('&')
          .filter(Boolean)
      : []
  const replaced = new Set(entries.map(([key]) => key))
  const kept = existing.filter((part) => {
    const rawKey = part.split('=')[0] || ''
    let key = rawKey
    try {
      key = decodeURIComponent(rawKey.replace(/\+/g, ' '))
    } catch {
      /* keep raw key */
    }
    return !replaced.has(key)
  })
  const added = entries.map(
    ([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
  )
  const next = [...kept, ...added].join('&')
  return `${base}${next ? `?${next}` : ''}${hash}`
}

/**
 * 对齐 Amis Service `buildApi(ws, store.data)`：ws 为字符串或 `{ url, data, responseKey, ... }`。
 * url 走模板，`data` 映射后放进 `body`（建连后发送）并按 Amis 规则并入 query。
 */
export function normalizeServiceWsApi(ws: unknown, data: PlainObject = {}): ServiceWsApi | null {
  if (typeof ws === 'string') {
    if (!ws.trim()) return null
  } else if (!ws || typeof ws !== 'object' || Array.isArray(ws)) {
    return null
  }
  const api = normalizeApi(ws as SchemaApi, data, 'get') as ServiceWsApi
  const rec = typeof ws === 'object' && ws ? (ws as Record<string, unknown>) : undefined
  if (api.query && typeof api.query === 'object' && !Array.isArray(api.query)) {
    const mapped = dataMapping(api.query, data, api.convertKeyToPath)
    if (mapped && typeof mapped === 'object' && !Array.isArray(mapped)) {
      api.query = mapped as PlainObject
    }
  }
  if (rec && rec.data != null) {
    const mapped = dataMapping(rec.data, data, api.convertKeyToPath)
    api.data = mapped
    api.body = mapped
  } else if (
    api.method === 'post' ||
    api.method === 'put' ||
    api.method === 'patch'
  ) {
    if (api.body == null) api.body = data
    if (api.data == null) api.data = data
  }
  if (api.method === 'get' || api.method === 'jsonp' || api.method === 'js') {
    const query: PlainObject = {
      ...(api.query && typeof api.query === 'object' ? api.query : {}),
      ...(api.data && typeof api.data === 'object' && !Array.isArray(api.data)
        ? (api.data as PlainObject)
        : {}),
    }
    if (Object.keys(query).length) {
      if (api.attachDataToQuery !== false) api.url = mergeQueryParams(api.url, query)
      api.query = query
    }
    delete api.data
  }
  return api
}
