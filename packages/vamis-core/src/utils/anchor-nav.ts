/** AnchorNav。对齐 Amis：flatten links/children；active 可以是 href 或索引。 */

import { filterTpl, isVisible } from '../formula'
import type { SchemaNode, SchemaObject } from '../types'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function toNodes(node: unknown): SchemaNode[] {
  if (node == null || node === false || node === '') return []
  return Array.isArray(node) ? (node as SchemaNode[]) : [node as SchemaNode]
}

export type AnchorNavSection = {
  key: string
  title: string
  body: SchemaNode[]
  schema: SchemaObject
  /** Amis `AnchorNav-link-child`：有父级的锚点缩进 16px。 */
  child: boolean
}

export function anchorNavHorizontal(schema: unknown): boolean {
  return asRecord(schema).direction === 'horizontal'
}

export function anchorNavSections(schema: unknown, data: Record<string, unknown> = {}): AnchorNavSection[] {
  const links = asRecord(schema).links
  const list = Array.isArray(links) ? links : []
  const out: AnchorNavSection[] = []
  // 对齐 Amis renderSections：curIdx = (parentIdx ? parentIdx + '-' : '') + index；
  // href 只作 section.name（找不到时退回 curIdx），子项路径永远用父级 index 游标。
  const walk = (items: unknown[], prefix: string, depth: number) => {
    items.forEach((raw, i) => {
      const rec = asRecord(raw)
      if (!isVisible(rec as SchemaObject, data)) return
      const curIdx = `${prefix}${i}`
      const href = rec.href != null && rec.href !== '' ? String(rec.href) : ''
      const key = href || curIdx
      const title = filterTpl(String(rec.title || rec.label || key), data)
      out.push({ key, title, body: toNodes(rec.body), schema: rec as SchemaObject, child: depth > 0 })
      if (Array.isArray(rec.children)) walk(rec.children, `${curIdx}-`, depth + 1)
    })
  }
  walk(list, '', 0)
  return out
}

export function anchorNavActive(schema: unknown, sections: AnchorNavSection[]): string {
  if (!sections.length) return ''
  const active = asRecord(schema).active
  if (active == null || active === '' || active === false) return sections[0].key
  // Amis UI 只做 String(activeProp) === String(section.name) 比较；无匹配时不点绿任何一项。
  const key = String(active)
  return sections.some((row) => row.key === key) ? key : ''
}
