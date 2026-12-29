/** App 多页。对齐 Amis AppStore：相对 url 拼父级；schemaApi/schema、api、hide/param 路由、redirect/rewrite、breadcrumb。 */

import { isVisible } from '../expr'
import { filterTpl } from '../formula'
import type { SchemaNode, SchemaObject } from '../types'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function toNodes(node: unknown): SchemaNode[] {
  if (node == null || node === false || node === '') return []
  return Array.isArray(node) ? (node as SchemaNode[]) : [node as SchemaNode]
}

export type AppNavItem = {
  key: string
  path: string
  url: string
  label: string
  icon?: string
  schema?: SchemaObject
  schemaApi?: unknown
  link?: string
  redirect?: string
  rewrite?: string
  isDefault: boolean
  visible: boolean
  /** 无壳页标记：仅当 pages[].bare === true 时附加，默认不写入该键。 */
  bare?: boolean
  /** 面包屑隐藏标记：仅当 pages[].hideInBreadcrumb === true 时附加，不影响菜单与路由。 */
  hideInBreadcrumb?: boolean
  /** 菜单提升标记：仅当 pages[].hideInMenu === true 时附加；自身不进侧栏菜单、子项原位提升，路由与面包屑层级不变。 */
  hideInMenu?: boolean
  remote: boolean
  children: AppNavItem[]
}

export type AppMatchedRoute = {
  route: AppNavItem
  params: Record<string, string>
}

function joinUrl(parent: string, url: string): string {
  if (!url) return parent
  if (url.startsWith('/')) return url
  if (!parent) return `/${url}`.replace(/^\/+/, '/')
  return `${parent.replace(/\/$/, '')}/${url}`
}

function pageSchema(page: Record<string, unknown>): SchemaObject | undefined {
  if (page.schema && typeof page.schema === 'object' && !Array.isArray(page.schema)) {
    return page.schema as SchemaObject
  }
  if (page.schema != null && page.schema !== false && typeof page.schema !== 'object') {
    return { type: 'tpl', tpl: String(page.schema) }
  }
  if (page.body != null) return { type: 'wrapper', body: page.body } as SchemaObject
  return undefined
}

/** 对齐 Amis AppStore.setPages 的 path 规则：url/link；无 url 但有内容的节点生成 `/page-N/...`。 */
export function appRoutes(
  schema: unknown,
  data: Record<string, unknown> = {},
  parentPath = '',
  indexPath: number[] = [],
  includeHidden = true,
): AppNavItem[] {
  const pages = asRecord(schema).pages
  const list = Array.isArray(pages) ? pages : pages && typeof pages === 'object' ? [pages] : []
  const out: AppNavItem[] = []
  list.forEach((raw, i) => {
    const page = asRecord(raw)
    if (!includeHidden && page.visible === false) return
    const indices = [...indexPath, i]
    const rawUrl = typeof page.url === 'string' ? page.url : ''
    const link = typeof page.link === 'string' && page.link ? page.link : undefined
    const schemaNode = pageSchema(page)
    const schemaApi = page.schemaApi
    const hasContent = !!schemaNode || (schemaApi != null && schemaApi !== false && schemaApi !== '')
    let path = ''
    if (link) path = link
    else if (rawUrl) path = joinUrl(parentPath, rawUrl)
    else if (hasContent) path = `/${indices.map((n) => `page-${n + 1}`).join('/')}`
    const childParent = path && !link ? path : parentPath
    const children = Array.isArray(page.children)
      ? appRoutes({ pages: page.children }, data, childParent, indices, includeHidden)
      : []
    const label = filterTpl(String(page.label ?? page.title ?? `页面 ${i + 1}`), data)
    const key = path || `${parentPath}/${label || i + 1}`
    out.push({
      key,
      path,
      url: rawUrl,
      label,
      icon: typeof page.icon === 'string' ? page.icon : undefined,
      schema: schemaNode,
      schemaApi,
      link,
      redirect: typeof page.redirect === 'string' && page.redirect ? page.redirect : undefined,
      rewrite: typeof page.rewrite === 'string' && page.rewrite ? page.rewrite : undefined,
      isDefault: page.isDefaultPage === true,
      visible: isVisible(page, data),
      ...(page.bare === true ? { bare: true } : {}),
      ...(page.hideInBreadcrumb === true ? { hideInBreadcrumb: true } : {}),
      ...(page.hideInMenu === true ? { hideInMenu: true } : {}),
      remote: !!schemaApi && schemaApi !== false && schemaApi !== '',
      children,
    })
  })
  return out
}

