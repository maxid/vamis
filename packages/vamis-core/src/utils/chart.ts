import type { PlainObject } from '../types'
import { resolveValue } from '../formula'

/** Amis Chart `recoverFunctionType` 扫描的 ECharts 函数型配置键。 */
export const CHART_FUNCTION_KEYS = [
  'interval',
  'formatter',
  'color',
  'min',
  'max',
  'labelFormatter',
  'valueFormatter',
  'pageFormatter',
  'optionToContent',
  'contentToOption',
  'animationDelay',
  'animationDurationUpdate',
  'animationDelayUpdate',
  'animationDuration',
  'position',
  'sort',
  'renderItem',
] as const

function isPlainObject(value: unknown): value is PlainObject {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/** Chart 配置是 schema 的一部分，dataFilter / 函数恢复都不能回写作者 schema。 */
export function cloneChartConfig<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => cloneChartConfig(item)) as unknown as T
  if (!isPlainObject(value)) return value
  const out: PlainObject = {}
  for (const key of Object.keys(value)) out[key] = cloneChartConfig(value[key])
  return out as T
}

function collectObjects(value: unknown, out: PlainObject[], seen: WeakSet<object>): void {
  if (!value || typeof value !== 'object') return
  if (seen.has(value)) return
  seen.add(value)
  if (Array.isArray(value)) {
    for (const item of value) collectObjects(item, out, seen)
    return
  }
  out.push(value as PlainObject)
  for (const item of Object.values(value as PlainObject)) collectObjects(item, out, seen)
}

const chartFunctionCache = new Map<string, unknown>()

/** 对齐 Amis `Chart.recoverFunctionType`：把 JSON 里 `function (...) {...}` 字符串还原成函数。 */
export function chartRecoverFunctionType(config: unknown): void {
  if (!config || typeof config !== 'object') return
  const holders: PlainObject[] = []
  collectObjects(config, holders, new WeakSet<object>())
  for (const key of CHART_FUNCTION_KEYS) {
    for (const holder of holders) {
      const code = holder[key]
      if (typeof code !== 'string' || !code.trim().startsWith('function')) continue
      try {
        if (!chartFunctionCache.has(code)) {
          chartFunctionCache.set(code, new Function(`return (${code})`)())
        }
        holder[key] = chartFunctionCache.get(code)
      } catch (error) {
        console.warn(code, error)
      }
    }
  }
}

/**
 * 对齐 Amis Chart `dataMapping(config, data, ignoreFunction)`：
 * 解析 `${...}` / `$var` 映射，但跳过 function 值 / `function ...` 字符串（留给 recoverFunctionType）。
 */
export function chartDataMapping(value: unknown, data: PlainObject = {}): unknown {
  if (Array.isArray(value)) return value.map((item) => chartDataMapping(item, data))
  if (typeof value === 'string') {
    if (value.startsWith('function')) return value
    if (value === '$$') return data
    if (!value.includes('$')) return value
    const resolved = resolveValue(value, data)
    // Amis resolveMapping：纯变量未命中时 fallback 为 ''（如 override 掉 xAxis 后轴回落默认类目）。
    return resolved === undefined ? '' : resolved
  }
  if (!isPlainObject(value)) return value
  const out: PlainObject = {}
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'function' || (typeof item === 'string' && item.startsWith('function'))) {
      out[key] = item
    } else if (item === '$$') {
      out[key] = data
    } else if (typeof item === 'string') {
      if (item.includes('$')) {
        const resolved = resolveValue(item, data)
        out[key] = resolved === undefined ? '' : resolved
      } else {
        out[key] = item
      }
    } else if (Array.isArray(item) || isPlainObject(item)) {
      out[key] = chartDataMapping(item, data)
    } else {
      out[key] = item
    }
  }
  return out
}

/** Amis `config` 支持对象或字符串（字符串按 JS 字面量求值）。字符串里会引用 `echarts`。 */
export function parseChartConfig(config: unknown, echarts?: unknown): unknown {
  if (typeof config !== 'string') return config
  return new Function('echarts', `return ${config}`)(echarts)
}

/**
 * Amis Chart `onDataFilter` / `dataFilter`：函数体签名 `function(config, echarts, data)`，
 * 返回 falsy 时沿用原 config，抛错只 console.warn 不打断图表。
 */
export function chartApplyDataFilter(
  config: unknown,
  echarts: unknown,
  data: PlainObject,
  dataFilter: unknown,
): unknown {
  let filter = dataFilter
  if (typeof filter === 'string') {
    if (!filter.trim()) return config
    try {
      filter = new Function('config', 'echarts', 'data', filter)
    } catch (error) {
      console.warn(error)
      return config
    }
  }
  if (typeof filter !== 'function') return config
  try {
    return (filter as (config: unknown, echarts: unknown, data: PlainObject) => unknown)(config, echarts, data) || config
  } catch (error) {
    console.warn(error)
    return config
  }
}

export interface PrepareChartOptionOptions {
  echarts?: unknown
  dataFilter?: unknown
  disableDataMapping?: boolean
}

/** Amis `renderChart` 的纯函数部分：config 字符串 → dataFilter → dataMapping → 函数恢复。 */
export function prepareChartOption(
  rawConfig: unknown,
  data: PlainObject = {},
  options: PrepareChartOptionOptions = {},
): unknown {
  let config = cloneChartConfig(parseChartConfig(rawConfig, options.echarts))
  if (options.dataFilter != null) {
    config = chartApplyDataFilter(config, options.echarts, data, options.dataFilter)
  }
  if (!options.disableDataMapping) {
    config = chartDataMapping(config, data)
  }
  if (config && typeof config === 'object') chartRecoverFunctionType(config)
  return config
}
