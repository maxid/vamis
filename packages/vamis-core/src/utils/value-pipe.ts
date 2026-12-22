/**
 * Amis wrapControl 的值适配层：`pipeIn` / `pipeOut`。
 *
 * Amis 语义（6.13.0 `wrapControl.tsx`）：
 * - `pipeIn(value, store, data)`：控件**读**值前把 FormStore 里的存储值转成控件的工作值
 *   （`getValue()` 每次读都转换，不写回 store）。
 * - `pipeOut(value, oldValue, data)`：控件**写**值时把工作值转回存储值
 *   （`handleChange` 与 `setPristineValue` 都走它；`oldValue` 是转换前的存储值）。
 *
 * Vamis：函数直接用；字符串先查 `registerValuePipe` 注册表（宿主显式注册的命名适配器，
 * 不受 untrusted schema 限制），查不到再在 `env.trusted` 下按函数体编译（参数同 Amis）。
 */

import type { PlainObject, SchemaObject } from '../types'

export type ValuePipeInFn = (value: unknown, store: unknown, data: PlainObject) => unknown
export type ValuePipeOutFn = (value: unknown, oldValue: unknown, data: PlainObject) => unknown
export type ValuePipeKind = 'pipeIn' | 'pipeOut'
export type ValuePipeFn = ValuePipeInFn | ValuePipeOutFn

const valuePipes = new Map<string, ValuePipeFn>()
const compiledPipes = new Map<string, ValuePipeFn>()

/** 注册命名值适配器：schema 的 `pipeIn` / `pipeOut` 写这个名字即可复用，无须 trusted。 */
export function registerValuePipe(name: string, fn: ValuePipeFn): void {
  if (!name || typeof fn !== 'function') return
  valuePipes.set(name, fn)
}

/** 取回已注册的命名值适配器（未注册返回 undefined）。 */
export function getRegisteredValuePipe(name: string): ValuePipeFn | undefined {
  return valuePipes.get(name)
}

/** 测试 / 插件热重载清理注册表；不传 name 清空。 */
export function clearValuePipes(name?: string): void {
  if (name == null) {
    valuePipes.clear()
    compiledPipes.clear()
    return
  }
  valuePipes.delete(name)
}

function pipeArgNames(kind: ValuePipeKind): string[] {
  return kind === 'pipeIn' ? ['value', 'store', 'data'] : ['value', 'oldValue', 'data']
}

/**
 * 解析 `schema.pipeIn` / `schema.pipeOut`：
 * - function → 直接使用；
 * - string → 先按注册名查表；否则仅 `trusted` 时编译成函数体（参数 `value, store, data` /
 *   `value, oldValue, data`，与 Amis `str2function` 一致的 body 形式）；
 * - 其它 / 解析失败 → null（调用方原样返回）。
 */
export function resolveValuePipe(
  raw: unknown,
  kind: ValuePipeKind,
  trusted = false,
): ValuePipeFn | null {
  if (typeof raw === 'function') return raw as ValuePipeFn
  if (typeof raw !== 'string') return null
  const source = raw.trim()
  if (!source) return null
  const named = valuePipes.get(raw) || valuePipes.get(source)
  if (named) return named
  if (!trusted) return null
  const key = `${kind}|${source}`
  const cached = compiledPipes.get(key)
  if (cached) return cached
  try {
    const fn = new Function(...pipeArgNames(kind), source) as ValuePipeFn
    compiledPipes.set(key, fn)
    return fn
  } catch {
    return null
  }
}

export interface ValuePipeContext {
  store?: unknown
  data?: PlainObject
  trusted?: boolean
}

/** 读侧适配：`pipeIn(value, store, data)`。无 pipeIn / 未启用时原样返回。 */
export function applyPipeIn(
  schema: SchemaObject | null | undefined,
  value: unknown,
  ctx: ValuePipeContext = {},
): unknown {
  if (!schema) return value
  const fn = resolveValuePipe(schema.pipeIn, 'pipeIn', ctx.trusted === true)
  if (!fn) return value
  return (fn as ValuePipeInFn).call(ctx, value, ctx.store, ctx.data || {})
}

/** 写侧适配：`pipeOut(value, oldValue, data)`。无 pipeOut / 未启用时原样返回。 */
export function applyPipeOut(
  schema: SchemaObject | null | undefined,
  value: unknown,
  oldValue: unknown,
  ctx: ValuePipeContext = {},
): unknown {
  if (!schema) return value
  const fn = resolveValuePipe(schema.pipeOut, 'pipeOut', ctx.trusted === true)
  if (!fn) return value
  return (fn as ValuePipeOutFn).call(ctx, value, oldValue, ctx.data || {})
}
