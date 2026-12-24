/** Amis Group：把 `mode` / `subFormMode` 传给未写 mode 的子项。 */

import type { SchemaNode, SchemaObject } from '../types'

export function groupFormMode(group: SchemaObject, formMode?: string): string {
  return String(group.subFormMode || group.mode || formMode || 'normal')
}

/**
 * Amis Group `gap`：schema 声明 xs / sm / normal 三档，只有 horizontal 输出类名。
 * `normal` 与未写同走默认 gutter（--Form-group-gutterWidth）；`sm` 按 Amis
 * `_properties.scss` 也复用 --gap-md（桌面默认 16px），因此两者计算间距相同。
 */
export const GROUP_GAP_TIERS = ['xs', 'sm', 'normal'] as const

export function groupGapTier(gap: unknown): (typeof GROUP_GAP_TIERS)[number] | '' {
  return typeof gap === 'string' && (GROUP_GAP_TIERS as readonly string[]).includes(gap)
    ? (gap as (typeof GROUP_GAP_TIERS)[number])
    : ''
}

/**
 * Amis `Group.render()`：`typeof label !== 'undefined'` 才包 FormItemWrap；
 * `label: false` / `''` 也仍保留 FormItem 包装（只是不画 label 文本）。
 */
export function groupHasLabelWrapper(group: SchemaObject): boolean {
  return typeof group.label !== 'undefined'
}

/**
 * Amis Form mode=row / Group--hor：hidden、formula、inline 不包列盒。
 * 其余包 Form-col / Form-groupColumn，flex:1 均分。
 */
export function formLayoutSkipCol(node: SchemaNode | undefined): boolean {
  if (!node || typeof node !== 'object') return true
  const type = String(node.type || '')
  return node.inline === true || String(node.mode || '') === 'inline' || type === 'hidden' || type === 'formula'
}

/**
 * Amis Combo renderItems：
 * single / multiple = `multiLine ? subFormMode || 'normal' : 'row'`；
 * tabsMode 不看 multiLine，直接用 `subFormMode`（默认 normal）。
 */
export function comboItemMode(schema: SchemaObject): string {
  if (schema.tabsMode === true || schema.multiLine === true) {
    return String(schema.subFormMode || 'normal')
  }
  return 'row'
}

/**
 * Combo `multiple` 里点 `type: radio`：当前行 trueValue，其余行 falseValue。
 * 项数不足 2 或首项不是对象时返回 null，交给 Radio 自己写字段。
 */
export function comboApplyRadio(
  rows: unknown,
  index: number,
  name: string,
  trueValue: unknown,
  falseValue: unknown,
): Record<string, unknown>[] | null {
  if (!name || !Array.isArray(rows) || rows.length < 2) return null
  const first = rows[0]
  if (!first || typeof first !== 'object' || Array.isArray(first)) return null
  return rows.map((item, i) => ({
    ...(item && typeof item === 'object' && !Array.isArray(item) ? (item as Record<string, unknown>) : {}),
    [name]: i === index ? trueValue : falseValue,
  }))
}

export function comboChildSchema(node: SchemaNode, itemMode: string): SchemaNode {
  if (!node || typeof node !== 'object') return node
  if (node.mode || node.inline === true) return node
  if (!itemMode || itemMode === 'normal') return node
  return { ...node, mode: itemMode }
}

/** 子项已写 `mode` / `inline: true` 则不覆盖；否则继承 group 的 formMode。 */
export function groupChildSchema(
  node: SchemaNode,
  group: SchemaObject,
  formMode?: string,
): SchemaNode {
  if (!node || typeof node !== 'object') return node
  if (node.mode || node.inline === true) return node
  const mode = groupFormMode(group, formMode)
  if (!mode || mode === 'normal') return node
  return { ...node, mode }
}
