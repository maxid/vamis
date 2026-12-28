import type { PlainObject, SchemaNode } from '../types'

const packs = ['cxd', 'antd', 'ang', 'green', 'amber', 'gold']
export type Appearance = {
  theme?: string
  dark?: boolean
  density?: string
  chromeRadius?: string
  brandColor?: string
}

/** 校验并归一 appearance 白名单字段；非对象输入返回 undefined，空结果返回 {}。 */
export function normalizeAppearanceFields(input: unknown): Appearance | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined
  const style = input as PlainObject
  const out: Appearance = {}
  if (typeof style.theme === 'string' && packs.includes(style.theme)) out.theme = style.theme
  if (typeof style.dark === 'boolean') out.dark = style.dark
  if (style.density === 'compact' || style.density === 'comfortable') out.density = style.density
  if (style.chromeRadius === 'round' || style.chromeRadius === 'default') out.chromeRadius = style.chromeRadius
  if (typeof style.brandColor === 'string' && /^#[\da-f]{6}$/i.test(style.brandColor)) out.brandColor = style.brandColor.toLowerCase()
  return out
}

/** 只有显式接管视口的根 App 可以更改文档主题（浮层会被传送至 body）。 */
export function appAppearance(schema: SchemaNode): Appearance | undefined {
  if (!schema || typeof schema !== 'object' || schema.type !== 'app' || schema.viewport !== true) return undefined
  const a = normalizeAppearanceFields(schema.appearance)
  if (!a) return undefined
  return { theme: a.theme, dark: a.dark, density: a.density, chromeRadius: a.chromeRadius, brandColor: a.brandColor }
}

/** 由品牌色计算 1–10 色阶 CSS 变量：品牌 5 为原色，向两端插值；暗色反转高低阶。 */
export function brandScaleVars(color: string, dark: boolean): Record<string, string> {
  const out: Record<string, string> = {}
  if (!/^#[\da-f]{6}$/i.test(color)) return out
  const channels = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))
  for (let i = 1; i <= 10; i++) {
    const key = `--colors-brand-${i}`
    const end = (i > 5) !== dark ? 255 : 0
    const weight = Math.abs(i - 5) * (end ? 0.19 : 0.15)
    const shade = channels.map(c => Math.round(c + (end - c) * weight).toString(16).padStart(2, '0')).join('')
    out[key] = i === 5 ? color.toLowerCase() : `#${shade}`
  }
  return out
}

const owners = new Map<symbol, Appearance>()
let restore: (() => void) | undefined

/** 后挂载的全屏应用接管主题；释放时恢复前一层及宿主原有内联变量。 */
export function syncAppAppearance(owner: symbol, appearance?: Appearance) {
  if (typeof document === 'undefined') return
  if (appearance) owners.set(owner, appearance)
  else if (!owners.delete(owner)) return
  restore?.()
  restore = undefined
  const current = [...owners.values()].at(-1)
  if (!current) return
  const root = document.documentElement
  const undo: Array<() => void> = []
  function attr(key: string, value: string) {
    const previous = root.getAttribute(key)
    undo.push(() => previous === null ? root.removeAttribute(key) : root.setAttribute(key, previous))
    root.setAttribute(key, value)
  }
  if (current.theme) {
    attr('data-theme', current.theme)
    attr('data-accent', ['green', 'amber', 'gold'].includes(current.theme) ? current.theme : 'blue')
  }
  if (current.density) attr('data-density', current.density)
  if (current.dark !== undefined) {
    const previous = root.classList.contains('dark')
    undo.push(() => root.classList.toggle('dark', previous))
    root.classList.toggle('dark', current.dark)
  }
  if (current.brandColor) {
    const dark = current.dark ?? root.classList.contains('dark')
    for (const [key, value] of Object.entries(brandScaleVars(current.brandColor, dark))) {
      const previous = root.style.getPropertyValue(key)
      const priority = root.style.getPropertyPriority(key)
      undo.push(() => root.style.setProperty(key, previous, priority))
      root.style.setProperty(key, value)
    }
  }
  restore = () => undo.forEach(fn => fn())
}
