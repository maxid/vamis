// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { DEFAULT_PRO_PERSIST_KEYS } from '@maxid-open/vamis-pro'
import { provideProExtensions, registerProRenderers } from '@maxid-open/vamis-pro/renderers'
import '@maxid-open/vamis'
import { createProDemoStyleDesigner, BRAND_COLOR_PRESETS } from '../../../playground/src/pro/demo-style-designer'
import { THEME_BRAND_COLOR } from '../../../playground/src/pro/appearance'

registerProRenderers()

const SESSION_KEY = 'pro-style-s14-session'
const mounted: Array<{ app: App; host: HTMLElement }> = []
const origFetch = globalThis.fetch

function flushUi(rounds = 4): Promise<void> {
  return (async () => {
    for (let i = 0; i < rounds; i++) await nextTick()
    await new Promise((r) => setTimeout(r, 20))
    for (let i = 0; i < 2; i++) await nextTick()
  })()
}

function localStorageEntries(): Array<[string, string | null]> {
  const out: Array<[string, string | null]> = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!
    out.push([k, localStorage.getItem(k)])
  }
  return out.sort((a, b) => a[0].localeCompare(b[0]))
}

function plainAppSchema(extra: SchemaObject = {}): SchemaObject {
  return {
    type: 'app',
    viewport: true,
    layout: 'side',
    brandName: 'S1壳',
    logo: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"%3E%3Crect width="4" height="4"/%3E%3C/svg%3E',
    pages: [
      { label: '首页', url: '/home', schema: { type: 'page', title: '首页', body: { type: 'tpl', tpl: 'HELLO_SHELL' } } },
    ],
    ...extra,
  }
}

async function mountSchema(schema: SchemaObject, path = '/home') {
  window.history.replaceState(window.history.state, '', path)
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'tok-s14', role: 'admin', name: 'admin' }))
  const Root = defineComponent({
    setup() {
      provideProExtensions({})
      return () => h(VamisRoot, { schema: schema as never })
    },
  })
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(Root)
  app.use(createPinia())
  app.mount(host)
  mounted.push({ app, host })
  await flushUi(6)
  return { app, host }
}

function adminSchema(extra: SchemaObject = {}): SchemaObject {
  return {
    type: 'pro-admin',
    storageKey: SESSION_KEY,
    home: '/prefs',
    loginRoutes: ['/login'],
    pages: [
      { label: '偏好首页', url: '/prefs', schema: { type: 'page', body: 'PREFS_CONTENT' } },
      { label: '登录', url: '/login', schema: { type: 'page', body: 'LOGIN_CONTENT' } },
    ],
    ...extra,
  }
}

function clickBtn(el: Element | null): void {
  if (!el) throw new Error('target button not found')
  const btn = el.tagName === 'BUTTON' ? el : (el.querySelector('button') || el.querySelector('[data-vamis-action]') || el) as HTMLElement
  ;(btn as HTMLButtonElement).click()
}

function switchInput(root: ParentNode, name: string): HTMLInputElement {
  const el = root.querySelector<HTMLElement>(`.vamis-form-item[data-name="${name}"]`)
  if (!el) throw new Error(`form item ${name} not found`)
  return el.querySelector<HTMLInputElement>('input[type="checkbox"]')!
}

function drawer(): HTMLElement {
  const el = document.querySelector<HTMLElement>('[data-pro-preferences-drawer]')
  if (!el) throw new Error('preferences drawer not open')
  return el
}

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  window.history.replaceState({}, '', '/')
  const fn = vi.fn(async () => new Response(JSON.stringify({ status: 0, data: {} }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  }))
  globalThis.fetch = fn as unknown as typeof fetch
  window.fetch = fn as unknown as typeof fetch
  document.documentElement.classList.remove('dark')
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-density')
  document.documentElement.removeAttribute('data-accent')
  document.documentElement.style.removeProperty('filter')
})

afterEach(async () => {
  while (mounted.length) {
    const item = mounted.pop()!
    item.app.unmount()
    item.host.remove()
  }
  document.querySelectorAll('[data-pro-preferences-drawer], .vamis-popup').forEach((el) => el.remove())
  await flushUi(2)
  window.history.replaceState({}, '', '/')
  sessionStorage.clear()
  localStorage.clear()
  globalThis.fetch = origFetch
  window.fetch = origFetch
  vi.restoreAllMocks()
})

