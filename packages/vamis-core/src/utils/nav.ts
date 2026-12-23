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
  /** label 为 Schema / Schema[] 时的原始节点（Amis render('inline', link.label)）。 */
  labelSchema: SchemaObject | SchemaObject[] | null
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
  /** 在原数组树里的下标路径，拖拽排序用。 */
  path: number[]
  /** 父级 id（顶层为空串）。 */
  parentId: string
  /** 本次 active 是否来自当前地址，level 边界父项判定用。 */
  urlActive: boolean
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
  /** 当前浏览器地址（可显式传入用于测试）。 */
  location?: NavLocation
}

/** Amis `isCurrentUrl` / `activeOn` 使用的 location 子集。 */
export type NavLocation = {
  pathname?: string
  search?: string
  hash?: string
  href?: string
  host?: string
  hostname?: string
  origin?: string
  protocol?: string
  port?: string
  [key: string]: unknown
}

export function navStacked(schema: unknown): boolean {
  const rec = asRecord(schema)
  if (rec.stacked === false) return false
  if (rec.mode === 'horizontal') return false
  return true
}

function navLocation(): NavLocation {
  if (typeof window === 'undefined' || !window.location) return {}
  const loc = window.location
  return {
    pathname: loc.pathname,
    search: loc.search,
    hash: loc.hash,
    href: loc.href,
    host: loc.host,
    hostname: loc.hostname,
    origin: loc.origin,
    protocol: loc.protocol,
    port: loc.port,
  }
}

function parseQueryString(search: string): Record<string, string> {
  const out: Record<string, string> = {}
  const raw = search.startsWith('?') ? search.slice(1) : search
  for (const part of raw.split('&')) {
    if (!part) continue
    const eq = part.indexOf('=')
    const key = eq < 0 ? part : part.slice(0, eq)
    const value = eq < 0 ? '' : part.slice(eq + 1)
    try {
      out[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, ' '))
    } catch {
      out[key] = value
    }
  }
  return out
}

/** 对齐 Amis `normalizeLink`：`#hash` / `?query` 补齐当前 pathname，相对路径按目录归一。 */
export function normalizeNavLink(to: string, location: NavLocation = navLocation()): string {
  let link = to || ''
  const currentPath = String(location.pathname || '/')
  const currentSearch = String(location.search || '')
  if (link && link[0] === '#') link = currentPath + currentSearch + link
  else if (link && link[0] === '?') link = currentPath + link

  const q = link.indexOf('?')
  const h = link.indexOf('#')
  let pathname = link
  let search = ''
  let hash = String(location.hash || '')
  if (q < 0 && h < 0) {
    pathname = link
  } else if (q >= 0 && (h < 0 || q < h)) {
    pathname = link.substring(0, q)
    search = link.substring(q, h >= 0 ? h : undefined)
    if (h >= 0) hash = link.substring(h)
  } else if (h >= 0) {
    pathname = link.substring(0, h)
    hash = link.substring(h, q > h ? q : undefined)
    if (q > h) search = link.substring(q)
  }
  if (!pathname) pathname = currentPath
  else if (pathname[0] !== '/' && !/^https?:\/\//.test(pathname)) {
    const parts = currentPath.split('/')
    parts.pop()
    let rest = pathname
    let match: RegExpExecArray | null
    while ((match = /^\.\.?\//.exec(rest))) {
      if (match[0] === '../') parts.pop()
      rest = rest.substring(match[0].length)
    }
    pathname = parts.concat(rest).join('/')
  }
  const rest = q >= 0 && (h < 0 || q < h) ? search + hash : hash + search
  return pathname + rest
}

/** 对齐 Amis `env.isCurrentUrl`：pathname 相等，且 to 的 query 是当前 query 的子集。 */
export function navIsCurrentUrl(
  to: unknown,
  location: NavLocation = navLocation(),
): boolean {
  if (typeof to !== 'string' || !to) return false
  const link = normalizeNavLink(to, location)
  const currentPath = String(location.pathname || '/')
  const currentSearch = String(location.search || '')
  let pathname = link
  let search = ''
  const idx = link.indexOf('?')
  if (idx >= 0) {
    pathname = link.substring(0, idx)
    search = link.substring(idx)
  }
  if (search) {
    if (pathname !== currentPath || !currentSearch) return false
    const query = parseQueryString(search)
    const current = parseQueryString(currentSearch)
    return Object.keys(query).every((key) => query[key] === current[key])
  }
  return pathname === currentPath
}

/** 覆盖路径时把第 depth 层（1 起）的子项视为当前地址。 */
function navHasUrlChild(link: NavLink): boolean {
  for (const child of link.children) {
    if (child.urlActive || navHasUrlChild(child)) return true
  }
  return false
}

/** level 边界：检查原始 children 里是否有 to 命中当前地址（Amis `findTree(link.children, ...)`）。 */
function rawHasUrlTarget(
  items: unknown,
  data: Record<string, unknown>,
  location: NavLocation,
): boolean {
  if (!Array.isArray(items)) return false
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const rec = item as Record<string, unknown>
    if (
      Object.prototype.hasOwnProperty.call(rec, 'to') &&
      rec.to !== null &&
      navIsCurrentUrl(filterTpl(String(rec.to ?? ''), data), location)
    ) {
      return true
    }
    if (rawHasUrlTarget(rec.children, data, location)) return true
  }
  return false
}

