// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import { installMockFetch } from '../../../playground/src/mock/install'
import { resetProMock } from '../../../playground/src/pro/server/handler'

type Router = typeof singletonRouter
type MountedApp = { app: App; host: HTMLElement; router: Router }

const SESSION_KEY = 'vamis-pro-demo-session'
const PREFS_KEY = 'vamis-pro-demo-prefs:pro:prefs'
const apps: MountedApp[] = []
const origWindowFetch = window.fetch

beforeEach(() => {
  localStorage.clear()
  resetProMock()
  sessionStorage.clear()
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'prefs-e2e-token', role: 'admin', name: '系统管理员' }))
  window.fetch = origWindowFetch
  installMockFetch()
  globalThis.fetch = window.fetch
  const mockedApiFetch = window.fetch
  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (String(url).includes('/preview-frame.html')) {
      return new Response('<!doctype html>', { status: 200 })
    }
    return mockedApiFetch(input, init)
  }) as typeof window.fetch
  globalThis.fetch = window.fetch
})

afterEach(async () => {
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.host.remove()
  }
  document.querySelectorAll('[data-pro-preferences-drawer], .vamis-popup').forEach((el) => el.remove())
  await flushUi(2)
  window.fetch = origWindowFetch
  globalThis.fetch = origWindowFetch
  sessionStorage.clear()
  window.history.replaceState({}, '', '/')
  localStorage.clear()
  document.documentElement.classList.remove('dark')
  resetProMock()
  vi.restoreAllMocks()
})

async function mountShellAt(path: string): Promise<MountedApp> {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const router: Router = singletonRouter
  await router.push(path)
  await router.isReady()
  const app = createApp({
    render() {
      return h(AppShell)
    },
  })
  app.use(createPinia())
  app.use(router)
  app.mount(host)
  const entry: MountedApp = { app, host, router }
  apps.push(entry)
  await flushUi(5)
  return entry
}

async function unmountEntry(entry: MountedApp) {
  entry.app.unmount()
  entry.host.remove()
  const index = apps.indexOf(entry)
  if (index >= 0) apps.splice(index, 1)
  await flushUi(3)
}

async function flushUi(rounds = 5) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 25))
  for (let i = 0; i < 3; i++) await nextTick()
}

function shellRoot(host: HTMLElement): HTMLElement {
  return host.querySelector<HTMLElement>('[data-vamis-app]')!
}

function prefsEntry(host: HTMLElement): HTMLElement {
  const tagged = host.querySelector<HTMLElement>('[data-pro-preferences-entry]')
  if (tagged) return tagged
  const wrap = host.querySelector<HTMLElement>('.pro-preferences-entry')
  if (!wrap) throw new Error('preferences entry not found in header')
  return wrap
}

function clickButtonOrSelf(el: HTMLElement) {
  const btn = el.tagName === 'BUTTON' ? el : el.querySelector<HTMLButtonElement>('button') || el
  btn.click()
}

function drawer(): HTMLElement {
  const el = document.querySelector<HTMLElement>('[data-pro-preferences-drawer]')
  if (!el) throw new Error('preferences drawer not open')
  return el
}

function fieldBox(root: ParentNode, name: string): HTMLElement {
  const el = root.querySelector<HTMLElement>(`.vamis-form-item[data-name="${name}"]`)
  if (!el) throw new Error(`preference field ${name} not found`)
  return el
}

async function openPrefsDrawer(host: HTMLElement) {
  clickButtonOrSelf(prefsEntry(host))
  await vi.waitFor(() => expect(document.querySelector('[data-pro-preferences-drawer]')).toBeTruthy())
  await flushUi(2)
  return drawer()
}

async function chooseSelect(root: ParentNode, name: string, optionText: string) {
  fieldBox(root, name).querySelector<HTMLElement>('.vamis-select__input')!.click()
  await flushUi(3)
  const option = [...document.querySelectorAll<HTMLElement>('.vamis-select__item[role="option"]')]
    .find((el) => (el.textContent || '').trim() === optionText)
  if (!option) throw new Error(`option ${optionText} not found`)
  option.click()
  await flushUi(3)
}

function clickSave() {
  const scope = drawer()
  const tagged = scope.querySelector<HTMLElement>('[data-pro-preferences-save]')
  const btn = tagged
    ? (tagged.tagName === 'BUTTON' ? tagged : tagged.querySelector<HTMLButtonElement>('button'))
    : scope.querySelector<HTMLButtonElement>('.pro-preferences-save-btn button')
  btn!.click()
}

