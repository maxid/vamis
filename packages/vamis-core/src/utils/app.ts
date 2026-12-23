/** App 多页。对齐 Amis AppStore：相对 url 拼父级；schemaApi/schema、api、hide/param 路由、redirect/rewrite、breadcrumb。 */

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
      visible: page.visible !== false,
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
 * 导航树（visible:false 不进菜单；参数路由 `/x/:id` 自动不出现在菜单，同 Amis `AppStore.navigations`）。
 * 递归时保留原始 parentUrl 行为。
 */
export function appNav(schema: unknown, data: Record<string, unknown> = {}, parentUrl = ''): AppNavItem[] {
  const routes = appRoutes(schema, data, parentUrl, [], false)
  const prune = (items: AppNavItem[]): AppNavItem[] =>
    items
      .filter((item) => item.visible !== false)
      .filter((item) => !(item.path && !/^https?:/i.test(item.path) && item.path.includes(':')))
      .map((item) => ({ ...item, children: prune(item.children) }))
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

/** 首页：第一个带 schema / schemaApi 且不是 404 的叶子。 */
export function appDefaultPage(items: AppNavItem[]): AppNavItem | undefined {
  return walkNav(items, (item) => !!(item.schema || item.schemaApi) && !item.isDefault && !item.path.includes(':'))
}

/** `isDefaultPage` 只当 404，不是首页。 */
export function appNotFoundPage(items: AppNavItem[]): AppNavItem | undefined {
  return walkNav(items, (item) => item.isDefault && !!(item.schema || item.schemaApi))
}

export function appSlot(schema: unknown, key: 'header' | 'asideBefore' | 'asideAfter' | 'footer'): SchemaNode[] {
  return toNodes(asRecord(schema)[key])
}

export function appFlat(
  items: AppNavItem[],
  depth = 0,
): { item: AppNavItem; depth: number; group: boolean }[] {
  const out: { item: AppNavItem; depth: number; group: boolean }[] = []
  for (const item of items) {
    const selectable = !!(item.schema || item.schemaApi || item.link || item.path)
    if (item.children.length && !selectable) out.push({ item, depth, group: true })
    else if (selectable) out.push({ item, depth, group: false })
    if (item.children.length) out.push(...appFlat(item.children, depth + 1))
  }
  return out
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

/** 对齐 Amis AppStore bcn 生成：祖先（带 label+path）+ 当前页（无 path）；可选首页 `/`。 */
export function appBreadcrumb(
  routes: AppNavItem[],
  targetPath: string,
  options: { showFullBreadcrumbPath?: boolean; showBreadcrumbHomePath?: boolean; homeLabel?: string } = {},
): AppBreadcrumbItem[] {
  const trail = appRouteTrail(routes, targetPath)
  if (!trail) return []
  let bcn: AppBreadcrumbItem[]
  if (options.showFullBreadcrumbPath) {
    bcn = trail.filter((item) => item.label).map((item) => ({ label: item.label, path: item.path }))
  } else {
    bcn = trail
      .slice(0, -1)
      .filter((item) => item.path && item.label)
      .map((item) => ({ label: item.label, path: item.path }))
    const current = trail[trail.length - 1]
    if (current?.label) bcn.push({ label: current.label, path: '' })
  }
  if (options.showBreadcrumbHomePath !== false && bcn[0]?.path !== '/') {
    bcn.unshift({ label: options.homeLabel || '首页', path: '/' })
  }
  return bcn
}
