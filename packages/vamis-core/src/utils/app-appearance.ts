import type { SchemaNode } from '../types'

const packs = ['cxd', 'antd', 'ang', 'green', 'amber', 'gold']

/** 只有显式接管视口的根 App 可以更改文档主题（浮层会被传送至 body）。 */
export function appAppearance(schema: SchemaNode) {
  if (!schema || typeof schema !== 'object' || schema.type !== 'app' || schema.viewport !== true) return
  const style = schema.appearance
  if (!style || typeof style !== 'object' || Array.isArray(style)) return
  return {
    theme: packs.includes(style.theme) ? String(style.theme) : undefined,
    dark: typeof style.dark === 'boolean' ? style.dark as boolean : undefined,
    density: style.density === 'compact' || style.density === 'comfortable' ? String(style.density) : undefined,
    chromeRadius: style.chromeRadius === 'round' || style.chromeRadius === 'default' ? String(style.chromeRadius) : undefined,
    brandColor: typeof style.brandColor === 'string' && /^#[\da-f]{6}$/i.test(style.brandColor) ? String(style.brandColor) : undefined,
  }
}

type Appearance = NonNullable<ReturnType<typeof appAppearance>>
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
    const color = current.brandColor
    const dark = root.classList.contains('dark')
    // 品牌 5 为原色，向两端插值；暗色包反转高低阶。所有组件仍通过原有语义 alias 消费。
    const channels = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))
    for (let i = 1; i <= 10; i++) {
      const key = `--colors-brand-${i}`
      const previous = root.style.getPropertyValue(key)
      const priority = root.style.getPropertyPriority(key)
      undo.push(() => root.style.setProperty(key, previous, priority))
      const end = (i > 5) !== dark ? 255 : 0
      const weight = Math.abs(i - 5) * (end ? 0.19 : 0.15)
      const shade = channels.map(c => Math.round(c + (end - c) * weight).toString(16).padStart(2, '0')).join('')
      root.style.setProperty(key, i === 5 ? color : `#${shade}`)
    }
  }
  restore = () => undo.forEach(fn => fn())
}
