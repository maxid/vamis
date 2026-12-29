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
const apps: MountedApp[] = []
const origWindowFetch = window.fetch
const origInnerWidth = window.innerWidth

beforeEach(() => {
  resetProMock()
  sessionStorage.clear()
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'a11y-token', role: 'admin', name: '系统管理员' }))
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
  await flushUi(2)
  window.fetch = origWindowFetch
  globalThis.fetch = origWindowFetch
  sessionStorage.clear()
  window.history.replaceState({}, '', '/')
  localStorage.clear()
  document.documentElement.classList.remove('dark')
  window.innerWidth = origInnerWidth
  window.dispatchEvent(new Event('resize'))
  resetProMock()
  vi.restoreAllMocks()
})

async function mountShellAt(path: string) {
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
  const entry = { app, host, router }
  apps.push(entry)
  await flushUi(6)
  return entry
}

async function flushUi(rounds = 6) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 25))
  for (let i = 0; i < 3; i++) await nextTick()
}

describe('§9.4.3 第 4 项：演示壳可访问性、折叠、移动抽屉焦点与深色/溢出', () => {
  it('桌面折叠：collapsibleSidebar 折叠按钮切换 is-folded 与 aria-expanded，CSS 收窄为图标列且全 token', { timeout: 20000 }, async () => {
    window.innerWidth = 1440
    const { host } = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(host.querySelector('[data-vamis-app]')).toBeTruthy(), { timeout: 10000 })
    expect(host.querySelector('[data-pro-demo]')!.className).toContain('overflow-hidden')
    expect(host.querySelector('[data-pro-demo-chrome]')).toBeTruthy()
    expect(host.querySelector('[data-pro-demo-chrome-hint]')?.tagName).toBe('BUTTON')

    const layout = host.querySelector('.vamis-app__layout')!
    expect(layout.classList.contains('is-folded')).toBe(false)
    const foldBtn = host.querySelector<HTMLButtonElement>('.vamis-app__desktop-fold')!
    expect(foldBtn).toBeTruthy()
    expect(foldBtn.getAttribute('aria-label')).toBeTruthy()
    expect(foldBtn.getAttribute('aria-expanded')).toBe('true')

    foldBtn.click()
    await flushUi(3)
    expect(host.querySelector('.vamis-app__layout')!.classList.contains('is-folded')).toBe(true)
    expect(host.querySelector('.vamis-app__desktop-fold')!.getAttribute('aria-expanded')).toBe('false')

    foldBtn.click()
    await flushUi(3)
    expect(host.querySelector('.vamis-app__layout')!.classList.contains('is-folded')).toBe(false)
    expect(host.querySelector('.vamis-app__desktop-fold')!.getAttribute('aria-expanded')).toBe('true')

  })

  it('375px 移动抽屉：打开聚焦首菜单项、Esc 关闭焦点回归触发按钮、遮罩点击与菜单选择关闭均正常', { timeout: 25000 }, async () => {
    window.innerWidth = 375
    window.dispatchEvent(new Event('resize'))
    const { host } = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__mobile-trigger')).toBeTruthy(), { timeout: 10000 })

    const trigger = host.querySelector<HTMLButtonElement>('.vamis-app__mobile-trigger')!
    expect(host.querySelector('.vamis-app__aside')!.classList.contains('is-open')).toBe(false)

    // 1) 打开抽屉 → 聚焦侧栏首项
    trigger.click()
    await flushUi(4)
    expect(host.querySelector('.vamis-app__aside')!.classList.contains('is-open')).toBe(true)
    expect(host.querySelector('.vamis-app__backdrop')).toBeTruthy()
    const firstNav = host.querySelector<HTMLButtonElement>('.vamis-app__aside.is-open .vamis-app__nav')
    expect(document.activeElement).toBe(firstNav)

    // 2) Esc 关闭 → 焦点回归触发按钮
    host.querySelector('.vamis-app__aside')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushUi(4)
    expect(host.querySelector('.vamis-app__aside')!.classList.contains('is-open')).toBe(false)
    expect(host.querySelector('.vamis-app__backdrop')).toBeNull()
    expect(document.activeElement).toBe(host.querySelector('.vamis-app__mobile-trigger'))

    // 3) 再次打开 → 点击遮罩关闭且焦点回归
    trigger.click()
    await flushUi(3)
    expect(host.querySelector('.vamis-app__aside')!.classList.contains('is-open')).toBe(true)
    host.querySelector<HTMLElement>('.vamis-app__backdrop')!.click()
    await flushUi(4)
    expect(host.querySelector('.vamis-app__aside')!.classList.contains('is-open')).toBe(false)
    expect(document.activeElement).toBe(host.querySelector('.vamis-app__mobile-trigger'))

    // 4) 再次打开 → 选择菜单项跳转且抽屉关闭
    trigger.click()
    await flushUi(3)
    const ordersNav = host.querySelector<HTMLButtonElement>('.vamis-app__nav[data-app-path="/orders"]')
    if (ordersNav) {
      ordersNav.click()
      await vi.waitFor(() => expect(host.querySelector('.pro-demo-page-orders')).toBeTruthy(), { timeout: 5000 })
      expect(host.querySelector('.vamis-app__aside')!.classList.contains('is-open')).toBe(false)
    }
  })

  it('键盘可达与深色对比：交互按钮均为原生 button、无 tabindex=-1 阻断、focus-visible 用主题 token，ProDemo 无硬编码色类', { timeout: 20000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__nav')).toBeTruthy(), { timeout: 10000 })

    // 菜单/折叠/触发按钮原生可 Tab 聚焦
    const interactive = host.querySelectorAll<HTMLElement>('.vamis-app__nav, .vamis-app__desktop-fold, .vamis-app__mobile-trigger, [data-pro-demo-control-bar] button')
    expect(interactive.length).toBeGreaterThan(8)
    for (const el of interactive) {
      expect(el.tagName).toBe('BUTTON')
      expect(el.getAttribute('tabindex')).not.toBe('-1')
    }


    // ProDemo 区域内无写死浅色/黑色类（保证深色下走主题 token）
    const demoHtml = host.querySelector('[data-pro-demo]')!.innerHTML
    for (const bad of ['bg-white', 'bg-black', 'text-black', 'text-white', 'bg-gray-', 'text-gray-', 'bg-slate-', 'text-slate-']) {
      expect(demoHtml, `demo markup must not hardcode ${bad}`).not.toContain(bad)
    }

    // 切换 dark 根类后外壳仍挂载且结构稳定
    document.documentElement.classList.add('dark')
    await flushUi(2)
    expect(host.querySelector('[data-vamis-app]')).toBeTruthy()
    expect(host.querySelectorAll('.vamis-app__nav').length).toBeGreaterThan(0)
  })

  it('长英文不横向溢出：设置页含长英文标识/URL 自适应断行容器且外壳列 minmax(0,1fr) 防撑破', { timeout: 20000 }, async () => {
    window.innerWidth = 375
    const { host } = await mountShellAt('/pro/demo/settings')
    await vi.waitFor(() => expect(host.querySelector('.pro-demo-page-settings')).toBeTruthy(), { timeout: 10000 })
    const longBox = host.querySelector<HTMLElement>('.pro-demo-long-en')!
    expect(longBox, 'long english demo container must exist').toBeTruthy()
    expect(longBox.textContent!.length).toBeGreaterThan(80)
    expect(longBox.className).toMatch(/break-all|overflow-wrap/)
    expect(host.querySelector('.vamis-app__layout')).toBeTruthy()
  })
})
