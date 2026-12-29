// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type App, type Ref } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { proLocaleZhCN } from '../../vamis-pro/src/locales/zh-CN'
import { proLocaleEnUS } from '../../vamis-pro/src/locales/en-US'
import {
  provideProExtensions,
  registerProRenderers,
  type ProExtensionOptions,
} from '@maxid-open/vamis-pro/renderers'
import { proLocalePack } from '@maxid-open/vamis-pro'
import '@maxid-open/vamis'

registerProRenderers()

const SESSION_KEY = 'pro-prefs-ui-session'
const mounted: Array<{ app: App; host: HTMLElement }> = []
const origFetch = globalThis.fetch
let nsCounter = 0

function flushUi(rounds = 4): Promise<void> {
  return (async () => {
    for (let i = 0; i < rounds; i++) await nextTick()
    await new Promise((r) => setTimeout(r, 20))
    for (let i = 0; i < 2; i++) await nextTick()
  })()
}

function nextNs(prefix = 'prefs'): string {
  nsCounter += 1
  return `${prefix}-${Date.now()}-${nsCounter}`
}

function adminSchema(preferences?: unknown, extra: SchemaObject = {}): SchemaObject {
  return {
    type: 'pro-admin',
    storageKey: SESSION_KEY,
    home: '/prefs',
    loginRoutes: ['/login'],
    pages: [
      { label: '偏好首页', url: '/prefs', schema: { type: 'page', body: 'PREFS_HOME_CONTENT' } },
      { label: '登录', url: '/login', schema: { type: 'page', body: 'LOGIN_PAGE' } },
    ],
    ...(preferences !== undefined ? { preferences } : {}),
    ...extra,
  }
}

async function mountAdmin(
  schema: SchemaObject,
  opts: { ext?: ProExtensionOptions; locale?: Ref<string>; path?: string } = {},
) {
  window.history.replaceState(window.history.state, '', opts.path || '/prefs')
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'tok-prefs', role: 'user', name: 'u1' }))
  const locale = opts.locale ?? ref('zh-CN')

  const Root = defineComponent({
    setup() {
      if (opts.ext) provideProExtensions(opts.ext)
      return () =>
        h(VamisRoot, {
          schema: schema as never,
          locale: locale.value,
        })
    },
  })

  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(Root)
  app.use(createPinia())
  app.mount(host)
  mounted.push({ app, host })
  await flushUi(5)
  return { app, host, locale }
}

function entryIn(host: HTMLElement): HTMLElement | null {
  const tagged = host.querySelector<HTMLElement>('[data-pro-preferences-entry]')
  if (tagged) return tagged
  const wrap = host.querySelector<HTMLElement>('.pro-preferences-entry')
  return wrap
}

function clickElementOrButton(el: HTMLElement | null): void {
  if (!el) throw new Error('element to click not found')
  const btn = el.tagName === 'BUTTON' ? el : el.querySelector<HTMLButtonElement>('button') || el.querySelector<HTMLButtonElement>('[data-vamis-action]') || el
  btn.click()
}

function drawerEl(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-pro-preferences-drawer]')
}

function fieldItem(root: ParentNode, name: string): HTMLElement {
  const el = root.querySelector<HTMLElement>(`.vamis-form-item[data-name="${name}"]`)
  if (!el) throw new Error(`field ${name} not found`)
  return el
}

function switchInput(root: ParentNode, name: string): HTMLInputElement {
  return fieldItem(root, name).querySelector<HTMLInputElement>('input[type="checkbox"]')!
}

function footerButton(drawer: HTMLElement, kind: 'save' | 'cancel'): HTMLButtonElement {
  const tagged = drawer.querySelector<HTMLElement>(kind === 'save' ? '[data-pro-preferences-save]' : '[data-pro-preferences-cancel]')
  if (tagged) return (tagged.tagName === 'BUTTON' ? tagged : tagged.querySelector('button')) as HTMLButtonElement
  const cls = kind === 'save' ? '.pro-preferences-save-btn' : '.pro-preferences-cancel-btn'
  return drawer.querySelector<HTMLButtonElement>(`${cls} button`)!
}

async function chooseSelectOption(drawer: HTMLElement, name: string, optionText: string): Promise<void> {
  const trigger = fieldItem(drawer, name).querySelector<HTMLElement>('.vamis-select__input')!
  trigger.click()
  await flushUi(3)
  const option = [...document.querySelectorAll<HTMLElement>('.vamis-select__item[role="option"]')]
    .find((el) => (el.textContent || '').trim() === optionText)
  if (!option) throw new Error(`select option ${optionText} not found; got ${[...document.querySelectorAll('.vamis-select__item')].map((e) => e.textContent).join('|')}`)
  option.click()
  await flushUi(3)
}

function shellRootOf(host: HTMLElement): HTMLElement {
  return host.querySelector<HTMLElement>('[data-vamis-app]')!
}

