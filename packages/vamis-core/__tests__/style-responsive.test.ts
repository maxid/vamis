import { readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// 响应式 helper 守卫：两档断点、Amis helper 全矩阵的 m:/pc: 覆盖与值一致。
// 对照口径见 docs/superpowers/specs/2026-12-29-style-responsive-design-verify.md。
const here = dirname(fileURLToPath(import.meta.url))
const uiSrc = resolve(here, '../../vamis-ui/src')
const readUi = (name: string) => readFileSync(resolve(uiSrc, name), 'utf8')
const helperFiles = readdirSync(uiSrc)
  .filter((name) => /^helpers.*\.css$/.test(name))
  .sort()

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

type Rule = { responsive: boolean; selector: string; declarations: string }

function parseRules(css: string): Rule[] {
  const source = stripComments(css)
  const rules: Rule[] = []
  const stack: string[] = []
  let buffer = ''
  let i = 0
  while (i < source.length) {
    const char = source[i]
    if (char === '{') {
      const header = buffer.replace(/\s+/g, ' ').trim()
      buffer = ''
      if (['@media', '@layer', '@supports', '@keyframes'].some((at) => header.startsWith(at))) {
        stack.push(header)
        i += 1
        continue
      }
      const end = source.indexOf('}', i + 1)
      if (end < 0) break
      const responsive = stack.some((frame) => frame.startsWith('@media'))
      const declarations = source
        .slice(i + 1, end)
        .replace(/\s+/g, ' ')
        .trim()
      for (const selector of header.split(',')) {
        rules.push({
          responsive,
          selector: selector.replace(/\s+/g, ' ').trim(),
          declarations,
        })
      }
      i = end + 1
      continue
    }
    if (char === '}') {
      buffer = ''
      stack.pop()
      i += 1
      continue
    }
    buffer += char
    i += 1
  }
  return rules
}

function declarationSets(rules: Rule[]) {
  const map = new Map<string, Set<string>>()
  for (const rule of rules) {
    const set = map.get(rule.selector) ?? new Set<string>()
    set.add(rule.declarations)
    map.set(rule.selector, set)
  }
  return map
}

const base = new Map<string, Set<string>>()
const responsive = new Map<string, Set<string>>()
const mediaHeaders = new Set<string>()

for (const file of helperFiles) {
  const css = stripComments(readUi(file))
  for (const match of css.matchAll(/@media[^{]+/g)) mediaHeaders.add(match[0].trim())
  const rules = parseRules(css)
  for (const [selector, declarations] of declarationSets(rules.filter((rule) => !rule.responsive))) {
    const set = base.get(selector) ?? new Set<string>()
    for (const decl of declarations) set.add(decl)
    base.set(selector, set)
  }
  for (const [selector, declarations] of declarationSets(rules.filter((rule) => rule.responsive))) {
    const set = responsive.get(selector) ?? new Set<string>()
    for (const decl of declarations) set.add(decl)
    responsive.set(selector, set)
  }
}

const SIMPLE_SELECTOR = /^\.(?:[A-Za-z0-9_-]|\\.)+(?::(?:hover|active|focus|disabled))?(?:\.is-(?:active|disabled))?$/

/**
 * 与 Amis 6.13.0 一致不生成设备前缀的类：
 * - box-sizing / font-family（Amis helper 本身没有 `$devices` 循环）
 * - `_utilities.scss` 的遗留工具类（Amis 也未生成 m:/pc:）
 * - `text-ellipsis` 的响应式只来自 typography helper（仅 text-overflow），
 *   额外 display/overflow/whitespace 来自无设备前缀的 `_utilities.scss`。
 */
const NO_DEVICE = new Set([
  '.Button',
  '.Button:disabled',
  '.Button.is-disabled',
  '.box-border',
  '.box-content',
  '.font-sans',
  '.font-serif',
  '.font-mono',
  '.w-xxs',
  '.w-ssm',
  '.w-xxl',
  '.w-xxxl',
  '.h-xxs',
  '.h-ssm',
  '.h-xxl',
  '.h-xxxl',
  '.text-muted',
  '.text-loud',
  '.text-ellipsis',
  '.pull-left',
  '.pull-right',
  '.pull-none',
  '.b',
  '.b-a',
  '.b-2x',
  '.b-3x',
  '.b-4x',
  '.b-5x',
  '.avatar',
  '.thumb',
  '.thumb-lg',
  '.thumb-md',
  '.thumb-sm',
  '.thumb-xs',
  '.thumb-xxs',
])

describe('style responsive helpers', () => {
  it('uses only the two Amis-aligned device breakpoints', () => {
    const styles = readUi('styles.css')
    expect(styles).toContain('@custom-variant m (@media (max-width: 767px));')
    expect(styles).toContain('@custom-variant pc (@media (min-width: 768px));')
    expect(mediaHeaders).toEqual(new Set(['@media (max-width: 767px)', '@media (min-width: 768px)']))
    for (const file of helperFiles) {
      const css = stripComments(readUi(file))
      expect(css, `${file} max-width breakpoint`).toContain('@media (max-width: 767px)')
      expect(css, `${file} min-width breakpoint`).toContain('@media (min-width: 768px)')
    }
  })

  it('generates paired m:/pc: rules with the same declarations as base for every helper', () => {
    const missing: string[] = []
    const mismatched: string[] = []
    for (const [selector, declarations] of base) {
      if (!SIMPLE_SELECTOR.test(selector)) continue
      if (selector.startsWith('.m\\:') || selector.startsWith('.pc\\:')) continue
      if (NO_DEVICE.has(selector)) continue
      for (const device of ['m', 'pc']) {
        const target = `.${device}\\:${selector.slice(1)}`
        const found = responsive.get(target)
        if (!found) {
          missing.push(target)
          continue
        }
        if (
          found.size !== declarations.size ||
          [...declarations].some((decl) => !found.has(decl))
        ) {
          mismatched.push(target)
        }
      }
    }
    expect(missing).toEqual([])
    expect(mismatched).toEqual([])
  })

  it('keeps every m: selector mirrored by a pc: selector (including state and child combinations)', () => {
    const missing: string[] = []
    const mismatched: string[] = []
    for (const [selector, declarations] of responsive) {
      if (selector.includes('.m\\:')) {
        const target = selector.replace('.m\\:', '.pc\\:')
        const found = responsive.get(target)
        if (!found) missing.push(`${selector} -> ${target}`)
        else if (
          found.size !== declarations.size ||
          [...declarations].some((decl) => !found.has(decl))
        ) {
          mismatched.push(selector)
        }
      } else if (selector.includes('.pc\\:')) {
        const target = selector.replace('.pc\\:', '.m\\:')
        if (!responsive.has(target)) missing.push(`${selector} -> ${target}`)
      }
    }
    expect(missing).toEqual([])
    expect(mismatched).toEqual([])
  })

  it('does not generate device prefixes for box-sizing and font-family like Amis', () => {
    for (const selector of ['.m\\:box-border', '.pc\\:box-content', '.m\\:font-sans', '.pc\\:font-mono']) {
      expect(base.has(selector.replace(/^\.(?:m|pc)\\:/, '.')), selector).toBe(true)
      expect(responsive.has(selector), selector).toBe(false)
    }
  })

  it('ships responsive semantic token helpers and key Amis parity values', () => {
    const semantic: Record<string, string> = {
      'text-foreground': 'color: var(--foreground);',
      'text-muted-foreground': 'color: var(--muted-foreground);',
      'text-primary-foreground': 'color: var(--primary-foreground);',
      'text-destructive': 'color: var(--destructive);',
      'bg-background': 'background-color: var(--background);',
      'bg-card': 'background-color: var(--card);',
      'bg-muted': 'background-color: var(--muted);',
      'bg-destructive': 'background-color: var(--destructive);',
      'border-border': 'border-color: var(--border);',
      'border-input': 'border-color: var(--input);',
      'border-destructive': 'border-color: var(--destructive);',
    }
    for (const [name, declaration] of Object.entries(semantic)) {
      expect(base.get(`.${name}`)?.has(declaration), name).toBe(true)
      expect(responsive.get(`.m\\:${name}`)?.has(declaration), `m:${name}`).toBe(true)
      expect(responsive.get(`.pc\\:${name}`)?.has(declaration), `pc:${name}`).toBe(true)
    }
    // Amis 6.13.0 quirks and alignment values must keep the same responsive value as base.
    expect(responsive.get('.m\\:grid-cols-7')).toEqual(new Set(['grid-template-columns: repeat(6, minmax(0, 1fr));']))
    expect(responsive.get('.pc\\:col-span-11')).toEqual(new Set(['grid-column: span 11 / span 1;']))
    expect(responsive.get('.m\\:justify-start')).toEqual(new Set(['justify-content: flex-start;']))
    expect(responsive.get('.pc\\:content-start')).toEqual(new Set(['align-content: flex-start;']))
    expect(responsive.get('.m\\:rounded-md')).toEqual(new Set(['border-radius: 0.375rem;']))
    expect(responsive.get('.m\\:text-ellipsis')).toEqual(new Set(['text-overflow: ellipsis;']))
    expect(responsive.get('.m\\:m-l-n-xxl')).toEqual(new Set(['margin-left: -50px;']))
    expect(responsive.get('.pc\\:m-l-xxl')).toEqual(new Set(['margin-left: 50px;']))
  })

  it('documents the responsive matrix at 90% with live examples and boundary notes', () => {
    const doc = readFileSync(resolve(here, '../../../website/src/style/responsive-design.md'), 'utf8')
    expect(doc).toContain('实现进度 90% · 已完成')
    expect(doc).toContain('max-width: 767px')
    expect(doc).toContain('min-width: 768px')
    expect(doc).toContain('m:text-foreground')
    expect(doc).toContain('pc:hover:bg-pink-500')
    expect(doc).toContain('font-family')
    expect(doc).toContain('box-sizing')
    expect(doc).toContain('/style/state')
    const design = readFileSync(resolve(here, '../../../docs/design/style/responsive-design.md'), 'utf8')
    expect(design).toContain('已完成 90%')
    expect(design).not.toContain('- [ ]')
  })
})
