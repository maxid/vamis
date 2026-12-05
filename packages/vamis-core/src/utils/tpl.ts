/** Tpl / Html：行数截断与原生 title。对齐 Amis Tpl.tsx `maxLine` / `showNativeTitle`。 */

import type { PlainObject } from '../types'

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
