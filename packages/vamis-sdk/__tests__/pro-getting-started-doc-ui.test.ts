// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, nextTick, type App as VueApp } from 'vue'
import { createPinia } from 'pinia'
import { registerLocalePack } from '@maxid-open/vamis-core'
import { createAdminApp, proLocalePack } from '@maxid-open/vamis-pro'
import { createAdminRuntime } from '@maxid-open/vamis-pro/runtime'
import { VamisRoot } from '@maxid-open/vamis'
import docMarkdown from '../../../website/src/pro/getting-started.md?raw'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const origFetch = globalThis.fetch
const mountedVueApps: VueApp[] = []
const mountedScoped: Array<{ unmount: () => void }> = []

const deps: Record<string, Record<string, unknown>> = {
  vue: { createApp },
  pinia: { createPinia },
  '@maxid-open/vamis': { VamisRoot },
  '@maxid-open/vamis-core': { registerLocalePack },
  '@maxid-open/vamis-pro': { createAdminApp, proLocalePack },
  '@maxid-open/vamis-pro/runtime': { createAdminRuntime },
}

function importToJs(names: string | undefined, mod: string | undefined): string {
  return names && mod ? `const {${names}} = __deps[${JSON.stringify(mod)}]` : ''
}

function transformImports(code: string): string {
  return code
    .replace(
      /^import\s+(?:\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]|['"][^'"]+['"]);?\s*$/gm,
      (_m, names: string | undefined, mod: string | undefined) => importToJs(names, mod),
    )
    .replace(/^export\s+(?=(?:async\s+)?function\s|const\s|let\s|class\s)/gm, '')
}

function extractBlock(fence: 'ts' | 'js', predicate: (code: string) => boolean): string {
  const re = fence === 'ts' ? /```ts\n([\s\S]*?)```/g : /```js\n([\s\S]*?)```/g
  const blocks = [...docMarkdown.matchAll(re)].map((m) => m[1])
  const block = blocks.find(predicate)
  if (!block) throw new Error(`getting-started.md 中未找到匹配的 ${fence} 代码块`)
  return block
}

type MockApiResult = { status: number; body: unknown } | null
type HandleBootstrapApi = (input: {
  method?: string
  url: string
  headers?: Record<string, unknown>
  body?: unknown
}) => MockApiResult

/** 执行文档里的 Mock API 代码块，拿到真实的 handleBootstrapApi。 */
function loadDocMockApi(): HandleBootstrapApi {
  const code = extractBlock('js', (c) => c.includes('export function handleBootstrapApi'))
  const js = transformImports(code)
  const factory = new Function('__deps', `'use strict';\n${js}\nreturn { handleBootstrapApi };`)
  return (factory(deps) as { handleBootstrapApi: HandleBootstrapApi }).handleBootstrapApi
}

interface ApiCallRecord {
  method: string
  pathname: string
  authorization: string | null
}

/** 把 window.fetch 桥到文档 Mock API：所有 /api/ 请求都由文档 handler 生成 HTTP Response。 */
function installDocMockFetch(handle: HandleBootstrapApi, calls: ApiCallRecord[]) {
  const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const url = new URL(raw, window.location.origin)
    const headers: Record<string, string> = {}
    new Headers(init?.headers || {}).forEach((value, key) => { headers[key] = value })
    calls.push({
      method: String(init?.method || 'GET').toUpperCase(),
      pathname: url.pathname,
      authorization: headers.authorization || headers.Authorization || null,
    })
    const result = handle({
      method: init?.method || 'GET',
      url: url.pathname + url.search,
      headers,
      body: typeof init?.body === 'string' ? init.body : undefined,
    })
    if (!result) return new Response('Not Found', { status: 404 })
    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    })
  })
  globalThis.fetch = mock as unknown as typeof fetch
  window.fetch = mock as unknown as typeof fetch
  return mock
}

async function flushUi(rounds = 6) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  for (let i = 0; i < 3; i++) await nextTick()
}

async function waitFor(assertion: () => void, timeoutMs = 4000) {
  await vi.waitFor(assertion, { timeout: timeoutMs, interval: 25 })
}

function setInput(root: ParentNode, selector: string, value: string) {
  const input = root.querySelector<HTMLInputElement>(selector)
  expect(input, `找不到输入框 ${selector}`).toBeTruthy()
  input!.value = value
  input!.dispatchEvent(new Event('input', { bubbles: true }))
  input!.dispatchEvent(new Event('change', { bubbles: true }))
}

