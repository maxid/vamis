// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import { createCredentialForm } from '@maxid-open/vamis-pro'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { provideProExtensions, registerProRenderers, type ProExtensionOptions } from '@maxid-open/vamis-pro/renderers'
import '@maxid-open/vamis'

registerProRenderers()

type Mounted = { app: App; host: HTMLElement }

const mounted: Mounted[] = []
const origFetch = globalThis.fetch

function flushUi(rounds = 5): Promise<void> {
  return (async () => {
    for (let i = 0; i < rounds; i++) await nextTick()
    await new Promise((r) => setTimeout(r, 20))
    for (let i = 0; i < 3; i++) await nextTick()
  })()
}

async function mountWithExtensions(schema: SchemaObject, ext?: ProExtensionOptions, data?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const Root = defineComponent({
    setup() {
      if (ext) provideProExtensions(ext)
      return () => h(VamisRoot, { schema, data })
    },
  })
  const app = createApp(Root)
  app.use(createPinia())
  app.mount(host)
  const item = { app, host }
  mounted.push(item)
  await flushUi(5)
  return item
}

async function typeInput(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
  await new Promise((r) => setTimeout(r, 20))
  await nextTick()
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  window.history.replaceState({}, '', '/login')
})

afterEach(async () => {
  while (mounted.length) {
    const m = mounted.pop()!
    m.app.unmount()
    m.host.remove()
  }
  await flushUi(2)
  globalThis.fetch = origFetch
  window.fetch = origFetch
  window.history.replaceState({}, '', '/')
  localStorage.clear()
  sessionStorage.clear()
  vi.restoreAllMocks()
})

function rememberCheckbox(host: HTMLElement): HTMLInputElement {
  const item = [...host.querySelectorAll('.vamis-form-item')].find((el) => (el.textContent || '').includes('记住账号') || (el.textContent || '').includes('Remember account'))
  const box = item?.querySelector<HTMLInputElement>('input[type="checkbox"]')
  expect(box, 'remember checkbox must render').toBeTruthy()
  return box!
}

