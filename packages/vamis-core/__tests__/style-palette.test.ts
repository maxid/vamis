import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// 色盘 helper 守卫：Vamis 的 text / bg / border 色盘表要逐档对上 Amis 6.13.0 的
// `_variables.scss` `$colors` 与 `helper/{typography,background,border}/_*-color.scss`。
// 口径见 docs/superpowers/specs/2026-11-15-vamis-style-standard.md 与
// docs/superpowers/specs/2026-10-21-vamis-style-system.md §0.1。
const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(resolve(here, rel), 'utf8')
const paletteCss = read('../../vamis-ui/src/helpers-palette.css')
const utilityCss = read('../../vamis-ui/src/helpers-utility.css')

const PALETTE_NAMES = ['gray', 'red', 'yellow', 'green', 'blue', 'cyan', 'indigo', 'purple', 'pink']
const SHADES = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900']

/** `helpers-palette.css` 第一段（默认态，不含 media query / 状态前缀）的规则。 */
const defaultRules = new Map<string, string>()
{
  const first = paletteCss.split('@media (max-width: 767px)')[0]
  for (const match of first.matchAll(/^\s*\.([\w-]+) \{ ([^}]+) \};?$/gm)) {
    defaultRules.set(match[1], match[2].trim().replace(/;$/, ''))
  }
}

const PAGES = [
  { prefix: 'text-', file: '../../../website/src/style/typography/text-color.md', amisCount: 102, vamisExtra: 3 },
  { prefix: 'bg-', file: '../../../website/src/style/background/background-color.md', amisCount: 121, vamisExtra: 3 },
  { prefix: 'border-', file: '../../../website/src/style/border/border-color.md', amisCount: 102, vamisExtra: 3 },
]

function docRows(doc: string, prefix: string) {
  const main = doc.split('## 与 Amis 的差异')[0]
  const rows = new Map<string, string>()
  for (const match of main.matchAll(/^\| `([^`]+)` \| `([^`]+)`/gm)) {
    if (match[1].startsWith(prefix)) rows.set(match[1], match[2].trim().replace(/;$/, ''))
  }
  return rows
}

