/** Nav。对齐 Amis：默认 stacked；stacked:false 或 mode:horizontal 横排；source 或 links。 */

import { evalExpression, filterTpl, isVisible, resolveValue } from '../formula'
import type { SchemaObject } from '../types'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

export type NavLinkMode = '' | 'divider' | 'group'

export type NavLink = {
  /** raw key / value / label，同级重名时由 normalize 补路径后缀。 */
  id: string
  key: string
  value: string
  label: string
  to: string
  target: string
  active: boolean
  unfolded: boolean
  disabled: boolean
  disabledTip: string
  icon: string
  className: string
  mode: NavLinkMode
  defer: boolean
  /** Amis 从 1 开始：顶层为 1，缩进 = depth * indentSize。 */
  depth: number
  children: NavLink[]
  schema: SchemaObject
}

export type NavNormalizeOptions = {
  /** 起始层级，默认 1。 */
  depth?: number
  /** 本地选中项（点击叶子 / updateItems 前的高亮来源）。 */
  selectedId?: string
  /** 懒加载回来的 raw children，按父项 id 挂回。 */
  deferChildren?: Record<string, unknown[]>
}

export function navStacked(schema: unknown): boolean {
  const rec = asRecord(schema)
  if (rec.stacked === false) return false
  if (rec.mode === 'horizontal') return false
  return true
}

function navPositiveInt(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return Math.floor(value)
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    if (Number.isFinite(n) && n > 0) return Math.floor(n)
  }
  return undefined
}

/** Amis `level`：超过最大展示层级的不渲染。 */
function navLevel(schema: unknown): number | undefined {
  return navPositiveInt(asRecord(schema).level)
}

/** Amis `defaultOpenLevel`：depth <= defaultOpenLevel 的分支默认展开。 */
function navDefaultOpenLevel(schema: unknown): number | undefined {
  return navPositiveInt(asRecord(schema).defaultOpenLevel)
}

/** 远端 source / defer 负载取 links / options / items / rows。 */
export function navPayloadLinks(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload
  const rec = asRecord(payload)
  for (const key of ['links', 'options', 'items', 'rows']) {
    if (Array.isArray(rec[key])) return rec[key] as unknown[]
  }
  return []
}

/** 当前静态数据源：links / body / source 变量。source 是 Api 时返回空数组。 */
export function navRawLinks(schema: unknown, data: Record<string, unknown> = {}): unknown[] {
  const rec = asRecord(schema)
  let raw: unknown = rec.links ?? rec.body
  if (raw == null || raw === false || raw === '') raw = resolveValue(rec.source, data)
  return Array.isArray(raw) ? raw : []
}

function deepActive(link: NavLink): boolean {
  return link.active || link.children.some(deepActive)
}

type NormalizeCtx = {
  data: Record<string, unknown>
  depth: number
  level?: number
  defaultOpenLevel?: number
  selectedId: string
  deferChildren?: Record<string, unknown[]>
  seen: Set<string>
}

function mapLink(raw: unknown, path: string, ctx: NormalizeCtx): NavLink | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const rec = raw as SchemaObject
  const { data, depth } = ctx
  if (ctx.level && depth > ctx.level) return null
  if (!isVisible(rec, data)) return null

  const mode: NavLinkMode =
    rec.mode === 'divider' || rec.mode === 'group' ? rec.mode : ''
  const key = typeof rec.key === 'string' ? rec.key : rec.key == null ? '' : String(rec.key)
  const value = rec.value == null ? '' : String(rec.value)
  const label =
    rec.label == null || rec.label === false
      ? ''
      : filterTpl(String(rec.label ?? rec.title ?? ''), data)
  const baseId = key || value || label || path
  let id = baseId
  if (ctx.seen.has(id)) id = `${baseId}@${path}`
  ctx.seen.add(id)

  const deferred = ctx.deferChildren?.[id]
  const childrenRaw = deferred ?? (Array.isArray(rec.children) ? rec.children : [])
  const childDepth = mode === 'group' ? depth : depth + 1
  const children = childrenRaw
    .map((item, index) => mapLink(item, `${path}/${index}`, { ...ctx, depth: childDepth }))
    .filter((item): item is NavLink => !!item)

  const active =
    rec.active === true ||
    (typeof rec.activeOn === 'string' && evalExpression(rec.activeOn, data)) ||
    (!!ctx.selectedId && ctx.selectedId === id)

  const explicitUnfolded = typeof rec.unfolded === 'boolean' ? rec.unfolded : undefined
  const unfolded =
    explicitUnfolded !== undefined
      ? explicitUnfolded
      : ctx.defaultOpenLevel && depth <= ctx.defaultOpenLevel
        ? true
        : children.some(deepActive)

  return {
    id,
    key,
    value,
    label,
    to: filterTpl(String(rec.to ?? rec.href ?? rec.link ?? ''), data),
    target: filterTpl(String(rec.target ?? ''), data),
    active,
    unfolded,
    disabled: rec.disabled === true,
    disabledTip:
      rec.disabledTip == null ? '' : filterTpl(String(rec.disabledTip), data),
    icon: typeof rec.icon === 'string' ? rec.icon : '',
    className: typeof rec.className === 'string' ? rec.className : '',
    mode,
    defer: rec.defer === true,
    depth,
    children,
    schema: rec,
  }
}

/** 归一化链接树（纯函数）。 */
export function navNormalizeLinks(
  items: unknown,
  schema: unknown,
  data: Record<string, unknown> = {},
  options: NavNormalizeOptions = {},
): NavLink[] {
  const rec = asRecord(schema)
  const ctx: NormalizeCtx = {
    data,
    depth: options.depth ?? 1,
    level: navLevel(rec),
    defaultOpenLevel: navDefaultOpenLevel(rec),
    selectedId: options.selectedId || '',
    deferChildren: options.deferChildren,
    seen: new Set<string>(),
  }
  if (!Array.isArray(items)) return []
  return items
    .map((item, index) => mapLink(item, String(index), ctx))
    .filter((item): item is NavLink => !!item)
}

export function navLinks(schema: unknown, data: Record<string, unknown> = {}): NavLink[] {
  return navNormalizeLinks(navRawLinks(schema, data), schema, data)
}
