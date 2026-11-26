import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const css = readFileSync(resolve(here, '../../vamis-ui/src/styles.css'), 'utf8')

describe('combo chrome', () => {
  it('matches Amis horizontal item gap and toolbar spacing', () => {
    expect(css).toContain('--combo-item-gap: var(--gap-xs)')
    expect(css).toContain('--combo-items-margin-bottom: var(--gap-sm)')
    expect(css).toMatch(/\.vamis-combo-items \{[^}]*margin-bottom: var\(--combo-items-margin-bottom\)/)
    expect(css).toMatch(
      /\.vamis-combo--hor \.vamis-combo-item \+ \.vamis-combo-item \{[^}]*margin-top: var\(--combo-item-gap\)/,
    )
  })

  it('sizes the delete control like the Amis icon action', () => {
    expect(css).toMatch(/\.vamis-combo-del \{[^}]*display: flex/)
    expect(css).toMatch(/\.vamis-combo-del \{[^}]*width: var\(--icon-size\)/)
    expect(css).toMatch(/\.vamis-combo-del \{[^}]*color: var\(--icon-color\)/)
    expect(css).toMatch(/\.vamis-combo-del svg \{[^}]*margin-top: calc\(var\(--gap-xs\) \/ 2\)/)
    expect(css).toMatch(/\.vamis-combo-del:hover \{[^}]*color: var\(--text-color\)/)
  })

  it('keeps the Amis 32×72 add button recipe', () => {
    expect(css).toMatch(
      /\.vamis-combo \.vamis-combo-add \{[^}]*gap: var\(--gap-xs\)[^}]*padding: var\(--gap-xs\) var\(--gap-base\)/,
    )
    expect(css).toMatch(/\.vamis-combo \.vamis-combo-add svg \{[^}]*width: var\(--icon-size\)/)
  })

  it('stacks Combo row items on mobile and shrinks the delete action', () => {
    expect(css).toMatch(
      /@media \(max-width: 767px\)[\s\S]*\.vamis-combo--hor \.vamis-form-row \{[^}]*display: block/,
    )
    expect(css).toMatch(
      /@media \(max-width: 767px\)[\s\S]*\.vamis-combo--hor \.vamis-form-col \{[^}]*flex: none[^}]*width: 100%/,
    )
    expect(css).toMatch(
      /@media \(max-width: 767px\)[\s\S]*\.vamis-combo-del \{[^}]*height: 20px[^}]*padding-top: 0/,
    )
  })
})
