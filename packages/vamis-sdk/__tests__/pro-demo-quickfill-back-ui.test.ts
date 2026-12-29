// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import AppShell from '../../../playground/src/App.vue'
import { VamisRoot } from '@maxid-open/vamis-core'
import { compileLoginPage } from '@maxid-open/vamis-pro'
import { router as singletonRouter } from '../../../playground/src/router'
import { installMockFetch } from '../../../playground/src/mock/install'
import { resetProMock } from '../../../playground/src/pro/server/handler'

type Router = typeof singletonRouter
type MountedApp = { app: App; host: HTMLElement; router: Router }

const SESSION_KEY = 'vamis-pro-demo-session'
const apps: MountedApp[] = []
const origWindowFetch = window.fetch

beforeEach(async () => {
  resetProMock()
  sessionStorage.clear()
  localStorage.clear()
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
  await window.fetch('/api/pro-mock/auth/first-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account: 'admin', newPassword: 'demo-new-pwd', confirmPassword: 'demo-new-pwd' }),
  })
  await window.fetch('/api/pro-mock/auth/first-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account: 'viewer', newPassword: 'demo-new-pwd', confirmPassword: 'demo-new-pwd' }),
  })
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

describe('ProDemo 登录快捷填入与返回产品页', () => {
  it('密码登录页演示账号卡点击自动填入账号密码、保留已勾选协议并支持真实登录闭环', { timeout: 30000 }, async () => {
    const { host, router } = await mountShellAt('/pro/demo/login')
    await vi.waitFor(() => expect(host.querySelector('input[name="username"]')).toBeTruthy(), { timeout: 10000 })

    const cards = [...host.querySelectorAll<HTMLButtonElement>('.pro-login-quick-account button')]
    expect(cards.map(b => b.textContent?.trim())).toEqual(['admin', 'viewer'])
    const segWrappers = [...host.querySelectorAll('.pro-login-quick-account')].filter(el => el.classList.contains('vamis-node'))
    expect(segWrappers).toHaveLength(2)
    // 默认预填 admin / demo-admin-pwd 方便直接点登录测试，admin 快捷分段初始即为激活态
    expect(host.querySelector<HTMLInputElement>('input[name="username"]')!.value).toBe('admin')
    expect(host.querySelector<HTMLInputElement>('input[name="password"]')!.value).toBe('demo-admin-pwd')
    expect(segWrappers.map(el => el.classList.contains('is-active'))).toEqual([true, false])

    // 先勾选协议（及记住账号），验证填入只覆盖账号密码、不动其它表单项
    const item = [...host.querySelectorAll('.vamis-form-item')].find(el => (el.textContent || '').includes('演示协议'))
    const agreementBox = item?.querySelector<HTMLInputElement>('input[type="checkbox"]')
    expect(agreementBox).toBeTruthy()
    if (!agreementBox!.checked) agreementBox!.click()
    const rememberItem = [...host.querySelectorAll('.vamis-form-item')].find(el => (el.textContent || '').includes('记住账号'))
    const rememberBox = rememberItem?.querySelector<HTMLInputElement>('input[type="checkbox"]')
    if (rememberBox && !rememberBox.checked) rememberBox.click()
    await flushUi(2)

    cards[0]!.click()
    await flushUi(3)
    expect(host.querySelector<HTMLInputElement>('input[name="username"]')!.value).toBe('admin')
    expect(host.querySelector<HTMLInputElement>('input[name="password"]')!.value).toBe('demo-admin-pwd')
    expect(agreementBox!.checked).toBe(true)
    expect(rememberBox!.checked).toBe(true)
    expect(segWrappers.map(el => el.classList.contains('is-active'))).toEqual([true, false])

    cards[1]!.click()
    await flushUi(3)
    expect(host.querySelector<HTMLInputElement>('input[name="username"]')!.value).toBe('viewer')
    expect(host.querySelector<HTMLInputElement>('input[name="password"]')!.value).toBe('demo-viewer-pwd')
    expect(segWrappers.map(el => el.classList.contains('is-active'))).toEqual([false, true])

    // 切回 admin 直接提交，验证填入值真实进入登录请求并进入后台
    cards[0]!.click()
    await flushUi(2)
    const submit = host.querySelector<HTMLButtonElement>('.vamis-auth-panel__submit button')
    expect(submit).toBeTruthy()
    submit!.click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/dashboard'), { timeout: 10000 })
    expect(sessionStorage.getItem(SESSION_KEY)).toContain('admin')
  })

  it('演示控制面板在登录前与登录后均提供「返回产品页」并跳转 /pro', { timeout: 30000 }, async () => {
    const loginDemo = await mountShellAt('/pro/demo/login')
    await vi.waitFor(() => expect(loginDemo.host.querySelector('input[name="username"]')).toBeTruthy(), { timeout: 10000 })
    const backBefore = loginDemo.host.querySelector<HTMLButtonElement>('[data-pro-demo-back]')
    expect(backBefore?.textContent).toContain('返回产品页')
    backBefore!.click()
    await vi.waitFor(() => expect(loginDemo.router.currentRoute.value.path).toBe('/pro'), { timeout: 10000 })

    // 进入已登录后台后再次展开演示控制点击返回产品页
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: 'back-test-token', role: 'admin', name: '系统管理员' }))
    const dashDemo = await mountShellAt('/pro/demo/dashboard')
    await vi.waitFor(() => expect(dashDemo.host.querySelector('[data-vamis-app]')).toBeTruthy(), { timeout: 10000 })
    const backAfter = dashDemo.host.querySelector<HTMLButtonElement>('[data-pro-demo-chrome] [data-pro-demo-back]')
    expect(backAfter?.textContent).toContain('返回产品页')
    backAfter!.click()
    await vi.waitFor(() => expect(dashDemo.router.currentRoute.value.path).toBe('/pro'), { timeout: 10000 })
  })

  it('用户直接给 layout: login 传 panel 自定义表单 schema 时，按用户字段与接口原样渲染（不受预置字段约束）', { timeout: 20000 }, async () => {
    const schema = compileLoginPage({
      layout: 'login',
      variant: 'center',
      panel: {
        type: 'form',
        api: '/api/tenant-login',
        body: [
          { type: 'input-text', name: 'tenantCode', label: '租户编码', required: true },
          { type: 'input-password', name: 'passcode', label: '口令', required: true },
          { type: 'submit', label: '进入系统' },
        ],
      },
    })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp({
      render() {
        return h(VamisRoot, { schema })
      },
    })
    app.use(createPinia())
    app.mount(host)
    apps.push({ app, host, router: singletonRouter })
    await flushUi(5)

    expect(host.querySelector('input[name="tenantCode"]')).toBeTruthy()
    expect(host.querySelector('input[name="passcode"]')).toBeTruthy()
    expect(host.querySelector('input[name="username"]')).toBeNull()
    expect(host.querySelector('input[name="password"]')).toBeNull()
    expect(host.textContent).toContain('租户编码')
    expect(host.textContent).toContain('进入系统')
    expect(host.querySelector('.vamis-login-shell--center')).toBeTruthy()
  })
})