export function appBrandName(schema: unknown, data: Record<string, unknown> = {}): string {
  const brand = asRecord(schema).brandName
  if (brand == null || brand === false) return ''
  return filterTpl(String(brand), data)
}

/**
 * 导航树（visible:false / visibleOn / hiddenOn 隐藏的项不进菜单；参数路由 `/x/:id` 自动不出现在菜单，同 Amis `AppStore.navigations`）。
 * 递归时保留原始 parentUrl 行为。
 */
export function appNav(schema: unknown, data: Record<string, unknown> = {}, parentUrl = ''): AppNavItem[] {
  const routes = appRoutes(schema, data, parentUrl, [], false)
  const prune = (items: AppNavItem[]): AppNavItem[] => {
    const out: AppNavItem[] = []
    for (const item of items) {
      if (item.visible === false) continue
      if (item.path && !/^https?:/i.test(item.path) && item.path.includes(':')) continue
      const children = prune(item.children)
      if (item.hideInMenu === true) {
        out.push(...children)
        continue
      }
      out.push({ ...item, children })
    }
    return out
  }
  return prune(routes)
}

function walkNav(items: AppNavItem[], visit: (item: AppNavItem) => boolean): AppNavItem | undefined {
  for (const item of items) {
    if (visit(item)) return item
    const child = walkNav(item.children, visit)
    if (child) return child
  }
  return undefined
}

/** 首页只从可见菜单中选；隐藏页和隐藏分组仍可由显式路由命中。 */
export function appDefaultPage(items: AppNavItem[]): AppNavItem | undefined {
  for (const item of items) {
    if (!item.visible || item.path.includes(':')) continue
    if ((item.schema || item.schemaApi) && !item.isDefault && !item.link) return item
    const child = appDefaultPage(item.children)
    if (child) return child
  }
  return undefined
}

/** `isDefaultPage` 只当 404，不是首页。 */
export function appNotFoundPage(items: AppNavItem[]): AppNavItem | undefined {
  return walkNav(items, (item) => item.isDefault && !!(item.schema || item.schemaApi))
}

export function appSlot(
  schema: unknown,
  key: 'header' | 'asideHeader' | 'asideBefore' | 'asideAfter' | 'asideFooter' | 'footer',
): SchemaNode[] {
  return toNodes(asRecord(schema)[key])
}

/** 布局菜单中只有 url、没有页面内容的父级只提供相对路径前缀，不生成空白页入口。 */
export function appNavSelectable(item: AppNavItem, groupPathPrefixes = false): boolean {
  return !!(item.schema || item.schemaApi || item.link ||
    (item.path && (!groupPathPrefixes || item.redirect || item.rewrite)))
}

export type AppNavKind = 'group' | 'submenu' | 'leaf'

/**
 * 侧栏菜单节点分类：
 * - 无图标且不可点的 children 父级是分组标题；
 * - 带 icon，或可点且带 children 的父级是可展开子菜单；
 * - 其余可点叶子是菜单项。
 */
export function appNavKind(item: AppNavItem, groupPathPrefixes = false): AppNavKind | undefined {
  const selectable = appNavSelectable(item, groupPathPrefixes)
  if (item.children.length) {
    if (item.icon || selectable) return 'submenu'
    return 'group'
  }
  if (selectable) return 'leaf'
  return undefined
}

export function appFlat(
  items: AppNavItem[],
  depth = 0,
  groupPathPrefixes = false,
): { item: AppNavItem; depth: number; group: boolean }[] {
  const out: { item: AppNavItem; depth: number; group: boolean }[] = []
  for (const item of items) {
    const selectable = appNavSelectable(item, groupPathPrefixes)
    if (item.children.length && !selectable) out.push({ item, depth, group: true })
    else if (selectable) out.push({ item, depth, group: false })
    if (item.children.length) out.push(...appFlat(item.children, depth + 1, groupPathPrefixes))
  }
  return out
}

/** 仅投影菜单，不改路由。mix 的分组由完整路由树决定，参数页虽不进菜单仍能定位到所属组。 */
export function appLayoutNav(
  layout: 'side' | 'top' | 'mix' | undefined,
  nav: AppNavItem[],
  routes: AppNavItem[],
  activePath: string,
) {
  const top: { item: AppNavItem; target: AppNavItem; active: boolean }[] = []
  if (!layout || layout === 'side') return { top, aside: appFlat(nav, 0, !!layout) }
  let aside: ReturnType<typeof appFlat> = []
  if (layout === 'top') {
    for (const { item, group } of appFlat(nav, 0, true)) {
      if (!group) top.push({ item, target: item, active: item.path === activePath })
    }
  } else {
    const matched = activePath ? appMatchRoute(routes, activePath) : undefined
    const trailPath = matched?.route.path || activePath
    const activeKey = trailPath && appRouteTrail(routes, trailPath)?.[0]?.key
    for (const item of nav) {
      // 一级本身是页面则直接进入；纯分组跳到可见的首个子页面，仍经 App 原有守卫。
      const target = appFlat([item], 0, true).find(row => !row.group)?.item
      if (!target) continue
      const active = item.key === activeKey
      top.push({ item, target, active })
      if (active) aside = appFlat(item.children, 0, true)
    }
  }
  return { top, aside }
}