/** `NavMatchFunc`：Amis 允许函数或（trusted 下）函数体字符串，参数 `(link, keyword)`。 */
export type NavMatchFunc = (link: Record<string, unknown>, keyword: string) => boolean

export function compileNavMatchFunc(raw: unknown, trusted: boolean): NavMatchFunc | null {
  if (typeof raw === 'function') return raw as NavMatchFunc
  if (typeof raw !== 'string' || !raw.trim() || !trusted) return null
  try {
    return new Function('link', 'keyword', raw) as NavMatchFunc
  } catch (e) {
    console.warn(e)
    return null
  }
}

/** 对齐 Amis 默认匹配：label/title/key 包含关键字；有 children 的父项直接命中。 */
export function navDefaultMatch(link: Record<string, unknown>, keyword: string): boolean {
  const needle = keyword.trim().toLowerCase()
  if (!needle) return false
  const matched = [link.label, link.title, link.key].some((value) => {
    if (value == null || typeof value === 'object') return false
    return String(value).toLowerCase().includes(needle)
  })
  if (matched) return true
  return Array.isArray(link.children) && link.children.length > 0
}

/** 对齐 Amis `handleSearch` 的 `filterLinks`：命中即整棵保留并展开，否则向下过滤。 */
export function navFilterLinks(
  items: unknown[],
  keyword: string,
  match: NavMatchFunc = navDefaultMatch,
): unknown[] {
  if (!keyword || !Array.isArray(items)) return []
  const out: unknown[] = []
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const rec = item as Record<string, unknown>
    if (match(rec, keyword)) {
      out.push({ ...rec, unfolded: true })
      continue
    }
    if (Array.isArray(rec.children)) {
      const children = navFilterLinks(rec.children, keyword, match)
      if (children.length) out.push({ ...rec, unfolded: true, children })
    }
  }
  return out
}

/** 横向收纳：按 item 宽度 + 收纳按钮宽度求最大可见个数。 */
export function navOverflowVisibleCount(
  widths: number[],
  available: number,
  indicatorWidth: number,
  maxVisibleCount?: number,
): number {
  const total = widths.length
  if (!total) return 0
  const cap =
    typeof maxVisibleCount === 'number' &&
    Number.isFinite(maxVisibleCount) &&
    maxVisibleCount > 0
      ? Math.min(Math.floor(maxVisibleCount), total)
      : total
  const totalWidth = widths.reduce((sum, width) => sum + (Number.isFinite(width) ? width : 0), 0)
  if (cap >= total && totalWidth <= available) return total
  let used = 0
  let count = 0
  for (let i = 0; i < cap; i++) {
    const width = Number.isFinite(widths[i]) ? widths[i] : 0
    if (used + width + indicatorWidth > available) break
    used += width
    count += 1
  }
  return count
}

function cloneNavRaw(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(cloneNavRaw)
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      out[key] = cloneNavRaw(entry)
    }
    return out
  }
  return value
}

function navNodeAt(root: unknown[], path: number[]): unknown {
  let current: unknown = root
  for (const index of path) {
    if (!Array.isArray(current)) return undefined
    current = current[index]
  }
  return current
}

function isPrefixPath(prefix: number[], path: number[]): boolean {
  if (prefix.length >= path.length) return false
  return prefix.every((index, i) => path[i] === index)
}

/**
 * 拖拽排序纯函数：从 fromPath 取出节点，插到 toPath 的 top/bottom 或 children 尾部。
 * 目标在源节点子树内时视为非法，原样返回克隆。
 */
