import { describe, expect, it } from 'vitest'
import { formatStyle } from '@maxid-open/vamis-core'
import { THEME_COLOR_GROUPS } from './theme-color-tokens'
import { themeColorTriggerLabel } from './theme-color-tokens'
import {
  emptyPresetColorStore,
  filterThemeTokens,
  formatColorWrite,
  formatGradientValue,
  formatImageBackground,
  parseGradientValue,
  parseImageBackground,
  readPresetColors,
  recordPresetColor,
  removePresetColor,
  swatchPreviewStyle,
  writePresetColors,
} from './theme-color'

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
    raw: () => map.get('presetColors'),
  }
}

describe('theme color palette, search, presets and background formats', () => {
  it('provides exact 11 groups / 43 swatches and brand-5 token label/realValue', () => {
    const total = THEME_COLOR_GROUPS.reduce((sum, group) => sum + group.tokens.length, 0)
    expect(THEME_COLOR_GROUPS).toHaveLength(11)
    expect(total).toBe(43)
    const brand = THEME_COLOR_GROUPS.find((g) => g.label === '品牌色')!
    expect(brand.tokens[0]).toMatchObject({
      label: '常规',
      value: 'var(--colors-brand-5)',
      realValue: '#2468f2',
    })
    expect(themeColorTriggerLabel('var(--colors-brand-5)')).toBe('常规-#2468f2')
    expect(themeColorTriggerLabel('transparent')).toBe('透明')
  })

  it('filters theme tokens by value / realValue / label and group label, restoring all on clear', () => {
    const n0 = filterThemeTokens().reduce((s, g) => s + g.tokens.length, 0)
    const byVar = filterThemeTokens(THEME_COLOR_GROUPS, 'var(--colors-brand')
    expect(byVar.reduce((s, g) => s + g.tokens.length, 0)).toBe(4)
    const byHex = filterThemeTokens(THEME_COLOR_GROUPS, '#2468f2')
    expect(byHex.length).toBeGreaterThan(0)
    expect(byHex.every((g) => g.tokens.every((t) => t.realValue.includes('#2468f2')))).toBe(true)
    const byGroup = filterThemeTokens(THEME_COLOR_GROUPS, '失败色')
    expect(byGroup).toHaveLength(1)
    expect(byGroup[0].tokens).toHaveLength(4)
    expect(filterThemeTokens(THEME_COLOR_GROUPS, 'zzzz-no-match-999').reduce((s, g) => s + g.tokens.length, 0)).toBe(0)
    expect(filterThemeTokens(THEME_COLOR_GROUPS, '').reduce((s, g) => s + g.tokens.length, 0)).toBe(n0)
  })

  it('records presets with unshift, dedupe, max 8 and excludes image URLs while storing gradients separately', () => {
    const storage = memoryStorage()
    let store = emptyPresetColorStore()
    store = recordPresetColor(store, '#ff0000', storage).store
    expect(store.colors).toHaveLength(1)
    expect(JSON.parse(storage.raw()!).colors[0].color).toBe('#ff0000')

    store = recordPresetColor(store, '#ff0000', storage).store
    expect(store.colors).toHaveLength(1)

    store = recordPresetColor(store, 'url(/favicon.ico) center center / 100% 100% no-repeat', storage).store
    expect(store.colors).toHaveLength(1)
    expect(store.img).toHaveLength(0)

    for (let i = 1; i <= 8; i += 1) {
      const hex = `#${String(i).padStart(6, '0')}`
      store = recordPresetColor(store, hex, storage).store
    }
    expect(store.colors).toHaveLength(8)
    expect(store.colors[0].color).toBe('#000008')
    expect(store.colors.some((item) => item.color === '#ff0000')).toBe(false)

    store = recordPresetColor(store, 'var(--colors-brand-5)', storage).store
    expect(store.colors[0]).toEqual({ color: 'var(--colors-brand-5)', title: '常规' })

    const gradient = formatGradientValue({
      angle: 90,
      stops: [
        { color: '#ffffff', position: 0 },
        { color: '#000000', position: 100 },
      ],
    })
    store = recordPresetColor(store, gradient, storage).store
    expect(store.linearGradient[0].color).toBe(gradient)
    expect(store.colors).toHaveLength(8)

    store = removePresetColor(store, store.colors[0].color, storage)
    expect(store.colors).toHaveLength(7)
    expect(JSON.parse(storage.raw()!).colors).toHaveLength(7)
  })

  it('reads corrupted or partial localStorage preset data safely', () => {
    const bad = memoryStorage({ presetColors: '{broken' })
    expect(readPresetColors(bad)).toEqual(emptyPresetColorStore())
    const partial = memoryStorage({ presetColors: JSON.stringify({ colors: ['#123456'] }) })
    expect(readPresetColors(partial).colors).toEqual([{ color: '#123456' }])
    const writeTo = memoryStorage()
    writePresetColors(emptyPresetColorStore(), writeTo)
    expect(JSON.parse(writeTo.raw()!)).toEqual({ colors: [], linearGradient: [], img: [] })
  })

  it('parses and formats gradients without splitting rgba/var commas', () => {
    const value = 'linear-gradient(135deg,rgba(255, 0, 0, 0.5) 10%,var(--colors-brand-5) 80%)'
    const model = parseGradientValue(value)
    expect(model.angle).toBe(135)
    expect(model.stops).toEqual([
      { color: 'rgba(255, 0, 0, 0.5)', position: 10 },
      { color: 'var(--colors-brand-5)', position: 80 },
    ])
    expect(formatGradientValue(model)).toBe(value)
    const exact = formatGradientValue({
      angle: 90,
      stops: [
        { color: '#ffffff', position: 0 },
        { color: '#000000', position: 100 },
      ],
    })
    expect(exact).toBe('linear-gradient(90deg,#ffffff 0%,#000000 100%)')
    const css = formatStyle({ baseControlClassName: { 'background:default': exact } }, [{ key: 'baseControlClassName' }], 'x').value
    expect(css).toContain('background: linear-gradient(90deg,#ffffff 0%,#000000 100%);')
    expect(swatchPreviewStyle(exact).background).toBe(exact)
  })

  it('formats and parses image background strings and keeps url values consumable by formatStyle', () => {
    const str = formatImageBackground('/favicon.ico', 'center center', '100% 100% no-repeat')
    expect(str).toBe('url(/favicon.ico) center center / 100% 100% no-repeat')
    expect(parseImageBackground(str)).toEqual({
      url: '/favicon.ico',
      position: 'center center',
      mode: '100% 100% no-repeat',
    })
    const css = formatStyle({ bodyControlClassName: { 'background:default': str } }, [{ key: 'bodyControlClassName' }], 'img').value
    expect(css).toContain(`background: ${str};`)
  })

  it('writes lowercase hex when alpha=1 and rgba(r, g, b, a) when alpha<1', () => {
    expect(formatColorWrite({ r: 255, g: 0, b: 0, a: 1 })).toBe('#ff0000')
    expect(formatColorWrite({ r: 255, g: 0, b: 0, a: 0.5 })).toBe('rgba(255, 0, 0, 0.5)')
  })
})
