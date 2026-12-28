/**
 * `basePath` 内外路径前缀换算纯函数（零运行时依赖，服务端/测试/浏览器均可直接用）：
 * - 外层（浏览器地址栏 / vue-router / 外层 env.location）：始终带完整 `basePath` 前缀；
 * - 内层（`pro-admin` 内部 `App`、`pages[].url`、内部守卫）：使用去掉 `basePath` 后的内部路径。
 * 幂等设计：已经带前缀的 `to` 不会重复叠加前缀；外部 URL（`http://`、协议相对 `//`）原样放行。
 */

export interface PathPrefixLocation {
  pathname: string
  search: string
  hash: string
}

/** 规范化前缀：空或 `'/'` 归一为 `''`，其余保证以单个 `/` 开头且无尾斜杠。 */
export function normalizeBasePath(input?: unknown): string {
  if (typeof input !== 'string') return ''
  const trimmed = input.trim().split(/[?#]/)[0].replace(/\/+$/, '')
  if (!trimmed || trimmed === '/') return ''
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`
}

function isExternalUrl(raw: string): boolean {
  return /^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(raw)
}

/** 把内部跳转目标拼上 `basePath` 外层前缀（保留 query/hash，外部链接原样返回）。 */
export function joinBasePath(basePath: string, to: string): string {
  const base = normalizeBasePath(basePath)
  let raw = String(to ?? '').trim()
  if (!raw) raw = '/'
  if (isExternalUrl(raw)) return raw
  if (raw.startsWith('#')) {
    if (!raw.startsWith('#/')) return raw
    raw = raw.slice(1)
  }
  let path = raw
  let suffix = ''
  const sIdx = raw.search(/[?#]/)
  if (sIdx >= 0) {
    path = raw.slice(0, sIdx)
    suffix = raw.slice(sIdx)
  }
  if (!path.startsWith('/')) path = `/${path}`
  const cleanPath = path.replace(/\/+$/, '') || '/'
  if (!base) return `${cleanPath === '/' ? '/' : cleanPath}${suffix}`
  if (cleanPath === base || cleanPath.startsWith(`${base}/`)) return `${cleanPath}${suffix}`
  const joined = cleanPath === '/' ? base : `${base}${cleanPath}`
  return `${joined || '/'}${suffix}`
}

/** 去掉外层路径的 `basePath` 前缀；空结果回退 `'/'`，若传入 `homePath` 且命中应用根则回退到内部首页。 */
export function stripBasePath(basePath: string, pathname: string, homePath?: string): string {
  const base = normalizeBasePath(basePath)
  let p = String(pathname || '/').trim() || '/'
  if (!p.startsWith('/')) p = `/${p}`
  p = p.replace(/\/+$/, '') || '/'
  let inner = p
  if (base && (p === base || p.startsWith(`${base}/`))) {
    inner = p.slice(base.length) || '/'
  }
  if (inner === '/' && homePath && homePath !== '/') {
    const h = homePath.startsWith('/') ? homePath : `/${homePath}`
    return h
  }
  return inner
}

/** 把外层 location 快照换算为内部 App 使用的 location 快照（`hash` 置空，避免 `#/` 劫持 pathname 路由）。 */
export function stripBasePathLocation(
  basePath: string,
  loc: { pathname?: string; search?: string; hash?: string },
  homePath?: string,
): PathPrefixLocation {
  const rawSearch = String(loc.search || '')
  return {
    pathname: stripBasePath(basePath, String(loc.pathname || '/'), homePath),
    search: rawSearch ? (rawSearch.startsWith('?') ? rawSearch : `?${rawSearch}`) : '',
    hash: '',
  }
}
