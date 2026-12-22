/** Panel。对齐 Amis heading / body / footer / actions / affixFooter。 */

import { resolveClassName } from '../style'
import type { PlainObject, SchemaCollection, SchemaNode, SchemaObject } from '../types'

const PANEL_THEME_RE = /(?:^|\s)(Panel--(?:default|primary|info|success|warning|danger))(?:\s|$)/

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function toNodes(node: unknown): SchemaNode[] {
  if (node == null || node === false || node === '') return []
  return Array.isArray(node) ? (node as SchemaNode[]) : [node as SchemaNode]
}

export function panelHeader(schema: unknown): SchemaCollection | undefined {
  const header = asRecord(schema).header
  if (!header) return undefined
  return header as SchemaCollection
}

export function panelTitle(schema: unknown): unknown {
  if (panelHeader(schema) != null) return undefined
  const title = asRecord(schema).title
  if (!title) return undefined
  return title
}

export function panelShowHeading(schema: unknown): boolean {
  return panelHeader(schema) != null || panelTitle(schema) != null
}

export function panelShowBody(schema: unknown): boolean {
  const body = asRecord(schema).body
  return body != null && body !== false && body !== ''
}

export function panelBody(schema: unknown): SchemaNode[] {
  return toNodes(asRecord(schema).body)
}

export function panelFooter(schema: unknown): SchemaNode[] {
  return toNodes(asRecord(schema).footer)
}

/** Amis `footer && footerDoms.push(...)`：空数组也算写了 footer，空串 / false / null 不算。 */
export function panelFooterPresent(schema: unknown): boolean {
  return Boolean(asRecord(schema).footer)
}

export function panelActions(schema: unknown): SchemaObject[] {
  const raw = asRecord(schema).actions
  if (!Array.isArray(raw)) return []
  const out: SchemaObject[] = []
  for (const item of raw) {
    if (item == null || item === false) continue
    if (typeof item === 'string' || typeof item === 'number') {
      out.push({ type: 'button', label: String(item) })
      continue
    }
    if (typeof item !== 'object' || Array.isArray(item)) continue
    const rec = item as SchemaObject
    out.push(rec.type ? rec : { ...rec, type: 'button' })
  }
  return out
}

export function panelAffixFooter(schema: unknown): boolean {
  // Amis Panel.tsx `affixFooter ? 'Panel-fixedBottom' : ''`，按 truthy 判定（类型仍是 boolean | 'always'）。
  return Boolean(asRecord(schema).affixFooter)
}

export function panelCollapsible(schema: unknown): boolean {
  return asRecord(schema).collapsible === true
}

function pickPanelTheme(className: unknown, data: PlainObject = {}): string {
  const matched = resolveClassName(className, data).match(PANEL_THEME_RE)
  return matched?.[1] ?? ''
}

/** Amis `cx('Panel', className || 'Panel--default')`。色档要落到内层 chrome。 */
export function panelThemeClass(schema: unknown, data: PlainObject = {}): string {
  const rec = asRecord(schema)
  return pickPanelTheme(rec.className, data) || pickPanelTheme(rec.panelClassName, data) || 'Panel--default'
}
