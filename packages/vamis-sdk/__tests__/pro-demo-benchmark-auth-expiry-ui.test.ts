// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import { installMockFetch } from '../../../playground/src/mock/install'
import { handleProMock, resetProMock } from '../../../playground/src/pro/server/handler'
import { createProDemoMockControls } from '../../../playground/src/pro/demo-mock-controls'

type Router = typeof singletonRouter
type MountedApp = { app: App; host: HTMLElement; router: Router }

const SESSION_KEY = 'vamis-pro-demo-session'
const BASE = '/api/pro-mock/benchmark'
const apps: MountedApp[] = []
const origWindowFetch = window.fetch
const originalScrollIntoView = HTMLElement.prototype.scrollIntoView

function restoreScrollIntoView() {
  if (originalScrollIntoView) {
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: originalScrollIntoView,
    })
  } else {
    delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView
  }
}

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  document.documentElement.lang = 'zh-CN'
  resetProMock()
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
  restoreScrollIntoView()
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
  const app = createApp({ render() { return h(AppShell) } })
  app.use(createPinia())
  app.use(router)
  app.mount(host)
  const entry = { app, host, router }
  apps.push(entry)
  await flushUi(6)
  return entry
}

async function flushUi(rounds = 5) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 25))
  for (let i = 0; i < 3; i++) await nextTick()
}

function seedAdmin(token = 'seed-admin-token') {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token, role: 'admin', name: '系统管理员' }))
}

function formSubmitButton(host: ParentNode): HTMLButtonElement {
  const formEl = host.querySelector('.benchmark-basic-form')
  expect(formEl).toBeTruthy()
  const byCls = formEl!.querySelector<HTMLElement>('.form-basic-submit')
  const btn = (byCls?.tagName === 'BUTTON' ? byCls : byCls?.querySelector('button')) || [...formEl!.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === '提交保存')
  expect(btn, 'form submit button must exist').toBeTruthy()
  return btn as HTMLButtonElement
}

async function setScenarioViaChrome(host: ParentNode, scenario: string) {
  const select = host.querySelector<HTMLSelectElement>('[data-demo-scenario-select]')!
  expect(select).toBeTruthy()
  select.value = scenario
  select.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
  host.querySelector<HTMLButtonElement>('[data-demo-scenario-apply]')!.click()
  await flushUi(4)
  const payload = handleProMock({ method: 'GET', pathname: `${BASE}/requests`, query: {}, body: {} })
  expect(payload).toBeTruthy()
}

function writeRequestsTo(path: string) {
  const payload = handleProMock({ method: 'GET', pathname: `${BASE}/requests`, query: { onlyWrite: '1' }, body: {} }) as {
    data?: { items?: Array<{ method: string; path: string; body: Record<string, unknown> }> }
  }
  return (payload.data?.items || []).filter((r) => r.path === path)
}

async function setInputValue(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await flushUi(2)
}

