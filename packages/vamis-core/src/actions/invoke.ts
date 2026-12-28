import type { PlainObject, RendererEnv } from '../types'
import type { ActionErrorInfo } from './error-info'

/** 传给宿主命名处理函数的上下文：公开数据域副本（剔除 __ 内部键）与渲染器 env。 */
export interface ActionHandlerRunContext {
  env: RendererEnv
  data: PlainObject
  signal?: AbortSignal
}

/**
 * 宿主命名处理函数：在 JS/TS 侧预先注册函数引用，Schema 只写名字字符串。
 * 只做 Map / 对象查表调用，绝不编译或执行字符串代码。
 */
export type ActionHandlerFn = (
  input: PlainObject,
  ctx: ActionHandlerRunContext,
) => unknown | Promise<unknown>

/** §11.6 定稿 invoke 输出信封。 */
export interface InvokeActionOutput {
  ok: boolean
  value: unknown
  msg: string
  errorInfo?: ActionErrorInfo
}

const globalActionHandlers = new Map<string, ActionHandlerFn>()

/** 注册全局命名动作处理函数（跨实例共享复用；同名覆盖）。 */
export function registerActionHandler(name: string, fn: ActionHandlerFn): void {
  if (!name || typeof name !== 'string' || typeof fn !== 'function') return
  globalActionHandlers.set(name, fn)
}

/** 注销全局命名动作处理函数。 */
export function unregisterActionHandler(name: string): void {
  if (!name || typeof name !== 'string') return
  globalActionHandlers.delete(name)
}

/** 只查实例级 env.actionHandlers（支持 Record 或 Map），不回落全局注册表。 */
export function resolveLocalActionHandler(env: RendererEnv | undefined, name: string): ActionHandlerFn | undefined {
  if (!name || typeof name !== 'string') return undefined
  const local = env?.actionHandlers
  if (!local) return undefined
  if (local instanceof Map) {
    const hit = local.get(name)
    return typeof hit === 'function' ? hit : undefined
  }
  if (typeof local === 'object' && Object.prototype.hasOwnProperty.call(local, name)) {
    const hit = (local as Record<string, ActionHandlerFn>)[name]
    if (typeof hit === 'function') return hit
  }
  return undefined
}

/**
 * 按名字解析动作处理函数：实例级 env.actionHandlers（支持 Record 或 Map）优先，其次全局注册表。
 * 找不到返回 undefined，调用方按失败结局处理。
 */
export function resolveActionHandler(env: RendererEnv | undefined, name: string): ActionHandlerFn | undefined {
  return resolveLocalActionHandler(env, name) ?? globalActionHandlers.get(name)
}
