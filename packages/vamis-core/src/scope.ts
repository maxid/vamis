import { effectScope, shallowReactive, watch } from 'vue'
import { resolveValue } from './expr'
import type { PlainObject } from './types'

export type ChangeReason = 'init' | 'input' | 'api' | 'formula' | 'hide' | 'action'

export interface ScopeTrackOptions {
  /** 静默窗口，默认 100ms，对齐 D9「同一接口去抖 100ms」。 */
  wait?: number
  /** 连续变更时最多等待多久必须刷新一次；0 关闭，默认 10000ms。 */
  maxWait?: number
  /** 首个变更立即触发，默认 false。 */
  leading?: boolean
  /** 静默窗口结束后触发，默认 true。 */
  trailing?: boolean
}

export type ScopeTrackExpression = string | readonly string[]

export type ScopeTrackCallback<T = any> = (value: T, previousValue: T | undefined) => void

export interface Scope {
  readonly parent?: Scope
  readonly data: PlainObject
  get(path: string): unknown
  set(path: string, value: unknown, reason?: ChangeReason): void
  merge(values: PlainObject, mode?: 'merge' | 'override', reason?: ChangeReason): void
  superData(): PlainObject
  resolved(): PlainObject
  /**
   * D9：追踪表达式 / 数据链路径的结果，只有结果真正变化才按静默窗口去抖调用回调。
   * 返回幂等 disposer；调用 `dispose()` 会取消本域全部追踪与已排队回调。
   */
  track<T = any>(
    expression: ScopeTrackExpression,
    callback: ScopeTrackCallback<T>,
    options?: ScopeTrackOptions,
  ): () => void
  /** 销毁本层 Scope：取消全部 track 订阅与待执行回调，之后 track 返回空 disposer。 */
  dispose(): void
}

/** 按路径取值。先认字面 key（`a.b` 本身就是字段名），再按 `.` / `[n]` 逐级走。 */
export function getByPath(obj: unknown, path: string): unknown {
  if (!path) return obj
  if (obj != null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, path)) {
    return (obj as PlainObject)[path]
  }
  const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean)
  let cur: unknown = obj
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object') return undefined
    cur = (cur as PlainObject)[part]
  }
  return cur
}

function setByPath(obj: PlainObject, path: string, value: unknown): void {
  const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean)
  if (!parts.length) return
  const top = parts[0]
  if (parts.length === 1) {
    obj[top] = value
    return
  }
  const next = { ...(typeof obj[top] === 'object' && obj[top] ? (obj[top] as PlainObject) : {}) }
  let cursor: PlainObject = next
  for (let i = 1; i < parts.length - 1; i++) {
    const key = parts[i]
    const child = cursor[key]
    cursor[key] = { ...(typeof child === 'object' && child ? (child as PlainObject) : {}) }
    cursor = cursor[key] as PlainObject
  }
  cursor[parts[parts.length - 1]] = value
  obj[top] = next
}

/** 按路径写值，返回新对象：沿途每一层都浅拷贝，原对象不动（行记录、快照都靠这个保持不可变）。 */
export function setByPathCopy(obj: PlainObject, path: string, value: unknown): PlainObject {
  const next = { ...obj }
  setByPath(next, path, value)
  return next
}

export function parseSearch(search?: string): PlainObject {
  const raw =
    search ??
    (typeof window !== 'undefined' && typeof window.location?.search === 'string'
      ? window.location.search
      : '')
  const q = raw.startsWith('?') ? raw.slice(1) : raw
  if (!q) return {}
  const params = new URLSearchParams(q)
  const out: PlainObject = {}
  for (const [key, value] of params.entries()) out[key] = value
  return out
}

export function publicScopeData(data: PlainObject): PlainObject {
  const out: PlainObject = {}
  for (const [key, value] of Object.entries(data)) {
    if (!key.startsWith('__')) out[key] = value
  }
  return out
}

/** 追踪值比较键：区分类型、稳定排序对象 key，并保留循环引用引用关系。 */
function trackValueKey(value: unknown, seen = new Map<object, number>()): string {
  if (value === null) return 'null'
  const type = typeof value
  if (type === 'undefined') return 'undefined'
  if (type === 'number') {
    if (Number.isNaN(value)) return 'number:NaN'
    if (Object.is(value, -0)) return 'number:-0'
    return `number:${String(value)}`
  }
  if (type === 'string') return `string:${JSON.stringify(value)}`
  if (type === 'boolean') return `boolean:${String(value)}`
  if (type === 'bigint') return `bigint:${String(value)}`
  if (type === 'symbol') return `symbol:${String(value)}`
  if (type === 'function') return `function:${String(value)}`
  const object = value as Record<string, unknown>
  const seenAt = seen.get(object)
  if (seenAt !== undefined) return `ref:${seenAt}`
  seen.set(object, seen.size)
  if (Array.isArray(value)) {
    return `array:[${value.map((item) => trackValueKey(item, seen)).join(',')}]`
  }
  if (value instanceof Date) return `date:${value.getTime()}`
  if (value instanceof Map) {
    const entries = [...value.entries()]
      .map(([key, item]) => `${trackValueKey(key, seen)}=>${trackValueKey(item, seen)}`)
      .sort()
    return `map:[${entries.join(',')}]`
  }
  if (value instanceof Set) {
    const entries = [...value.values()].map((item) => trackValueKey(item, seen)).sort()
    return `set:[${entries.join(',')}]`
  }
  let keys: string[]
  try {
    keys = Object.keys(object).sort()
  } catch {
    return `object:${String(object)}`
  }
  return `object:{${keys
    .map((key) => `${JSON.stringify(key)}:${trackValueKey(object[key], seen)}`)
    .join(',')}}`
}

