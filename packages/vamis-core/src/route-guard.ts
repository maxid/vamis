import { toRaw } from 'vue'
import type { RendererEnv } from './types'

export type RouteBlocker = (targetLocation?: unknown) => void | string

interface RouteGuardState {
  blockers: Set<RouteBlocker>
  pending: Promise<boolean> | null
  bypassDepth: number
  asyncBypassDepth: number
}

const GUARD_STATE_KEY = Symbol.for('vamis.routeGuardState')
type StateCarrier = { [key: symbol]: RouteGuardState | undefined }

function carrierOf(env: RendererEnv): StateCarrier {
  // blockRouting 函数引用在 createDefaultEnv 多层展开 / shallowReactive 包装间保持同一引用，
  // 把状态挂在函数上可避免“Form 注册进第一个 env 闭包、App 查第二个 env”的错配。
  if (typeof env.blockRouting === 'function') {
    const fn = toRaw(env.blockRouting) || env.blockRouting
    return fn as unknown as StateCarrier
  }
  const raw = (toRaw(env) || env) as RendererEnv
  return raw as unknown as StateCarrier
}

function stateOf(env: RendererEnv): RouteGuardState {
  const carrier = carrierOf(env)
  let state = carrier[GUARD_STATE_KEY]
  if (!state) {
    state = { blockers: new Set(), pending: null, bypassDepth: 0, asyncBypassDepth: 0 }
    Object.defineProperty(carrier, GUARD_STATE_KEY, {
      value: state,
      enumerable: false,
      configurable: true,
    })
  }
  return state
}

export function registerEnvRouteBlocker(env: RendererEnv, fn: RouteBlocker): () => void {
  const state = stateOf(env)
  state.blockers.add(fn)
  return () => {
    state.blockers.delete(fn)
  }
}

export function routeBlockMessage(env: RendererEnv, targetLocation?: unknown): string | undefined {
  const state = stateOf(env)
  for (const fn of state.blockers) {
    try {
      const next = fn(targetLocation)
      if (typeof next === 'string' && next) return next
    } catch {
      /* 单个阻塞器异常不卡死其它守卫 */
    }
  }
  return undefined
}

export function hasRouteConfirmPending(env: RendererEnv): boolean {
  return stateOf(env).pending !== null
}

export function isRouteGuardBypassed(env: RendererEnv): boolean {
  const state = stateOf(env)
  return state.bypassDepth > 0 || state.asyncBypassDepth > 0
}

/**
 * 执行一段已获授权的路由写入（如强制登出、权限撤销），跳过草稿确认。
 * 同时覆盖紧跟的一个微任务批次：浏览器在 replaceState/pushState 后异步派发的 popstate/hashchange 也在窗口内。
 */
export function runWithRouteGuardBypass<T>(env: RendererEnv, fn: () => T): T {
  const state = stateOf(env)
  state.bypassDepth++
  try {
    return fn()
  } finally {
    state.bypassDepth--
    state.asyncBypassDepth++
    queueMicrotask(() => {
      state.asyncBypassDepth = Math.max(0, state.asyncBypassDepth - 1)
    })
  }
}

/**
 * 收集 `blockRouting` 阻塞项并在需要时弹一次确认。
 * 确认期间到达的后续导航请求直接拒绝（不叠第二个确认框），已提交页面保持不变。
 */
export async function confirmEnvRouteGuard(env: RendererEnv, targetLocation?: unknown): Promise<boolean> {
  const state = stateOf(env)
  if (state.bypassDepth > 0 || state.asyncBypassDepth > 0) return true
  if (state.pending) return false
  const msg = routeBlockMessage(env, targetLocation)
  if (!msg) return true
  const task = Promise.resolve()
    .then(() => toRaw(env).confirm(msg))
    .then((ok) => !!ok)
    .catch(() => false)
  state.pending = task
  try {
    return await task
  } finally {
    if (state.pending === task) state.pending = null
  }
}