describe('style palette: Amis 6.13.0 parity', () => {
  it('ships the full Amis class counts per color channel', () => {
    const count = (prefix: string) => [...defaultRules.keys()].filter((name) => name.startsWith(prefix)).length
    expect(count('text-')).toBe(102)
    expect(count('bg-')).toBe(121)
    expect(count('border-')).toBe(102) // Amis 100 + Vamis border-transparent / border-current
  })

  it('includes light / dark that were missing from the tables', () => {
    expect(defaultRules.get('text-light')).toBe('color: #f8f9fa')
    expect(defaultRules.get('text-dark')).toBe('color: #343a40')
    expect(defaultRules.get('bg-light')).toBe('background-color: #f8f9fa')
    expect(defaultRules.get('bg-dark')).toBe('background-color: #343a40')
    expect(defaultRules.get('border-black')).toBe('border-color: #000')
    expect(defaultRules.get('border-white')).toBe('border-color: #fff')
    expect(defaultRules.get('border-info')).toBe('border-color: var(--info)')
    expect(defaultRules.get('border-warning')).toBe('border-color: var(--warning)')
    expect(defaultRules.get('border-light')).toBe('border-color: #f8f9fa')
    expect(defaultRules.get('border-dark')).toBe('border-color: #343a40')
  })

  it('emits bg-<palette>-transparent / bg-<palette>-current like Amis bg-colors-map', () => {
    for (const name of PALETTE_NAMES) {
      expect(defaultRules.get(`bg-${name}-transparent`), name).toBe('background: transparent')
      expect(defaultRules.get(`bg-${name}-current`), name).toBe('background: currentColor')
      // Amis 只有背景色递归发 transparent / current，文字 / 边框不跟着发。
      expect(defaultRules.has(`text-${name}-transparent`), name).toBe(false)
      expect(defaultRules.has(`border-${name}-transparent`), name).toBe(false)
    }
    expect(paletteCss).toContain('.hover\\:bg-gray-transparent:hover { background: transparent; }')
    expect(paletteCss).toContain('.pc\\:bg-gray-current { background: currentColor; }')
    expect(paletteCss).toContain('.m\\:bg-red-transparent { background: transparent; }')
    expect(paletteCss).toContain('.group:hover .group-hover\\:bg-blue-current { background: currentColor; }')
  })

  it('uses the background shorthand for transparent / current', () => {
    expect(defaultRules.get('bg-transparent')).toBe('background: transparent')
    expect(defaultRules.get('bg-current')).toBe('background: currentColor')
    expect(defaultRules.get('bg-none')).toBe('background: none !important')
    expect(defaultRules.get('bg-gray-200')).toBe('background-color: #e5e7eb')
    expect(defaultRules.get('bg-green-700')).toBe('background-color: #047857')
  })

  it('keeps every palette shade at the Amis hex value', () => {
    for (const name of PALETTE_NAMES) {
      for (const shade of SHADES) {
        expect(defaultRules.get(`text-${name}-${shade}`), `text-${name}-${shade}`).toMatch(
          /^color: #[0-9a-f]{6}$/,
        )
        expect(defaultRules.get(`bg-${name}-${shade}`), `bg-${name}-${shade}`).toMatch(
          /^background-color: #[0-9a-f]{6}$/,
        )
        expect(defaultRules.get(`border-${name}-${shade}`), `border-${name}-${shade}`).toMatch(
          /^border-color: #[0-9a-f]{6}$/,
        )
      }
    }
  })

  it('doc tables list exactly the palette classes with matching declarations', () => {
    for (const page of PAGES) {
      const doc = read(page.file)
      const rows = docRows(doc, page.prefix)
      const cssNames = [...defaultRules.keys()].filter((name) => name.startsWith(page.prefix))
      for (const name of cssNames) {
        expect(rows.get(name), `${page.file} missing row ${name}`).toBe(defaultRules.get(name))
      }
      const extras = [...rows.keys()].filter((name) => !defaultRules.has(name))
      expect(extras.length, page.file).toBe(page.vamisExtra)
      for (const name of extras) {
        // Vamis 语义扩展定义在 helpers-utility.css，必须是真正存在的规则。
        expect(utilityCss, `${name} missing from helpers-utility.css`).toMatch(
          new RegExp(`\\.${name.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')} \\{[^}]+\\}`),
        )
      }
      expect(rows.size, page.file).toBe(page.amisCount + page.vamisExtra)
    }
  })

  it('text-secondary is documented and defined once, on the shared text token', () => {
    expect(defaultRules.get('text-secondary')).toBe('color: var(--text-secondary)')
    expect(defaultRules.get('bg-secondary')).toBe('background-color: var(--secondary)')
    expect(defaultRules.get('border-secondary')).toBe('border-color: var(--secondary)')
    expect(utilityCss).not.toContain('.text-secondary')
    expect(utilityCss).not.toContain('var(--secondary-foreground)')
    const doc = read('../../../website/src/style/typography/text-color.md')
    expect(doc).toContain('| `text-secondary` | `color: var(--text-secondary)` |')
    expect(doc).not.toContain('；Amis')
  })

  it('does not duplicate palette color helpers across utility / palette CSS', () => {
    const utility = utilityCss.slice(utilityCss.indexOf('@layer components'))
    const utilityClasses = new Set(
      [...utility.matchAll(/^\s*\.([a-z][\w-]+) \{/gm)].map((match) => match[1]),
    )
    const duplicates = [...utilityClasses].filter(
      (name) => /^(?:text|bg|border)-/.test(name) && defaultRules.has(name),
    )
    expect(duplicates).toEqual([])
    expect(utilityCss).toContain('.border-destructive { border-color: var(--destructive); }')
  })

  it('marks the three color pages complete and records the Amis differences', () => {
    for (const page of PAGES) {
      const doc = read(page.file)
      expect(doc, page.file).toContain('实现进度 90% · 已完成')
      expect(doc, page.file).toContain('## 与 Amis 的差异')
      expect(doc, page.file).toContain('Amis 6.13.0')
      expect(doc, page.file).not.toContain('实现进度 55%')
    }
    const text = read('../../../website/src/style/typography/text-color.md')
    expect(text).toContain('| `text-light` | `color: #f8f9fa` |')
    expect(text).toContain('| `text-dark` | `color: #343a40` |')
    const bg = read('../../../website/src/style/background/background-color.md')
    expect(bg).toContain('| `bg-gray-transparent` | `background: transparent` |')
    expect(bg).toContain('| `bg-pink-current` | `background: currentColor` |')
    expect(bg).toContain('| `bg-light` | `background-color: #f8f9fa` |')
    expect(bg).toContain('| `bg-dark` | `background-color: #343a40` |')
    const border = read('../../../website/src/style/border/border-color.md')
    for (const row of [
      '| `border-black` | `border-color: #000` |',
      '| `border-white` | `border-color: #fff` |',
      '| `border-info` | `border-color: var(--info)` |',
      '| `border-warning` | `border-color: var(--warning)` |',
      '| `border-light` | `border-color: #f8f9fa` |',
      '| `border-dark` | `border-color: #343a40` |',
    ]) {
      expect(border).toContain(row)
    }
  })
})
