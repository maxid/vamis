/**
 * Amis 6.13.0 `Custom` 生命周期钩子。
 *
 * - 函数值由 JS 宿主直接传入，原样调用；
 * - 字符串函数体与 Amis 参数名一致，但只在 `env.trusted === true` 时编译，
 *   避免 JSON/YAML schema 隐式执行任意 JS；
 * - 语法错误返回 `invalid` 供调用方写入诊断，不抛出到渲染树。
 */

import type { PlainObject } from '../types'

export type CustomHookKind = 'onMount' | 'onUpdate' | 'onUnmount'

export type CustomHookProps = Record<string, any>

export type CustomOnChange = (
  value: unknown,
  name?: string,
  submit?: boolean,
  changeReason?: unknown,
) => void

export type CustomOnMount = (
  dom: HTMLElement,
  value: unknown,
  onChange: CustomOnChange,
  props: CustomHookProps,
) => void

export type CustomOnUpdate = (
  dom: HTMLElement,
  data: PlainObject,
  prevData: PlainObject,
  props: CustomHookProps,
) => void

export type CustomOnUnmount = (props: CustomHookProps) => void

export type CustomHook = CustomOnMount | CustomOnUpdate | CustomOnUnmount

export type CustomHookSkipReason = 'untrusted' | 'invalid'

export interface ResolvedCustomHook<T extends CustomHook = CustomHook> {
  fn: T | null
  skipped?: CustomHookSkipReason
}

const HOOK_ARGUMENTS: Record<CustomHookKind, readonly string[]> = {
  onMount: ['dom', 'value', 'onChange', 'props'],
  onUpdate: ['dom', 'data', 'prevData', 'props'],
  onUnmount: ['props'],
}

export function customHookArguments(kind: CustomHookKind): readonly string[] {
  return HOOK_ARGUMENTS[kind]
}

export function resolveCustomHook<T extends CustomHook = CustomHook>(
  kind: CustomHookKind,
  raw: unknown,
  trusted = false,
): ResolvedCustomHook<T> {
  if (typeof raw === 'function') return { fn: raw as T }
  if (typeof raw !== 'string' || !raw.trim()) return { fn: null }
  if (!trusted) return { fn: null, skipped: 'untrusted' }
  try {
    return { fn: new Function(...HOOK_ARGUMENTS[kind], raw) as T }
  } catch {
    return { fn: null, skipped: 'invalid' }
  }
}

/**
 * 对齐 Amis `Custom.tsx` 的真实表达式：
 * `wrapperComponent || inline ? 'span' : 'div'`（`||` 先于三元运算）。
 * 因此 `wrapperComponent` 在 Amis 6.13.0 里只影响 span/div，不会作为 React 组件渲染。
 */
export function customWrapperTag(
  schema?: PlainObject | null,
): 'span' | 'div' {
  return schema && (schema.wrapperComponent || schema.inline) ? 'span' : 'div'
}

/**
 * `onUpdate` 的 prevData 快照：支持循环引用的结构化克隆。
 * Date / Map / Set / 数组 / plain object 深拷贝；函数、DOM 等按引用保留。
 */
export function cloneCustomData<T>(value: T, seen = new Map<object, unknown>()): T {
  if (value == null || typeof value !== 'object') return value
  const object = value as object
  const existing = seen.get(object)
  if (existing) return existing as T
  if (value instanceof Date) return new Date(value.getTime()) as T
  if (value instanceof RegExp) return new RegExp(value.source, value.flags) as T
  if (Array.isArray(value)) {
    const out: unknown[] = []
    seen.set(object, out)
    for (const item of value) out.push(cloneCustomData(item, seen))
    return out as T
  }
  if (value instanceof Map) {
    const out = new Map<unknown, unknown>()
    seen.set(object, out)
    for (const [key, item] of value) {
      out.set(cloneCustomData(key, seen), cloneCustomData(item, seen))
    }
    return out as T
  }
  if (value instanceof Set) {
    const out = new Set<unknown>()
    seen.set(object, out)
    for (const item of value) out.add(cloneCustomData(item, seen))
    return out as T
  }
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return value
  const out: PlainObject = {}
  seen.set(object, out)
  for (const [key, item] of Object.entries(value as PlainObject)) {
    out[key] = cloneCustomData(item, seen)
  }
  return out as T
}