/** Amis `/crud/view/:id` 模式匹配当前 location path；返回 params（decodeURIComponent）。 */
export function appMatchPath(pattern: string, path: string): Record<string, string> | null {
  const patternPath = String(pattern || '').split('?')[0].replace(/\/+$/, '') || '/'
  const current = String(path || '/').split('?')[0].replace(/\/+$/, '') || '/'
  if (patternPath === current) return {}
  const pp = patternPath.split('/').filter(Boolean)
  const cp = current.split('/').filter(Boolean)
  if (pp.length !== cp.length) return null
  const params: Record<string, string> = {}
  for (let i = 0; i < pp.length; i++) {
    const seg = pp[i]
    if (seg.startsWith(':')) {
      if (!cp[i]) return null
      try {
        params[seg.slice(1)] = decodeURIComponent(cp[i])
      } catch {
        params[seg.slice(1)] = cp[i]
      }
      continue
    }
    if (seg !== cp[i]) return null
  }
  return params
}

/** 深度优先找第一条命中当前 path 的路由（隐藏/参数路由也在树内，与 Amis AppStore.pages 一致）。 */
export function appMatchRoute(items: AppNavItem[], path: string): AppMatchedRoute | undefined {
  for (const route of items) {
    if (route.path && !route.link) {
      const params = appMatchPath(route.path, path)
      if (params) return { route, params }
    }
    const child = appMatchRoute(route.children, path)
    if (child) return child
  }
  return undefined
}

/** rewrite 用：按页面 path 精确找目标路由（Amis `rewrite(to)` 的 `item.path === to`）。 */
export function appRouteByPath(items: AppNavItem[], target: string): AppNavItem | undefined {
  return walkNav(items, (item) => item.path === target)
}

/** 找某个 path 的祖先链（含自身）用于 breadcrumb。 */
export function appRouteTrail(items: AppNavItem[], path: string, trail: AppNavItem[] = []): AppNavItem[] | undefined {
  for (const route of items) {
    const next = [...trail, route]
    if (route.path === path) return next
    const child = appRouteTrail(route.children, path, next)
    if (child) return child
  }
  return undefined
}

export type AppBreadcrumbItem = { label: string; path: string }

/** 对齐 Amis AppStore bcn 生成：祖先（带 label+path）+ 当前页（无 path）；可选首页 `/` 与 `:param` 回填。 */
export function appBreadcrumb(
  routes: AppNavItem[],
  targetPath: string,
  options: {
    showFullBreadcrumbPath?: boolean
    showBreadcrumbHomePath?: boolean
    homeLabel?: string
    params?: Record<string, string>
  } = {},
): AppBreadcrumbItem[] {
  const trail = appRouteTrail(routes, targetPath)
  if (!trail) return []
  const params = options.params || {}
  const resolvePath = (item: AppNavItem) =>
    item.path.includes(':') ? appReplaceUrlParams(item.path, params) : item.path
  let bcn: AppBreadcrumbItem[]
  if (options.showFullBreadcrumbPath) {
    bcn = trail.filter((item) => item.label && item.hideInBreadcrumb !== true).map((item) => ({ label: item.label, path: resolvePath(item) }))
  } else {
    bcn = trail
      .slice(0, -1)
      .filter((item) => item.path && item.label && item.hideInBreadcrumb !== true)
      .map((item) => ({ label: item.label, path: resolvePath(item) }))
    const current = trail[trail.length - 1]
    if (current?.label && current.hideInBreadcrumb !== true) bcn.push({ label: current.label, path: '' })
  }
  if (options.showBreadcrumbHomePath !== false && bcn[0]?.path !== '/') {
    bcn.unshift({ label: options.homeLabel || '首页', path: '/' })
  }
  return bcn
}

export interface AppLocationState {
  /** 路由路径（不含 query），如 `/orders`。 */
  path: string
  /** 路由自己的原始 query 串（不含前导 `?`）。 */
  queryString: string
  /** 解码后的 query 键值（重复键取首值，忽略原型污染键）。 */
  query: Record<string, string>
  /** 路由内完整地址 `path?query`（不含 `#`）。 */
  raw: string
  /** 是否来自 `#/...` hash 路由。 */
  hash: boolean
}

