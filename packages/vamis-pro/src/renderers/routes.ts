/**
 * Pro Schema Type 路由规范化纯函数：把 `pages` 中无 `type` 的页面/登录配置转换为明确的 `pro-*` 节点，
 * 已有 `type` 的普通 Amis/Vamis Schema 原样保留；供 `pro-admin` 与纯函数单测共用。
 */

export const PRO_SCHEMA_TYPES = ['pro-admin', 'pro-login', 'pro-page', 'pro-resource'] as const
export type ProSchemaType = (typeof PRO_SCHEMA_TYPES)[number]

const LOGIN_MODES = new Set(['password', 'sms', 'verify', 'sso'])
export const DEFAULT_PRO_LOGIN_ROUTES: readonly string[] = ['/login']
export const DEFAULT_PRO_LOGIN_ENDPOINTS: readonly string[] = ['/api/auth/login']

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function isLoginLikeConfig(raw: Record<string, unknown>): boolean {
  if (raw.type === 'pro-login') return true
  if (raw.type !== undefined) return false
  if (raw.layout === 'login') return true
  return LOGIN_MODES.has(String(raw.mode))
}

export interface NormalizePageOptions {
  /** 当前路由的 `url`（用于匹配 `loginRoutes` 推导无 `type` 的登录页）。 */
  routeUrl?: string
  loginRoutes?: readonly string[]
}

/** 把单个路由内嵌 `schema` 规范化为带明确 `type` 的节点（不修改入参）。 */
export function normalizeProRouteSchema(schema: unknown, opts: NormalizePageOptions = {}): unknown {
  if (!isPlainRecord(schema)) return schema
  if (typeof schema.type === 'string' && schema.type.trim()) return { ...schema }
  const loginRoutes = opts.loginRoutes ?? DEFAULT_PRO_LOGIN_ROUTES
  const byRoute = typeof opts.routeUrl === 'string' && loginRoutes.includes(opts.routeUrl)
  if (isLoginLikeConfig(schema) || byRoute) return { ...schema, type: 'pro-login' }
  if (schema.pattern === 'resource-management' || schema.mode === 'resource') {
    return { ...schema, type: 'pro-resource' }
  }
  return { ...schema, type: 'pro-page' }
}

/** 规范化 `AdminAppConfig.pages`：递归 `children`，登录节点默认补 `bare: true, visible: false`。 */
export function normalizeProAdminPages(
  pages: unknown,
  opts: Omit<NormalizePageOptions, 'routeUrl'> = {},
): unknown {
  if (!Array.isArray(pages)) return pages
  return pages.map((item) => {
    if (!isPlainRecord(item)) return item
    if ('children' in item) {
      if (!Array.isArray(item.children)) return { ...item }
      return { ...item, children: normalizeProAdminPages(item.children, opts) }
    }
    const routeUrl = typeof item.url === 'string' ? item.url : undefined
    const schema = normalizeProRouteSchema(item.schema, { ...opts, routeUrl })
    const out: Record<string, unknown> = { ...item, schema }
    if (isPlainRecord(schema) && schema.type === 'pro-login') {
      if (out.bare === undefined) out.bare = true
      if (out.visible === undefined) out.visible = false
    }
    return out
  })
}

/** 收集 `pages` 中所有 `pro-login` 路由的 `url`（顺序与菜单声明一致，首项作为默认登录入口）。 */
export function collectProLoginRouteUrls(pages: unknown, opts: Omit<NormalizePageOptions, 'routeUrl'> = {}): string[] {
  if (!Array.isArray(pages)) return []
  const urls: string[] = []
  for (const item of pages) {
    if (!isPlainRecord(item)) continue
    if (Array.isArray(item.children)) {
      for (const u of collectProLoginRouteUrls(item.children, opts)) {
        if (!urls.includes(u)) urls.push(u)
      }
      continue
    }
    if (typeof item.url !== 'string') continue
    const norm = normalizeProRouteSchema(item.schema, { ...opts, routeUrl: item.url })
    if (isPlainRecord(norm) && norm.type === 'pro-login' && !urls.includes(item.url)) urls.push(item.url)
  }
  return urls
}

function cleanEndpoint(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null
  return trimmed.split('?')[0] || null
}

function collectFormEndpoints(node: unknown, into: Set<string>): void {
  if (Array.isArray(node)) {
    for (const item of node) collectFormEndpoints(item, into)
    return
  }
  if (!isPlainRecord(node)) return
  if (node.type === 'form') {
    const fromApi = isPlainRecord(node.api)
      ? cleanEndpoint(node.api.url) || cleanEndpoint(node.api.operation)
      : cleanEndpoint(node.api)
    const ep = fromApi || cleanEndpoint(node.operation)
    if (ep) into.add(ep)
  }
  // 只下钻页面插槽容器，不碰 api / slider / sendCode 内部结构，避免把发码或滑块接口当登录接口。
  for (const key of ['body', 'panel', 'columns', 'steps', 'items']) {
    if (key in node) collectFormEndpoints(node[key], into)
  }
}

/** 推导指定路由页（如强制改密页 `url`）内所有表单提交接口白名单（url/operation 去 query）。 */
export function inferProFormEndpointsForRoute(pages: unknown, routeUrl: string): string[] {
  const targetPath = String(routeUrl || '').split(/[?#]/)[0].replace(/\/+$/, '') || '/'
  const endpoints = new Set<string>()
  const visit = (items: unknown) => {
    if (!Array.isArray(items)) return
    for (const item of items) {
      if (!isPlainRecord(item)) continue
      if (Array.isArray(item.children)) visit(item.children)
      const itemPath = typeof item.url === 'string' ? item.url.split(/[?#]/)[0].replace(/\/+$/, '') || '/' : ''
      if (itemPath && itemPath === targetPath) collectFormEndpoints(item.schema, endpoints)
    }
  }
  visit(pages)
  return [...endpoints]
}

/** 从登录页配置推导登录接口白名单（优先顶层 `api`/`operation`，再扫 `panel`/`body` 中的表单提交接口）。 */
export function inferProLoginEndpoints(pages: unknown): string[] {
  if (!Array.isArray(pages)) return []
  const endpoints = new Set<string>()
  const visit = (items: unknown[]) => {
    for (const item of items) {
      if (!isPlainRecord(item)) continue
      if (Array.isArray(item.children)) {
        visit(item.children)
        continue
      }
      const raw = item.schema
      if (!isPlainRecord(raw)) continue
      const norm = normalizeProRouteSchema(raw, {
        routeUrl: typeof item.url === 'string' ? item.url : undefined,
        loginRoutes: collectProLoginRouteUrls(pages),
      })
      if (!isPlainRecord(norm) || norm.type !== 'pro-login') continue
      const topApi = isPlainRecord(norm.api)
        ? cleanEndpoint(norm.api.url) || cleanEndpoint(norm.api.operation)
        : cleanEndpoint(norm.api)
      const topEndpoint = topApi || cleanEndpoint(norm.operation)
      if (topEndpoint) endpoints.add(topEndpoint)
      collectFormEndpoints(norm.panel, endpoints)
      collectFormEndpoints(norm.body, endpoints)
    }
  }
  visit(pages)
  return [...endpoints]
}
