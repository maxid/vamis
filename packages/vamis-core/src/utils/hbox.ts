/** HBox 水平布局。对齐 Amis：默认 gap xs、列均分、width auto/custom、align / valign。 */

import type { FormHorizontal } from './form-horizontal'
import type { SchemaCollection, SchemaNode, SchemaObject } from '../types'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function toArray(node?: SchemaCollection | null): SchemaNode[] {
  if (node == null) return []
  return Array.isArray(node) ? node : [node]
}

const GAP_TOKENS = new Set(['xs', 'sm', 'base', 'none', 'md', 'lg'])
const H_ALIGNS = new Set(['left', 'right', 'between', 'center'])
const V_ALIGNS = new Set(['top', 'middle', 'bottom', 'between'])

export function hboxGapToken(schema: unknown): string {
  const gap = asRecord(schema).gap
  return typeof gap === 'string' && GAP_TOKENS.has(gap) ? gap : 'xs'
}

export function hboxHAlign(schema: unknown): string | undefined {
  const align = asRecord(schema).align
  return typeof align === 'string' && H_ALIGNS.has(align) ? align : undefined
}

export function hboxVAlign(schema: unknown): string | undefined {
  const valign = asRecord(schema).valign
  return typeof valign === 'string' && V_ALIGNS.has(valign) ? valign : undefined
}

export function hboxColumnVAlign(col: unknown): string | undefined {
  return hboxVAlign(col)
}

/** Amis HBox 列：`mode` 传给列内未写 mode 的表单项。 */
export function hboxColumnMode(col: unknown): string | undefined {
  const mode = asRecord(col).mode
  return typeof mode === 'string' && mode ? mode : undefined
}

/** Amis HBox 列：`horizontal` 覆盖列内表单项的 label / 控件分栏。 */
export function hboxColumnHorizontal(col: unknown): FormHorizontal | undefined {
  const horizontal = asRecord(col).horizontal
  return horizontal && typeof horizontal === 'object' && !Array.isArray(horizontal)
    ? (horizontal as FormHorizontal)
    : undefined
}

/** Amis HBox 根：`subFormMode` 作为全列默认。 */
export function hboxSubFormMode(schema: unknown): string | undefined {
  const mode = asRecord(schema).subFormMode
  return typeof mode === 'string' && mode ? mode : undefined
}

/** Amis HBox 根：`subFormHorizontal` 作为全列默认。 */
export function hboxSubFormHorizontal(schema: unknown): FormHorizontal | undefined {
  const horizontal = asRecord(schema).subFormHorizontal
  return horizontal && typeof horizontal === 'object' && !Array.isArray(horizontal)
    ? (horizontal as FormHorizontal)
    : undefined
}

export function hboxColumnStyle(col: unknown): Record<string, unknown> {
  const rec = asRecord(col)
  const style: Record<string, unknown> = {}
  if (rec.width != null && rec.width !== '') style.width = rec.width
  if (rec.height != null && rec.height !== '') style.height = rec.height
  if (rec.style && typeof rec.style === 'object' && !Array.isArray(rec.style)) {
    Object.assign(style, rec.style as Record<string, unknown>)
  }
  return style
}

export function hboxColumnWidthMode(col: unknown): 'auto' | 'custom' | undefined {
  const width = hboxColumnStyle(col).width
  if (width === 'auto') return 'auto'
  if (width != null && width !== '' && width !== 0 && width !== false) return 'custom'
  return undefined
}

export function hboxColumnLabel(col: unknown): string {
  if (!col || typeof col !== 'object' || Array.isArray(col)) return ''
  const label = (col as SchemaObject).label
  if (label == null || label === false) return ''
  return String(label)
}

export function hboxColumnBody(col: unknown): SchemaNode[] {
  if (col == null) return []
  if (typeof col !== 'object') return toArray(col as SchemaCollection)
  const rec = col as SchemaObject
  if (rec.body != null) return toArray(rec.body)
  if (typeof rec.type === 'string' && rec.type !== 'hbox-column') return [rec]
  if (rec.name != null || rec.label != null || rec.popOver) return [{ type: 'field', ...rec }]
  return []
}