export function navMoveLink(
  links: unknown[],
  fromPath: number[],
  toPath: number[],
  position: 'top' | 'bottom' | 'self',
): unknown[] {
  const clone = cloneNavRaw(Array.isArray(links) ? links : []) as unknown[]
  const from = [...fromPath]
  const to = [...toPath]
  if (!from.length || !to.length) return clone
  if (from.length === to.length && from.every((v, i) => v === to[i])) return clone
  if (isPrefixPath(from, to)) return clone
  const source = navNodeAt(clone, from)
  if (!source || typeof source !== 'object') return clone

  const sourceParent = navNodeAt(clone, from.slice(0, -1))
  if (!Array.isArray(sourceParent)) return clone
  sourceParent.splice(from[from.length - 1], 1)

  const adjusted = [...to]
  let diverge = 0
  while (
    diverge < from.length &&
    diverge < adjusted.length &&
    from[diverge] === adjusted[diverge]
  ) {
    diverge += 1
  }
  if (diverge < from.length && diverge < adjusted.length && adjusted[diverge] > from[diverge]) {
    adjusted[diverge] -= 1
  }
  const target = navNodeAt(clone, adjusted)
  if (!target || typeof target !== 'object' || Array.isArray(target)) return clone
  if (position === 'self') {
    const rec = target as Record<string, unknown>
    if (!Array.isArray(rec.children)) rec.children = []
    ;(rec.children as unknown[]).push(source)
    return clone
  }
  const parent = navNodeAt(clone, adjusted.slice(0, -1))
  if (!Array.isArray(parent)) return clone
  const index = adjusted[adjusted.length - 1] + (position === 'bottom' ? 1 : 0)
  parent.splice(index, 0, source)
  return clone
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
  location: NavLocation
  seen: Set<string>
}

function mapLink(
  raw: unknown,
  path: string,
  index: number,
  parentId: string,
  indexPath: number[],
  ctx: NormalizeCtx,
): NavLink | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const rec = raw as SchemaObject
  const { data, depth } = ctx
  if (ctx.level && depth > ctx.level) return null
  if (!isVisible(rec, data)) return null

  const mode: NavLinkMode =
    rec.mode === 'divider' || rec.mode === 'group' ? rec.mode : ''
  const key = typeof rec.key === 'string' ? rec.key : rec.key == null ? '' : String(rec.key)
  const value = rec.value == null ? '' : String(rec.value)
  const rawLabel = rec.label ?? rec.title
  const labelSchema =
    rawLabel && typeof rawLabel === 'object'
      ? (rawLabel as SchemaObject | SchemaObject[])
      : null
  const label =
    rawLabel == null || rawLabel === false || labelSchema
      ? ''
      : filterTpl(String(rawLabel), data)
  const baseId = key || value || label || path
  let id = baseId
  if (ctx.seen.has(id)) id = `${baseId}@${path}`
  ctx.seen.add(id)

  const deferred = ctx.deferChildren?.[id]
  const childrenRaw = deferred ?? (Array.isArray(rec.children) ? rec.children : [])
  const childDepth = mode === 'group' ? depth : depth + 1
  const children = childrenRaw
    .map((item, childIndex) =>
      mapLink(
        item,
        `${path}/${childIndex}`,
        childIndex,
        id,
        [...indexPath, index],
        { ...ctx, depth: childDepth },
      ),
    )
    .filter((item): item is NavLink => !!item)

  const disabled = rec.disabled === true
  const to = filterTpl(String(rec.to ?? rec.href ?? rec.link ?? ''), data)
  const hasOwnTo = Object.prototype.hasOwnProperty.call(rec, 'to') && rec.to !== null
  const activeOn = typeof rec.activeOn === 'string' ? rec.activeOn : ''
  let urlActive = false
  if (!disabled && hasOwnTo && navIsCurrentUrl(to, ctx.location)) {
    urlActive = true
  }
  let active = false
  if (!disabled) {
    if (typeof rec.active === 'boolean') {
      active = rec.active
    } else if (activeOn) {
      active =
        !!evalExpression(activeOn, data) ||
        !!evalExpression(activeOn, ctx.location as Record<string, unknown>)
    } else {
      active = urlActive
    }
    if (!active && ctx.level && depth === ctx.level) {
      active =
        children.some((child) => child.urlActive || navHasUrlChild(child)) ||
        rawHasUrlTarget(rec.children, data, ctx.location)
    }
    if (ctx.selectedId && ctx.selectedId === id) active = true
  }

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
    labelSchema,
    to,
    target: filterTpl(String(rec.target ?? ''), data),
    active,
    unfolded,
    disabled,
    disabledTip:
      rec.disabledTip == null ? '' : filterTpl(String(rec.disabledTip), data),
    icon: typeof rec.icon === 'string' ? rec.icon : '',
    className: typeof rec.className === 'string' ? rec.className : '',
    mode,
    defer: rec.defer === true,
    depth,
    path: [...indexPath, index],
    parentId,
    urlActive,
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
    location: options.location ?? navLocation(),
    seen: new Set<string>(),
  }
  if (!Array.isArray(items)) return []
  return items
    .map((item, index) => mapLink(item, String(index), index, '', [], ctx))
    .filter((item): item is NavLink => !!item)
}

export function navLinks(schema: unknown, data: Record<string, unknown> = {}): NavLink[] {
  return navNormalizeLinks(navRawLinks(schema, data), schema, data)
}
