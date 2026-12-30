// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import { installMockFetch } from '../../../playground/src/mock/install'
import { resetProMock } from '../../../playground/src/pro/server/handler'
import { buildProDemoShellSchema } from '../../../playground/src/pro/server/bootstrap-schema'

type Router = typeof singletonRouter
type MountedApp = { app: App; host: HTMLElement; router: Router }

const SESSION_KEY = 'vamis-pro-demo-session'
const MUST_CHANGE_PASSWORD_KEY = 'vamis-pro-demo-session:must-change-password'
const apps: MountedApp[] = []
const origWindowFetch = window.fetch
const requestUrls: string[] = []

/** 直接经服务端接口完成两个演示账号的初始密码设置（纯服务端状态驱动，不依赖前端 localStorage 补丁）。 */
async function completeFirstPasswordForDemo() {
  for (const account of ['admin', 'viewer']) {
    await window.fetch('/api/pro-mock/auth/first-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account, newPassword: 'demo-new-pwd', confirmPassword: 'demo-new-pwd' }),
    })
  }
}

function accountDropdown(root: ParentNode): HTMLElement | null {
  return root.querySelector('.pro-header-account') || root.querySelector('.vamis-app__tools [data-vamis-dropdown-button]')
}

beforeEach(async () => {
  resetProMock()
  sessionStorage.clear()
  requestUrls.length = 0
  window.fetch = origWindowFetch
  installMockFetch()
  globalThis.fetch = window.fetch
  const mockedApiFetch = window.fetch
  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    requestUrls.push(String(url))
    if (String(url).includes('/preview-frame.html')) {
      return new Response('<!doctype html>', { status: 200 })
    }
    return mockedApiFetch(input, init)
  }) as typeof window.fetch
  globalThis.fetch = window.fetch
  await completeFirstPasswordForDemo()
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
    // 纯 Schema JSON：可无损序列化往返，宿主侧不做预编译
    expect(JSON.parse(JSON.stringify(s))).toEqual(s)

    // 菜单存在分组（带 children 的节点）与菜单项 icon
    expect(s.pages.some((p) => Array.isArray(p.children) && p.children.length > 0)).toBe(true)
    const nested = (nodes: Array<Record<string, unknown>>): boolean =>
      nodes.some((n) => Array.isArray(n.children) && (
        (n.children as Array<Record<string, unknown>>).some((c) => Array.isArray(c.children) && c.children.length > 0) ||
        nested(n.children as Array<Record<string, unknown>>)
      ))
    expect(nested(s.pages as Array<Record<string, unknown>>)).toBe(true)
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
    expect(s.brandPlacement).toBe('header')
    expect(buildProDemoShellSchema({ role: 'admin', style: { brandPlacement: 'aside' } }).brandPlacement).toBe('aside')
    expect(Array.isArray(s.asideHeader)).toBe(true)
    expect(s.asideFooter).toBeUndefined()
    expect(Array.isArray(buildProDemoShellSchema({ role: 'admin', style: { showAsideFooter: true } }).asideFooter)).toBe(true)
    expect(s.footer).toBeUndefined()
    expect(buildProDemoShellSchema({ role: 'admin', style: { showFooter: true } }).footer).toBeTruthy()

    const firstPassword = s.pages.find((p) => p.url === '/first-password') as { bare?: boolean; visible?: boolean } | undefined
    expect(firstPassword).toMatchObject({ bare: true, visible: false })

    for (const url of ['/login', '/login/sms', '/login/sso', '/login/verify']) {
      const loginEntry = s.pages.find((p) => p.url === url) as { bare?: boolean; visible?: boolean } | undefined
      expect(loginEntry, `${url} must be a bare hidden login page`).toBeTruthy()
      expect(loginEntry!.bare).toBe(true)
      expect(loginEntry!.visible).toBe(false)
    }
  })

  it('企业后台外壳：左上角 logo 与品牌名、带 SVG 图标的菜单与分组标题、侧栏折叠按钮、面包屑、右上角用户下拉含退出登录', { timeout: 25000 }, async () => {
    seedSession('admin')
    const { host } = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(host.querySelector('[data-vamis-app]')).toBeTruthy(), { timeout: 10000 })

    // LOGO + 品牌名在顶栏，工作区在侧栏独立功能区
    expect(host.querySelector('.vamis-app__header .vamis-app__brand')?.textContent).toContain('Vamis Pro')
    expect(host.querySelector('.vamis-app__aside .vamis-app__brand')).toBeFalsy()
    expect(host.querySelector('.vamis-app__aside-header')?.textContent).toContain('总部工作区')
    expect(host.querySelector('.vamis-app__aside-brand')).toBeFalsy()
    const imgs = [...host.querySelectorAll<HTMLImageElement>('img')].filter((i) => (i.getAttribute('src') || '').startsWith('data:image/svg+xml'))
    expect(imgs.length, 'brand logo data-uri svg image must render').toBeGreaterThan(0)

    // 分组标题与菜单图标
    expect(host.querySelectorAll('.vamis-app__group').length).toBeGreaterThanOrEqual(2)
    expect(host.querySelector('.vamis-app__aside [data-app-submenu]')).toBeTruthy()
    expect(host.querySelector('.vamis-app__aside [data-app-path="/orders"]')).toBeTruthy()
    const navIcons = host.querySelectorAll('.vamis-app__nav-icon, .vamis-app__nav svg, .vamis-app__nav .vamis-icon-svg')
    expect(navIcons.length).toBeGreaterThanOrEqual(5)

    // 侧栏折叠按钮与面包屑
    expect(host.querySelector('.vamis-app__desktop-fold')).toBeTruthy()
    expect(host.querySelector('.vamis-app__breadcrumb')).toBeTruthy()
    expect(host.querySelector('.vamis-app__aside-header')).toBeTruthy()
    expect(host.querySelector('.vamis-app__aside-footer')).toBeNull()
    expect(host.querySelector('.vamis-app__footer')).toBeNull()
    expect(host.querySelector('[data-vamis-app]')?.classList.contains('is-aside-brand')).toBe(false)
    expect(host.querySelector('[data-pro-demo-chrome]')).toBeTruthy()
    expect(host.querySelector('[data-pro-demo-chrome-hint]')?.textContent).toContain('点此或移到顶部打开演示控制')
    expect(host.querySelector('[data-pro-demo-chrome]')?.classList.contains('is-open')).toBe(false)
    expect(host.querySelector('.pro-demo-stage')?.parentElement).toBe(host.querySelector('[data-pro-demo]'))
    expect(host.textContent || '').toContain('全局搜索')
    expect(host.textContent || '').toContain('通知')

    // 右上角 header 账号下拉（侧栏还有工作区下拉，不能取最后一个）
    const userDrop = accountDropdown(host)
    expect(userDrop, 'header toolbar must contain user dropdown').toBeTruthy()
    const triggerBtn = userDrop!.querySelector<HTMLButtonElement>(':scope > button') || userDrop!.querySelector<HTMLButtonElement>('button')
    triggerBtn!.click()
    await flushUi(4)
    const menuText = document.body.textContent || ''
    expect(menuText).toContain('退出登录')
    expect(menuText).toContain('用户中心')
    // 先关掉下拉，避免干扰后续测试
    document.body.click()
    await flushUi(2)
  })

  it('未登录访问后台深链自动守卫到 /pro/demo/login，密码页只显示账号密码，其它方式走独立路由', { timeout: 20000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo/orders')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/login'), { timeout: 10000 })
    await flushUi(5)

    expect(host.querySelector('.vamis-login-shell--split')).toBeTruthy()
    expect(host.querySelector('.pro-demo-page-orders')).toBeNull()
    expect(host.querySelector('[data-pro-demo-chrome] [data-demo-login-layout="split"]')).toBeTruthy()
    expect(host.querySelector('[data-pro-demo-chrome] [data-pro-style-open]')).toBeTruthy()
    host.querySelector<HTMLButtonElement>('[data-pro-style-open]')!.click()
    await vi.waitFor(() => expect(host.querySelector('[data-pro-style-drawer] [data-pro-designer]')).toBeTruthy())
    expect(host.querySelector('[data-pro-demo-chrome] [data-pro-designer]')).toBeNull()
    host.querySelector<HTMLButtonElement>('[data-pro-designer] .pro-style-drawer__close')!.click()
    await vi.waitFor(() => expect(host.querySelector('[data-pro-designer]')).toBeNull())
    expect([...host.querySelectorAll('[data-pro-demo-chrome] div')].some((el) => el.classList.contains('justify-center'))).toBe(true)
    expect(host.querySelector('[data-pro-demo-chrome-hint]')?.textContent).toContain('点此或移到顶部打开演示控制')
    // bare 无壳：App 内部不渲染侧栏导航按钮与顶栏品牌栏
    expect(host.querySelector('[data-vamis-app] .vamis-app__nav')).toBeNull()
    expect(host.querySelector('.vamis-login-shell__brand img')).toBeTruthy()
    expect(host.querySelector('.vamis-login-shell--brand-top')).toBeTruthy()
    expect(host.querySelector('.vamis-login-shell__panel-slot input[name="username"]')).toBeTruthy()
    expect(host.querySelector('.vamis-login-shell__panel-slot input[name="password"]')).toBeTruthy()
    expect(host.querySelector('input[name="phone"]')).toBeNull()
    expect(host.querySelector('[data-vamis-slider-verify]')).toBeNull()
    expect(btnByText(host, '短信登录')).toBeTruthy()
    expect(btnByText(host, '单点登录')).toBeTruthy()
    expect(btnByText(host, '二次验证')).toBeTruthy()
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
    await vi.waitFor(() => expect(host.querySelector('.pro-demo-page-orders')).toBeTruthy(), { timeout: 10000 })
    expect(router.currentRoute.value.path).toBe('/pro/demo/orders')

    // 右上角下拉退出登录
    const userDrop = accountDropdown(host)
    expect(userDrop, 'header account dropdown must exist').toBeTruthy()
    ;(userDrop!.querySelector<HTMLButtonElement>(':scope > button') || userDrop!.querySelector<HTMLButtonElement>('button'))!.click()
    const logoutItem = await vi.waitFor(() => {
      const item = [...document.querySelectorAll<HTMLElement>('button, a')].find((el) => el.textContent?.trim() === '退出登录')
      expect(item, 'logout menu item must exist after opening user dropdown').toBeTruthy()
      return item!
    }, { timeout: 10000 })
    logoutItem.click()

    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/login'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.vamis-login-shell--split')).toBeTruthy(), { timeout: 10000 })
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
    expect(host.querySelector('.vamis-app__nav')).toBeNull()
  })

  it('首次登录进入强制改密页，提交后清除会话待改密标记进入工作台，再次登录直接进工作台', { timeout: 30000 }, async () => {
    resetProMock()
    const first = await mountShellAt('/pro/demo/login')
    await vi.waitFor(() => expect(first.host.querySelector('input[name="username"]')).toBeTruthy(), { timeout: 10000 })
    await typeInput(first.host.querySelector('input[name="username"]')!, 'admin')
    await typeInput(first.host.querySelector('input[name="password"]')!, 'demo-admin-pwd')
    clickPasswordSubmit(first.host)
    await vi.waitFor(() => expect(first.router.currentRoute.value.path).toBe('/pro/demo/first-password'), { timeout: 10000 })
    expect(sessionStorage.getItem(MUST_CHANGE_PASSWORD_KEY)).toBe('1')
    await flushUi(5)
    expect(first.host.textContent || '').toContain('不会真正修改')
    expect(first.host.querySelector('.vamis-app__nav')).toBeNull()
    await typeInput(first.host.querySelector('input[name="newPassword"]')!, 'demo-new-pwd')
    await typeInput(first.host.querySelector('input[name="confirmPassword"]')!, 'demo-new-pwd')
    const submit = [...first.host.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').includes('完成演示改密'))
    expect(submit).toBeTruthy()
    submit!.click()
    await vi.waitFor(() => expect(first.router.currentRoute.value.path).toBe('/pro/demo/dashboard'), { timeout: 10000 })
    expect(sessionStorage.getItem(MUST_CHANGE_PASSWORD_KEY)).toBeNull()

    first.app.unmount()
    first.host.remove()
    apps.splice(apps.findIndex((a) => a.app === first.app), 1)
    sessionStorage.clear()

    const again = await mountShellAt('/pro/demo/login')
    await vi.waitFor(() => expect(again.host.querySelector('input[name="username"]')).toBeTruthy(), { timeout: 10000 })
    await typeInput(again.host.querySelector('input[name="username"]')!, 'admin')
    await typeInput(again.host.querySelector('input[name="password"]')!, 'demo-admin-pwd')
    clickPasswordSubmit(again.host)
    await vi.waitFor(() => expect(again.router.currentRoute.value.path).toBe('/pro/demo/dashboard'), { timeout: 10000 })
    expect(again.host.querySelector('.vamis-app__nav')).toBeTruthy()
  })

  it('未登录页可切换居中登录布局，品牌说明仍展示', { timeout: 20000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo/login?loginLayout=center')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/login'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.vamis-login-shell--center')).toBeTruthy(), { timeout: 10000 })
    expect(host.querySelector('.vamis-login-shell--split')).toBeNull()
    expect(host.querySelector('[data-demo-login-layout="center"]')?.getAttribute('aria-pressed')).toBe('true')
  })

  it('短信登录与 viewer 角色：viewer 密码登录后菜单无管理报表；短信页发码倒计时后 246810 可登录', { timeout: 30000 }, async () => {
    // viewer 账号密码登录
    const m1 = await mountShellAt('/pro/demo/login')
    await vi.waitFor(() => expect(m1.host.querySelector('input[name="username"]')).toBeTruthy(), { timeout: 10000 })
    await typeInput(m1.host.querySelector('input[name="username"]')!, 'viewer')
    await typeInput(m1.host.querySelector('input[name="password"]')!, 'demo-viewer-pwd')
    clickPasswordSubmit(m1.host)
    await vi.waitFor(() => expect(m1.router.currentRoute.value.path).toBe('/pro/demo/dashboard'), { timeout: 10000 })
    await vi.waitFor(() => expect(m1.host.querySelector('.vamis-app__nav[data-app-path="/orders"]')).toBeTruthy(), { timeout: 10000 })
    await vi.waitFor(() => expect(m1.host.querySelector('.vamis-app__nav[data-app-path="/reports"]')).toBeNull(), { timeout: 10000 })
    m1.app.unmount()
    m1.host.remove()
    apps.splice(apps.findIndex((a) => a.app === m1.app), 1)

    // 清理会话，走独立短信路由
    sessionStorage.clear()
    const m2 = await mountShellAt('/pro/demo/login/sms')
    await vi.waitFor(() => expect(m2.router.currentRoute.value.path).toBe('/pro/demo/login/sms'), { timeout: 10000 })
    await vi.waitFor(() => expect(m2.host.querySelector('input[name="phone"]')).toBeTruthy(), { timeout: 10000 })
    expect(m2.host.querySelector('input[name="username"]')).toBeNull()
    expect(m2.host.querySelector('input[name="password"]')).toBeNull()
    const sendBtn = () => btnByText(m2.host, '获取验证码')
    expect(sendBtn()?.disabled).toBe(true)
    await typeInput(m2.host.querySelector('input[name="phone"]')!, '13800138000')
    await vi.waitFor(() => expect(sendBtn()?.disabled).toBe(false), { timeout: 5000 })
    sendBtn()!.click()
    await vi.waitFor(() => {
      const live = [...m2.host.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').includes('秒'))
      expect(live).toBeTruthy()
      expect(live!.disabled).toBe(true)
    }, { timeout: 5000 })
    await typeInput(m2.host.querySelector('input[name="smsCode"]')!, '246810')
    clickSmsSubmit(m2.host)
    await vi.waitFor(() => expect(m2.router.currentRoute.value.path).toBe('/pro/demo/dashboard'), { timeout: 10000 })
    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}').token).toBeTruthy()
  })

  it('SSO 独立页只提供站内跳转，不出现登录表单', { timeout: 20000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo/login/sso')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/login/sso'), { timeout: 10000 })
    await vi.waitFor(() => expect(btnByText(host, '企业 SSO 登录')).toBeTruthy(), { timeout: 10000 })
    expect(host.querySelector('form')).toBeNull()
    expect(host.querySelector('input[name="username"]')).toBeNull()
    btnByText(host, '企业 SSO 登录')!.click()
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toContain('sso=enterprise'), { timeout: 5000 })
    expect(router.currentRoute.value.path).toBe('/pro/demo/login/sso')
  })

  it('二次验证独立页：空账号拦截，未过滑块不发 2FA 请求，错误口令不写会话，viewer + 888888 登录且无管理报表', { timeout: 25000 }, async () => {
    const loginCalls = () => requestUrls.filter((url) => url.includes('/api/pro-mock/auth/2fa/login'))
    const { host, router } = await mountShellAt('/pro/demo/login/verify')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/login/verify'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('input[name="account"]')).toBeTruthy(), { timeout: 10000 })

    btnByText(host, '下一步')!.click()
    await flushUi(6)
    expect(host.querySelector('input[name="otpInput"]')).toBeNull()
    expect(loginCalls()).toHaveLength(0)

    await typeInput(host.querySelector('input[name="account"]')!, 'viewer')
    btnByText(host, '下一步')!.click()
    await vi.waitFor(() => expect(host.querySelector('input[name="otpInput"]')).toBeTruthy(), { timeout: 5000 })

    await typeInput(host.querySelector('input[name="otpInput"]')!, '888888')
    btnByText(host, '验证并登录')!.click()
    await flushUi(8)
    expect(loginCalls()).toHaveLength(0)
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()

    const sliderBox = () => host.querySelector('[data-vamis-slider-verify]') as HTMLElement
    await vi.waitFor(() => expect(sliderBox()?.textContent || '').toContain('待验证'), { timeout: 10000 })
    const handle = sliderBox().querySelector<HTMLElement>('[role="slider"]')!
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await vi.waitFor(() => expect(sliderBox().textContent || '').toContain('验证通过'), { timeout: 10000 })

    await typeInput(host.querySelector('input[name="otpInput"]')!, '111111')
    btnByText(host, '验证并登录')!.click()
    await vi.waitFor(() => expect(loginCalls().length).toBeGreaterThan(0), { timeout: 5000 })
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
    expect(router.currentRoute.value.path).toBe('/pro/demo/login/verify')

    await typeInput(host.querySelector('input[name="otpInput"]')!, '888888')
    btnByText(host, '验证并登录')!.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/dashboard'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__nav[data-app-path="/orders"]')).toBeTruthy(), { timeout: 10000 })
    const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}')
    expect(saved.token).toBeTruthy()
    expect(saved.role).toBe('viewer')
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__nav[data-app-path="/reports"]')).toBeNull(), { timeout: 10000 })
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

function acceptAgreement(host: HTMLElement) {
  const item = [...host.querySelectorAll('.vamis-form-item')].find((el) => {
    const text = el.textContent || ''
    return text.includes('演示协议') || text.includes('demo terms')
  })
  const box = item?.querySelector<HTMLInputElement>('input[type="checkbox"]')
  if (box && !box.checked) box.click()
}

function clickPasswordSubmit(host: HTMLElement) {
  acceptAgreement(host)
  const form = host.querySelector('form.vamis-auth-panel__form--password') || host.querySelector('.vamis-auth-panel__form--password')
  const btn = form ? [...form.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.getAttribute('type') === 'submit' || b.textContent?.includes('登录')) : undefined
  const fallback = btn || host.querySelector<HTMLButtonElement>('button[type="submit"]')
  expect(fallback, 'password submit button must exist').toBeTruthy()
  fallback!.click()
}

function clickSmsSubmit(host: HTMLElement) {
  acceptAgreement(host)
  const form = host.querySelector('.vamis-auth-panel__form--sms')
  const btn = form ? [...form.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === '登录' || b.getAttribute('type') === 'submit') : undefined
  expect(btn, 'sms submit button must exist').toBeTruthy()
  btn!.click()
}