describe('D-B4 演示站偏好、进度条与菜单转场内聚集成', () => {
  it('演示站默认开启 progressBar（2px、稳定 idle、唯一）与 motion 转场类', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(host.querySelector('[data-vamis-app]')).toBeTruthy(), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.vamis-pro-progress')).toBeTruthy(), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.vamis-pro-progress')?.getAttribute('data-progress-state')).toBe('idle'), { timeout: 5000 })

    const bars = host.querySelectorAll<HTMLElement>('.vamis-pro-progress')
    expect(bars).toHaveLength(1)
    expect(bars[0].style.height).toBe('2px')
    expect(bars[0].querySelector('.vamis-pro-progress__spinner')).toBeNull()
    expect(shellRoot(host).classList.contains('vamis-app--motion')).toBe(true)
    expect(shellRoot(host).getAttribute('data-menu-style')).toBeNull()
  })

  it('包内偏好抽屉改 menuStyle/motion 持久化并在整站重挂后恢复；保持 progressBar 开启保存不自我闪烁', { timeout: 40000 }, async () => {
    const first = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(shellRoot(first.host)?.classList.contains('vamis-app--motion')).toBe(true), { timeout: 10000 })

    let d = await openPrefsDrawer(first.host)
    const observedStates: string[] = []
    const bar = first.host.querySelector<HTMLElement>('.vamis-pro-progress')!
    const stateObserver = new MutationObserver(() => {
      observedStates.push(bar.getAttribute('data-progress-state') || '')
    })
    stateObserver.observe(bar, { attributes: true, attributeFilter: ['data-progress-state'] })

    clickSave()
    await vi.waitFor(() => expect(document.querySelector('[data-pro-preferences-drawer]')).toBeNull())
    await flushUi(6)
    stateObserver.disconnect()

    expect(localStorage.getItem(PREFS_KEY)).toBeTruthy()
    expect(JSON.parse(localStorage.getItem(PREFS_KEY)!)).toMatchObject({ progressBar: true, motion: true })
    expect(observedStates.filter((s) => s !== 'idle')).toEqual([])
    expect(first.host.querySelector('.vamis-pro-progress')?.getAttribute('data-progress-state')).toBe('idle')

    d = await openPrefsDrawer(first.host)
    await chooseSelect(d, 'menuStyle', '指示条')
    const motionSwitch = fieldBox(d, 'motion').querySelector<HTMLInputElement>('input[type="checkbox"]')!
    if (motionSwitch.checked) motionSwitch.click()
    await flushUi(2)
    clickSave()
    await vi.waitFor(() => expect(document.querySelector('[data-pro-preferences-drawer]')).toBeNull())
    await vi.waitFor(() => expect(shellRoot(first.host).getAttribute('data-menu-style')).toBe('indicator'))
    expect(shellRoot(first.host).classList.contains('vamis-app--motion')).toBe(false)

    const saved = JSON.parse(localStorage.getItem(PREFS_KEY)!)
    expect(saved.menuStyle).toBe('indicator')
    expect(saved.motion).toBe(false)
    expect(saved.progressBar).toBe(true)

    await unmountEntry(first)
    const second = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(shellRoot(second.host)?.getAttribute('data-menu-style')).toBe('indicator'), { timeout: 10000 })
    expect(shellRoot(second.host).classList.contains('vamis-app--motion')).toBe(false)
    expect(second.host.querySelector('.vamis-pro-progress')).toBeTruthy()
  })

  it('progressBar 偏好切 false 持久化并在重挂后隐藏进度条；不同偏好 namespace 与样式键互不覆盖', { timeout: 40000 }, async () => {
    const first = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(first.host.querySelector('.vamis-pro-progress')).toBeTruthy(), { timeout: 10000 })

    const d = await openPrefsDrawer(first.host)
    const progressSwitch = fieldBox(d, 'progressBar').querySelector<HTMLInputElement>('input[type="checkbox"]')!
    expect(progressSwitch.checked).toBe(true)
    progressSwitch.click()
    await flushUi(2)
    clickSave()
    await vi.waitFor(() => expect(document.querySelector('[data-pro-preferences-drawer]')).toBeNull())
    await vi.waitFor(() => expect(first.host.querySelector('.vamis-pro-progress')).toBeNull())
    expect(JSON.parse(localStorage.getItem(PREFS_KEY)!).progressBar).toBe(false)
    expect(localStorage.getItem('vamis-pro-appearance')).toBeNull()

    await unmountEntry(first)
    const second = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(second.host.querySelector('[data-vamis-app]')).toBeTruthy(), { timeout: 10000 })
    await flushUi(8)
    expect(second.host.querySelector('.vamis-pro-progress')).toBeNull()
  })

  it('motion 开启下子菜单收起后带 inert、Tab 序列不可达且延迟卸载子项；展开恢复', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(shellRoot(host)?.classList.contains('vamis-app--motion')).toBe(true), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelectorAll('[data-app-submenu]').length).toBeGreaterThan(0), { timeout: 10000 })

    const buttons = [...host.querySelectorAll<HTMLButtonElement>('[data-app-submenu]')]
    let parent: HTMLButtonElement | undefined
    let wrap: HTMLElement | undefined
    for (const btn of buttons) {
      if (btn.getAttribute('aria-expanded') !== 'true') continue
      const siblingWrap = [...(btn.parentElement?.children || [])]
        .find((el) => el.classList.contains('vamis-app__submenu-wrap')) as HTMLElement | undefined
      if (siblingWrap?.querySelector('.vamis-app__submenu-children')) {
        parent = btn
        wrap = siblingWrap
        break
      }
    }
    expect(parent).toBeTruthy()
    expect(wrap).toBeTruthy()

    parent!.click()
    await flushUi(2)
    expect(parent!.getAttribute('aria-expanded')).toBe('false')
    expect(wrap!.classList.contains('is-closed')).toBe(true)
    expect(wrap!.hasAttribute('inert')).toBe(true)
    expect(wrap!.getAttribute('aria-hidden')).toBe('true')

    const tabbablesWhileClosing = [...document.querySelectorAll<HTMLElement>('button, a[href], input, [tabindex]')]
      .filter((el) => el.tabIndex >= 0 && !el.closest('[inert]'))
    expect(tabbablesWhileClosing.some((el) => wrap!.contains(el))).toBe(false)

    await vi.waitFor(() => expect(wrap!.querySelector('.vamis-app__submenu-children')).toBeNull(), { timeout: 2000 })
    expect(wrap!.querySelectorAll('button')).toHaveLength(0)
    const tabbablesAfterClose = [...document.querySelectorAll<HTMLElement>('button, a[href], input, [tabindex]')]
      .filter((el) => el.tabIndex >= 0 && !el.closest('[inert]'))
    expect(tabbablesAfterClose.some((el) => wrap!.contains(el))).toBe(false)

    parent!.click()
    await flushUi(3)
    expect(parent!.getAttribute('aria-expanded')).toBe('true')
    expect(wrap!.hasAttribute('inert')).toBe(false)
    expect(wrap!.querySelector('.vamis-app__submenu-children')).toBeTruthy()
  })

  it('样式设计器改调包内 store 后 vamis-pro-appearance 结构兼容、站点 chrome 同步且重挂恢复', { timeout: 40000 }, async () => {
    const first = await mountShellAt('/pro/demo/dashboard')
    const { host } = first
    await vi.waitFor(() => expect(host.querySelector('[data-vamis-app]')).toBeTruthy(), { timeout: 10000 })
    host.querySelector<HTMLButtonElement>('[data-pro-demo-chrome-hint]')!.click()
    await flushUi(2)
    ;[...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === '样式设计')!.click()
    await vi.waitFor(() => expect(host.querySelector('[data-pro-designer]')).toBeTruthy())

    const input = host.querySelector<HTMLTextAreaElement>('[data-style-config]')!
    input.value = JSON.stringify({ layout: 'mix', appearance: { dark: true, theme: 'green', density: 'comfortable', brandColor: '#168252' } })
    input.dispatchEvent(new Event('input', { bubbles: true }))
    host.querySelector<HTMLButtonElement>('[data-style-import]')!.click()
    await flushUi(5)

    const saved = JSON.parse(localStorage.getItem('vamis-pro-appearance')!)
    expect(saved.layout).toBe('mix')
    expect(saved.appearance.brandColor).toBe('#168252')
    expect(saved.appearance.theme).toBeUndefined()
    expect(saved.appearance.dark).toBeUndefined()
    expect(localStorage.getItem('vamis-theme')).toBe('dark')
    expect(localStorage.getItem('vamis-theme-pack')).toBe('green')
    expect(document.documentElement.dataset.theme).toBe('green')

    await unmountEntry(first)
    const restored = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(shellRoot(restored.host)).toBeTruthy(), { timeout: 10000 })
    await vi.waitFor(() => expect(restored.host.querySelector('[data-vamis-app]')?.classList.contains('is-aside-brand') || shellRoot(restored.host).getAttribute('data-app-layout') === 'mix').toBe(true), { timeout: 10000 })
    expect(document.documentElement.dataset.theme).toBe('green')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })
})
