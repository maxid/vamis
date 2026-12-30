import { brandScaleVars, type Appearance } from './utils/app-appearance'
import { themeTokens } from './theme'
import { resolveCssVars } from './style'
import { THEME_PACKS } from './theme-chrome'
import type { PlainObject } from './types'

/**
 * 统一运行时外观配置：一套纯数据契约供 `VamisRoot`、任意根积木 `appearance` 与壳组件（含 `pro-admin` 局部模式）共同消费。
 * - `pack`：主题包名（`cxd` / `antd` / `ang` / `green` / `amber` / `gold`）；兼容旧写法 `theme: 'green'`（当 `theme` 命中主题包名时自动识别为 `pack`）。
 * - `theme`：经 `registerTheme` 注册的自定义 token 包名（非主题包名字符串时作为 token 包解析）。
 */
export interface RuntimeAppearanceConfig {
  pack?: string
  theme?: string
  dark?: boolean
  density?: 'compact' | 'comfortable' | string
  chromeRadius?: 'default' | 'round' | string
  brandColor?: string
  cssVars?: Record<string, string>
}

function isRecord(value: unknown): value is PlainObject {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isThemePack(value: unknown): value is string {
  return typeof value === 'string' && (THEME_PACKS as readonly string[]).includes(value)
}

/** 归一输入为合法 `RuntimeAppearanceConfig`：过滤未知枚举与非法颜色值，把旧 `theme` 主题包写法映射到 `pack`。 */
export function normalizeRuntimeAppearance(input: unknown): RuntimeAppearanceConfig {
  if (!isRecord(input)) return {}
  const out: RuntimeAppearanceConfig = {}

  if (isThemePack(input.pack)) out.pack = input.pack
  if (isThemePack(input.theme)) {
    out.pack ??= input.theme
  } else if (typeof input.theme === 'string' && input.theme.trim()) {
    out.theme = input.theme.trim()
  }

  if (typeof input.dark === 'boolean') out.dark = input.dark
  if (input.density === 'compact' || input.density === 'comfortable') out.density = input.density
  if (input.chromeRadius === 'round' || input.chromeRadius === 'default') out.chromeRadius = input.chromeRadius
  if (typeof input.brandColor === 'string' && /^#[\da-f]{6}$/i.test(input.brandColor)) {
    out.brandColor = input.brandColor.toLowerCase()
  }
  if (isRecord(input.cssVars)) {
    const vars: Record<string, string> = {}
    for (const [key, value] of Object.entries(input.cssVars)) {
      if (key.startsWith('--') && typeof value === 'string' && value !== '') vars[key] = value
    }
    if (Object.keys(vars).length) out.cssVars = vars
  }
  return out
}

/** 合并外观增量（`cssVars` 按键合并；partial 中值为 `undefined` 的 `cssVars` 键会删除对应覆盖）。 */
export function mergeRuntimeAppearance(
  base: RuntimeAppearanceConfig | undefined,
  partial: Partial<RuntimeAppearanceConfig> | undefined,
): RuntimeAppearanceConfig {
  const a = normalizeRuntimeAppearance(base)
  const out: RuntimeAppearanceConfig = { ...a, ...normalizeRuntimeAppearance(partial) }
  if (partial && typeof partial === 'object') {
    for (const key of Object.keys(partial)) {
      if (partial[key as keyof RuntimeAppearanceConfig] === undefined) delete out[key as keyof RuntimeAppearanceConfig]
    }
  }
  if (partial && typeof partial === 'object' && partial.cssVars != null) {
    const vars: Record<string, string> = { ...(a.cssVars || {}) }
    for (const [k, v] of Object.entries(partial.cssVars)) {
      if (v === undefined || v === '') delete vars[k]
      else if (k.startsWith('--')) vars[k] = String(v)
    }
    if (Object.keys(vars).length) out.cssVars = vars
    else delete out.cssVars
  }
  return out
}

/** 计算外观配置对应的全部内联 CSS 变量（品牌 1–10 色阶 + 自定义 `theme` token 包 + `cssVars` 含别名映射）。 */
export function runtimeAppearanceCssVars(config: RuntimeAppearanceConfig): Record<string, string> {
  const vars: Record<string, string> = {}
  if (config.theme) Object.assign(vars, themeTokens(config.theme))
  if (config.brandColor) Object.assign(vars, brandScaleVars(config.brandColor, config.dark === true))
  Object.assign(vars, resolveCssVars(config.cssVars))
  return vars
}

function accentOfPack(pack?: string): string | undefined {
  if (!pack) return undefined
  return pack === 'green' || pack === 'amber' || pack === 'gold' ? pack : 'blue'
}

/**
 * 把统一外观应用到指定目标元素（不默认触碰 `document`）并返回还原函数。
 * 幂等可重复调用（每次先清理上一次再重放）；`undo` 精确恢复调用前的属性、类名与内联样式值。
 */
export function applyRuntimeAppearance(target: HTMLElement | null | undefined, input: unknown): () => void {
  if (!target) return () => {}
  const config = normalizeRuntimeAppearance(input)
  const prevAttrs = new Map<string, string | null>()
  const recordAttr = (key: string) => {
    if (!prevAttrs.has(key)) prevAttrs.set(key, target.getAttribute(key))
  }
  const setAttr = (key: string, value: string | undefined) => {
    recordAttr(key)
    if (value === undefined) target.removeAttribute(key)
    else target.setAttribute(key, value)
  }

  setAttr('data-theme', config.pack)
  setAttr('data-accent', accentOfPack(config.pack))
  setAttr('data-density', typeof config.density === 'string' ? config.density : undefined)
  setAttr('data-vamis-radius', config.chromeRadius === 'round' ? 'round' : undefined)

  const prevDark = target.classList.contains('dark')
  target.classList.toggle('dark', config.dark === true)

  const cssVars = runtimeAppearanceCssVars(config)
  const prevVars = new Map<string, string>()
  for (const key of Object.keys(cssVars)) prevVars.set(key, target.style.getPropertyValue(key))
  for (const [key, value] of Object.entries(cssVars)) target.style.setProperty(key, value)

  return () => {
    for (const [key, prev] of prevAttrs) {
      if (prev === null) target.removeAttribute(key)
      else target.setAttribute(key, prev)
    }
    target.classList.toggle('dark', prevDark)
    for (const [key, prev] of prevVars) {
      if (prev) target.style.setProperty(key, prev)
      else target.style.removeProperty(key)
    }
  }
}

/** 兼容既有 `Appearance` 类型的类型别名导出，便于调用方迁移。 */
export type { Appearance as LegacyThemeAppearance }
