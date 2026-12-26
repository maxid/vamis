/** 缓存与请求身份分区（Pro §4.5 / `ACL-01`）：分区键只含非敏感标识，身份切换先失效再通知清理。 */

import { toRaw } from 'vue'
import type { PlainObject, RendererEnv } from '../types'

export interface CacheScopeState {
  instanceId: string
  userId?: string
  tenantId?: string
  permissionRevision?: string
  epoch: number
  controllers: Set<AbortController>
  listeners: Set<(reason: string) => void>
  purges: Set<() => void>
}

const STATE_KEY = Symbol.for('vamis.cacheScopeState')
type StateCarrier = { [key: symbol]: CacheScopeState | undefined }

let instanceSeed = 0

function normalizeId(value: unknown): string | undefined {
  if (value == null || value === '') return undefined
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  return undefined
}

function carrierOf(target: RendererEnv | PlainObject): StateCarrier {
  const obj = target as PlainObject
  if (obj && obj.cacheScope && typeof obj.cacheScope === 'object' && !Array.isArray(obj.cacheScope)) {
    return toRaw(obj.cacheScope) as StateCarrier
  }
  return toRaw(target as PlainObject) as StateCarrier
}

export function getCacheScopeState(target: RendererEnv | PlainObject): CacheScopeState {
  const carrier = carrierOf(target)
  let state = carrier[STATE_KEY]
  if (!state) {
    // 初始只读取白名单非敏感标识；即使对象上挂了 token/Authorization 也绝不读入分区状态。
    state = {
      instanceId: `app-scope-${++instanceSeed}`,
      userId: normalizeId((carrier as unknown as PlainObject).userId),
      tenantId: normalizeId((carrier as unknown as PlainObject).tenantId),
      permissionRevision: normalizeId((carrier as unknown as PlainObject).permissionRevision),
      epoch: 0,
      controllers: new Set(),
      listeners: new Set(),
      purges: new Set(),
    }
    Object.defineProperty(carrier, STATE_KEY, { value: state, enumerable: false, configurable: true })
  }
  return state
}

export function getCachePartitionKey(env: RendererEnv): string {
  const state = getCacheScopeState(env)
  return `${state.instanceId}|u:${state.userId ?? '-'}|t:${state.tenantId ?? '-'}|p:${state.permissionRevision ?? '-'}`
}

export function getCacheScopeEpoch(target: RendererEnv | PlainObject): number {
  return getCacheScopeState(target).epoch
}

/** 更新身份分区（只取 userId/tenantId/permissionRevision），随后立即执行缓存/在途请求失效。 */
export function setEnvCacheIdentity(
  target: RendererEnv | PlainObject,
  identity: {
    userId?: string | number | null
    tenantId?: string | number | null
    permissionRevision?: string | number | null
  },
): void {
  const state = getCacheScopeState(target)
  if (Object.prototype.hasOwnProperty.call(identity, 'userId')) state.userId = normalizeId(identity.userId)
  if (Object.prototype.hasOwnProperty.call(identity, 'tenantId')) state.tenantId = normalizeId(identity.tenantId)
  if (Object.prototype.hasOwnProperty.call(identity, 'permissionRevision')) {
    state.permissionRevision = normalizeId(identity.permissionRevision)
  }
  invalidateEnvCache(target, { reason: 'identity' })
}

/**
 * 登出/切租户/切用户/撤权统一入口：先递增代次使在途结果作废并中止可取消请求、清空数字缓存，
 * 再通知订阅方清空 Schema、远端菜单与页面实例/草稿。
 */
export function invalidateEnvCache(
  target: RendererEnv | PlainObject,
  options: { reason?: string } = {},
): void {
  const state = getCacheScopeState(target)
  state.epoch += 1
  const controllers = [...state.controllers]
  state.controllers.clear()
  for (const ctrl of controllers) {
    try {
      ctrl.abort()
    } catch {
      /* ignore */
    }
  }
  for (const purge of state.purges) {
    try {
      purge()
    } catch {
      /* ignore */
    }
  }
  const reason = options.reason || 'invalidate'
  for (const listener of [...state.listeners]) {
    try {
      listener(reason)
    } catch {
      /* 单个订阅方异常不阻塞其它清理 */
    }
  }
}

export function registerInFlightController(
  target: RendererEnv | PlainObject,
  controller: AbortController,
): () => void {
  const state = getCacheScopeState(target)
  state.controllers.add(controller)
  return () => {
    state.controllers.delete(controller)
  }
}

export function registerCachePurgeForState(state: CacheScopeState, purge: () => void): void {
  state.purges.add(purge)
}

export function onEnvCacheInvalidate(
  target: RendererEnv | PlainObject,
  listener: (reason: string) => void,
): () => void {
  const state = getCacheScopeState(target)
  state.listeners.add(listener)
  return () => {
    state.listeners.delete(listener)
  }
}
