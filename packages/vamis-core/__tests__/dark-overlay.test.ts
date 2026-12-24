import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// 「深色浮层回归」的静态守卫：浮层 / chrome 的深色不能靠逐渲染器再写一套 `.dark .vamis-xxx`
// 皮肤，只能让分层 token 在 `.dark` 下走 Amis 的中性阶（Amis 6.13.0 `_properties.scss` /
// `_breadcrumb.scss` / `_tooltip.scss` / `_toast.scss` / `_dropdown.scss`）。
const here = dirname(fileURLToPath(import.meta.url))
const css = readFileSync(resolve(here, '../../vamis-ui/src/styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const themesCss = readFileSync(resolve(here, '../../vamis-ui/src/themes.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

function block(source: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = source.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`))
  expect(match, selector).toBeTruthy()
  return match![1]
}

describe('dark overlay tokens: shared neutral scale, not light-only ink', () => {
  it('themes.css reverses neutral scale in .dark/.dark-theme', () => {
    const dark = themesCss.slice(themesCss.indexOf('.dark,\n[data-theme="dark"]'))
    expect(dark).toContain('--colors-neutral-text-2: #f7f8fa')
    expect(dark).toContain('--colors-neutral-text-11: #182230')
    expect(dark).toContain('--colors-neutral-fill-11: #182230')
    const light = themesCss.slice(0, themesCss.indexOf('.dark,\n[data-theme="dark"]'))
    expect(light).toContain('--colors-neutral-text-2: #151b26')
    expect(light).toContain('--colors-neutral-text-11: #ffffff')
  })

  it('breadcrumb last item follows Amis --Breadcrumb-item-last-color (neutral-text-2)', () => {
    const rule = block(css, '.vamis-breadcrumb__item.is-last .vamis-breadcrumb__item-default')
    expect(rule).toContain('color: var(--colors-neutral-text-2)')
    expect(rule).not.toContain('--image-hover-ink')
  })

  it('breadcrumb dropdown items follow Amis --BreadcrumbDropdown-item-default-color/-bg', () => {
    const item = block(css, '.vamis-breadcrumb__item-dropdown')
    expect(item).toContain('color: var(--colors-neutral-text-2)')
    const li = block(css, '.vamis-breadcrumb__dropdown > li')
    expect(li).toContain('color: var(--colors-neutral-text-2)')
    expect(li).toContain('background-color: var(--colors-neutral-text-11)')
    expect(li).not.toContain('--image-hover-ink')
  })

  it('overlay layers consume theme-reversed shared tokens', () => {
    expect(block(css, '.vamis-tooltip')).toContain('background: var(--tooltip-bg)')
    expect(block(css, '.vamis-dropdown-menu')).toContain('background: var(--select-menu-bg)')
    expect(block(css, '.vamis-toast')).toContain('background: var(--toast-bg)')
    expect(block(css, '.dark')).toContain('--tooltip-bg: var(--background)')
    expect(block(css, '.dark')).toContain('--background: var(--colors-neutral-fill-canvas)')
    expect(block(css, '.dark')).toContain('--card: var(--colors-neutral-fill-11)')
    expect(css).toMatch(/--select-menu-bg:\s*var\(--card\)/)
    expect(css).toMatch(/--toast-bg:\s*var\(--card\)/)
    expect(css).toMatch(/--remark-bg:\s*var\(--card\)/)
  })

  it('keeps --white a literal (not a self-cycle) for dark tooltip / mobile toast / badge text', () => {
    // afc028cd 把 :root --white 误改成 var(--white)（自引用 → 整条 token 无效）：
    // 浅色 tooltip--dark、mobile Toast、badge 等吃 --white 的字色全回落到正文色。
    expect(css).toMatch(/--white:\s*#ffffff;/)
    expect(css).not.toMatch(/--white:\s*var\(--white\)/)
    expect(css).toMatch(/--tooltip-fg-dark:\s*var\(--white\)/)
    expect(css).toMatch(/--toast-mobile-color:\s*var\(--white\)/)
    expect(css).toMatch(/--badge-color:\s*var\(--white\)/)
  })

  it('does not add a per-renderer .dark .vamis-xxx skin for breadcrumb or overlays', () => {
    const rendererDarkSkins = [...css.matchAll(/\.dark\s+\.vamis-[\w-]+/g)].map((m) => m[0])
    expect(rendererDarkSkins).toEqual(['.dark .vamis-cal-mobile__mark', '.dark .vamis-cal'])
  })
})