type ScopeTrackScheduler = {
  schedule(): void
  cancel(): void
}

/** Scope.track 的同步去抖调度（保留 leading / trailing / maxWait，不引入额外响应式层）。 */
function createScopeTrackScheduler(
  emit: () => void,
  options: ScopeTrackOptions,
): ScopeTrackScheduler {
  const wait = Math.max(0, options.wait ?? 100)
  const maxWait = Math.max(0, options.maxWait ?? 10000)
  const leading = options.leading ?? false
  const trailing = options.trailing ?? true
  let timer: ReturnType<typeof setTimeout> | undefined
  let maxTimer: ReturnType<typeof setTimeout> | undefined
  let active = false
  let calls = 0

  function reset() {
    if (timer !== undefined) clearTimeout(timer)
    if (maxTimer !== undefined) clearTimeout(maxTimer)
    timer = undefined
    maxTimer = undefined
    active = false
    calls = 0
  }

  function fireTrailing() {
    if (!active) return
    const shouldCall = trailing && (!leading || calls > 1)
    reset()
    if (shouldCall) emit()
  }

  return {
    schedule() {
      if (wait <= 0) {
        if (leading || trailing) emit()
        return
      }
      const leadNow = leading && !active
      if (!active) {
        calls = 0
        if (maxWait > 0) maxTimer = setTimeout(fireTrailing, maxWait)
      }
      active = true
      calls += 1
      if (timer !== undefined) clearTimeout(timer)
      if (trailing) timer = setTimeout(fireTrailing, wait)
      else timer = setTimeout(reset, wait)
      if (leadNow) emit()
    },
    cancel: reset,
  }
}

function normalizedTrackExpressions(expression: ScopeTrackExpression): string[] {
  const list = typeof expression === 'string' ? [expression] : [...expression]
  return list
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item !== '' && item !== 'none')
}

function evaluateTrackExpressions(
  scope: Scope,
  expressions: string[],
  multiple: boolean,
): unknown {
  const data = scope.resolved()
  const values = expressions.map((expression) => (
    expression.includes('$') ? resolveValue(expression, data) : getByPath(data, expression)
  ))
  return multiple ? values : values[0]
}

export function createScope(
  init: PlainObject = {},
  parent?: Scope,
  options: { isolate?: boolean } = {},
): Scope {
  const own = shallowReactive<PlainObject>({ ...init })
  let prev: PlainObject = {}
  let changeReason: ChangeReason = 'init'
  const parentRef = options.isolate ? undefined : parent
  const trackStops = new Set<() => void>()
  let disposed = false

  const scope: Scope = {
    get parent() {
      return parentRef
    },
    get data() {
      return own
    },
    get(path: string) {
      const local = getByPath(own, path)
      if (local !== undefined) return local
      return parentRef?.get(path)
    },
    set(path: string, value: unknown, reason: ChangeReason = 'action') {
      prev = { ...own }
      changeReason = reason
      setByPath(own, path, value)
    },
    merge(values: PlainObject, mode: 'merge' | 'override' = 'merge', reason: ChangeReason = 'action') {
      prev = { ...own }
      changeReason = reason
      if (mode === 'override') {
        for (const key of Object.keys(own)) delete own[key]
      }
      if (values && typeof values === 'object' && !Array.isArray(values)) {
        Object.assign(own, values)
      }
    },
    superData() {
      return parentRef?.resolved() ?? {}
    },
    resolved() {
      const superData = parentRef?.resolved() ?? {}
      return {
        ...superData,
        ...own,
        __super: superData,
        __prev: prev,
        __changeReason: { type: changeReason },
      }
    },
    track(expression, callback, trackOptions = {}) {
      if (disposed || typeof callback !== 'function') return () => {}
      const rawList = typeof expression === 'string' ? [expression] : [...expression]
      const expressions = normalizedTrackExpressions(expression)
      if (!expressions.length) return () => {}
      const leading = trackOptions.leading ?? false
      const trailing = trackOptions.trailing ?? true
      if (!leading && !trailing) return () => {}
      const multiple = rawList.length > 1
      const evaluate = () => evaluateTrackExpressions(scope, expressions, multiple)
      let latestValue = evaluate()
      let lastValue = latestValue
      let lastKey = trackValueKey(latestValue)
      let stopped = false
      const emit = () => {
        if (stopped || disposed) return
        const value = latestValue
        const key = trackValueKey(value)
        if (key === lastKey) return
        const previousValue = lastValue
        lastValue = value
        lastKey = key
        callback(value as any, previousValue as any)
      }
      const scheduler = createScopeTrackScheduler(emit, trackOptions)
      const watchScope = effectScope(true)
      let stopWatch = () => {}
      watchScope.run(() => {
        stopWatch = watch(
          evaluate,
          (value) => {
            if (stopped || disposed) return
            latestValue = value
            if (trackValueKey(value) === lastKey) return
            scheduler.schedule()
          },
          { flush: 'sync' },
        )
      })
      const stop = () => {
        if (stopped) return
        stopped = true
        scheduler.cancel()
        stopWatch()
        watchScope.stop()
        trackStops.delete(stop)
      }
      trackStops.add(stop)
      return stop
    },
    dispose() {
      if (disposed) return
      disposed = true
      for (const stop of [...trackStops]) stop()
      trackStops.clear()
    },
  }
  return scope
}