function dataSnapshot(el: HTMLElement): Record<string, string> {
  const out: Record<string, string> = { class: el.getAttribute('class') || '' }
  for (const attr of el.getAttributeNames()) {
    if (attr.startsWith('data-')) out[attr] = el.getAttribute(attr) || ''
  }
  return out
}

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  const fn = vi.fn(async () => new Response(JSON.stringify({ status: 0, data: {} }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  }))
  globalThis.fetch = fn as unknown as typeof fetch
  window.fetch = fn as unknown as typeof fetch
  document.documentElement.classList.remove('dark')
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-accent')
  document.documentElement.removeAttribute('data-density')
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

describe('pro-admin 包内 preferences 抽屉、持久化与多实例边界（G-D）', () => {
  it('preferences 未传或 false 时 0 入口 DOM、0 抽屉 DOM，行为零漂移', async () => {
    const plain = await mountAdmin(adminSchema())
    expect(plain.host.querySelectorAll('.pro-preferences-entry, [data-pro-preferences-entry]')).toHaveLength(0)
    expect(drawerEl()).toBeNull()

    const off = await mountAdmin(adminSchema(false))
    expect(off.host.querySelectorAll('.pro-preferences-entry, [data-pro-preferences-entry]')).toHaveLength(0)
    expect(drawerEl()).toBeNull()
  })

  it('取消丢弃未保存草稿不写存储不调 hook；保存才写 storage、调 onPreferencesChange 恰 1 次并更新本实例壳', async () => {
    const ns = nextNs('save-flow')
    const key = `${ns}:pro:prefs`
    const hookSpy = vi.fn()
    const mountedAdmin = await mountAdmin(
      adminSchema({
        enabled: true,
        namespace: ns,
        defaults: { dark: false, theme: 'cxd' },
        persistKeys: ['theme', 'dark', 'density', 'chromeRadius', 'brandColor'],
      }),
      { ext: { hooks: { onPreferencesChange: hookSpy } } },
    )

    const shell = shellRootOf(mountedAdmin.host)
    expect(entryIn(mountedAdmin.host)).toBeTruthy()
    expect(drawerEl()).toBeNull()

    clickElementOrButton(entryIn(mountedAdmin.host))
    await vi.waitFor(() => expect(drawerEl()).toBeTruthy())
    expect(drawerEl()!.querySelector('.pro-preferences-form')).toBeTruthy()

    switchInput(drawerEl()!, 'dark').click()
    await flushUi(2)
    expect(switchInput(drawerEl()!, 'dark').checked).toBe(true)

    footerButton(drawerEl()!, 'cancel').click()
    await vi.waitFor(() => expect(drawerEl()).toBeNull())
    expect(localStorage.getItem(key)).toBeNull()
    expect(hookSpy).toHaveBeenCalledTimes(0)
    expect(shell.classList.contains('dark')).toBe(false)

    clickElementOrButton(entryIn(mountedAdmin.host))
    await vi.waitFor(() => expect(drawerEl()).toBeTruthy())
    expect(switchInput(drawerEl()!, 'dark').checked).toBe(false)

    switchInput(drawerEl()!, 'dark').click()
    await chooseSelectOption(drawerEl()!, 'theme', 'Ant Design')
    footerButton(drawerEl()!, 'save').click()
    await vi.waitFor(() => expect(drawerEl()).toBeNull())
    await flushUi(4)

    expect(localStorage.getItem(key)).toBeTruthy()
    const stored = JSON.parse(localStorage.getItem(key)!)
    expect(stored.dark).toBe(true)
    expect(stored.theme).toBe('antd')
    expect(stored.progressBar).toBeUndefined()

    expect(hookSpy).toHaveBeenCalledTimes(1)
    expect(hookSpy.mock.calls[0][0]).toMatchObject({ dark: true, theme: 'antd' })
    expect(shell.classList.contains('dark')).toBe(true)
    expect(shell.dataset.theme).toBe('antd')

    mountedAdmin.app.unmount()
    mounted.splice(mounted.findIndex((m) => m.app === mountedAdmin.app), 1)
    mountedAdmin.host.remove()

    const restored = await mountAdmin(
      adminSchema({ enabled: true, namespace: ns, defaults: { dark: false, theme: 'cxd' } }),
      { path: '/prefs' },
    )
    await vi.waitFor(() => expect(shellRootOf(restored.host).classList.contains('dark')).toBe(true))
    clickElementOrButton(entryIn(restored.host))
    await vi.waitFor(() => expect(drawerEl()).toBeTruthy())
    expect(switchInput(drawerEl()!, 'dark').checked).toBe(true)
  })

  it('extensionFields 数值 min/max 约束越界输入；label 词包 key 在弹层打开期间切 locale 即时翻译', async () => {
    const ns = nextNs('ext-i18n')
    const hookSpy = vi.fn()
    const locale = ref('zh-CN')
    const { host } = await mountAdmin(
      adminSchema({
        enabled: true,
        namespace: ns,
        persistKeys: ['pageSize'],
        extensionFields: [
          {
            name: 'pageSize',
            label: 'Pro.preferences.extPageSize',
            type: 'input-number',
            min: 5,
            max: 50,
            step: 5,
          },
        ],
      }),
      { locale, ext: { hooks: { onPreferencesChange: hookSpy } } },
    )

    clickElementOrButton(entryIn(host))
    await vi.waitFor(() => expect(drawerEl()).toBeTruthy())
    const drawer = drawerEl()!
    expect(drawer.querySelector('.vamis-form-item__label')?.textContent).toBeTruthy()
    expect(drawer.textContent).toContain('每页条数')
    expect(drawer.textContent).toContain('偏好设置')
    expect(drawer.textContent).not.toContain('Pro.preferences.')

    locale.value = 'en-US'
    await flushUi(5)
    expect(drawer.textContent).toContain('Page size')
    expect(drawer.textContent).toContain('Preferences')
    expect(drawer.textContent).not.toContain('Pro.preferences.')
    expect(entryIn(host)?.textContent || entryIn(host)?.parentElement?.textContent || '').toContain('Preferences')

    const item = fieldItem(drawer, 'pageSize')
    const input = item.querySelector<HTMLInputElement>('input')!
    input.focus()
    input.value = '999'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('blur', { bubbles: true }))
    await flushUi(3)

    footerButton(drawer, 'save').click()
    await vi.waitFor(() => expect(drawerEl()).toBeNull())
    await flushUi(3)

    expect(hookSpy).toHaveBeenCalledTimes(1)
    const raw = localStorage.getItem(`${ns}:pro:prefs`)
    expect(raw).toBeTruthy()
    const pageSize = Number(JSON.parse(raw!).pageSize)
    expect(Number.isFinite(pageSize)).toBe(true)
    expect(pageSize).toBeGreaterThanOrEqual(5)
    expect(pageSize).toBeLessThanOrEqual(50)
  })

  it('多实例主题应用边界：A 保存 dark/theme 只改 A 根节点，B 根节点与 documentElement 完全不变', async () => {
    const nsA = nextNs('inst-a')
    const nsB = nextNs('inst-b')
    const a = await mountAdmin(adminSchema({ enabled: true, namespace: nsA, defaults: { dark: false } }))
    const b = await mountAdmin(adminSchema({ enabled: true, namespace: nsB, defaults: { dark: false } }), { path: '/prefs' })

    const rootA = shellRootOf(a.host)
    const rootB = shellRootOf(b.host)
    const beforeB = dataSnapshot(rootB)
    const html = document.documentElement
    const beforeHtml = dataSnapshot(html)
    expect(beforeHtml.class.split(/\s+/)).not.toContain('dark')

    clickElementOrButton(entryIn(a.host))
    await vi.waitFor(() => expect(drawerEl()).toBeTruthy())
    switchInput(drawerEl()!, 'dark').click()
    await chooseSelectOption(drawerEl()!, 'theme', 'Green')
    footerButton(drawerEl()!, 'save').click()
    await vi.waitFor(() => expect(drawerEl()).toBeNull())
    await flushUi(5)

    expect(rootA.isConnected).toBe(true)
    expect(rootA.classList.contains('dark')).toBe(true)
    expect(rootA.dataset.theme).toBe('green')
    expect(dataSnapshot(rootB)).toEqual(beforeB)
    expect(dataSnapshot(html)).toEqual(beforeHtml)
    expect(localStorage.getItem(`${nsA}:pro:prefs`)).toBeTruthy()
    expect(localStorage.getItem(`${nsB}:pro:prefs`)).toBeNull()
  })

  it('pro-admin motion 默认开启类生效，motion:false 下无转场类；原生 type:app 未传 motion 默认无转场类', async () => {
    const defaultAdmin = await mountAdmin(adminSchema())
    expect(shellRootOf(defaultAdmin.host).classList.contains('vamis-app--motion')).toBe(true)

    const offAdmin = await mountAdmin(adminSchema(undefined, { motion: false }))
    expect(shellRootOf(offAdmin.host).classList.contains('vamis-app--motion')).toBe(false)

    window.history.replaceState(window.history.state, '', '/native')
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp({
      render: () => h(VamisRoot, {
        schema: { type: 'app', pages: [{ label: 'A', url: '/native', schema: { type: 'page', body: 'NATIVE' } }] } as never,
      }),
    })
    app.use(createPinia())
    app.mount(host)
    mounted.push({ app, host })
    await flushUi(5)
    expect(shellRootOf(host).classList.contains('vamis-app--motion')).toBe(false)
    expect(shellRootOf(host).hasAttribute('data-menu-style')).toBe(false)
  })

  it('词包 zh-CN / en-US 键集严格相等且 Pro.preferences.* 双语齐全', () => {
    const zhKeys = Object.keys(proLocaleZhCN).sort()
    const enKeys = Object.keys(proLocaleEnUS).sort()
    expect(zhKeys).toEqual(enKeys)
    expect(proLocalePack['zh-CN']).toBe(proLocaleZhCN)
    expect(proLocalePack['en-US']).toBe(proLocaleEnUS)
    for (const key of zhKeys.filter((k) => k.startsWith('Pro.preferences.'))) {
      expect(proLocaleZhCN[key]).toBeTruthy()
      expect(proLocaleEnUS[key]).toBeTruthy()
    }
    expect(zhKeys.filter((k) => k.startsWith('Pro.preferences.')).length).toBeGreaterThan(20)
  })
})
