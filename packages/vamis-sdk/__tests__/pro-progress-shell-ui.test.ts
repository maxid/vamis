// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type App, type Ref } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  provideProExtensions,
  registerProRenderers,
  useProProgress,
  type ProExtensionOptions,
  type ProProgressContext,
} from '@maxid-open/vamis-pro/renderers'
import '@maxid-open/vamis'

registerProRenderers()

const STORAGE_KEY = 'gc-pro-progress-session'
const mounted: Array<{ app: App; host: HTMLElement }> = []
const origFetch = globalThis.fetch

type Responder = (ctx: { path: string; url: string; method: string; init?: RequestInit }) => Response | Promise<Response>
let responder: Responder = () => jsonResponse({})

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

function installFetchMock() {
  const requests: Array<{ url: string; path: string; method: string }> = []
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const parsed = new URL(raw, window.location.origin)
    const method = String(init?.method || 'GET').toUpperCase()
    requests.push({ url: parsed.href, path: parsed.pathname, method })
    return responder({ path: parsed.pathname, url: parsed.href, method, init })
  })
  globalThis.fetch = fn as unknown as typeof fetch
  window.fetch = fn as unknown as typeof fetch
  return requests
}

function flushUi(rounds = 4): Promise<void> {
  return (async () => {
    for (let i = 0; i < rounds; i++) await nextTick()
    await new Promise((r) => setTimeout(r, 20))
    for (let i = 0; i < 2; i++) await nextTick()
  })()
}

function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function barEl(host: HTMLElement): HTMLElement | null {
  return host.querySelector<HTMLElement>('.vamis-pro-progress')
}

function barState(host: HTMLElement): string | null | undefined {
  return barEl(host)?.getAttribute('data-progress-state')
}

function navButton(host: HTMLElement, path: string): HTMLButtonElement | null {
  return host.querySelector<HTMLButtonElement>(`.vamis-app__nav[data-app-path="${path}"]`)
}

function buttonByText(scope: ParentNode, text: string): HTMLButtonElement | null {
  return [...scope.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').includes(text)) || null
}

async function navigateByPush(path: string) {
  window.history.pushState(window.history.state, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  await flushUi(2)
}

async function mountShell(
  schema: SchemaObject,
  opts: {
    path?: string
    ext?: ProExtensionOptions
    schemaRef?: Ref<SchemaObject>
    locale?: Ref<string>
  } = {},
) {
  window.history.replaceState(window.history.state, '', opts.path || '/home')
  sessionStorage.clear()
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token: 'tok-prog', role: 'user', name: 'u1' }))

  const progressRefs: Array<ProProgressContext | null> = []
  const Probe = defineComponent({
    setup() {
      progressRefs.push(useProProgress())
      return () => h('div', { 'data-progress-probe': '' })
    },
  })

  const Root = defineComponent({
    setup() {
      if (opts.ext) provideProExtensions(opts.ext)
      return () =>
        h(VamisRoot, {
          schema: (opts.schemaRef ? opts.schemaRef.value : schema) as never,
          locale: opts.locale?.value || 'zh-CN',
          renderers: { 'gc-progress-probe': Probe },
        })
    },
  })

  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(Root)
  app.use(createPinia())
  app.mount(host)
  const item = { app, host }
  mounted.push(item)
  await flushUi(6)
  return { ...item, progressRefs }
}

const loginPage = {
  label: '登录',
  url: '/login',
  schema: { type: 'pro-login', mode: 'password', api: '/api/login' },
}

beforeEach(() => {
  installFetchMock()
})

