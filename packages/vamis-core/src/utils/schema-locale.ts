import type { PlainObject } from '../types'

export const DEFAULT_REPLACE_TEXT_IGNORE_KEYS = [
  'type',
  'name',
  'mode',
  'target',
  'reload',
  'persistData',
]

function isPlainObject(value: unknown): value is PlainObject {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function mapSchema(value: unknown, visit: (object: PlainObject) => PlainObject, seen = new WeakMap<object, unknown>()): unknown {
  if (Array.isArray(value)) {
    if (seen.has(value)) return seen.get(value)
    const output: unknown[] = []
    seen.set(value, output)
    for (const item of value) output.push(mapSchema(item, visit, seen))
    return output
  }
  if (!isPlainObject(value)) return value
  if (seen.has(value)) return seen.get(value)
  const output: PlainObject = {}
  seen.set(value, output)
  for (const [key, child] of Object.entries(value)) output[key] = mapSchema(child, visit, seen)
  return visit(output)
}

export function applySchemaLocale<T>(schema: T, locale?: string): T {
  return applySchemaEnv(schema, locale, false)
}

/** 对齐 Amis `envOverwrite.ts`：移动端按视口宽 `<=768px` 判定（不是 env.mobileUI）。 */
export function schemaEnvIsMobile(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(max-width: 768px)').matches === true
}

/**
 * 对齐 Amis `envOverwrite(schema, locale, device)`：整棵 Schema 树深度优先覆盖。
 * 同一节点 `locale` 覆盖优先于 `mobile`（Amis 是 if / else if）；覆盖键合并后删除（除外层替换）。
 */
export function applySchemaEnv<T>(schema: T, locale?: string, mobile = false): T {
  if ((!locale && !mobile) || !schema || typeof schema !== 'object') return schema
  return mapSchema(schema, (object) => {
    if (locale) {
      const overrides = object[locale]
      if (isPlainObject(overrides)) {
        const merged = { ...object, ...overrides }
        delete merged[locale]
        return merged
      }
    }
    if (mobile && isPlainObject(object.mobile)) {
      const merged = { ...object, ...object.mobile }
      delete merged.mobile
      return merged
    }
    return object
  }) as T
}

export type ReplaceTextIgnoreKeys =
  | string[]
  | ((key: string, value: unknown, object: PlainObject) => boolean)

export function replaceSchemaText<T>(
  schema: T,
  replacements?: Record<string, unknown>,
  replaceTextIgnoreKeys: ReplaceTextIgnoreKeys = DEFAULT_REPLACE_TEXT_IGNORE_KEYS,
): T {
  if (!replacements || !schema || typeof schema !== 'object') return schema
  const replacementMap = replacements
  const replaceKeys = Object.keys(replacementMap).filter((key) => key.length > 0).sort((a, b) => b.length - a.length)
  if (!replaceKeys.length) return schema
  const ignored = new Set(Array.isArray(replaceTextIgnoreKeys)
    ? [...DEFAULT_REPLACE_TEXT_IGNORE_KEYS, ...replaceTextIgnoreKeys]
    : DEFAULT_REPLACE_TEXT_IGNORE_KEYS)
  const shouldIgnore = typeof replaceTextIgnoreKeys === 'function'
    ? replaceTextIgnoreKeys
    : (key: string) => ignored.has(key)

  function map(value: unknown, seen = new WeakMap<object, unknown>()): unknown {
    if (Array.isArray(value)) {
      if (seen.has(value)) return seen.get(value)
      const output: unknown[] = []
      seen.set(value, output)
      for (const item of value) output.push(map(item, seen))
      return output
    }
    if (!isPlainObject(value)) return value
    if (seen.has(value)) return seen.get(value)
    const output: PlainObject = {}
    seen.set(value, output)
    for (const [key, child] of Object.entries(value)) {
      if (typeof child === 'string' && !shouldIgnore(key, child, value)) {
        let next = child
        for (const replaceKey of replaceKeys) {
          if (!next.includes(replaceKey)) continue
          next = next.replaceAll(replaceKey, String(replacementMap[replaceKey] ?? ''))
          break
        }
        output[key] = next
      } else {
        output[key] = map(child, seen)
      }
    }
    return output
  }

  return map(schema) as T
}
