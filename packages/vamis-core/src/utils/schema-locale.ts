import type { TranslateFn } from '../locale'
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

/** 只翻译展示字段；`data` 等业务容器不递归。只有带 `.` 的词包 key 才查翻译，业务字面量保持原样。 */
export const SCHEMA_TEXT_KEYS = [
  'label',
  'title',
  'subTitle',
  'description',
  'placeholder',
  'tpl',
  'html',
  'body',
  'brandName',
  'option',
  'confirmText',
  'confirmTitle',
  'cancelText',
  'tooltip',
  'remark',
  'empty',
  'noResultsText',
  'searchPlaceholder',
  'notice',
  'content',
  'text',
  'msg',
  'message',
] as const

const SCHEMA_TEXT_KEY_SET = new Set<string>(SCHEMA_TEXT_KEYS)

export const SCHEMA_TEXT_SKIP_KEYS = [
  'data',
  'defaultData',
  'payload',
  'arguments',
  'extraData',
  'responseData',
  'resetValue',
  'scaffold',
] as const

const SCHEMA_TEXT_SKIP_SET = new Set<string>(SCHEMA_TEXT_SKIP_KEYS)

/** 词包 key 带命名空间点号；无点号的业务字面量即使撞上短词包 key 也不翻译。 */
export function isLocaleLookupKey(text: string): boolean {
  return text.includes('.')
}

export function translateSchemaText<T>(schema: T, translate?: TranslateFn): T {
  if (!translate || schema == null || typeof schema !== 'object') return schema
  const tr = translate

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
      if (SCHEMA_TEXT_SKIP_SET.has(key)) {
        output[key] = child
        continue
      }
      if (typeof child === 'string' && SCHEMA_TEXT_KEY_SET.has(key)) {
        output[key] = isLocaleLookupKey(child) ? tr(child) : child
      } else {
        output[key] = map(child, seen)
      }
    }
    return output
  }

  return map(schema) as T
}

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
