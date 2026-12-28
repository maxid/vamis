// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, describe, expect, it, vi } from 'vitest'
import { transformWithEsbuild } from 'vite'
import { createApp, defineComponent, h, nextTick, type App as VueApp } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import * as proRenderers from '@maxid-open/vamis-pro/renderers'
import docMarkdown from '../../../website/src/pro/getting-started.md?raw'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const origFetch = globalThis.fetch
const mountedVueApps: VueApp[] = []
const mountedScoped: Array<{ unmount: () => void }> = []

const deps: Record<string, Record<string, unknown>> = {
  vue: { createApp, nextTick, defineComponent, h },
  pinia: { createPinia },
  '@maxid-open/vamis': { VamisRoot },
  '@maxid-open/vamis-pro/renderers': { ...proRenderers },
}

function cleanNamedImports(names: string): string {
  return names
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('type '))
    .map((s) => s.split(/\s+as\s+/)[0].trim())
    .filter(Boolean)
    .join(', ')
}

function transformImports(code: string): string {
  return code
    .replace(/^\s*import\s+type\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*import\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(
      /^\s*import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"];?\s*$/gm,
      (_m, names: string, mod: string) => {
        const clean = cleanNamedImports(names)
        return clean ? `const { ${clean} } = __deps[${JSON.stringify(mod)}]` : ''
      },
    )
    .replace(/^\s*export\s+(?=(?:async\s+)?function\s|const\s|let\s|class\s)/gm, '')
}

async function transformTsSnippet(code: string): Promise<string> {
  const stripped = transformImports(code)
  const out = await transformWithEsbuild(stripped, 'doc-snippet.ts', { loader: 'ts', format: 'esm' })
  return out.code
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
  traceSource: string | null
}

function installDocMockFetch(handle: HandleBootstrapApi, calls: ApiCallRecord[]) {
  const state = { nextOrders401: false }
  const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const url = new URL(raw, window.location.origin)
    const headers: Record<string, string> = {}
    new Headers(init?.headers || {}).forEach((value, key) => { headers[key] = value })
    const method = String(init?.method || 'GET').toUpperCase()
    calls.push({
      method,
      pathname: url.pathname,
      authorization: headers.authorization || headers.Authorization || null,
      traceSource: headers['x-trace-source'] || headers['X-Trace-Source'] || null,
    })
    if (state.nextOrders401 && url.pathname === '/api/orders') {
      state.nextOrders401 = false
      return new Response(JSON.stringify({ status: 401, msg: '未登录或会话已过期', data: null }), {
        status: 401,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      })
    }
    const result = handle({
      method,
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
  return { mock, state }
}

async function flushUi(rounds = 6) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  for (let i = 0; i < 3; i++) await nextTick()
}

async function waitFor(assertion: () => void, timeoutMs = 6000) {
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

async function fillAndLogin(root: ParentNode, password: string, username = 'admin') {
  setInput(root, 'input[name="username"]', username)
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

function mountSchemaApp(schema: Record<string, unknown>, setupWrap?: (() => void) | null): VueApp {
  freshAppContainer()
  const root = document.getElementById('app')!
  let innerApp: VueApp | null = null
  const wrapper = setupWrap
    ? defineComponent({
        setup() {
          setupWrap()
          return () => h('div', [h(VamisRoot, { schema: schema as never })])
        },
      })
    : defineComponent({ setup: () => () => h(VamisRoot, { schema: schema as never }) })
  innerApp = createApp(wrapper)
  innerApp.use(createPinia())
  innerApp.mount(root)
  mountedVueApps.push(innerApp)
  return innerApp
}

/** 执行文档里的 VamisRoot main.ts 代码块（代码内部自己 createApp + mount）。 */
async function runDocVueMain(): Promise<{ app: VueApp }> {
  freshAppContainer()
  const js = transformImports(extractBlock('ts', (c) => c.includes('createApp(VamisRoot')))
  const factory = new Function('__deps', `'use strict';\nreturn (async () => {\n${js}\nreturn { app }; })()`)
  const out = (await factory(deps)) as { app: VueApp }
  mountedVueApps.push(out.app)
  return out
}

/** 执行文档里的 SDK vamis.embed 代码块（全局注入 vamis.embed，模拟 sdk.js 就绪后的全局对象）。 */
async function runDocSdkApp(vamisGlobal: { embed: typeof embed }): Promise<{ scoped: { unmount: () => void } }> {
  freshAppContainer()
  const js = transformImports(extractBlock('js', (c) => c.includes('const scoped = vamis.embed(')))
  const factory = new Function('__deps', 'vamis', `'use strict';\nreturn (async () => {\n${js}\nreturn { scoped }; })()`)
  const out = (await factory(deps, vamisGlobal)) as { scoped: { unmount: () => void } }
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

describe('接入指南代码块（pro-admin schema type 模式）从 Markdown 原样串联实跑', () => {
  it('1. Vue VamisRoot 零 env 挂载 pro-admin + schemaUrl：未登录守卫、错密拦截、正密跳 redirect、Bearer CRUD、刷新保持、401 回登录', async () => {
    const handle = loadDocMockApi()
    const apiCalls: ApiCallRecord[] = []
    const { state } = installDocMockFetch(handle, apiCalls)

    window.history.replaceState({}, '', '/orders')
    sessionStorage.clear()
    const first = await runDocVueMain()

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login')
      expect(new URLSearchParams(window.location.search).get('redirect')).toBe('/orders')
      expect(document.querySelector('.vamis-login-shell')).toBeTruthy()
    })
    expect(apiCalls.filter((c) => c.pathname === '/api/bootstrap/schema')).toHaveLength(1)
    expect(document.querySelector('.vamis-app__layout')).toBeNull()

    // 错误密码不建会话、停在登录页
    await fillAndLogin(document, 'wrong-password')
    await new Promise((resolve) => setTimeout(resolve, 450))
    await flushUi(8)
    expect(window.location.pathname).toBe('/login')
    expect(sessionStorage.length).toBe(0)

    // 正确密码登录并跳回 /orders，CRUD 请求自动带 Bearer
    await fillAndLogin(document, '123456')
    await waitFor(() => {
      expect(window.location.pathname).toBe('/orders')
      expect(document.querySelector('.vamis-app__layout')).toBeTruthy()
      expect(document.body.textContent).toContain('SO-2026-001')
    })
    const ordersCall = apiCalls.find((c) => c.pathname === '/api/orders')
    expect(ordersCall?.authorization).toBe('Bearer mock-token-admin')

    // 未注册 transformSchema 时默认管理角色可见报表菜单
    expect(document.querySelector('[data-app-path="/reports"]')).toBeTruthy()

    // 模拟刷新重挂（sessionStorage 保留）
    first.app.unmount()
    mountedVueApps.splice(mountedVueApps.indexOf(first.app), 1)
    await runDocVueMain()
    await waitFor(() => {
      expect(window.location.pathname).toBe('/orders')
      expect(document.querySelector('.vamis-app__layout')).toBeTruthy()
      expect(document.body.textContent).toContain('SO-2026-001')
      expect(document.querySelector('input[type="password"]')).toBeNull()
    })

    // 业务接口返回 401 触发会话过期，自动清会话回登录壳
    state.nextOrders401 = true
    window.history.pushState({}, '', '/dashboard')
    window.dispatchEvent(new PopStateEvent('popstate'))
    await flushUi(4)
    window.history.pushState({}, '', '/orders')
    window.dispatchEvent(new PopStateEvent('popstate'))
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login')
      expect(sessionStorage.length).toBe(0)
      expect(document.querySelector('input[type="password"]')).toBeTruthy()
    }, 8000)
  }, 35000)

  it('2. SDK vamis.embed 代码块：无 env 挂载 pro-admin，登录跳 redirect、菜单切 pro-page CRUD、重挂会话保持', async () => {
    const handle = loadDocMockApi()
    const apiCalls: ApiCallRecord[] = []
    installDocMockFetch(handle, apiCalls)

    window.history.replaceState({}, '', '/dashboard')
    sessionStorage.clear()
    const first = await runDocSdkApp({ embed })

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login')
      expect(new URLSearchParams(window.location.search).get('redirect')).toBe('/dashboard')
      expect(document.querySelector('input[type="password"]')).toBeTruthy()
    })

    await fillAndLogin(document, '123456')
    await waitFor(() => {
      expect(window.location.pathname).toBe('/dashboard')
      expect(document.querySelector('.vamis-app__layout')).toBeTruthy()
      expect(document.body.textContent).toContain('从这里进入业务页')
    })

    const orderNav = [...document.querySelectorAll<HTMLElement>('.vamis-app__nav, aside a, aside button')]
      .find((el) => (el.textContent || '').trim() === '订单')
    expect(orderNav, '找不到侧边栏订单菜单').toBeTruthy()
    orderNav!.click()
    await waitFor(() => {
      expect(window.location.pathname).toBe('/orders')
      expect(document.body.textContent).toContain('SO-2026-001')
    })

    first.scoped.unmount()
    mountedScoped.splice(mountedScoped.indexOf(first.scoped), 1)
    await runDocSdkApp({ embed })
    await waitFor(() => {
      expect(window.location.pathname).toBe('/orders')
      expect(document.querySelector('.vamis-app__layout')).toBeTruthy()
      expect(document.body.textContent).toContain('SO-2026-001')
    })
  }, 30000)

  it('3. 扩展点 API（types + wrap + transformSchema + beforeRouteChange + wrapFetcher）从 Markdown 提取实跑生效', async () => {
    const code = extractBlock('ts', (c) => c.includes('export function createProExtensionOptions'))
    const factory = new Function('__deps', `'use strict';\n${await transformTsSnippet(code)}\nreturn { createProExtensionOptions };`)
    const { createProExtensionOptions } = factory(deps) as {
      createProExtensionOptions: (role: 'admin' | 'viewer') => proRenderers.RegisterProRenderersOptions
    }

    proRenderers.registerProRenderers(createProExtensionOptions('viewer'))

    const handle = loadDocMockApi()
    const apiCalls: ApiCallRecord[] = []
    installDocMockFetch(handle, apiCalls)

    window.history.replaceState({}, '', '/dashboard')
    sessionStorage.clear()
    const app = mountSchemaApp({ type: 'pro-admin', schemaUrl: '/api/bootstrap/schema', home: '/dashboard' })

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login')
      expect(document.querySelector('input[name="password"]')).toBeTruthy()
    })
    await fillAndLogin(document, '123456', 'admin')
    await waitFor(() => {
      expect(window.location.pathname).toBe('/dashboard')
      expect(document.body.textContent).toContain('从这里进入业务页')
    })

    // transformSchema 裁掉 /reports 菜单
    expect(document.querySelector('[data-app-path="/reports"]')).toBeNull()
    // types 自定义类型 pro-user-badge 生效，且 useProSession() 读到外层会话身份
    const badge = document.querySelector('.pro-user-badge')
    expect(badge).toBeTruthy()
    expect(badge!.textContent).toBe('系统管理员')
    // wrap 高阶包装 pro-page 生效
    expect(document.querySelector('[data-pro-page-wrap="yes"]')).toBeTruthy()

    // beforeRouteChange：viewer 直达 /reports 被重定向回 /dashboard
    window.history.pushState({}, '', '/reports')
    window.dispatchEvent(new PopStateEvent('popstate'))
    await waitFor(() => {
      expect(window.location.pathname).toBe('/dashboard')
      expect(document.body.textContent).not.toContain('管理报表内容')
    })

    // wrapFetcher 在 session.fetcher 外层注入追踪头且不破坏 Bearer
    const orderNav = [...document.querySelectorAll<HTMLElement>('.vamis-app__nav, aside a, aside button')]
      .find((el) => (el.textContent || '').trim() === '订单')
    expect(orderNav).toBeTruthy()
    orderNav!.click()
    await waitFor(() => expect(document.body.textContent).toContain('SO-2026-001'))
    const tracedOrders = apiCalls.find((c) => c.pathname === '/api/orders')
    expect(tracedOrders?.authorization).toBe('Bearer mock-token-admin')
    expect(tracedOrders?.traceSource).toBe('pro-guide-extension')
    expect(app).toBeTruthy()
  }, 30000)

  it('4. override + provideProExtensions + useProSession().logout()：整体替换渲染器、局部钩子合并与退出闭环', async () => {
    const code = extractBlock('ts', (c) => c.includes('export function setupLocalProExtensions'))
    const factory = new Function('__deps', `'use strict';\n${await transformTsSnippet(code)}\nreturn { setupLocalProExtensions, CustomLoginCard };`)
    const { setupLocalProExtensions, CustomLoginCard } = factory(deps) as {
      setupLocalProExtensions: () => () => ReturnType<typeof h>
      CustomLoginCard: unknown
    }

    // 先直接验证 override 后的 pro-login：独立 VamisRoot 挂载登录页出现自定义外框且仍含 Pro 壳
    const loginApp = mountSchemaApp({
      type: 'pro-login',
      variant: 'center',
      panel: { type: 'form', body: [{ type: 'input-text', name: 'u', label: '账号' }] },
    })
    await waitFor(() => expect(document.querySelector('[data-custom-login] .vamis-login-shell')).toBeTruthy())
    loginApp.unmount()
    mountedVueApps.splice(mountedVueApps.indexOf(loginApp), 1)

    // 再验证 setupLocalProExtensions 的 provideProExtensions 局部 beforeRouteChange + useProSession 退出
    sessionStorage.clear()
    window.history.replaceState({}, '', '/inline-a')
    const handle = loadDocMockApi()
    installDocMockFetch(handle, [])
    let capturedSession: proRenderers.ProSessionContext['session'] | null = null

    // 在宿主 setup 中同时注入测试侧 hooks 捕获 session 与文档的 setupLocalProExtensions 合并
    const hostComp = defineComponent({
      setup() {
        proRenderers.provideProExtensions({
          hooks: {
            onSessionChange(_identity, ctx) {
              capturedSession = ctx.session
            },
          },
        })
        const localRender = setupLocalProExtensions()
        return () =>
          h('div', [
            localRender(),
            h(VamisRoot, {
              schema: {
                type: 'pro-admin',
                brandName: '局部扩展测试',
                home: '/inline-a',
                loginRoutes: ['/login'],
                loginEndpoints: ['/api/auth/login'],
                pages: [
                  {
                    label: '登录',
                    url: '/login',
                    schema: { type: 'pro-login', mode: 'password', variant: 'center', api: '/api/auth/login' },
                  },
                  { label: '页面A', url: '/inline-a', schema: { type: 'pro-page', layout: 'page', body: '内联页面A内容' } },
                  { label: '禁区', url: '/forbidden-zone', schema: { type: 'page', body: '不应看到禁区内容' } },
                ],
              },
            }),
          ])
      },
    })
    freshAppContainer()
    const app = createApp(hostComp).use(createPinia())
    app.mount(document.getElementById('app')!)
    mountedVueApps.push(app)
    await flushUi(4)

    // 未登录 inline-a 被 pro-admin 默认守卫送回 /login（local beforeRouteChange 不拦 /login）
    await waitFor(() => expect(window.location.pathname).toBe('/login'))
    expect(document.querySelector('[data-custom-login] .vamis-login-shell')).toBeTruthy()
    await fillAndLogin(document, '123456', 'admin')
    await waitFor(() => {
      expect(window.location.pathname).toBe('/inline-a')
      expect(document.body.textContent).toContain('内联页面A内容')
    })

    // 文档 setupLocalProExtensions 注入的局部 beforeRouteChange：拦截 /forbidden-zone 退回原页
    window.history.pushState({}, '', '/forbidden-zone')
    window.dispatchEvent(new PopStateEvent('popstate'))
    await waitFor(() => expect(window.location.pathname).toBe('/inline-a'))
    expect(document.body.textContent).not.toContain('不应看到禁区内容')

    // 通过 useProSession 捕获的 session 调 logout()：清会话回登录页
    expect(capturedSession).toBeTruthy()
    await (capturedSession as unknown as proRenderers.ProSessionContext['session']).logout()
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login')
      expect(sessionStorage.length).toBe(0)
    })
    void CustomLoginCard
  }, 30000)

  it('5. 内置策略扩展点示例从 Markdown 原样提取实跑：存储适配器、改密判定与审计钩子均可执行', async () => {
    const code = extractBlock('ts', (c) => c.includes('export function createProPolicyExtensions'))
    const js = await transformTsSnippet(code)
    const factory = new Function('__deps', `'use strict';\n${js}\nreturn { createProPolicyExtensions };`)
    const { createProPolicyExtensions } = factory(deps) as {
      createProPolicyExtensions: (s: {
        getItem(key: string): string | null
        setItem(key: string, value: string): void
        removeItem(key: string): void
      }) => proRenderers.RegisterProRenderersOptions
    }
    const map = new Map<string, string>()
    const fakeStorage = {
      getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
      setItem: (k: string, v: string) => { map.set(k, String(v)) },
      removeItem: (k: string) => { map.delete(k) },
    }
    const opts = createProPolicyExtensions(fakeStorage)
    expect(typeof opts.rememberAccount?.save).toBe('function')
    expect(typeof opts.hooks?.mustChangePassword).toBe('function')

    // 存储适配器实跑
    opts.rememberAccount!.save!('k1', { username: 'alice' })
    expect(opts.rememberAccount!.load!('k1')).toEqual({ username: 'alice' })
    opts.rememberAccount!.save!('k1', null)
    expect(opts.rememberAccount!.load!('k1')).toBeNull()

    // hooks 判定与回调实跑（ctx 其余字段用最小桩补齐）
    const hookCtx: proRenderers.ProHookContext = { session: null, env: null, source: 'test' }
    const mcp = opts.hooks!.mustChangePassword!
    expect(mcp({ userState: 'INITIAL_PASSWORD' }, { ...hookCtx, endpoint: '/login', kind: 'login' })).toBe(true)
    expect(mcp({ userState: 'ACTIVE' }, { ...hookCtx, endpoint: '/login', kind: 'login' })).toBe(false)
    expect(mcp({ userState: 'OTHER' }, { ...hookCtx, endpoint: '/login', kind: 'login' })).toBeUndefined()
    opts.hooks!.onMustChangePasswordChange!(true, hookCtx)
    opts.hooks!.onRememberAccountChange!({ username: 'alice' }, hookCtx)
    opts.hooks!.onRememberAccountChange!(null, hookCtx)

    // 符合 ProExtensionOptions 合并契约（纯函数合并校验，不污染全局注册表）
    const merged = proRenderers.mergeProExtensions({}, opts)
    expect(merged.hooks?.mustChangePassword).toBeTypeOf('function')
    expect(merged.rememberAccount?.load).toBe(opts.rememberAccount!.load)
  })
})