describe('rememberAccount 内置记住账号（DOM 渲染闭环 + 存储/钩子扩展点）', () => {
  function stubPasswordLoginFetch(tokenPrefix = 'tok') {
    const spy = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      if (String(url).includes('/api/pw-login')) {
        const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>
        return new Response(JSON.stringify({
          status: 0,
          msg: 'ok',
          data: { token: `${tokenPrefix}-${String(body.username || '')}`, role: 'admin', name: 'Alice' },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      return origFetch(input, init)
    })
    globalThis.fetch = spy as typeof fetch
    window.fetch = spy as typeof fetch
  }

  it('勾选记住账号时只存账号字段不存密码；重挂自动回填勾选；未勾选登录则清除已存账号；钩子收到变更', { timeout: 25000 }, async () => {
    stubPasswordLoginFetch()
    const onRememberAccountChange = vi.fn()
    const ext: ProExtensionOptions = { hooks: { onRememberAccountChange } }

    const schema: SchemaObject = {
      type: 'pro-login',
      mode: 'password',
      api: '/api/pw-login',
      home: '/dashboard',
      loginEndpoints: ['/api/pw-login'],
      loginRoutes: ['/login'],
      rememberAccount: { fields: ['username'], storageKey: 'ui-rem-key' },
    }

    // 1. 勾选记住账号登录
    const first = await mountWithExtensions(schema, ext)
    await vi.waitFor(() => expect(first.host.querySelector('input[name="username"]')).toBeTruthy())
    rememberCheckbox(first.host)
    await typeInput(first.host.querySelector<HTMLInputElement>('input[name="username"]')!, 'alice')
    await typeInput(first.host.querySelector<HTMLInputElement>('input[name="password"]')!, 'secret-pwd-123')
    ;(rememberCheckbox(first.host)!).click()
    await flushUi(2)
    ;(first.host.querySelector<HTMLButtonElement>('button[type="submit"], .vamis-auth-panel__submit button')!).click()

    await vi.waitFor(() => expect(localStorage.getItem('ui-rem-key')).toBeTruthy(), { timeout: 5000 })
    expect(JSON.parse(localStorage.getItem('ui-rem-key')!)).toEqual({ username: 'alice' })
    expect(localStorage.getItem('ui-rem-key')).not.toContain('secret-pwd-123')
    expect(onRememberAccountChange).toHaveBeenLastCalledWith({ username: 'alice' }, expect.any(Object))

    first.app.unmount()
    first.host.remove()
    mounted.splice(mounted.findIndex((m) => m.app === first.app), 1)

    // 2. 重新进入登录页：账号自动回填且勾选框保持勾选
    const second = await mountWithExtensions(schema, ext)
    await vi.waitFor(() => expect(second.host.querySelector<HTMLInputElement>('input[name="username"]')?.value).toBe('alice'))
    expect(rememberCheckbox(second.host)!.checked).toBe(true)

    // 3. 取消勾选后登录：清除本地已存账号
    ;(rememberCheckbox(second.host)!).click()
    await typeInput(second.host.querySelector<HTMLInputElement>('input[name="password"]')!, 'secret-pwd-123')
    await flushUi(2)
    ;(second.host.querySelector<HTMLButtonElement>('button[type="submit"], .vamis-auth-panel__submit button')!).click()
    await vi.waitFor(() => expect(localStorage.getItem('ui-rem-key')).toBeNull(), { timeout: 5000 })
    expect(onRememberAccountChange).toHaveBeenLastCalledWith(null, expect.any(Object))
  })

  it('自定义 rememberAccount 存储适配器（只覆盖 save 时 load 仍走默认浏览器存储）与 autoCheckbox=false', { timeout: 25000 }, async () => {
    stubPasswordLoginFetch('custom')
    const savedCalls: Array<{ key: string; value: Record<string, unknown> | null }> = []
    const schema: SchemaObject = {
      type: 'pro-login',
      mode: 'password',
      api: '/api/pw-login',
      home: '/dashboard',
      loginEndpoints: ['/api/pw-login'],
      loginRoutes: ['/login'],
      remember: { show: true },
      rememberAccount: { fields: ['username'], storageKey: 'ui-rem-adapter', autoCheckbox: false },
    }

    const m = await mountWithExtensions(schema, {
      rememberAccount: {
        save: (key, value) => { savedCalls.push({ key, value }) },
      },
    })
    expect(rememberCheckbox(m.host)).toBeTruthy()
    await typeInput(m.host.querySelector<HTMLInputElement>('input[name="username"]')!, 'bob')
    await typeInput(m.host.querySelector<HTMLInputElement>('input[name="password"]')!, 'bob-pwd')
    ;(rememberCheckbox(m.host)!).click()
    await flushUi(2)
    ;(m.host.querySelector<HTMLButtonElement>('button[type="submit"], .vamis-auth-panel__submit button')!).click()
    await vi.waitFor(() => expect(savedCalls).toHaveLength(1), { timeout: 5000 })
    expect(savedCalls[0]).toEqual({ key: 'ui-rem-adapter', value: { username: 'bob' } })
    // 覆盖了 save 就不写默认 localStorage
    expect(localStorage.getItem('ui-rem-adapter')).toBeNull()
  })
})

describe('pro-login 宿主 actionHandlers 与 rememberAccount 内部 handler 合并', () => {
  it.each(['record', 'map'] as const)('宿主 actionHandlers 为 %s 时：登录面板内宿主命名动作可触发，且记住账号保存不被覆盖', async (kind) => {
    const spy = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>
      return new Response(JSON.stringify({
        status: 0,
        msg: 'ok',
        data: { token: `tok-${String(body.username || '')}`, role: 'admin', name: 'Alice' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    })
    globalThis.fetch = spy as typeof fetch
    window.fetch = spy as typeof fetch

    const hostAction = vi.fn(async () => ({ ok: true }))
    const onRememberAccountChange = vi.fn()
    const actionHandlers = kind === 'map'
      ? new Map([['hostAction', hostAction]])
      : { hostAction }

    const schema: SchemaObject = {
      type: 'pro-login',
      variant: 'center',
      loginRoutes: ['/login'],
      loginEndpoints: ['/api/pw-login'],
      rememberAccount: { fields: ['username'], storageKey: 'merge-rem-key' },
      body: [
        createCredentialForm({ remember: { show: true } }, { mode: 'password', submit: { url: '/api/pw-login' } }),
        { type: 'button', label: '宿主动作按钮', actionType: 'invoke', handler: 'hostAction' },
      ],
    }

    const host = document.createElement('div')
    document.body.appendChild(host)
    const ext: ProExtensionOptions = { hooks: { onRememberAccountChange } }
    const Root = defineComponent({
      setup() {
        provideProExtensions(ext)
        return () => h(VamisRoot, { schema, env: { actionHandlers } })
      },
    })
    const app = createApp(Root)
    app.use(createPinia())
    app.mount(host)
    mounted.push({ app, host })
    await flushUi(5)

    const customBtn = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').trim() === '宿主动作按钮')
    expect(customBtn).toBeTruthy()
    customBtn!.click()
    await flushUi(2)
    expect(hostAction).toHaveBeenCalledTimes(1)

    // 内部 rememberAccount 的 invoke handler 仍可通过合并后的 actionHandlers 找到并持久化账号
    await typeInput(host.querySelector<HTMLInputElement>('input[name="username"]')!, 'bob')
    await typeInput(host.querySelector<HTMLInputElement>('input[name="password"]')!, 'secret-pwd-123')
    rememberCheckbox(host).click()
    await flushUi(2)
    host.querySelector<HTMLButtonElement>('button[type="submit"], .vamis-auth-panel__submit button')!.click()
    await vi.waitFor(() => expect(localStorage.getItem('merge-rem-key')).toBeTruthy(), { timeout: 5000 })
    expect(JSON.parse(localStorage.getItem('merge-rem-key')!)).toEqual({ username: 'bob' })
  })
})

describe('pro-admin basePath 纯 History 嵌入（无 vue-router、无 provideProAdminHost 会话桥）', () => {
  const pages = [
    { label: '工作台', url: '/dashboard', schema: { type: 'page', className: 'pg-dashboard', body: '工作台正文' } },
    { label: '订单', url: '/orders', schema: { type: 'page', className: 'pg-orders', body: [{ type: 'button', label: '回工作台', actionType: 'url', url: '/dashboard' }] } },
    { label: '登录', url: '/login', schema: { type: 'pro-login', mode: 'password', api: '/api/pw-login' } },
  ]

  it('已登录访问 /admin/orders 命中内部 /orders 页且地址不丢前缀；内部跳 /dashboard 自动补为 /admin/dashboard', { timeout: 25000 }, async () => {
    sessionStorage.setItem('vamis-session:/admin', JSON.stringify({ token: 'seed-token', role: 'admin', name: 'Admin' }))
    window.history.replaceState({}, '', '/admin/orders')
    const { host } = await mountWithExtensions({
      type: 'pro-admin',
      basePath: '/admin',
      brandName: '企业控制台',
      pages,
    })
    await vi.waitFor(() => expect(host.querySelector('.pg-orders')).toBeTruthy(), { timeout: 10000 })
    expect(window.location.pathname).toBe('/admin/orders')

    const btn = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === '回工作台')!
    expect(btn).toBeTruthy()
    btn.click()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/admin/dashboard'), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.pg-dashboard')).toBeTruthy(), { timeout: 10000 })
  })

  it('未登录访问 /admin/orders 自动跳 /admin/login?redirect=... 并渲染内部登录页（无 hash 污染）', { timeout: 25000 }, async () => {
    window.history.replaceState({}, '', '/admin/orders')
    const { host } = await mountWithExtensions({
      type: 'pro-admin',
      basePath: '/admin',
      brandName: '企业控制台',
      pages,
    })
    await vi.waitFor(() => expect(window.location.pathname).toBe('/admin/login'), { timeout: 10000 })
    expect(new URLSearchParams(window.location.search).get('redirect')).toBe('/admin/orders')
    expect(window.location.hash).toBe('')
    await vi.waitFor(() => expect(host.querySelector('input[name="username"]')).toBeTruthy(), { timeout: 10000 })
  })
})

