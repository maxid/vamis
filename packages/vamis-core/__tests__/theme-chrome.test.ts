import { describe, expect, it } from 'vitest'
import {
  applyThemeChrome,
  createThemeChrome,
  parseThemePack,
  readThemeChrome,
  themeChromeKeys,
  writeThemeChrome,
  type ThemeChromeStore,
} from '../src/theme-chrome'

function memoryStore(seed: Record<string, string> = {}): ThemeChromeStore & { data: Record<string, string> } {
  const data = { ...seed }
  return {
    data,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null
    },
    setItem(key, value) {
      data[key] = value
    },
  }
}

describe('theme chrome', () => {
  it('默认命名空间沿用站点三把钥匙', () => {
    expect(themeChromeKeys()).toEqual({
      dark: 'vamis-theme',
      density: 'vamis-density',
      pack: 'vamis-theme-pack',
    })
    const storage = memoryStore()
    writeThemeChrome({ dark: true, density: 'comfortable', pack: 'green' }, { storage })
    expect(storage.data).toEqual({
      'vamis-theme': 'dark',
      'vamis-density': 'comfortable',
      'vamis-theme-pack': 'green',
    })
    expect(readThemeChrome({ storage })).toEqual({ dark: true, density: 'comfortable', pack: 'green' })
  })

  it('命名空间隔离后两套应用互不覆盖', () => {
    const storage = memoryStore()
    const docs = createThemeChrome({ storage })
    const order = createThemeChrome({ namespace: 'order-admin', storage })
    const crm = createThemeChrome({ namespace: 'crm-desk', storage })
    docs.write({ pack: 'cxd', dark: false, density: 'compact' })
    order.write({ pack: 'gold', dark: true, density: 'comfortable' })
    crm.write({ pack: 'amber', dark: false, density: 'compact' })
    expect(docs.read()).toEqual({ dark: false, density: 'compact', pack: 'cxd' })
    expect(order.read()).toEqual({ dark: true, density: 'comfortable', pack: 'gold' })
    expect(crm.read()).toEqual({ dark: false, density: 'compact', pack: 'amber' })
    expect(storage.data['vamis:order-admin:theme-pack']).toBe('gold')
    expect(storage.data['vamis-theme-pack']).toBe('cxd')
    expect(storage.data['vamis:crm-desk:theme']).toBe('light')
  })

  it('非法命名空间拒绝写入，避免落到默认键', () => {
    expect(() => themeChromeKeys('order admin')).toThrow('INVALID_THEME_NAMESPACE')
    expect(() => themeChromeKeys('../x')).toThrow('INVALID_THEME_NAMESPACE')
  })

  it('blue 回落到云舍；apply 只改主题宿主属性', () => {
    expect(parseThemePack('blue')).toBe('cxd')
    const host = {
      dark: false,
      dataset: {} as { theme?: string; accent?: string; density?: string },
      classList: {
        toggle(_token: string, force?: boolean) {
          host.dark = !!force
          return host.dark
        },
      },
    }
    applyThemeChrome({ dark: true, density: 'comfortable', pack: 'gold' }, host)
    expect(host.dark).toBe(true)
    expect(host.dataset).toEqual({ theme: 'gold', accent: 'gold', density: 'comfortable' })
  })
})