function safeQueryKey(key: string): boolean {
  return key !== '__proto__' && key !== 'constructor' && key !== 'prototype' && key !== ''
}

export function parseAppQuery(search = ''): Record<string, string> {
  const clean = search.startsWith('?') ? search.slice(1) : search
  const out: Record<string, string> = {}
  if (!clean) return out
  const params = new URLSearchParams(clean)
  for (const [key, value] of params.entries()) {
    if (!safeQueryKey(key)) continue
    if (!Object.hasOwn(out, key)) out[key] = value
  }
  return out
}

/** 规范化 query 串：按 key 字典序排序，去掉 undefined/null/空字符串，保证同语义输入串稳定。 */
export function buildAppSearch(query: Record<string, unknown>): string {
  const entries: Array<[string, string]> = []
  for (const [key, value] of Object.entries(query || {})) {
    if (!safeQueryKey(key) || value == null || value === '') continue
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item != null && item !== '') entries.push([key, String(item)])
      }
    } else {
      entries.push([key, String(value)])
    }
  }
  entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  const params = new URLSearchParams()
  for (const [key, value] of entries) params.append(key, value)
  return params.toString()
}

function splitRouteRaw(raw: string): { path: string; queryString: string } {
  const q = raw.indexOf('?')
  const path = (q >= 0 ? raw.slice(0, q) : raw) || '/'
  const queryString = q >= 0 ? raw.slice(q + 1) : ''
  return { path, queryString }
}

function makeAppLocation(path: string, queryString: string, hash: boolean): AppLocationState {
  const normalizedPath = path || '/'
  const normalizedQuery = queryString || ''
  return {
    path: normalizedPath,
    queryString: normalizedQuery,
    query: parseAppQuery(normalizedQuery),
    raw: `${normalizedPath}${normalizedQuery ? `?${normalizedQuery}` : ''}`,
    hash,
  }
}

/**
 * 读取已提交位置。hash 路由只取 `#/path?query` 内的查询（外层 `location.search` 归宿主）；
 * 非 hash 取 pathname + search。外层 `?lang=en` 不会进入 hash 页 `query`。
 */
export function parseAppLocation(
  input: string | { pathname?: string; search?: string; hash?: string },
  forceHash?: boolean,
): AppLocationState {
  if (typeof input === 'string') {
    const raw = input || '/'
    if (raw.startsWith('#/')) {
      const { path, queryString } = splitRouteRaw(raw.slice(1))
      return makeAppLocation(path, queryString, true)
    }
    if (raw.startsWith('#')) {
      return makeAppLocation('/', '', forceHash ?? false)
    }
    const { path, queryString } = splitRouteRaw(raw)
    return makeAppLocation(path, queryString, forceHash ?? false)
  }
  const hash = input.hash || ''
  if (hash.startsWith('#/')) {
    const { path, queryString } = splitRouteRaw(hash.slice(1))
    return makeAppLocation(path, queryString, true)
  }
  const queryString = (input.search || '').replace(/^\?/, '')
  return makeAppLocation(input.pathname || '/', queryString, false)
}

export function appLocationKey(loc: Pick<AppLocationState, 'path' | 'queryString'>): string {
  return `${loc.path}${loc.queryString ? `?${loc.queryString}` : ''}`
}

/** 模式中的 `:param` 名列表（顺序去重）。 */
export function appParamNames(pattern: string): string[] {
  const out: string[] = []
  for (const seg of String(pattern || '').split('/')) {
    if (!seg.startsWith(':')) continue
    const name = seg.slice(1).split(/[.(:]/)[0]
    if (name && !out.includes(name)) out.push(name)
  }
  return out
}

/** 替换路径中的 `:param` 并编码；任一参数缺失返回 `''`（调用方只展示文本、不输出字面 `:id` 链接）。 */
export function appReplaceUrlParams(path: string, params: Record<string, unknown> = {}): string {
  const raw = String(path || '')
  const q = raw.indexOf('?')
  const purePath = q >= 0 ? raw.slice(0, q) : raw
  const suffix = q >= 0 ? raw.slice(q) : ''
  const segments = purePath.split('/')
  const filled: string[] = []
  for (const seg of segments) {
    if (!seg.startsWith(':')) {
      filled.push(seg)
      continue
    }
    const name = seg.slice(1).split(/[.(:]/)[0]
    const value = params[name]
    if (value == null || value === '') return ''
    filled.push(encodeURIComponent(String(value)))
  }
  const result = filled.join('/') || '/'
  if (result.split('/').some((seg) => seg.startsWith(':'))) return ''
  return `${result}${suffix}`
}