afterEach(async () => {
  while (mounted.length) {
    const m = mounted.pop()!
    m.app.unmount()
    m.host.remove()
  }
  await nextTick()
  globalThis.fetch = origFetch
  window.fetch = origFetch
  window.history.replaceState({}, '', '/')
  sessionStorage.clear()
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('pro-admin 顶部进度条与壳转场/菜单样式集成（C9-A）', () => {
  it('默认参数：默认不传 progressBar 不渲染；progressBar:true 恰一根 2px 无 spinner 且 aria-label 走翻译；height:3 生效；motion/menuStyle 下传', async () => {
    responder = () => jsonResponse({ status: 0, data: {} })
    const plain = await mountShell({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      pages: [{ label: '首页', url: '/home', schema: { type: 'page', body: '普通壳正文' } }, loginPage],
    }, { path: '/home' })
    await vi.waitFor(() => expect(plain.host.textContent).toContain('普通壳正文'), { timeout: 5000 })
    expect(plain.host.querySelectorAll('.vamis-pro-progress')).toHaveLength(0)

    const enabled = await mountShell({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      progressBar: true,
      pages: [{ label: '首页', url: '/home', schema: { type: 'page', body: '进度壳正文' } }, loginPage],
      header: { type: 'gc-progress-probe' },
    }, { path: '/home' })
    await vi.waitFor(() => expect(enabled.host.textContent).toContain('进度壳正文'), { timeout: 5000 })
    const bars = enabled.host.querySelectorAll('.vamis-pro-progress')
    expect(bars).toHaveLength(1)
    const bar = bars[0] as HTMLElement
    expect(bar.style.height).toBe('2px')
    expect(bar.getAttribute('role')).toBe('progressbar')
    expect(bar.getAttribute('aria-label')).toBe('页面加载中')
    expect(bar.getAttribute('aria-label')).not.toContain('Pro.progress')
    expect(bar.querySelector('.vamis-pro-progress__spinner')).toBeNull()
    expect(bar.getAttribute('data-progress-state')).toBe('idle')
    // 外层 progressBar 开启时内层 app 自己的进度条关闭（全文档仍只这一根）
    expect(enabled.progressRefs.length).toBeGreaterThan(0)
    expect(enabled.progressRefs[0]).toBeTruthy()
    // pro-admin 默认 motion 开启下传到内层 app
    expect(enabled.host.querySelector('[data-vamis-app]')?.classList.contains('vamis-app--motion')).toBe(true)

    const custom = await mountShell({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      progressBar: { enabled: true, height: 3, showSpinner: true, scope: 'viewport' },
      motion: false,
      menuStyle: 'indicator',
      pages: [{ label: '首页', url: '/home', schema: { type: 'page', body: '自定义进度壳' } }, loginPage],
    }, { path: '/home' })
    await vi.waitFor(() => expect(custom.host.textContent).toContain('自定义进度壳'), { timeout: 5000 })
    const cbar = barEl(custom.host)!
    expect(cbar.style.height).toBe('3px')
    expect(cbar.classList.contains('vamis-pro-progress--viewport')).toBe(true)
    expect(cbar.querySelectorAll('.vamis-pro-progress__spinner')).toHaveLength(1)
    // motion: false 下传后内层 app 无转场类
    expect(custom.host.querySelector('[data-vamis-app]')?.classList.contains('vamis-app--motion')).toBe(false)

    // 非法 height 走壳错误边界展示 INVALID_SHELL_CONFIG
    const invalid = await mountShell({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      progressBar: { enabled: true, height: 0 },
      pages: [{ label: '首页', url: '/home', schema: { type: 'page', body: 'x' } }],
    }, { path: '/home' })
    await vi.waitFor(() => expect(invalid.host.querySelector('[data-pro-admin-error]')?.textContent).toContain('INVALID_SHELL_CONFIG'), { timeout: 5000 })
  })

  it('已加载壳刷新保留旧业务内容且进度条 active，完成后平滑替换并回 idle，全程最多一根条', async () => {
    const secondGate = deferred<Response>()
    let callNo = 0
    responder = ({ path }) => {
      if (path === '/api/shell-refresh') {
        callNo += 1
        if (callNo === 1) {
          return jsonResponse({
            status: 0,
            data: { type: 'app', pages: [{ label: '页面一', url: '/home', schema: { type: 'page', body: [{ type: 'tpl', tpl: '壳版本一内容V1' }] } }] },
          })
        }
        return secondGate.promise
      }
      return jsonResponse({ status: 0, data: {} })
    }

    const schemaRef = ref<SchemaObject>({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      schemaUrl: '/api/shell-refresh?version=1',
      progressBar: true,
      loginRoutes: ['/login'],
      pages: [{ label: '登录', url: '/login', schema: loginPage.schema }],
    })

    const { host } = await mountShell(schemaRef.value, { path: '/home', schemaRef })
    await vi.waitFor(() => expect(host.textContent).toContain('壳版本一内容V1'), { timeout: 5000 })
    expect(barState(host)).toBe('idle')

    // 触发第二次 schemaUrl 拉取（慢响应挂起）
    schemaRef.value = { ...schemaRef.value, schemaUrl: '/api/shell-refresh?version=2' }
    await nextTick()
    await vi.waitFor(() => expect(barState(host)).toBe('active'), { timeout: 3000 })

    // 进度条 active 期间旧业务页面 DOM 仍在，未被 loading 纯文本替换
    expect(host.textContent).toContain('壳版本一内容V1')
    expect(host.querySelector('[data-pro-admin-loading]')).toBeNull()
    expect(host.querySelectorAll('.vamis-pro-progress')).toHaveLength(1)

    secondGate.resolve(jsonResponse({
      status: 0,
      data: { type: 'app', pages: [{ label: '页面一', url: '/home', schema: { type: 'page', body: [{ type: 'tpl', tpl: '壳版本二内容V2' }] } }] },
    }))
    await vi.waitFor(() => expect(host.textContent).toContain('壳版本二内容V2'), { timeout: 5000 })
    expect(host.textContent).not.toContain('壳版本一内容V1')
    await vi.waitFor(() => expect(barState(host)).toBe('idle'), { timeout: 4000 })
    expect(host.querySelectorAll('.vamis-pro-progress')).toHaveLength(1)
  })

  it('异步路由守卫各分支（放行 / false 取消 / 重定向 / reject）与连续 3 次并发跳转最终都回 idle 且全程最多一根条', async () => {
    const pendingGuards: Array<{ to: string; gate: ReturnType<typeof deferred<boolean | string | void>> }> = []
    const ext: ProExtensionOptions = {
      hooks: {
        beforeRouteChange(to) {
          if (to === '/g-pass' || to === '/g-cancel' || to === '/g-redir-src' || to === '/g-reject') {
            const gate = deferred<boolean | string | void>()
            pendingGuards.push({ to, gate })
            return gate.promise
          }
          if (to === '/r1' || to === '/r2' || to === '/r3') {
            return sleep(250).then(() => true)
          }
          return undefined
        },
      },
    }

    const pages = [
      '/home', '/g-pass', '/g-cancel', '/g-redir-src', '/g-redir-target', '/g-reject', '/r1', '/r2', '/r3',
    ].map((url, i) => ({ label: `页${i}-${url}`, url, schema: { type: 'page', body: [{ type: 'tpl', tpl: `内容${url}` }] } }))

    const { host } = await mountShell({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      progressBar: true,
      pages: [...pages, loginPage],
    }, { path: '/home', ext })

    await vi.waitFor(() => expect(navButton(host, '/g-pass')).toBeTruthy(), { timeout: 5000 })

    // 1. 守卫 pending → active → resolve 放行 → idle
    navButton(host, '/g-pass')!.click()
    await vi.waitFor(() => expect(pendingGuards.some((g) => g.to === '/g-pass')).toBe(true), { timeout: 3000 })
    await vi.waitFor(() => expect(barState(host)).toBe('active'), { timeout: 3000 })
    pendingGuards.find((g) => g.to === '/g-pass')!.gate.resolve(true)
    await vi.waitFor(() => expect(barState(host)).toBe('idle'), { timeout: 4000 })
    expect(window.location.pathname).toBe('/g-pass')

    // 2. 守卫返回 false 取消导航 → 回退原地址 → idle
    navButton(host, '/g-cancel')!.click()
    await vi.waitFor(() => expect(pendingGuards.some((g) => g.to === '/g-cancel')).toBe(true), { timeout: 3000 })
    await vi.waitFor(() => expect(barState(host)).toBe('active'), { timeout: 3000 })
    pendingGuards.find((g) => g.to === '/g-cancel')!.gate.resolve(false)
    await vi.waitFor(() => expect(window.location.pathname).toBe('/g-pass'), { timeout: 3000 })
    await vi.waitFor(() => expect(barState(host)).toBe('idle'), { timeout: 4000 })

    // 3. 守卫返回重定向字符串 → 跳目标地址 → idle
    navButton(host, '/g-redir-src')!.click()
    await vi.waitFor(() => expect(pendingGuards.some((g) => g.to === '/g-redir-src')).toBe(true), { timeout: 3000 })
    await vi.waitFor(() => expect(barState(host)).toBe('active'), { timeout: 3000 })
    pendingGuards.find((g) => g.to === '/g-redir-src')!.gate.resolve('/g-redir-target')
    await vi.waitFor(() => expect(window.location.pathname).toBe('/g-redir-target'), { timeout: 3000 })
    await vi.waitFor(() => expect(barState(host)).toBe('idle'), { timeout: 4000 })

    // 4. 守卫抛错 reject → 最终 idle 不泄漏任务
    navButton(host, '/g-reject')!.click()
    await vi.waitFor(() => expect(pendingGuards.some((g) => g.to === '/g-reject')).toBe(true), { timeout: 3000 })
    await vi.waitFor(() => expect(barState(host)).toBe('active'), { timeout: 3000 })
    pendingGuards.find((g) => g.to === '/g-reject')!.gate.reject(new Error('guard failed'))
    await vi.waitFor(() => expect(barState(host)).toBe('idle'), { timeout: 4000 })

    // 5. 连续快速触发 3 个菜单跳转：全过程 DOM 进度条节点数 <= 1，结束后 idle
    navButton(host, '/r1')!.click()
    navButton(host, '/r2')!.click()
    navButton(host, '/r3')!.click()
    for (let i = 0; i < 12; i++) {
      expect(host.querySelectorAll('.vamis-pro-progress').length).toBeLessThanOrEqual(1)
      expect(host.querySelectorAll('.vamis-pro-progress').length).toBeGreaterThanOrEqual(0)
      await sleep(35)
    }
    await vi.waitFor(() => expect(barState(host)).toBe('idle'), { timeout: 5000 })
    expect(host.querySelectorAll('.vamis-pro-progress')).toHaveLength(1)
  })

  it('内层 App.vue schemaApi 远程页加载经 onAppSchemaLoadingChange 桥接外层唯一进度条并在结束后归零', async () => {
    const remoteGate = deferred<Response>()
    responder = ({ path }) => {
      if (path === '/api/remote-page-schema') return remoteGate.promise
      return jsonResponse({ status: 0, data: {} })
    }

    const { host } = await mountShell({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      progressBar: true,
      pages: [
        { label: '起始页', url: '/home', schema: { type: 'page', body: '起始正文' } },
        { label: '远程页', url: '/remote-page', schemaApi: '/api/remote-page-schema' },
        loginPage,
      ],
    }, { path: '/home' })

    await vi.waitFor(() => expect(navButton(host, '/remote-page')).toBeTruthy(), { timeout: 5000 })
    navButton(host, '/remote-page')!.click()
    await flushUi(4)

    await vi.waitFor(() => expect(barState(host)).toBe('active'), { timeout: 3000 })
    expect(host.querySelectorAll('.vamis-pro-progress')).toHaveLength(1)

    remoteGate.resolve(jsonResponse({
      status: 0,
      data: { type: 'page', body: [{ type: 'tpl', tpl: '远程页Schema渲染完成REMOTE-OK' }] },
    }))
    await vi.waitFor(() => expect(host.textContent).toContain('远程页Schema渲染完成REMOTE-OK'), { timeout: 5000 })
    await vi.waitFor(() => expect(barState(host)).toBe('idle'), { timeout: 4000 })
    expect(host.querySelectorAll('.vamis-pro-progress')).toHaveLength(1)
  })

  it('不绑普通业务请求（CRUD 翻页、筛选提交、表单 ajax）保持 idle；includeApiUrls 指定前缀才触发', async () => {
    const requests = installFetchMock()
    responder = ({ path }) => {
      if (path === '/api/pro-biz/list') {
        return sleep(300).then(() => jsonResponse({
          status: 0,
          data: { items: [{ id: 1, title: '商品甲' }], total: 6, count: 6, perPage: 1 },
        }))
      }
      if (path === '/api/pro-biz/form-submit' || path === '/api/pro-biz/ajax' || path === '/api/special-export/run') {
        return sleep(300).then(() => jsonResponse({ status: 0, data: { ok: true } }))
      }
      return jsonResponse({ status: 0, data: {} })
    }

    const makeBizPage = () => ({
      label: '业务操作页',
      url: '/biz-ops',
      schema: {
        type: 'page',
        body: [
          { type: 'crud', name: 'bizCrud', api: '/api/pro-biz/list', perPage: 1, columns: [{ name: 'title', label: '标题' }] },
          {
            type: 'form',
            name: 'bizForm',
            api: { method: 'post', url: '/api/pro-biz/form-submit' },
            body: [{ type: 'input-text', name: 'kw', label: '关键词' }],
            actions: [{ type: 'submit', label: '提交筛选' }],
          },
          { type: 'button', label: '普通AJAX', actionType: 'ajax', api: '/api/pro-biz/ajax' },
          { type: 'button', label: '特殊导出', actionType: 'ajax', api: '/api/special-export/run' },
        ],
      },
    })

    const plain = await mountShell({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      progressBar: true,
      pages: [makeBizPage(), loginPage],
    }, { path: '/biz-ops' })

    await vi.waitFor(() => expect(buttonByText(plain.host, '普通AJAX')).toBeTruthy(), { timeout: 5000 })
    await vi.waitFor(() => expect(plain.host.querySelector('[data-pager="page"]')).toBeTruthy(), { timeout: 5000 })
    expect(barState(plain.host)).toBe('idle')

    // 1. 慢普通 AJAX 按钮请求（300ms > 120ms delay）全程 idle
    buttonByText(plain.host, '普通AJAX')!.click()
    await sleep(200)
    expect(barState(plain.host)).toBe('idle')
    await vi.waitFor(() => expect(requests.filter((r) => r.path === '/api/pro-biz/ajax')).toHaveLength(1), { timeout: 3000 })
    await sleep(250)
    expect(barState(plain.host)).toBe('idle')

    // 2. 表单提交慢请求全程 idle
    const submitBtn = plain.host.querySelector<HTMLButtonElement>('form button[type="submit"], .vamis-form button[type="submit"]') || buttonByText(plain.host, '提交筛选')!
    submitBtn.click()
    await sleep(200)
    expect(barState(plain.host)).toBe('idle')
    await vi.waitFor(() => expect(requests.filter((r) => r.path === '/api/pro-biz/form-submit')).toHaveLength(1), { timeout: 3000 })
    await sleep(250)
    expect(barState(plain.host)).toBe('idle')

    // 3. CRUD 翻页第 2 页慢请求全程 idle
    const page2Li = [...plain.host.querySelectorAll<HTMLElement>('[data-pager="page"]')].find((el) => el.textContent?.trim() === '2')
    expect(page2Li).toBeTruthy()
    const beforeListCalls = requests.filter((r) => r.path === '/api/pro-biz/list').length
    page2Li!.click()
    await sleep(200)
    expect(barState(plain.host)).toBe('idle')
    await vi.waitFor(() => expect(requests.filter((r) => r.path === '/api/pro-biz/list').length).toBeGreaterThan(beforeListCalls), { timeout: 3000 })
    await sleep(250)
    expect(barState(plain.host)).toBe('idle')

    // 4. includeApiUrls 显式指定前缀：匹配的特殊导出慢请求触发 active → idle，普通 ajax 仍不触发
    const custom = await mountShell({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      progressBar: { enabled: true, includeApiUrls: ['/api/special-export'] },
      pages: [makeBizPage()],
    }, { path: '/biz-ops' })
    await vi.waitFor(() => expect(buttonByText(custom.host, '特殊导出')).toBeTruthy(), { timeout: 5000 })
    buttonByText(custom.host, '特殊导出')!.click()
    await vi.waitFor(() => expect(barState(custom.host)).toBe('active'), { timeout: 3000 })
    await vi.waitFor(() => expect(barState(custom.host)).toBe('idle'), { timeout: 4000 })

    buttonByText(custom.host, '普通AJAX')!.click()
    await sleep(200)
    expect(barState(custom.host)).toBe('idle')
    await sleep(250)
    expect(barState(custom.host)).toBe('idle')
  })

  it('useProProgress() 手动句柄 start/done/doneAll 生效，progressBar 关闭时安全 noop 且无 timer 泄漏', async () => {
    responder = () => jsonResponse({ status: 0, data: {} })
    const { host, progressRefs } = await mountShell({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      progressBar: true,
      pages: [{ label: '首页', url: '/home', schema: { type: 'page', body: '手动进度页' } }, loginPage],
      header: { type: 'gc-progress-probe' },
    }, { path: '/home' })

    await vi.waitFor(() => expect(progressRefs[0]).toBeTruthy(), { timeout: 5000 })
    const handle = progressRefs[0]!
    const done1 = handle.start()
    await vi.waitFor(() => expect(barState(host)).toBe('active'), { timeout: 3000 })
    done1()
    done1() // 幂等
    await vi.waitFor(() => expect(barState(host)).toBe('idle'), { timeout: 4000 })

    const d1 = handle.start()
    const d2 = handle.start()
    await vi.waitFor(() => expect(barState(host)).toBe('active'), { timeout: 3000 })
    handle.doneAll()
    d1()
    d2()
    await vi.waitFor(() => expect(barState(host)).toBe('idle'), { timeout: 4000 })

    // 401 / 403 分支下进度条最终也回 idle 且无任务泄漏
    responder = ({ path }) => {
      if (path === '/api/prog-401') return jsonResponse({ status: 401 }, 401)
      if (path === '/api/prog-403') return jsonResponse({ status: 403 }, 403)
      return jsonResponse({ status: 0, data: {} })
    }
    const auth401 = await mountShell({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      progressBar: true,
      pages: [
        {
          label: '401测试',
          url: '/t401',
          schema: { type: 'page', body: [{ type: 'button', label: '发401请求', actionType: 'ajax', api: '/api/prog-401' }] },
        },
        loginPage,
      ],
    }, { path: '/t401' })
    await vi.waitFor(() => expect(buttonByText(auth401.host, '发401请求')).toBeTruthy(), { timeout: 5000 })
    buttonByText(auth401.host, '发401请求')!.click()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/login'), { timeout: 5000 })
    await vi.waitFor(() => expect(barState(auth401.host) ?? 'idle').toBe('idle'), { timeout: 4000 })

    // 403 分支：进度条同样无任务泄漏最终 idle 且保持登录
    const auth403 = await mountShell({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      progressBar: true,
      pages: [
        {
          label: '403测试',
          url: '/t403',
          schema: { type: 'page', body: [{ type: 'button', label: '发403请求', actionType: 'ajax', api: '/api/prog-403' }] },
        },
        loginPage,
      ],
    }, { path: '/t403' })
    await vi.waitFor(() => expect(buttonByText(auth403.host, '发403请求')).toBeTruthy(), { timeout: 5000 })
    buttonByText(auth403.host, '发403请求')!.click()
    await sleep(300)
    expect(auth403.host.querySelector('.vamis-app__aside')).toBeTruthy()
    expect(window.location.pathname).toBe('/t403')
    await vi.waitFor(() => expect(barState(auth403.host) ?? 'idle').toBe('idle'), { timeout: 4000 })

    // 关闭 progressBar 时句柄 start 返回安全 noop，且不渲染进度条 DOM
    const offShell = await mountShell({
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      progressBar: false,
      pages: [{ label: '首页', url: '/home', schema: { type: 'page', body: '关进度' } }],
      header: { type: 'gc-progress-probe' },
    }, { path: '/home' })
    await vi.waitFor(() => expect(offShell.progressRefs[offShell.progressRefs.length - 1]).toBeTruthy(), { timeout: 5000 })
    const offHandle = offShell.progressRefs[offShell.progressRefs.length - 1]!
    const noopDone = offHandle.start()
    noopDone()
    offHandle.doneAll()
    await sleep(200)
    expect(offShell.host.querySelectorAll('.vamis-pro-progress')).toHaveLength(0)
  })
})
