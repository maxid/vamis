import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const css = readFileSync(resolve(here, '../../vamis-ui/src/styles.css'), 'utf8')

describe('radio chrome', () => {
  it('tokens follow Amis 16 circle / 8 filled-dot / solid button', () => {
    expect(css).toContain('--radio-size: 16px')
    expect(css).toContain('--radio-dot: 8px')
    expect(css).toContain('--radio-gap: 8px')
    expect(css).toContain('--radio-option-gap: 8px')
    expect(css).toContain('--radio-bg: var(--checkbox-bg)')
    expect(css).toContain('border-radius: 50%')
    expect(css).toContain('.vamis-radio--button')
    expect(css).toContain('background-color: var(--primary)')
    expect(css).toContain('color: var(--radio-button-checked-fg)')
    expect(css).toContain('.no-grow')
    expect(css).not.toMatch(/\.vamis-radio-option \{[^}]*display: inline-flex/)
    expect(css).toMatch(/\.vamis-radio-option \{[^}]*display: inline-block/)
    expect(css).toMatch(/\.vamis-radio__mark \{[^}]*margin-inline-end: var\(--radio-gap\)/)
  })

  it('form radio keeps a named focusable native radio, combo inject, no RadioGroup', () => {
    const vue = readFileSync(resolve(here, '../../vamis/src/renderers/form/Radio.vue'), 'utf8')
    expect(vue).toContain('BadgeHost')
    expect(vue).toContain('useComboRadio')
    expect(vue).toContain('type="radio"')
    expect(vue).toContain('vamis-radio__mark')
    expect(vue).toContain('vamis-radio--button')
    expect(vue).toContain(':name="fieldName || undefined"')
    expect(vue).not.toContain('RadioGroup')
    expect(vue).not.toContain("|| '选项'")
    expect(vue).not.toMatch(/import \{[^}]*\bRadioGroup\b/)
  })

  it('uses the Amis mobile CheckboxControl 3px + 4px offset recipe', () => {
    expect(css).toMatch(
      /@media \(max-width: 767px\)[\s\S]*\.vamis-combo--hor \.vamis-radio-control \{[^}]*padding-top: 3px/,
    )
    expect(css).toMatch(
      /@media \(max-width: 767px\)[\s\S]*\.vamis-combo--hor \.vamis-radio-option \{[^}]*margin-top: var\(--gap-xs\)/,
    )
  })
})