async function clickLoginSubmit(root: ParentNode) {
  await flushUi(2)
  const button =
    root.querySelector<HTMLButtonElement>('.vamis-auth-panel__submit button') ||
    root.querySelector<HTMLButtonElement>('form button[type="submit"]')
  expect(button, '找不到登录提交按钮').toBeTruthy()
  button!.click()
}

async function fillAndLogin(root: ParentNode, password: string) {
  setInput(root, 'input[name="username"]', 'admin')
  setInput(root, 'input[name="password"]', password)
  await clickLoginSubmit(root)
}

function freshAppContainer(): HTMLElement {
  document.querySelectorAll('#app').forEach((el) => el.remove())
  const host = document.createElement('div')
  host.id = 'app'
  document.body.appendChild(host)
  return host
}

/** 执行文档里的 VamisRoot main.ts 代码块（代码内部自己 createApp + mount）。 */
async function runDocVueMain(): Promise<{ app: VueApp; runtime: ReturnType<typeof createAdminRuntime>; schema: unknown }> {
  freshAppContainer()
  const js = transformImports(extractBlock('ts', (c) => c.includes('createApp(VamisRoot')))
  const factory = new Function('__deps', `'use strict';\nreturn (async () => {\n${js}\nreturn { app, runtime, schema }; })()`)
  const out = (await factory(deps)) as { app: VueApp; runtime: ReturnType<typeof createAdminRuntime>; schema: unknown }
  mountedVueApps.push(out.app)
  return out
}

/** 执行文档里的 SDK app.js 代码块（全局注入 vamis.embed，模拟 sdk.js 就绪后的全局对象）。 */
async function runDocSdkApp(vamisGlobal: { embed: typeof embed }): Promise<{
  scoped: { unmount: () => void }
  runtime: ReturnType<typeof createAdminRuntime>
  schema: unknown
}> {
  freshAppContainer()
  const js = transformImports(extractBlock('js', (c) => c.includes('vamis.embed(')))
  const factory = new Function('__deps', 'vamis', `'use strict';\nreturn (async () => {\n${js}\nreturn { scoped, runtime, schema }; })()`)
  const out = (await factory(deps, vamisGlobal)) as {
    scoped: { unmount: () => void }
    runtime: ReturnType<typeof createAdminRuntime>
    schema: unknown
  }
  mountedScoped.push(out.scoped)
  return out
}

afterEach(async () => {
  while (mountedScoped.length) {
    try { mountedScoped.pop()!.unmount() } catch { /* ignore */ }
  }
  while (mountedVueApps.length) {
    try { mountedVueApps.pop()!.unmount() } catch { /* already unmounted */ }
  }
  await flushUi(1)
  document.body.innerHTML = ''
  window.history.replaceState({}, '', '/')
  sessionStorage.clear()
  globalThis.fetch = origFetch
  window.fetch = origFetch
  vi.restoreAllMocks()
})

