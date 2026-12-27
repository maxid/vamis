import type { AdminStyleConfig } from '@maxid-open/vamis-pro'

export const PRO_APPEARANCE_KEY = 'vamis-pro-appearance'

const STYLE_KEYS = ['layout', 'sidebarWidth', 'headerHeight', 'sidebarFolded', 'appearance'] as const
const APPEARANCE_KEYS = ['theme', 'dark', 'density', 'chromeRadius', 'brandColor'] as const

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
  for (const [key, min, max] of [['sidebarWidth', 160, 480], ['headerHeight', 48, 96]] as const) {
    if (input[key] === undefined) continue
    const n = input[key]
    if (!Number.isInteger(n) || (n as number) < min || (n as number) > max) throw new Error(`INVALID_STYLE: ${key}`)
    style[key] = n as number
  }
  if (input.sidebarFolded !== undefined) {
    if (typeof input.sidebarFolded !== 'boolean') throw new Error('INVALID_STYLE: sidebarFolded')
    style.sidebarFolded = input.sidebarFolded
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
      Object.assign(appearance, { [key]: value })
    }
    style.appearance = appearance
  }
  return style
}

export function readAppearanceConfig(): AdminStyleConfig {
  try {
    const raw = localStorage.getItem(PRO_APPEARANCE_KEY)
    return raw ? parseAppearanceConfig(JSON.parse(raw)) : {}
  } catch {
    return {}
  }
}

export function writeAppearanceConfig(style: AdminStyleConfig) {
  localStorage.setItem(PRO_APPEARANCE_KEY, JSON.stringify(style))
}
