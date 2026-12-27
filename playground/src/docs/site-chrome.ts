/** 文档站顶栏与 Pro 演示共用默认命名空间的 Vamis 主题 API；旧演示 blob 只在缺键时回填一次。 */
import {
  parseThemePack,
  readThemeChrome,
  themeChromeKeys,
  writeThemeChrome,
  type ThemeChrome,
  type ThemeDensity,
  type ThemePack,
} from '@maxid-open/vamis-core'

export { parseThemePack }
export type { ThemePack }
export type SiteDensity = ThemeDensity
export type SiteChrome = ThemeChrome

const keys = themeChromeKeys()
export const SITE_THEME_KEY = keys.dark
export const SITE_DENSITY_KEY = keys.density
export const SITE_PACK_KEY = keys.pack
export const PRO_APPEARANCE_KEY = 'vamis-pro-appearance'

function peekProChrome(): Partial<SiteChrome> {
  try {
    const raw = localStorage.getItem(PRO_APPEARANCE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as { appearance?: { theme?: unknown; dark?: unknown; density?: unknown } }
    const appearance = parsed.appearance
    if (!appearance || typeof appearance !== 'object') return {}
    const peek: Partial<SiteChrome> = {}
    if (typeof appearance.theme === 'string') peek.pack = parseThemePack(appearance.theme)
    if (typeof appearance.dark === 'boolean') peek.dark = appearance.dark
    if (appearance.density === 'compact' || appearance.density === 'comfortable') peek.density = appearance.density
    return peek
  } catch {
    return {}
  }
}

export function hydrateSiteChrome(): SiteChrome {
  const themeRaw = localStorage.getItem(SITE_THEME_KEY)
  const densityRaw = localStorage.getItem(SITE_DENSITY_KEY)
  const packRaw = localStorage.getItem(SITE_PACK_KEY)
  const legacy = themeRaw == null || densityRaw == null || packRaw == null ? peekProChrome() : {}
  const patch: Partial<SiteChrome> = {}
  if (themeRaw == null && legacy.dark !== undefined) patch.dark = legacy.dark
  if (densityRaw == null && legacy.density) patch.density = legacy.density
  if (packRaw == null && legacy.pack) patch.pack = legacy.pack
  if (patch.dark !== undefined || patch.density !== undefined || patch.pack !== undefined) writeThemeChrome(patch)
  return readThemeChrome()
}

export function writeSiteChrome(partial: Partial<SiteChrome>) {
  return writeThemeChrome(partial)
}

/** 站点 favicon 用 01 Keyline 徽章（白外框在深色标签栏上托出轮廓），色值跟随当前主题包 brand-5；proBadge=true 时叠加金渐变 PRO 角标。 */
export function buildSiteLogoFaviconHref(brandColor: string, proBadge = false): string {
  const plate = /^#[\da-f]{6}$/i.test(brandColor) ? brandColor.toLowerCase() : '#2468f2'
  const defs = proBadge
    ? '<defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="0.45" stop-color="#e8b836"/><stop offset="0.75" stop-color="#fff9e0"/><stop offset="1" stop-color="#c68a12"/></linearGradient></defs>'
    : ''
  const badge = proBadge
    ? '<rect x="33" y="0.5" width="30" height="15" rx="7.5" fill="url(#pg)" stroke="#ffffff" stroke-width="2.5"/>' +
      '<text x="48" y="11.2" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="9.5" font-weight="800" fill="#5b3b00">PRO</text>'
    : ''
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
    defs +
    '<rect width="64" height="64" rx="12" fill="#ffffff"/>' +
    `<rect x="4" y="4" width="56" height="56" rx="8" fill="${plate}"/>` +
    '<g transform="translate(4 4) scale(0.875)" fill="#ffffff">' +
    '<path d="M6 16H18L30 38L36 27L46 34L38 52H22Z"/>' +
    '<path d="M39 23L45 12H57L49 30Z"/>' +
    '</g>' +
    badge +
    '</svg>'
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}