describe('接入指南三段代码（Mock API + VamisRoot + vamis.embed）从 Markdown 原样串联实跑', () => {
  it('Mock API 下发 Schema + Vue VamisRoot：守卫、错密拦截、正密登录跳 redirect、菜单 CRUD 带 token、刷新保持、退出', async () => {
    const handle = loadDocMockApi()
    const apiCalls: ApiCallRecord[] = []
    installDocMockFetch(handle, apiCalls)

    // 1. 未登录直接访问 /orders：挂载前 runtime.guard 把地址 replace 到 /login?redirect=%2Forders，schema 来自 Mock API
    window.history.replaceState({}, '', '/orders')
    sessionStorage.clear()
    const first = await runDocVueMain()
    await flushUi()

    expect(window.location.pathname).toBe('/login')
    expect(new URLSearchParams(window.location.search).get('redirect')).toBe('/orders')
    expect(apiCalls.filter((c) => c.pathname === '/api/bootstrap/schema')).toHaveLength(1)
    expect(document.querySelector('input[type="password"]')).toBeTruthy()
    expect(document.querySelector('.vamis-app__layout')).toBeNull()
    // 下发给 VamisRoot 的 schema 必须是纯 JSON（可无损序列化）
    expect(JSON.parse(JSON.stringify(first.schema))).toEqual(first.schema)

    // 2. 错误密码：Mock API 返回业务失败信封，不建会话、停在登录页（等待请求收尾与提交防抖窗口过去）
    await fillAndLogin(document, 'wrong-password')
    await new Promise((resolve) => setTimeout(resolve, 450))
    await flushUi(8)
    expect(window.location.pathname).toBe('/login')
    expect(sessionStorage.length).toBe(0)

    // 3. 正确密码 admin / 123456：登录成功捕获 token 并 replace 回 redirect（/orders），自动带 Bearer 请求订单列表
    await fillAndLogin(document, '123456')
    await waitFor(() => {
      expect(window.location.pathname).toBe('/orders')
      expect(document.querySelector('.vamis-app__layout')).toBeTruthy()
      expect(document.body.textContent).toContain('SO-2026-001')
    })
    const ordersCall = apiCalls.find((c) => c.pathname === '/api/orders')
    expect(ordersCall?.authorization).toBe('Bearer mock-token-admin')

    // 4. 模拟浏览器刷新（卸载重挂，sessionStorage 保留）：再次从 Mock API 拉 schema，直接进入 /orders
    const schemaCallsBefore = apiCalls.filter((c) => c.pathname === '/api/bootstrap/schema').length
    first.app.unmount()
    mountedVueApps.splice(mountedVueApps.indexOf(first.app), 1)

    const second = await runDocVueMain()
    await flushUi()
    await waitFor(() => {
      expect(window.location.pathname).toBe('/orders')
      expect(document.querySelector('.vamis-app__layout')).toBeTruthy()
      expect(document.querySelector('input[type="password"]')).toBeNull()
    })
    expect(apiCalls.filter((c) => c.pathname === '/api/bootstrap/schema')).toHaveLength(schemaCallsBefore + 1)

    // 5. 退出登录：清 sessionStorage 回 /login 登录壳
    await second.runtime.logout()
    await flushUi()
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login')
      expect(document.querySelector('input[type="password"]')).toBeTruthy()
      expect(document.querySelector('.vamis-app__layout')).toBeNull()
    })
  }, 25000)

  it('Mock API 下发 Schema + SDK vamis.embed：共用 createAdminRuntime env 跑通同一套闭环', async () => {
    const handle = loadDocMockApi()
    const apiCalls: ApiCallRecord[] = []
    installDocMockFetch(handle, apiCalls)

    window.history.replaceState({}, '', '/dashboard')
    sessionStorage.clear()
    const first = await runDocSdkApp({ embed })
    await flushUi()

    expect(window.location.pathname).toBe('/login')
    expect(new URLSearchParams(window.location.search).get('redirect')).toBe('/dashboard')
    expect(apiCalls.filter((c) => c.pathname === '/api/bootstrap/schema')).toHaveLength(1)
    expect(document.querySelector('input[type="password"]')).toBeTruthy()
    expect(document.querySelector('.vamis-app__layout')).toBeNull()

    await fillAndLogin(document, '123456')
    await waitFor(() => {
      expect(window.location.pathname).toBe('/dashboard')
      expect(document.querySelector('.vamis-app__layout')).toBeTruthy()
      expect(document.body.textContent).toContain('从这里进入业务页')
    })

    // 菜单点击切到 /orders：验证 App 内部导航与 runtime.env.updateLocation 同源
    const orderNav = [...document.querySelectorAll<HTMLElement>('.vamis-app__nav, aside a, aside button')]
      .find((el) => (el.textContent || '').trim() === '订单')
    expect(orderNav, '找不到侧边栏订单菜单').toBeTruthy()
    orderNav!.click()
    await waitFor(() => {
      expect(window.location.pathname).toBe('/orders')
      expect(document.body.textContent).toContain('SO-2026-001')
    })

    // 刷新保持会话
    first.scoped.unmount()
    mountedScoped.splice(mountedScoped.indexOf(first.scoped), 1)
    const second = await runDocSdkApp({ embed })
    await flushUi()
    await waitFor(() => {
      expect(window.location.pathname).toBe('/orders')
      expect(document.querySelector('.vamis-app__layout')).toBeTruthy()
      expect(document.body.textContent).toContain('SO-2026-001')
    })

    // 退出回登录
    await second.runtime.logout()
    await flushUi()
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login')
      expect(document.querySelector('input[type="password"]')).toBeTruthy()
      expect(document.querySelector('.vamis-app__layout')).toBeNull()
    })
  }, 25000)
})
