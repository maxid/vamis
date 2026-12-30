import { describe, expect, it } from 'vitest'
import {
  mergeRuntimeAppearance,
  normalizeRuntimeAppearance,
  runtimeAppearanceCssVars,
} from '../src/runtime-appearance'
import { registerTheme } from '../src/theme'

describe('RuntimeAppearanceConfig 纯函数契约', () => {
  it('兼容旧 appearance.theme 主题包写法，同时支持独立 theme token 包名', () => {
    expect(normalizeRuntimeAppearance({ theme: 'green', dark: true })).toEqual({ pack: 'green', dark: true })
    expect(normalizeRuntimeAppearance({ pack: 'antd', theme: 'custom-tokens' })).toEqual({ pack: 'antd', theme: 'custom-tokens' })
    expect(normalizeRuntimeAppearance({ brandColor: '#2468F2', chromeRadius: 'round', density: 'comfortable', cssVars: { '--custom-x': '10px', bad: 'x' } })).toEqual({
      brandColor: '#2468f2',
      chromeRadius: 'round',
      density: 'comfortable',
      cssVars: { '--custom-x': '10px' },
    })
    expect(normalizeRuntimeAppearance(null)).toEqual({})
  })

  it('mergeRuntimeAppearance 合并非 undefined 增量并按 key 合并/删除 cssVars', () => {
    const base = normalizeRuntimeAppearance({ pack: 'cxd', dark: true, cssVars: { '--a': '1', '--b': '2' } })
    const merged = mergeRuntimeAppearance(base, { dark: false, cssVars: { '--b': '', '--c': '3' } })
    expect(merged).toEqual({ pack: 'cxd', dark: false, cssVars: { '--a': '1', '--c': '3' } })
    const cleared = mergeRuntimeAppearance(merged, { dark: undefined, pack: undefined })
    expect('dark' in cleared).toBe(false)
    expect('pack' in cleared).toBe(false)
  })

  it('runtimeAppearanceCssVars 合并 registerTheme token、品牌色阶与 cssVars', () => {
    registerTheme('test-pro-theme', { '--my-brand-size': '18px', 'not-css-var': 'x' })
    const vars = runtimeAppearanceCssVars(normalizeRuntimeAppearance({
      theme: 'test-pro-theme',
      brandColor: '#112233',
      dark: false,
      cssVars: { '--colors-primary': '#abc123' },
    }))
    expect(vars['--my-brand-size']).toBe('18px')
    expect('not-css-var' in vars).toBe(false)
    expect(vars['--colors-brand-5']).toBe('#112233')
    expect(vars['--colors-primary']).toBe('#abc123')
  })
})
