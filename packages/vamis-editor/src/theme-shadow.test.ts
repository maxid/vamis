import { describe, expect, it } from 'vitest'
import { formatStyle } from '@maxid-open/vamis-core'
import { buildThemeFieldPatch } from './theme-css-keys'
import { formatShadowValue, parseShadowValue, type ShadowLayer } from './theme-shadow'

describe('theme shadow parse / format (ED-NP1-18)', () => {
  it('formats exact single-layer outer shadow and inset inner shadow without leading space', () => {
    const layer: ShadowLayer = {
      inset: false,
      x: '0',
      y: '8',
      blur: '16',
      spread: '0',
      color: 'rgba(0, 0, 0, 0.15)',
    }
    expect(formatShadowValue([layer])).toBe('0px 8px 16px 0px rgba(0, 0, 0, 0.15)')
    expect(formatShadowValue([{ ...layer, inset: true, y: '4' }])).toBe('inset 0px 4px 16px 0px rgba(0, 0, 0, 0.15)')
    expect(formatShadowValue([])).toBeUndefined()
    expect(formatShadowValue(undefined)).toBeUndefined()
  })

  it('parses multi-layer strings with rgba and var() commas intact and round-trips', () => {
    const source =
      'inset 0px 2px 4px 0px rgba(0, 0, 0, 0.2), 0px 8px 16px 2px var(--colors-brand-5), 1px 2px 3px 0px #000000'
    const parsed = parseShadowValue(source)
    expect(parsed).toHaveLength(3)
    expect(parsed[0]).toEqual({ inset: true, x: '0px', y: '2px', blur: '4px', spread: '0px', color: 'rgba(0, 0, 0, 0.2)' })
    expect(parsed[1].color).toBe('var(--colors-brand-5)')
    expect(parsed[1].inset).toBe(false)
    expect(formatShadowValue(parsed)).toBe(source)
    expect(parseShadowValue('none')).toEqual([])
    expect(parseShadowValue(undefined)).toEqual([])
  })

  it('writes boxShadow:<state> strings consumable by formatStyle and deletes without touching siblings', () => {
    const shadow = formatShadowValue([
      { inset: false, x: '0', y: '8', blur: '16', spread: '0', color: 'rgba(0, 0, 0, 0.15)' },
    ])
    const css = formatStyle(
      { bodyControlClassName: { 'boxShadow:default': shadow } },
      [{ key: 'bodyControlClassName', weights: { default: { suf: '.vamis-page__body' } } }],
      's1',
    ).value
    expect(css).toContain('box-shadow: 0px 8px 16px 0px rgba(0, 0, 0, 0.15);')

    const data = {
      themeCss: {
        bodyControlClassName: {
          'boxShadow:default': shadow,
          'boxShadow:hover': '0px 4px 8px 0px rgba(0, 0, 0, 0.1)',
          'background:default': '#fef3c7',
          'background:hover': '#fde68a',
        },
      },
    }
    const patch = buildThemeFieldPatch(data, 'themeCss.bodyControlClassName.boxShadow:default', undefined)
    const ctrl = patch.value as Record<string, unknown>
    expect('boxShadow:default' in ctrl).toBe(false)
    expect(ctrl['background:default']).toBe('#fef3c7')
    expect(ctrl['background:hover']).toBe('#fde68a')
    expect(ctrl['boxShadow:hover']).toBe('0px 4px 8px 0px rgba(0, 0, 0, 0.1)')
  })
})
