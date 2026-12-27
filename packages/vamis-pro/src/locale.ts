import type { SchemaObject } from '@maxid-open/vamis-core'
import { fail } from './presets/shared'
import { proLocaleEnUS } from './locales/en-US'
import { proLocaleZhCN } from './locales/zh-CN'

/** 展示文案：宿主字面量，或词包 key。运行时由 core 按当前 locale 匹配。 */
export type ProDisplayText = string

export const proLocalePack = {
  'zh-CN': proLocaleZhCN,
  'en-US': proLocaleEnUS,
}

function localeKey(fallbackKey: string): string {
  return fallbackKey.startsWith('Pro.') ? fallbackKey : `Pro.${fallbackKey}`
}

export function isDisplayText(value: unknown): value is ProDisplayText {
  return typeof value === 'string'
}

export function optionalDisplay(value: unknown, path: string): ProDisplayText | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'string') fail(path)
  return value
}

export function hasDisplay(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

export function putDisplay(
  node: SchemaObject,
  field: string,
  raw: unknown,
  fallbackKey?: string,
): SchemaObject {
  if (raw === undefined) {
    if (!fallbackKey) fail(field)
    node[field] = localeKey(fallbackKey)
    return node
  }
  if (typeof raw !== 'string') fail(field)
  node[field] = raw
  return node
}

export function displayNode(base: SchemaObject, field: string, raw: unknown, fallbackKey?: string): SchemaObject {
  return putDisplay(base, field, raw, fallbackKey)
}
