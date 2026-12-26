// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import { installMockFetch } from '../../../playground/src/mock/install'
import { resetProMock } from '../../../playground/src/mock/pro/handler'
import { buildProDemoShellSchema } from '../../../playground/src/pro-demo/demo-shell-schema'

type Router = typeof singletonRouter
type MountedApp = { app: App; host: HTMLElement; router: Router }

const SESSION_KEY = 'vamis-pro-demo-session'
const apps: MountedApp[] = []
const origWindowFetch = window.fetch

beforeEach(() => {
  resetProMock()
  sessionStorage.clear()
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
  await flushUi(5)
  return entry
}

async function flushUi(rounds = 5) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 25))
  for (let i = 0; i < 3; i++) await nextTick()
}

function btnByText(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === text)
}

function seedSession(role: 'admin' | 'viewer' = 'admin') {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: `seed-${role}-token`, role, name: role === 'admin' ? '系统管理员' : '访客用户' }))
}

describe('企业后台标准外壳与独立登录页闭环（对标用户参考图）', () => {
  it('纯 Schema：外壳具备 logo、brandName、collapsibleSidebar、面包屑、多级分组+菜单图标、header 右侧工具栏与用户下拉，以及 bare 无壳登录页', () => {
    const s = buildProDemoShellSchema({ role: 'admin', userName: '系统管理员' })
    expect(typeof s.logo).toBe('string')
    expect(String(s.logo)).toContain('data:image/svg+xml')
    expect(s.brandName).toBeTruthy()
    expect(s.collapsibleSidebar).toBe(true)
    expect(s.showBreadcrumb).toBe(true)

    // 菜单存在分组（带 children 的节点）与菜单项 icon
    expect(s.pages.some((p: { children?: unknown[] }) => Array.isArray(p.children) && p.children.length > 0)).toBe(true)
    const allLeafNodes: Array<{ icon?: string }> = []
    const walk = (nodes: Array<Record<string, unknown>>) => {
      for (const n of nodes) {
        if (n.icon) allLeafNodes.push(n as { icon?: string })
        if (Array.isArray(n.children)) walk(n.children as Array<Record<string, unknown>>)
      }
    }
    walk(s.pages as Array<Record<string, unknown>>)
    expect(allLeafNodes.length).toBeGreaterThanOrEqual(5)

    expect(Array.isArray(s.header)).toBe(true)
    expect(s.header.length).toBeGreaterThan(0)

    const loginEntry = s.pages.find((p) => p.url === '/login') as { bare?: boolean; visible?: boolean } | undefined
    expect(loginEntry).toBeTruthy()
    expect(loginEntry!.bare).toBe(true)
    expect(loginEntry!.visible).toBe(false)
  })

  it('企业后台外壳：左上角 logo 与品牌名、带 SVG 图标的菜单与分组标题、侧栏折叠按钮、面包屑、右上角用户下拉含退出登录', { timeout: 25000 }, async () => {
    seedSession('admin')
    const { host } = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(host.querySelector('[data-vamis-app]')).toBeTruthy(), { timeout: 10000 })

    // LOGO + 品牌名
    const brandImg = host.querySelector<HTMLImageElement>('.vamis-app__brand')?.previousElementSibling as HTMLImageElement | null
    expect(host.querySelector('.vamis-app__brand')?.textContent).toContain('Vamis Pro')
    const imgs = [...host.querySelectorAll<HTMLImageElement>('img')].filter((i) => (i.getAttribute('src') || '').startsWith('data:image/svg+xml'))
    expect(imgs.length, 'brand logo data-uri svg image must render').toBeGreaterThan(0)

    // 分组标题与菜单图标
    expect(host.querySelectorAll('.vamis-app__group').length).toBeGreaterThanOrEqual(2)
    const navIcons = host.querySelectorAll('.vamis-app__nav-icon, .vamis-app__nav svg, .vamis-app__nav .vamis-icon-svg')
    expect(navIcons.length).toBeGreaterThanOrEqual(5)

    // 侧栏折叠按钮与面包屑
    expect(host.querySelector('.vamis-app__desktop-fold')).toBeTruthy()
    expect(host.querySelector('.vamis-app__breadcrumb')).toBeTruthy()

    // 右上角 header 工具栏与用户下拉
    const dropdowns = host.querySelectorAll('[data-vamis-dropdown-button]')
    expect(dropdowns.length, 'header toolbar must contain user dropdown').toBeGreaterThanOrEqual(1)
    // 点用户下拉触发按钮（最后一个下拉为用户菜单）
    const userDrop = dropdowns[dropdowns.length - 1]!
    const triggerBtn = userDrop.querySelector<HTMLButtonElement>(':scope > button') || userDrop.querySelector<HTMLButtonElement>('button')
    triggerBtn!.click()
    await flushUi(4)
    const menuText = document.body.textContent || ''
    expect(menuText).toContain('退出登录')
    expect(menuText).toContain('用户中心')
    // 先关掉下拉，避免干扰后续测试
    document.body.click()
    await flushUi(2)
  })

  it('未登录访问后台深链自动守卫到 /pro/demo/login，登录页 bare 无壳（无后台侧栏与顶栏，带品牌 LOGO、视觉插画与登录卡片）', { timeout: 20000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo/orders')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/login'), { timeout: 10000 })
    await flushUi(5)

    expect(host.querySelector('.vamis-login-shell--split')).toBeTruthy()
    expect(host.querySelector('.pro-demo-page-orders')).toBeNull()
    // bare 无壳：App 内部不渲染侧栏导航按钮与顶栏品牌栏
    expect(host.querySelector('[data-vamis-app] .vamis-app__nav')).toBeNull()
    expect(host.querySelector('.vamis-login-shell__brand img')).toBeTruthy()
    expect(host.querySelector('.vamis-login-shell__panel-slot input[name="username"]')).toBeTruthy()
    expect(host.querySelector('.vamis-login-shell__panel-slot input[name="password"]')).toBeTruthy()
    expect(window.location.hash).toBe('')
  })

  it('账号密码登录闭环：错误密码报错不进后台；正确 admin 登录写入会话并进入后台壳；右上角用户下拉退出清会话回登录页', { timeout: 30000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo/login')
    await vi.waitFor(() => expect(host.querySelector('input[name="username"]')).toBeTruthy(), { timeout: 10000 })

    // 错误密码
    await typeInput(host.querySelector('input[name="username"]')!, 'admin')
    await typeInput(host.querySelector('input[name="password"]')!, 'wrong-password-1')
    clickPasswordSubmit(host)
    await flushUi(8)
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
    expect(router.currentRoute.value.path).toBe('/pro/demo/login')

    // 正确密码 admin / demo-admin-pwd
    await typeInput(host.querySelector('input[name="username"]')!, 'admin')
    await typeInput(host.querySelector('input[name="password"]')!, 'demo-admin-pwd')
    clickPasswordSubmit(host)
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/dashboard'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('[data-vamis-app] .vamis-app__nav')).toBeTruthy(), { timeout: 10000 })
    const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}')
    expect(saved.token).toBeTruthy()
    expect(saved.role).toBe('admin')

    // 从登录后深链刷新恢复验证（sessionStorage 保持会话）
    await router.push('/pro/demo/orders')
    await flushUi(4)
    expect(host.querySelector('.pro-demo-page-orders')).toBeTruthy()
    expect(router.currentRoute.value.path).toBe('/pro/demo/orders')

    // 右上角下拉退出登录
    const dropdowns = host.querySelectorAll('[data-vamis-dropdown-button]')
    const userDrop = dropdowns[dropdowns.length - 1]!
    ;(userDrop.querySelector<HTMLButtonElement>(':scope > button') || userDrop.querySelector<HTMLButtonElement>('button'))!.click()
    await flushUi(4)
    const logoutItem = [...document.querySelectorAll<HTMLElement>('button, a')].find((el) => el.textContent?.trim() === '退出登录')
    expect(logoutItem, 'logout menu item must exist after opening user dropdown').toBeTruthy()
    logoutItem!.click()

    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/login'), { timeout: 10000 })
    await flushUi(5)
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
    expect(host.querySelector('.vamis-login-shell--split')).toBeTruthy()
    expect(host.querySelector('.vamis-app__nav')).toBeNull()
  })

  it('短信登录与 viewer 角色：viewer 密码登录后菜单无管理报表；短信验证码 246810 可登录', { timeout: 30000 }, async () => {
    // viewer 账号密码登录
    const m1 = await mountShellAt('/pro/demo/login')
    await vi.waitFor(() => expect(m1.host.querySelector('input[name="username"]')).toBeTruthy(), { timeout: 10000 })
    await typeInput(m1.host.querySelector('input[name="username"]')!, 'viewer')
    await typeInput(m1.host.querySelector('input[name="password"]')!, 'demo-viewer-pwd')
    clickPasswordSubmit(m1.host)
    await vi.waitFor(() => expect(m1.router.currentRoute.value.path).toBe('/pro/demo/dashboard'), { timeout: 10000 })
    await vi.waitFor(() => expect(m1.host.querySelector('.vamis-app__nav[data-app-path="/orders"]')).toBeTruthy(), { timeout: 10000 })
    expect(m1.host.querySelector('.vamis-app__nav[data-app-path="/reports"]')).toBeNull()
    m1.app.unmount()
    m1.host.remove()
    apps.splice(apps.findIndex((a) => a.app === m1.app), 1)

    // 清理会话，测短信登录
    sessionStorage.clear()
    const m2 = await mountShellAt('/pro/demo/login')
    await vi.waitFor(() => expect(btnByText(m2.host, '短信登录') || btnByText(m2.host, '短信验证')), { timeout: 10000 })
    btnByText(m2.host, '短信登录') || btnByText(m2.host, '短信验证')
    const smsSwitch = btnByText(m2.host, '短信登录') || btnByText(m2.host, '短信验证')
    smsSwitch!.click()
    await vi.waitFor(() => expect(m2.host.querySelector('input[name="phone"]')).toBeTruthy(), { timeout: 5000 })
    await typeInput(m2.host.querySelector('input[name="phone"]')!, '13800138000')
    await typeInput(m2.host.querySelector('input[name="smsCode"]')!, '246810')
    clickSmsSubmit(m2.host)
    await vi.waitFor(() => expect(m2.router.currentRoute.value.path).toBe('/pro/demo/dashboard'), { timeout: 10000 })
    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}').token).toBeTruthy()
  })

  it('登录页扩展演示区：滑块验证码挑战+验证真实通过，社交/SSO 按钮跳演示参数留在登录页', { timeout: 20000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo/login')
    const sliderBox = () => host.querySelector('.pro-demo-login-slider')!
    await vi.waitFor(() => expect(sliderBox()?.textContent || '').toContain('待验证'), { timeout: 10000 })
    const handle = sliderBox().querySelector<HTMLElement>('[role="slider"]')!
    expect(handle).toBeTruthy()
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await vi.waitFor(() => expect(sliderBox().textContent || '').toContain('验证通过'), { timeout: 10000 })

    const ssoBtn = btnByText(host, '企业 SSO 登录')
    expect(ssoBtn).toBeTruthy()
    ssoBtn!.click()
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toContain('sso=enterprise'), { timeout: 5000 })
    expect(router.currentRoute.value.path).toBe('/pro/demo/login')
  })

  it('2FA 两步验证登录演示区：第一步填账号切步，错误动态口令拦截，viewer + 888888 登录进后台且无管理报表菜单', { timeout: 25000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo/login')
    const box = () => host.querySelector('.pro-demo-login-2fa') as HTMLElement
    await vi.waitFor(() => expect(box()?.querySelector('input[name="account"]')).toBeTruthy(), { timeout: 10000 })

    await typeInput(box().querySelector('input[name="account"]')!, 'viewer')
    btnByText(box(), '下一步：输入动态口令')!.click()
    await vi.waitFor(() => expect(box().querySelector('input[name="otpInput"]')).toBeTruthy(), { timeout: 5000 })

    // 错误口令先拦截
    await typeInput(box().querySelector('input[name="otpInput"]')!, '111111')
    btnByText(box(), '验证并登录')!.click()
    await flushUi(8)
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
    expect(router.currentRoute.value.path).toBe('/pro/demo/login')

    // 正确口令 888888 登录
    await typeInput(box().querySelector('input[name="otpInput"]')!, '888888')
    btnByText(box(), '验证并登录')!.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/dashboard'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__nav[data-app-path="/orders"]')).toBeTruthy(), { timeout: 10000 })
    const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}')
    expect(saved.token).toBeTruthy()
    expect(saved.role).toBe('viewer')
    expect(host.querySelector('.vamis-app__nav[data-app-path="/reports"]')).toBeNull()
  })
})

async function typeInput(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
  await new Promise((r) => setTimeout(r, 20))
  await nextTick()
}

function clickPasswordSubmit(host: HTMLElement) {
  const form = host.querySelector('form.vamis-auth-panel__form--password') || host.querySelector('.vamis-auth-panel__form--password')
  const btn = form ? [...form.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.getAttribute('type') === 'submit' || b.textContent?.includes('登录')) : undefined
  const fallback = btn || host.querySelector<HTMLButtonElement>('button[type="submit"]')
  expect(fallback, 'password submit button must exist').toBeTruthy()
  fallback!.click()
}

function clickSmsSubmit(host: HTMLElement) {
  const form = host.querySelector('.vamis-auth-panel__form--sms')
  const btn = form ? [...form.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === '登录' || b.getAttribute('type') === 'submit') : undefined
  expect(btn, 'sms submit button must exist').toBeTruthy()
  btn!.click()
}
