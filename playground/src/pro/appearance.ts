import type { AdminStyleConfig } from '@maxid-open/vamis-pro'
import { hydrateSiteChrome, parseThemePack, PRO_APPEARANCE_KEY, writeSiteChrome } from '../docs/site-chrome'

export { PRO_APPEARANCE_KEY }

const STYLE_KEYS = [
  'layout', 'brandPlacement', 'breadcrumbPlacement', 'asideDark', 'sidebarWidth', 'headerHeight', 'sidebarFolded', 'showFooter', 'showAsideFooter', 'appearance',
  'contentWidth', 'contentMaxWidth', 'showHeader', 'showMenu', 'menuHeader', 'fixedHeader',
] as const
const APPEARANCE_KEYS = ['theme', 'dark', 'density', 'chromeRadius', 'brandColor', 'colorWeak', 'grayMode'] as const

/** 各主题包 `--colors-brand-5`，取消自定义品牌色后取色器回显当前包默认色。 */
export const THEME_BRAND_COLOR = {
  cxd: '#2468f2',
  antd: '#1677ff',
  ang: '#7266ba',
  green: '#007617',
  amber: '#9b4500',
  gold: '#8f6a00',
} as const

export function themeBrandColor(theme?: string) {
  return THEME_BRAND_COLOR[theme as keyof typeof THEME_BRAND_COLOR] ?? THEME_BRAND_COLOR.cxd
}

function plain(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/** 设计器只接受应用级样式子集；越界字段直接拒绝，调用方不得覆盖已保存配置。 */
export function parseAppearanceConfig(input: unknown): AdminStyleConfig {
  if (!plain(input)) throw new Error('INVALID_STYLE')
  for (const key of Object.keys(input)) {
    if (!STYLE_KEYS.includes(key as typeof STYLE_KEYS[number])) throw new Error(`UNSUPPORTED_STYLE: ${key}`)
  }
  const style: AdminStyleConfig = {}
  if (input.layout !== undefined) {
    if (input.layout !== 'side' && input.layout !== 'top' && input.layout !== 'mix') throw new Error('INVALID_STYLE: layout')
    style.layout = input.layout
  }
  if (input.brandPlacement !== undefined) {
    if (input.brandPlacement !== 'header' && input.brandPlacement !== 'aside') throw new Error('INVALID_STYLE: brandPlacement')
    style.brandPlacement = input.brandPlacement
  }
  if (input.breadcrumbPlacement !== undefined) {
    if (input.breadcrumbPlacement !== 'main' && input.breadcrumbPlacement !== 'header') throw new Error('INVALID_STYLE: breadcrumbPlacement')
    style.breadcrumbPlacement = input.breadcrumbPlacement
  }
  if (input.asideDark !== undefined) {
    if (typeof input.asideDark !== 'boolean') throw new Error('INVALID_STYLE: asideDark')
    style.asideDark = input.asideDark
  }
  for (const [key, min, max] of [['sidebarWidth', 160, 480], ['headerHeight', 48, 96], ['contentMaxWidth', 960, 1920]] as const) {
    if (input[key] === undefined) continue
    const n = input[key]
    if (!Number.isInteger(n) || (n as number) < min || (n as number) > max) throw new Error(`INVALID_STYLE: ${key}`)
    style[key] = n as number
  }
  if (input.contentWidth !== undefined) {
    if (input.contentWidth !== 'fluid' && input.contentWidth !== 'fixed') throw new Error('INVALID_STYLE: contentWidth')
    style.contentWidth = input.contentWidth
  }
  for (const key of ['showHeader', 'showMenu', 'menuHeader', 'fixedHeader'] as const) {
    if (input[key] === undefined) continue
    if (typeof input[key] !== 'boolean') throw new Error(`INVALID_STYLE: ${key}`)
    style[key] = input[key]
  }
  if (input.sidebarFolded !== undefined) {
    if (typeof input.sidebarFolded !== 'boolean') throw new Error('INVALID_STYLE: sidebarFolded')
    style.sidebarFolded = input.sidebarFolded
  }
  if (input.showFooter !== undefined) {
    if (typeof input.showFooter !== 'boolean') throw new Error('INVALID_STYLE: showFooter')
    style.showFooter = input.showFooter
  }
  if (input.showAsideFooter !== undefined) {
    if (typeof input.showAsideFooter !== 'boolean') throw new Error('INVALID_STYLE: showAsideFooter')
    style.showAsideFooter = input.showAsideFooter
  }
  if (input.appearance !== undefined) {
    if (!plain(input.appearance)) throw new Error('INVALID_STYLE: appearance')
    const appearance: NonNullable<AdminStyleConfig['appearance']> = {}
    for (const [key, value] of Object.entries(input.appearance)) {
      if (!APPEARANCE_KEYS.includes(key as typeof APPEARANCE_KEYS[number])) throw new Error(`UNSUPPORTED_STYLE: appearance.${key}`)
      if (key === 'theme' && !['cxd', 'antd', 'ang', 'green', 'amber', 'gold'].includes(String(value))) throw new Error('INVALID_STYLE: theme')
      if (key === 'dark' && typeof value !== 'boolean') throw new Error('INVALID_STYLE: dark')
      if (key === 'density' && value !== 'compact' && value !== 'comfortable') throw new Error('INVALID_STYLE: density')
      if (key === 'chromeRadius' && value !== 'default' && value !== 'round') throw new Error('INVALID_STYLE: chromeRadius')
      if (key === 'brandColor' && (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value))) throw new Error('INVALID_STYLE: brandColor')
      if ((key === 'colorWeak' || key === 'grayMode') && typeof value !== 'boolean') throw new Error(`INVALID_STYLE: ${key}`)
      Object.assign(appearance, { [key]: value })
    }
    style.appearance = appearance
  }
  return style
}

function overlaySiteChrome(style: AdminStyleConfig): AdminStyleConfig {
  const chrome = hydrateSiteChrome()
  return {
    ...style,
    appearance: {
      ...style.appearance,
      theme: chrome.pack,
      dark: chrome.dark,
      density: chrome.density,
    },
  }
}

function persistProLayout(style: AdminStyleConfig) {
  const appearance = { ...(style.appearance ?? {}) }
  delete appearance.theme
  delete appearance.dark
  delete appearance.density
  const stored: AdminStyleConfig = { ...style }
  if (Object.keys(appearance).length) stored.appearance = appearance
  else delete stored.appearance
  localStorage.setItem(PRO_APPEARANCE_KEY, JSON.stringify(stored))
}

export function readAppearanceConfig(): AdminStyleConfig {
  try {
    const raw = localStorage.getItem(PRO_APPEARANCE_KEY)
    return overlaySiteChrome(raw ? parseAppearanceConfig(JSON.parse(raw)) : {})
  } catch {
    return overlaySiteChrome({})
  }
}

export function writeAppearanceConfig(style: AdminStyleConfig) {
  const appearance = style.appearance
  if (appearance && (appearance.theme !== undefined || appearance.dark !== undefined || appearance.density !== undefined)) {
    writeSiteChrome({
      pack: appearance.theme !== undefined ? parseThemePack(appearance.theme) : undefined,
      dark: appearance.dark,
      density: appearance.density,
    })
  }
  persistProLayout(style)
}
