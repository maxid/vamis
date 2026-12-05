/** Service。对齐 Amis：schemaApi 的 data 当作子 schema 渲染；dataProvider 对齐 Service.tsx。 */

import type { PlainObject, SchemaNode, SchemaObject } from '../types'

export const SERVICE_PROVIDER_EVENTS = ['inited', 'onApiFetched', 'onSchemaApiFetched', 'onWsFetched'] as const
export type ServiceProviderEvent = (typeof SERVICE_PROVIDER_EVENTS)[number]
export type ServiceDataProviderSetData = (data: PlainObject) => void
export type ServiceDataProviderFn = (
  data: PlainObject,
  setData: ServiceDataProviderSetData,
  env: unknown,
) => unknown | Promise<unknown>
export type ServiceDataProviderCollection = Partial<Record<ServiceProviderEvent, ServiceDataProviderFn>>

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