describe('S1 原生 App / pro-admin 壳布局与区域显隐真实 DOM 生效', () => {
  it('默认不传新字段时 header/aside/brand 均在且无 fixed contentWidth（零回归）', async () => {
    const { host } = await mountSchema(plainAppSchema())
    expect(host.querySelector('.vamis-app__header')).toBeTruthy()
    expect(host.querySelector('.vamis-app__aside')).toBeTruthy()
    expect(host.querySelector('.vamis-app__brand')).toBeTruthy()
    const main = host.querySelector<HTMLElement>('.vamis-app__main')!
    expect(main.getAttribute('data-content-width')).toBeNull()
    expect(getComputedStyle(host.querySelector<HTMLElement>('.vamis-app__header')!).position).not.toBe('sticky')
  })

  it('contentWidth=fixed 居中限宽、menuHeader=false 隐藏品牌、fixedHeader=true 顶栏吸顶', async () => {
    const { host } = await mountSchema(plainAppSchema({
      contentWidth: 'fixed',
      contentMaxWidth: 1280,
      menuHeader: false,
      fixedHeader: true,
    }))
    const rootApp = host.querySelector<HTMLElement>('[data-vamis-app]')!
    expect(rootApp.style.getPropertyValue('--pro-content-max-width')).toBe('1280px')
    const main = host.querySelector<HTMLElement>('.vamis-app__main')!
    expect(main.getAttribute('data-content-width')).toBe('fixed')
    expect(host.querySelector('.vamis-app__brand')).toBeNull()
    expect(host.querySelector('.vamis-app__logo')).toBeNull()
    expect(host.querySelector('.vamis-app__header')).toBeTruthy()
    expect(host.querySelector<HTMLElement>('.vamis-app__header')!.style.position).toBe('sticky')
    expect(host.querySelector('.vamis-app__aside')).toBeTruthy()
  })

  it('showHeader=false 隐藏顶栏、showMenu=false 隐藏侧栏且布局进入单列 is-single', async () => {
    const { host } = await mountSchema(plainAppSchema({ showHeader: false, showMenu: false }))
    expect(host.querySelector('.vamis-app__header')).toBeNull()
    expect(host.querySelector('.vamis-app__aside')).toBeNull()
    expect(host.querySelector('.vamis-app__layout')?.classList.contains('is-single')).toBe(true)
  })

  it('pro-admin 透传 AdminStyleConfig 新壳字段到内层 App 并真实生效', async () => {
    const { host } = await mountAdminLike({
      contentWidth: 'fixed',
      contentMaxWidth: 1360,
      showMenu: false,
      fixedHeader: true,
    })
    expect(host.querySelector('.vamis-app__aside')).toBeNull()
    expect(host.querySelector<HTMLElement>('.vamis-app__main')?.getAttribute('data-content-width')).toBe('fixed')
    expect(host.querySelector<HTMLElement>('[data-vamis-app]')?.style.getPropertyValue('--pro-content-max-width')).toBe('1360px')
  })
})

async function mountAdminLike(extra: SchemaObject) {
  return mountSchema(adminSchema(extra), '/prefs')
}

describe('S2 pro-admin 辅助模式滤镜与偏好扩展项持久化闭环', () => {
  it('appearance.colorWeak / grayMode 在壳根节点设置真实 filter 并管理局部浮层 portal，卸载后还原', async () => {
    const weak = await mountAdminLike({ appearance: { theme: 'cxd', colorWeak: true } })
    const weakShell = weak.host.querySelector<HTMLElement>('[data-vamis-app]')!
    expect(weakShell.style.filter).toContain('saturate(0.2)')
    expect(weak.host.querySelector('[data-pro-local-portal]')).toBeTruthy()
    weak.app.unmount()
    weak.host.remove()
    mounted.splice(mounted.findIndex((m) => m.host === weak.host), 1)
    await flushUi(2)

    const gray = await mountAdminLike({ appearance: { grayMode: true } })
    const grayShell = gray.host.querySelector<HTMLElement>('[data-vamis-app]')!
    expect(grayShell.style.filter).toContain('grayscale(1)')
  })

  it('偏好抽屉修改新增壳字段（showHeader 关闭 + contentWidth=fixed）保存后入库并即时更新壳 DOM', async () => {
    const ns = 's14-prefs-' + Date.now()
    const { host } = await mountAdminLike({
      contentWidth: 'fluid',
      showHeader: true,
      preferences: {
        enabled: true,
        namespace: ns,
        persistKeys: [...DEFAULT_PRO_PERSIST_KEYS, 'contentWidth', 'showHeader'],
        defaults: { contentWidth: 'fluid', showHeader: true },
      },
    })
    const entry = host.querySelector('.pro-preferences-entry')
    expect(entry).toBeTruthy()
    clickBtn(entry)
    await vi.waitFor(() => expect(document.querySelector('[data-pro-preferences-drawer]')).toBeTruthy())

    expect(host.querySelector('.vamis-app__header')).toBeTruthy()
    switchInput(drawer(), 'showHeader').click()
    await flushUi(2)
    expect(switchInput(drawer(), 'showHeader').checked).toBe(false)

    // contentWidth 选择固定居中（zh-CN 词包文案）
    const trigger = drawer().querySelector<HTMLElement>('.vamis-form-item[data-name="contentWidth"] .vamis-select__input')!
    trigger.click()
    await flushUi(3)
    const fixedOpt = [...document.querySelectorAll<HTMLElement>('.vamis-select__item[role="option"]')]
      .find((el) => (el.textContent || '').trim() === '固定居中')
    expect(fixedOpt).toBeTruthy()
    fixedOpt!.click()
    await flushUi(3)

    clickBtn(drawer().querySelector('[data-pro-preferences-save]'))
    await vi.waitFor(() => expect(document.querySelector('[data-pro-preferences-drawer]')).toBeNull())
    await flushUi(4)

    expect(localStorage.getItem(`${ns}:pro:prefs`)).toContain('"showHeader":false')
    expect(localStorage.getItem(`${ns}:pro:prefs`)).toContain('"contentWidth":"fixed"')
    expect(host.querySelector('.vamis-app__header')).toBeNull()
    expect(host.querySelector<HTMLElement>('.vamis-app__main')?.getAttribute('data-content-width')).toBe('fixed')
  })
})

