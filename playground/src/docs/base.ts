function trimSlash(link: string): string {
  if (link === '/') return link
  return link.replace(/\/+$/, '') || '/'
}

/** 站点根路径加上 Vite `base`（GitHub Pages 是 `/vamis/`）。相对路径不动。 */
export function withBase(url: string, base = import.meta.env.BASE_URL || '/'): string {
  if (!url || /^(https?:|data:|blob:|mailto:|#|\/\/)/i.test(url)) return url
  if (!url.startsWith('/')) return url
  const prefix = base.endsWith('/') ? base : `${base}/`
  return `${prefix}${url.slice(1)}`
}

const DOC_ASSET_PREFIXES = ['/examples/', '/audio/', '/diagrams/', '/pro-docs/'] as const

/** 文档 schema 里的根路径静态资源要带 Vite base（GitHub Pages 为 `/vamis/`），其余字符串保持原样。 */
export function withDocAssetBase<T>(value: T, base = import.meta.env.BASE_URL || '/'): T {
  if (typeof value === 'string') {
    return (DOC_ASSET_PREFIXES.some((prefix) => value.startsWith(prefix)) ? withBase(value, base) : value) as T
  }
  if (Array.isArray(value)) return value.map((item) => withDocAssetBase(item, base)) as T
  if (value && typeof value === 'object') {
    const next: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      next[key] = withDocAssetBase(item, base)
    }
    return next as T
  }
  return value
}

/** SDK 静态页（`/sdk/compare.html`）不是 Vue 路由。 */
export function isStaticAssetHref(href: string): boolean {
  if (!href || /^(https?:|data:|blob:|mailto:|#|\/\/)/i.test(href)) return false
  const path = href.split(/[?#]/)[0] || ''
  return /(?:^|\/)sdk\//.test(path)
}

function splitHash(link: string): { path: string; hash: string } {
  const idx = link.indexOf('#')
  if (idx < 0) return { path: link, hash: '' }
  return { path: link.slice(0, idx), hash: link.slice(idx) }
}

/** `fromRel` 是 md 相对 website/src 的路径，如 `/components/cards.md`。`./service` → `/components/service`。 */
export function playgroundHref(link: string, fromRel = ''): string {
  if (!link || link.startsWith('http') || link.startsWith('#') || link.startsWith('mailto:')) return link
  const { path, hash } = splitHash(link)
  // Pro 专属营销页与全站示例是真实 Vue 路由，不加 /docs 前缀；其余 /pro/* 指南仍映射到 /docs/pro/*
  if (path === '/pro' || path === '/pro/' || path === '/pro/demo' || path.startsWith('/pro/demo/') || path === '/pro/scene-demo' || path.startsWith('/pro/scene-demo/')) {
    return trimSlash(path) + hash
  }
  if (
    path.startsWith('/components') ||
    path.startsWith('/style') ||
    path.startsWith('/docs') ||
    path.startsWith('/editor') ||
    path.startsWith('/examples') ||
    path.startsWith('/sdk')
  ) {
    return trimSlash(path) + hash
  }
  if (path === '/' || path === '') return `/${hash}`
  const relative = path.startsWith('./') || path.startsWith('../') || (path !== '' && !path.startsWith('/'))
  if (relative && fromRel) {
    const dir = fromRel.replace(/\/[^/]+$/, '') || '/'
    const base = `https://vamis.local${dir.endsWith('/') ? dir : `${dir}/`}`
    try {
      return trimSlash(new URL(path, base).pathname) + hash
    } catch {
      /* fall through */
    }
  }
  if (path.startsWith('./')) return trimSlash(`/${path.slice(2)}`) + hash
  return trimSlash(`/docs${path.startsWith('/') ? path : `/${path}`}`) + hash
}

/** 文档 `<a href>`：SDK 静态页要带 Vite base，否则 GitHub Pages 会跳到站点根外。 */
export function docHref(link: string, base = import.meta.env.BASE_URL || '/', fromRel = ''): string {
  const next = playgroundHref(link, fromRel)
  if (isStaticAssetHref(next)) return withBase(next, base)
  return next
}