describe('登录过期模式 A/B 对照、mock-controls 复位与表单校验滚动', () => {
  it('createProDemoMockControls 默认 loginExpiredMode=page，setter 生效，resetDemoData 复位为 page', async () => {
    const onResetRevision = vi.fn()
    const controls = createProDemoMockControls({ onResetRevision })
    expect(controls.loginExpiredMode.value).toBe('page')
    controls.setLoginExpiredMode('modal')
    expect(controls.loginExpiredMode.value).toBe('modal')
    controls.setLoginExpiredMode('invalid-mode' as 'page')
    expect(controls.loginExpiredMode.value).toBe('page')

    controls.setLoginExpiredMode('modal')
    controls.delayInput.value = 123
    controls.scenarioInput.value = 'businessError'
    await controls.resetDemoData()
    expect(controls.loginExpiredMode.value).toBe('page')
    expect(controls.delayInput.value).toBe(0)
    expect(controls.scenarioInput.value).toBe('normal')
    expect(onResetRevision).toHaveBeenCalledTimes(1)
  })

  it('模式 A（默认）：页面表单填草稿后真实 Vamis 请求遇 HTTP 401 清会话并跳 /pro/demo/login', { timeout: 30000 }, async () => {
    seedAdmin('seed-mode-a-token')
    const { host, router } = await mountShellAt('/pro/demo/form-basic')
    const input = await vi.waitFor(() => {
      const el = host.querySelector<HTMLInputElement>('.benchmark-basic-form input[name="projectName"]')
      expect(el).toBeTruthy()
      return el!
    }, { timeout: 10000 })
    await setInputValue(input, '模式A草稿内容')

    const toggle = host.querySelector<HTMLElement>('[data-demo-login-expired-toggle]')!
    expect(toggle).toBeTruthy()
    expect(toggle.getAttribute('data-demo-login-expired-mode')).toBe('page')
    expect(toggle.textContent).not.toContain('样式设计')

    await setScenarioViaChrome(host, 'unauthorized401')
    formSubmitButton(host).click()

    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/login'), { timeout: 10000 })
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
    expect(host.querySelector('[data-login-expired-dialog]')).toBeNull()
  })

  it('模式 B（弹窗续登）：写请求 401 拦截不跳页不清草稿、不重放，重新登录后手动重试成功', { timeout: 40000 }, async () => {
    seedAdmin('seed-mode-b-token')
    const { host, router } = await mountShellAt('/pro/demo/form-basic')
    const draftInput = await vi.waitFor(() => {
      const el = host.querySelector<HTMLInputElement>('.benchmark-basic-form input[name="projectName"]')
      expect(el).toBeTruthy()
      return el!
    }, { timeout: 10000 })
    await setInputValue(draftInput, '草稿内容XYZ')
    await setInputValue(host.querySelector<HTMLInputElement>('input[name="remark"]')!, '草稿备注保留')

    // 控制条切到模式 B
    const toggle = host.querySelector<HTMLButtonElement>('[data-demo-login-expired-toggle]')!
    toggle.click()
    await flushUi(2)
    expect(toggle.getAttribute('data-demo-login-expired-mode')).toBe('modal')

    await setScenarioViaChrome(host, 'unauthorized401')
    await window.fetch(`${BASE}/requests/clear`, { method: 'POST' })

    // 触发真实表单写请求 -> HTTP 401
    formSubmitButton(host).click()

    const dialog = await vi.waitFor(() => {
      const d = host.querySelector<HTMLElement>('[data-login-expired-dialog]')
      expect(d?.getAttribute('role')).toBe('dialog')
      return d!
    }, { timeout: 10000 })
    await flushUi(4)

    // 未跳登录页、会话未清、写请求只发了 1 次
    expect(router.currentRoute.value.path).toBe('/pro/demo/form-basic')
    expect(sessionStorage.getItem(SESSION_KEY)).toContain('seed-mode-b-token')
    expect(writeRequestsTo(`${BASE}/form-submit`)).toHaveLength(1)

    // 错误密码不关闭弹窗也不破坏会话（可跳过直接正确密码；这里验证正确续登）
    const usernameInput = dialog.querySelector<HTMLInputElement>('[data-login-expired-username]')!
    const passwordInput = dialog.querySelector<HTMLInputElement>('[data-login-expired-password]')!
    await setInputValue(usernameInput, 'admin')
    await setInputValue(passwordInput, 'demo-admin-pwd')
    const reloginBtn = dialog.querySelector<HTMLButtonElement>('[data-login-expired-submit]')!
    expect(reloginBtn.textContent?.trim()).toBe('重新登录')
    reloginBtn.click()

    await vi.waitFor(() => expect(host.querySelector('[data-login-expired-dialog]')).toBeNull(), { timeout: 10000 })
    await flushUi(6)

    // URL 不变、会话 token 更新、原页面未重挂载且草稿原样保留、出现未自动重发提示
    expect(router.currentRoute.value.path).toBe('/pro/demo/form-basic')
    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}').token).toBe('pro-demo-token-admin')
    const afterInput = host.querySelector<HTMLInputElement>('.benchmark-basic-form input[name="projectName"]')!
    expect(afterInput).toBe(draftInput)
    expect(afterInput.value).toBe('草稿内容XYZ')
    expect(host.querySelector<HTMLInputElement>('input[name="remark"]')!.value).toBe('草稿备注保留')
    const retryHint = host.querySelector<HTMLElement>('[data-login-expired-retry-hint]')
    expect(retryHint).toBeTruthy()
    expect(retryHint!.textContent).toContain('原请求未自动重发，请确认后手动重试')

    // 续登成功不重放原写请求：form-submit 写日志仍只有 1 条
    expect(writeRequestsTo(`${BASE}/form-submit`)).toHaveLength(1)

    // 恢复故障场景后用户手动重试：写成功且日志 +1
    await setScenarioViaChrome(host, 'normal')
    formSubmitButton(host).click()
    await vi.waitFor(() => expect(writeRequestsTo(`${BASE}/form-submit`)).toHaveLength(2), { timeout: 10000 })
    expect(writeRequestsTo(`${BASE}/form-submit`)[1]!.body.projectName).toBe('草稿内容XYZ')
    expect(router.currentRoute.value.path).toBe('/pro/demo/form-basic')

    // 切回模式 A
    toggle.click()
    await flushUi(2)
    expect(toggle.getAttribute('data-demo-login-expired-mode')).toBe('page')
  })

  it('模式 B 对普通非 401 请求透明（0 拦截 0 弹窗），再切回模式 A 恢复 401 跳登录', { timeout: 30000 }, async () => {
    seedAdmin('seed-mode-b-normal')
    const { host, router } = await mountShellAt('/pro/demo/form-basic')
    const input = await vi.waitFor(() => {
      const el = host.querySelector<HTMLInputElement>('.benchmark-basic-form input[name="projectName"]')
      expect(el).toBeTruthy()
      return el!
    }, { timeout: 10000 })

    host.querySelector<HTMLButtonElement>('[data-demo-login-expired-toggle]')!.click()
    await flushUi(2)
    expect(host.querySelector('[data-demo-login-expired-mode]')?.getAttribute('data-demo-login-expired-mode')).toBe('modal')

    await setInputValue(input, '正常业务提交内容')
    await setScenarioViaChrome(host, 'normal')
    await window.fetch(`${BASE}/requests/clear`, { method: 'POST' })
    formSubmitButton(host).click()
    await vi.waitFor(() => expect(writeRequestsTo(`${BASE}/form-submit`)).toHaveLength(1), { timeout: 10000 })
    expect(host.querySelector('[data-login-expired-dialog]')).toBeNull()
    expect(router.currentRoute.value.path).toBe('/pro/demo/form-basic')

    // 切回模式 A 后触发 401 正常跳登录
    host.querySelector<HTMLButtonElement>('[data-demo-login-expired-toggle]')!.click()
    await flushUi(2)
    expect(host.querySelector('[data-demo-login-expired-mode]')?.getAttribute('data-demo-login-expired-mode')).toBe('page')
    await setScenarioViaChrome(host, 'unauthorized401')
    formSubmitButton(host).click()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pro/demo/login'), { timeout: 10000 })
  })

  it('Form 校验失败自动滚动：/form-validation 底部必填留空触发 scrollIntoView、显示错误、0 提交', { timeout: 30000 }, async () => {
    seedAdmin('scroll-admin-token')
    const spy = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: spy,
    })
    try {
      const { host } = await mountShellAt('/pro/demo/form-validation')
      await vi.waitFor(() => expect(host.querySelector('input[name="bottomRequired"]')).toBeTruthy(), { timeout: 10000 })
      const form = host.querySelector('.benchmark-validation-form')!
      const submitEl = form.querySelector<HTMLElement>('.form-validation-submit')!
      const submitBtn = (submitEl.tagName === 'BUTTON' ? submitEl : submitEl.querySelector('button')) as HTMLButtonElement
      expect(submitBtn).toBeTruthy()
      submitBtn.click()
      await flushUi(8)
      await new Promise((r) => setTimeout(r, 50))
      await flushUi(3)

      expect(spy).toHaveBeenCalled()
      expect(spy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' })
      expect(form.querySelector('.vamis-form__error')?.textContent).toContain('底部必填项不能为空')
      expect(writeRequestsTo(`${BASE}/form-submit`)).toHaveLength(0)
    } finally {
      restoreScrollIntoView()
    }
  })
})
