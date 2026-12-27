/** 宿主主题 chrome：浅深色 / 密度 / 主题包。默认键兼容文档站；命名空间隔离多套低码应用。 */

export const THEME_PACKS = ['cxd', 'antd', 'ang', 'green', 'amber', 'gold'] as const
export type ThemePack = (typeof THEME_PACKS)[number]
export type ThemeDensity = 'compact' | 'comfortable'

export type ThemeChrome = {
  dark: boolean
  density: ThemeDensity
  pack: ThemePack
}

export type ThemeChromeStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export type ThemeChromeOptions = {
  /**
   * 省略或空串：沿用站点默认键 `vamis-theme` / `vamis-density` / `vamis-theme-pack`。
   * 传入合法命名空间后，键变为 `vamis:<namespace>:theme|density|theme-pack`，多套应用互不覆盖。
   */
  namespace?: string
  storage?: ThemeChromeStore
}

export type ThemeChromeTarget = {
  classList: { toggle(token: string, force?: boolean): unknown }
  dataset: { theme?: string; accent?: string; density?: string }
}

const NAMESPACE_PATTERN = /^[A-Za-z0-9._-]{1,64}$/

export function normalizeThemeNamespace(namespace?: string): string {
  const value = String(namespace ?? '').trim()
  if (!value) return ''
  if (!NAMESPACE_PATTERN.test(value)) throw new Error('INVALID_THEME_NAMESPACE')
  return value
}

export function themeChromeKeys(namespace?: string) {
  const ns = normalizeThemeNamespace(namespace)
  if (!ns) {
    return {
      dark: 'vamis-theme',
      density: 'vamis-density',
      pack: 'vamis-theme-pack',
    } as const
  }
  return {
    dark: `vamis:${ns}:theme`,
    density: `vamis:${ns}:density`,
    pack: `vamis:${ns}:theme-pack`,
  } as const
}

export function parseThemePack(value: unknown): ThemePack {
  if (value === 'blue') return 'cxd'
  return THEME_PACKS.includes(value as ThemePack) ? (value as ThemePack) : 'cxd'
}

export function accentOfThemePack(pack: ThemePack): string {
  return pack === 'green' || pack === 'amber' || pack === 'gold' ? pack : 'blue'
}

function storeOf(options?: ThemeChromeOptions): ThemeChromeStore | undefined {
  if (options?.storage) return options.storage
  try {
    if (typeof localStorage === 'undefined') return undefined
    return localStorage
  } catch {
    return undefined
  }
}

export function readThemeChrome(options?: ThemeChromeOptions): ThemeChrome {
  const store = storeOf(options)
  const keys = themeChromeKeys(options?.namespace)
  const themeRaw = store?.getItem(keys.dark) ?? null
  const densityRaw = store?.getItem(keys.density) ?? null
  const packRaw = store?.getItem(keys.pack) ?? null
  return {
    dark: themeRaw === 'dark',
    density: densityRaw === 'comfortable' ? 'comfortable' : 'compact',
    pack: packRaw != null ? parseThemePack(packRaw) : 'cxd',
  }
}

export function writeThemeChrome(partial: Partial<ThemeChrome>, options?: ThemeChromeOptions): ThemeChrome {
  const current = readThemeChrome(options)
  const next: ThemeChrome = {
    dark: partial.dark ?? current.dark,
    density: partial.density ?? current.density,
    pack: partial.pack ?? current.pack,
  }
  const store = storeOf(options)
  if (store) {
    const keys = themeChromeKeys(options?.namespace)
    store.setItem(keys.dark, next.dark ? 'dark' : 'light')
    store.setItem(keys.density, next.density)
    store.setItem(keys.pack, next.pack)
  }
  return next
}

/** 把 chrome 写到主题宿主。缺省是 `html`，因为浮层会传送到 body；嵌套宿主可传入自己的根节点。 */
export function applyThemeChrome(chrome: ThemeChrome, target?: ThemeChromeTarget) {
  const root = target ?? (typeof document === 'undefined' ? undefined : document.documentElement)
  if (!root) return
  root.classList.toggle('dark', chrome.dark)
  root.dataset.theme = chrome.pack
  root.dataset.accent = accentOfThemePack(chrome.pack)
  root.dataset.density = chrome.density
}

export function createThemeChrome(options?: ThemeChromeOptions) {
  const bound = { namespace: options?.namespace, storage: options?.storage }
  return {
    keys: themeChromeKeys(options?.namespace),
    read: () => readThemeChrome(bound),
    write: (partial: Partial<ThemeChrome>) => writeThemeChrome(partial, bound),
    apply(chrome?: ThemeChrome, target?: ThemeChromeTarget) {
      applyThemeChrome(chrome ?? readThemeChrome(bound), target)
    },
  }
}
