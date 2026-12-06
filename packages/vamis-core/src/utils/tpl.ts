/** Tpl / Html：行数截断与原生 title。对齐 Amis Tpl.tsx `maxLine` / `showNativeTitle`。 */

import type { PlainObject } from '../types'
import { getPathValue } from './path-value'

/** Amis Tpl `wrapperComponent || (inline ? span : div)`。Vamis 白名单，避开 script / iframe。 */
const TPL_WRAPPER_TAGS = new Set([
  'div',
  'span',
  'p',
  'pre',
  'label',
  'code',
  'strong',
  'em',
  'small',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'article',
  'section',
])

/**
 * Amis `Plain.tsx`：`type: plain` 且没写 tpl/text/html 时，空值画 placeholder（默认 `-`）。
 * `type: tpl` 空着就是空，不要走这条。
 */
export function tplPlainPlaceholder(
  schema: PlainObject | null | undefined,
  value: unknown,
): string | undefined {
  if (String(schema?.type || '') !== 'plain') return undefined
  if (schema?.html != null || schema?.tpl != null || schema?.text != null) return undefined
  if (value !== undefined && value !== null && value !== '') return undefined
  return typeof schema?.placeholder === 'string' ? schema.placeholder : '-'
}

/**
 * Amis Plain `getPropValue`：`value` 或按 `name` 读数据域。
 * 不要走 `resolveValue(name)`——缺字段时它会把 `"a"` 当字面量留下。
 */
export function tplPlainValue(
  schema: PlainObject | null | undefined,
  data: PlainObject = {},
): unknown {
  if (schema?.value !== undefined && schema?.value !== null) return schema.value
  if (typeof schema?.name === 'string' && schema.name) return getPathValue(data, schema.name)
  return undefined
}

export function tplWrapperTag(schema: PlainObject | null | undefined): string {
  const raw = schema?.wrapperComponent
  if (typeof raw === 'string') {
    const name = raw.trim().toLowerCase()
    if (TPL_WRAPPER_TAGS.has(name)) return name
  }
  return schema?.inline === false ? 'div' : 'span'
}

const TPL_INLINE_TAGS = new Set(['span', 'label', 'code', 'strong', 'em', 'small'])

/** 包装层是否跟 Amis Tpl 一样走 inline。`wrapperComponent: p` 必须块级，否则挤成一行。 */
export function tplWrapperIsInline(schema: PlainObject | null | undefined): boolean {
  return TPL_INLINE_TAGS.has(tplWrapperTag(schema))
}

export function tplMaxLine(schema: PlainObject | null | undefined): number {
  const n = Number(schema?.maxLine)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
}

/** 去掉标签，给 `showNativeTitle` 当 DOM title。无 document 时用正则。 */
export function tplPlainText(html: string): string {
  const raw = String(html || '')
  if (!raw) return ''
  if (typeof document !== 'undefined') {
    const box = document.createElement('div')
    box.innerHTML = raw
    return (box.textContent || '').replace(/\s+/g, ' ').trim()
  }
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}