describe('S3 演示站样式设计器：预设色板、对比度提示、复制/重置与 URL 预览隔离', () => {
  it('预设色板直接来自 THEME_BRAND_COLOR 单一真源；对比度提示随 brandColor 变化', () => {
    const designer = createProDemoStyleDesigner()
    expect(designer.brandPresets.length).toBe(Object.keys(THEME_BRAND_COLOR).length)
    for (const p of designer.brandPresets) {
      expect(p.color).toBe(THEME_BRAND_COLOR[p.theme])
    }
    expect(designer.brandContrastWarning.value).toBe('')
    designer.patchStyle({ appearance: { brandColor: '#ffff00' } })
    expect(designer.brandContrastWarning.value.length).toBeGreaterThan(0)
    designer.clearBrandColor()
    expect(designer.brandContrastWarning.value).toBe('')
  })

  it('URL 预览只改内存并驱动 style，不碰 localStorage；saveStyleNow 才落盘，discardUrlPreview 回滚', () => {
    const designer = createProDemoStyleDesigner()
    designer.resetStyle()
    designer.patchStyle({ layout: 'side', appearance: { theme: 'antd', dark: false, brandColor: '#1677ff' } })
    const savedLocalBefore = localStorageEntries()

    const ok = designer.applyStyleFromUrl('?layout=mix&brandColor=%23abcdef&showHeader=false&contentWidth=fixed')
    expect(ok).toBe(true)
    expect(designer.style.value.layout).toBe('mix')
    expect(designer.appearance.value.brandColor).toBe('#abcdef')
    expect(designer.style.value.showHeader).toBe(false)
    expect(designer.style.value.contentWidth).toBe('fixed')
    expect(designer.hasUrlPreview.value).toBe(true)
    // 关键断言：localStorage 完全未变（既未写偏好 store 也未写站点 theme chrome）
    expect(localStorageEntries()).toEqual(savedLocalBefore)

    designer.saveStyleNow()
    expect(designer.hasUrlPreview.value).toBe(false)
    expect(localStorageEntries()).not.toEqual(savedLocalBefore)

    expect(designer.applyStyleFromUrl('?layout=top')).toBe(true)
    expect(designer.style.value.layout).toBe('top')
    designer.discardUrlPreview()
    expect(designer.hasUrlPreview.value).toBe(false)
    expect(designer.style.value.layout).toBe('mix')

    // 非法/敏感 URL 参数不会覆盖已存外观
    const beforeSensitive = JSON.stringify(designer.style.value)
    expect(designer.applyStyleFromUrl('?token=stolen&password=x')).toBe(false)
    expect(JSON.stringify(designer.style.value)).toBe(beforeSensitive)

    const share = designer.shareStyleUrl()
    expect(share).toContain('layout=')
    expect(share).toContain('brandColor=')
    expect(share).not.toContain('token=')
  })

  it('复制配置与复制分享链接写入剪贴板并给出提示；恢复默认清空自定义键并持久化', async () => {
    const writeText = vi.fn(async (_text: string) => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const designer = createProDemoStyleDesigner()
    designer.patchStyle({ layout: 'mix', contentWidth: 'fixed' })

    expect(await designer.copyStyleConfig()).toBe(true)
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(JSON.parse(writeText.mock.calls[0]![0])).toMatchObject({ layout: 'mix', contentWidth: 'fixed' })
    expect(designer.styleNotice.value).toContain('已复制')

    expect(await designer.copyShareUrl()).toBe(true)
    expect(writeText.mock.calls[1]![0]).toContain('layout=mix')

    designer.resetStyle()
    expect(designer.style.value.layout).toBeUndefined()
    expect(designer.style.value.contentWidth).toBeUndefined()
    expect(designer.style.value.appearance?.theme).toBe('cxd')
    expect(designer.style.value.appearance?.dark).toBe(false)
  })
})