describe('mustChangePassword JS hooks 扩展点', () => {
  it('hooks.mustChangePassword 接管判定（自定义票据字段）与 onMustChangePasswordChange 事件链', { timeout: 25000 }, async () => {
    const spy = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/custom-login')) {
        return new Response(JSON.stringify({ status: 0, msg: 'ok', data: { token: 't-custom', role: 'admin', name: 'A', pwdTicket: 'need-change' } }), { headers: { 'Content-Type': 'application/json' } })
      }
      if (url.includes('/api/custom-reset')) {
        return new Response(JSON.stringify({ status: 0, msg: 'ok', data: { changed: true } }), { headers: { 'Content-Type': 'application/json' } })
      }
      return origFetch(input as RequestInfo)
    })
    globalThis.fetch = spy as typeof fetch
    window.fetch = spy as typeof fetch
    window.history.replaceState({}, '', '/login')

    const onMustChangePasswordChange = vi.fn()
    const mustChangePasswordHook = vi.fn((payload: unknown, ctx: { kind: string }) => {
      if (ctx.kind === 'login') return (payload as Record<string, unknown>).pwdTicket === 'need-change'
      if (ctx.kind === 'password') return (payload as Record<string, unknown>).changed === true
      return undefined
    })

    const { host } = await mountWithExtensions({
      type: 'pro-admin',
      brandName: '自定义改密后台',
      home: '/dashboard',
      mustChangePassword: { url: '/reset-password', endpoints: ['/api/custom-reset'] },
      loginRoutes: ['/login'],
      loginEndpoints: ['/api/custom-login'],
      pages: [
        { label: '工作台', url: '/dashboard', schema: { type: 'page', className: 'pg-dash-custom', body: 'ok' } },
        { label: '登录', url: '/login', schema: { type: 'pro-login', mode: 'password', api: '/api/custom-login' } },
        {
          label: '改密',
          url: '/reset-password',
          bare: true,
          visible: false,
          schema: {
            type: 'page',
            body: [
              {
                type: 'form',
                api: '/api/custom-reset',
                body: [
                  { type: 'input-password', name: 'newPassword', required: true },
                  { type: 'submit', label: '提交新密码' },
                ],
              },
            ],
          },
        },
      ],
    }, {
      hooks: {
        mustChangePassword: mustChangePasswordHook,
        onMustChangePasswordChange,
      },
    })

    await vi.waitFor(() => expect(host.querySelector('input[name="username"]')).toBeTruthy(), { timeout: 10000 })
    await typeInput(host.querySelector<HTMLInputElement>('input[name="username"]')!, 'alice')
    await typeInput(host.querySelector<HTMLInputElement>('input[name="password"]')!, 'any-password')
    ;(host.querySelector<HTMLButtonElement>('button[type="submit"], .vamis-auth-panel__submit button')!).click()

    await vi.waitFor(() => expect(window.location.pathname).toBe('/reset-password'), { timeout: 10000 })
    expect(mustChangePasswordHook).toHaveBeenCalledWith(expect.objectContaining({ pwdTicket: 'need-change' }), expect.objectContaining({ kind: 'login' }))
    expect(onMustChangePasswordChange).toHaveBeenCalledWith(true, expect.any(Object))

    await vi.waitFor(() => expect(host.querySelector('input[name="newPassword"]')).toBeTruthy(), { timeout: 10000 })
    await typeInput(host.querySelector<HTMLInputElement>('input[name="newPassword"]')!, 'NewPassw0rd!')
    ;([...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === '提交新密码')!).click()

    await vi.waitFor(() => expect(window.location.pathname).toBe('/dashboard'), { timeout: 10000 })
    expect(mustChangePasswordHook).toHaveBeenCalledWith(expect.objectContaining({ changed: true }), expect.objectContaining({ kind: 'password' }))
    expect(onMustChangePasswordChange).toHaveBeenLastCalledWith(false, expect.any(Object))
  })
})
