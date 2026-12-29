// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type App, type Ref } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  provideProExtensions,
  registerProRenderers,
  useProAccess,
  useProProgress,
  type ProAccessContext,
  type ProExtensionOptions,
} from '@maxid-open/vamis-pro/renderers'
import { ProCompileError, mergeMixedAdminPages } from '@maxid-open/vamis-pro'
import { router } from '../../../playground/src/router'
import '@maxid-open/vamis'

registerProRenderers()

const STORAGE_KEY = 'gc-pro-access-session'
const mounted: Array<{ app: App; host: HTMLElement }> = []
const origFetch = globalThis.fetch

interface RequestLogEntry {
  url: string
  path: string
  method: string
}

type Responder = (ctx: { path: string; url: string; method: string; init?: RequestInit }) => Response | Promise<Response>

let responder: Responder = () => jsonResponse({})

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function rawInputUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.href
  return input.url
}

function installFetchMock() {
  const requests: RequestLogEntry[] = []
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = rawInputUrl(input)
    const parsed = new URL(url, window.location.origin)
    requests.push({ url: parsed.href, path: parsed.pathname, method: String(init?.method || 'GET').toUpperCase() })
    return responder({ path: parsed.pathname, url: parsed.href, method: String(init?.method || 'GET').toUpperCase(), init })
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

async function navigateTo(path: string) {
  window.history.pushState(window.history.state, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  await flushUi(4)
}

async function mountAdmin(
  schema: SchemaObject,
  opts: {
    path?: string
    locale?: Ref<string>
    ext?: ProExtensionOptions
    authenticated?: boolean
    probe?: boolean
  } = {},
) {
  window.history.replaceState(window.history.state, '', opts.path || '/open')
  sessionStorage.clear()
  if (opts.authenticated !== false) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token: 'tok-gc-1', role: 'user', name: 'u1' }))
  }

  const accessCtxRef: { current: ProAccessContext | null } = { current: null }
  const progressHandles: Array<{ start: () => () => void; doneAll: () => void }> = []

  const Probe = defineComponent({
    setup() {
      accessCtxRef.current = useProAccess()
      const prog = useProProgress()
      if (prog) progressHandles.push(prog)
      return () => h('div', { 'data-gc-probe': '' })
    },
  })

  const locale = opts.locale ?? ref('zh-CN')
  const fullSchema: SchemaObject = { storageKey: STORAGE_KEY, loginRoutes: ['/login'], ...schema }
  const renderers = opts.probe !== false ? { 'gc-probe': Probe } : undefined

  const Root = defineComponent({
    setup() {
      if (opts.ext) provideProExtensions(opts.ext)
      return () =>
        h(VamisRoot, {
          schema: fullSchema as never,
          locale: locale.value,
          ...(renderers ? { renderers } : {}),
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
  return { ...item, locale, accessRef: accessCtxRef, progressHandles, schema: fullSchema }
}

function navButton(host: HTMLElement, path: string): HTMLButtonElement | null {
  return host.querySelector<HTMLButtonElement>(`.vamis-app__nav[data-app-path="${path}"]`)
}

function buttonByText(scope: ParentNode, text: string): HTMLButtonElement | null {
  return [...scope.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').includes(text)) || null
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

const loginPage = {
  label: '登录',
  url: '/login',
  schema: { type: 'pro-login', mode: 'password', api: '/api/login' },
}

describe('pro-admin ProAccess 访问控制与菜单投影（SDK 真挂载）', () => {
  it('frontend 模式：hide/forbidden/fallback 菜单与壳内 403、按钮 disable/fallback 四态、router.addRoute 0 调用', { timeout: 25000 }, async () => {
    const spyAddRoute = vi.spyOn(router, 'addRoute')
    const requests = installFetchMock()
    responder = ({ path }) => {
      if (path === '/api/btn-write') return jsonResponse({ status: 0, data: { ok: true } })
      return jsonResponse({ status: 0, data: {} })
    }

    const { host } = await mountAdmin({
      type: 'pro-admin',
      brandName: '权限测试壳',
      access: {
        accessMode: 'frontend',
        subject: { userId: 'u1', roles: [], codes: ['page:open'], permissionRevision: 1 },
      },
      pages: [
        {
          label: '公开页',
          url: '/open',
          access: { codes: ['page:open'] },
          schema: { type: 'page', body: [{ type: 'tpl', tpl: '公开正文内容' }] },
        },
        {
          label: '隐藏菜单页',
          url: '/hide-page',
          onDeny: 'hide',
          access: { codes: ['page:hide'] },
          schema: { type: 'page', body: [{ type: 'tpl', tpl: '隐藏页原正文' }] },
        },
        {
          label: '禁入可见页',
          url: '/forbid-page',
          onDeny: 'forbidden',
          access: { codes: ['page:forbid'] },
          schema: { type: 'page', body: [{ type: 'tpl', tpl: '禁入页原正文' }] },
        },
        {
          label: '降级页',
          url: '/fallback-page',
          onDeny: 'fallback',
          access: { codes: ['page:fallback'] },
          fallback: { type: 'page', body: [{ type: 'tpl', tpl: '自定义降级页面XYZ' }] },
          schema: { type: 'page', body: [{ type: 'tpl', tpl: '降级页原正文' }] },
        },
        loginPage,
      ],
      header: { type: 'gc-probe' },
    }, { path: '/open' })

    await vi.waitFor(() => expect(host.textContent).toContain('公开正文内容'), { timeout: 5000 })
    expect(navButton(host, '/open')).toBeTruthy()
    expect(navButton(host, '/hide-page')).toBeNull()
    expect(navButton(host, '/forbid-page')).toBeTruthy()
    expect(navButton(host, '/fallback-page')).toBeTruthy()

    // forbidden：菜单可见，点击进入壳内 403，侧栏保留，不跳登录
    navButton(host, '/forbid-page')!.click()
    await flushUi(4)
    await vi.waitFor(() => expect(window.location.pathname).toBe('/forbid-page'), { timeout: 5000 })
    await vi.waitFor(() => {
      const alert = host.querySelector('[data-vamis-app] [role="alert"]')
      expect(alert?.textContent).toContain('403')
      expect(alert?.textContent).toContain('当前账号没有访问该内容的权限')
    }, { timeout: 5000 })
    expect(host.textContent).not.toContain('禁入页原正文')
    expect(host.querySelector('.vamis-app__aside')).toBeTruthy()
    expect(sessionStorage.getItem(STORAGE_KEY)).toContain('tok-gc-1')

    // fallback：内容区渲染自定义降级 Schema
navButton(host, '/fallback-page')!.click()
    await vi.waitFor(() => expect(host.textContent).toContain('自定义降级页面XYZ'), { timeout: 5000 })
    expect(host.textContent).not.toContain('降级页原正文')

    // hide：菜单不可见，但直达 URL 也按守卫显示 403 不泄露原页
    await navigateTo('/hide-page')
    expect(host.textContent).not.toContain('隐藏页原正文')
    expect(host.querySelector('[data-vamis-app] [role="alert"]')).toBeTruthy()
    expect(window.location.pathname).toBe('/hide-page')

    expect(spyAddRoute.mock.calls.length).toBe(0)

    const menuDisable = await mountAdmin({
      type: 'pro-admin',
      access: { accessMode: 'frontend', subject: { userId: 'u1', roles: [], codes: [] } },
      pages: [{ label: '禁禁用', url: '/m-dis', onDeny: 'disable', access: { codes: ['x'] }, schema: { type: 'page', body: 'x' } }],
    }, { path: '/m-dis' })
    await vi.waitFor(() => expect(menuDisable.host.querySelector('[data-pro-admin-error]')?.textContent).toContain('INVALID_ACCESS_RULE'), { timeout: 5000 })
    expect(spyAddRoute.mock.calls.length).toBe(0)
  })

  it('按钮节点 accessOnDeny:disable / fallback 与行级 accessExpr 随主体变化实时重算且禁用点击 0 写请求', { timeout: 25000 }, async () => {
    const requests = installFetchMock()
    responder = ({ path }) => {
      if (path === '/api/btn-write') return jsonResponse({ status: 0, data: { saved: true } })
      return jsonResponse({ status: 0, data: {} })
    }

    const { host, accessRef } = await mountAdmin({
      type: 'pro-admin',
      access: {
        accessMode: 'frontend',
        subject: { userId: 'u1', roles: [], codes: [] },
      },
      pages: [
        {
          label: '按钮页',
          url: '/buttons',
          schema: {
            type: 'page',
            body: [
              {
                type: 'button',
                label: '受限写按钮',
                className: 'gc-write-btn',
                actionType: 'ajax',
                api: '/api/btn-write',
                access: { codes: ['btn:write'] },
                accessOnDeny: 'disable',
              },
              {
                type: 'button',
                label: '降级原按钮',
                className: 'gc-orig-btn',
                access: { codes: ['btn:view'] },
                accessOnDeny: 'fallback',
              },
            ],
          },
        },
        loginPage,
      ],
      header: { type: 'gc-probe' },
    }, { path: '/buttons' })

    await vi.waitFor(() => expect(buttonByText(host, '受限写按钮')).toBeTruthy(), { timeout: 5000 })
    expect(accessRef.current).toBeTruthy()
    const writeBtn = buttonByText(host, '受限写按钮')!
    expect(writeBtn.disabled).toBe(true)
    writeBtn.click()
    await flushUi(3)
    expect(requests.filter((r) => r.path === '/api/btn-write')).toHaveLength(0)

    // fallback 默认 fallback 提示（未自定义 fallback schema 时走词包降级文案）：原按钮隐藏，降级节点可见
    expect(host.textContent).toContain('当前账号没有访问该内容的权限')
    expect(buttonByText(host, '降级原按钮')).toBeNull()

    accessRef.current?.setSubject({ userId: 'u1', roles: [], codes: ['btn:write', 'btn:view'], permissionRevision: 2 })
    await vi.waitFor(() => {
      expect(buttonByText(host, '受限写按钮')?.disabled).toBe(false)
      expect(buttonByText(host, '降级原按钮')).toBeTruthy()
    }, { timeout: 5000 })
    expect(host.textContent).not.toContain('当前账号没有访问该内容的权限')

    buttonByText(host, '受限写按钮')!.click()
    await vi.waitFor(() => expect(requests.filter((r) => r.path === '/api/btn-write')).toHaveLength(1), { timeout: 5000 })

    // 行级 accessExpr：表格两行分别 ownerId u1/u2，初始 u1 时第一行可点、第二行禁用
    const rowMount = await mountAdmin({
      type: 'pro-admin',
      access: { accessMode: 'frontend', subject: { userId: 'u1', roles: [], codes: [] } },
      pages: [
        {
          label: '行级页',
          url: '/rows',
          schema: {
            type: 'page',
            body: [
              {
                type: 'table',
                data: [
                  { id: 1, ownerId: 'u1', title: '本人记录' },
                  { id: 2, ownerId: 'u2', title: '他人记录' },
                ],
                columns: [
                  { name: 'title', label: '标题' },
                  {
                    type: 'button-group',
                    label: '操作',
                    buttons: [
                      {
                        type: 'button',
                        label: '编辑行',
                        actionType: 'ajax',
                        api: '/api/row-write',
                        access: { accessExpr: 'ownerId == accessSubject.userId' },
                        accessOnDeny: 'disable',
                      },
                    ],
                  },
                ],
              },
            ],
          },
        },
        loginPage,
      ],
      header: { type: 'gc-probe' },
    }, { path: '/rows' })

    await vi.waitFor(() => expect(buttonByText(rowMount.host, '编辑行')).toBeTruthy(), { timeout: 5000 })
    const rows = [...rowMount.host.querySelectorAll('tbody tr')]
    expect(rows.length).toBeGreaterThanOrEqual(2)
    const editBtns = rows.map((tr) => buttonByText(tr, '编辑行')!)
    expect(editBtns.every(Boolean)).toBe(true)
    expect(editBtns[0].disabled).toBe(false)
    expect(editBtns[1].disabled).toBe(true)

    // 改主体 userId 为 u2 → 行级按钮禁用状态无需重挂载立即对调
    rowMount.accessRef.current?.setSubject({ userId: 'u2', roles: [], codes: [], permissionRevision: 2 })
    await vi.waitFor(() => {
      const nextBtns = [...rowMount.host.querySelectorAll('tbody tr')].map((tr) => buttonByText(tr, '编辑行')!)
      expect(nextBtns[0].disabled).toBe(true)
      expect(nextBtns[1].disabled).toBe(false)
    }, { timeout: 5000 })
  })

  it('backend 模式：菜单完全取 schemaUrl 下发，本地多余业务菜单不混入，未下发业务 URL 直达显示壳内 403', { timeout: 25000 }, async () => {
    const requests = installFetchMock()
    responder = ({ path }) => {
      if (path === '/api/backend-shell') {
        return jsonResponse({
          status: 0,
          data: {
            pages: [
              { label: '后端菜单甲', url: '/b-one', schema: { type: 'page', body: [{ type: 'tpl', tpl: '后端页甲正文' }] } },
              loginPage,
            ],
          },
        })
      }
      return jsonResponse({ status: 0, data: {} })
    }

    const { host } = await mountAdmin({
      type: 'pro-admin',
      schemaUrl: '/api/backend-shell',
      access: { accessMode: 'backend' },
      pages: [
        { label: '本地多余业务菜单', url: '/local-extra', schema: { type: 'page', body: [{ type: 'tpl', tpl: '本地多余正文' }] } },
        loginPage,
      ],
    }, { path: '/b-one' })

    await vi.waitFor(() => expect(host.textContent).toContain('后端页甲正文'), { timeout: 5000 })
    expect(navButton(host, '/b-one')).toBeTruthy()
    expect(navButton(host, '/local-extra')).toBeNull()
    expect(host.textContent).not.toContain('本地多余业务菜单')

    // 直达未下发业务 URL：壳内 403，URL 保持、侧栏在、不跳 login
    await navigateTo('/unlisted-not-issued')
    await vi.waitFor(() => {
      expect(host.querySelector('[data-vamis-app] [role="alert"]')?.textContent).toContain('403')
    }, { timeout: 5000 })
    expect(window.location.pathname).toBe('/unlisted-not-issued')
    expect(host.querySelector('.vamis-app__aside')).toBeTruthy()
    expect(host.textContent).not.toContain('本地多余正文')
    expect(sessionStorage.getItem(STORAGE_KEY)).toContain('tok-gc-1')
    expect(requests.filter((r) => r.path === '/api/backend-shell')).toHaveLength(1)
  })

  it('mixed 模式：需同时满足前端规则与后端菜单包含；URL 冲突抛 ProCompileError 并在壳错误边界显示', { timeout: 25000 }, async () => {
    const spyAddRoute = vi.spyOn(router, 'addRoute')
    responder = ({ path }) => {
      if (path === '/api/mixed-shell') {
        return jsonResponse({
          status: 0,
          data: {
            pages: [
              { label: '双端共有', url: '/both', schema: { type: 'page', body: [{ type: 'tpl', tpl: '双端正文BOTH' }] } },
              { label: '仅后端菜单有', url: '/backend-only', schema: { type: 'page', body: [{ type: 'tpl', tpl: '后端独有正文' }] } },
            ],
          },
        })
      }
      return jsonResponse({ status: 0, data: {} })
    }

    const { host } = await mountAdmin({
      type: 'pro-admin',
      schemaUrl: '/api/mixed-shell',
      access: {
        accessMode: 'mixed',
        subject: { userId: 'u1', roles: [], codes: ['mix:view'] },
      },
      pages: [
        { label: '双端共有', url: '/both', access: { codes: ['mix:view'] }, onDeny: 'forbidden', schema: { type: 'page', body: '本地双端页' } },
        { label: '前端独有未下发', url: '/front-only', access: { codes: ['mix:view'] }, schema: { type: 'page', body: '前端独有正文' } },
        { label: '后端有但前端规则拒绝', url: '/backend-only', access: { codes: ['mix:other'] }, onDeny: 'forbidden', schema: { type: 'page', body: '不应显示' } },
        loginPage,
      ],
    }, { path: '/both' })

    await vi.waitFor(() => expect(host.textContent).toContain('双端正文BOTH'), { timeout: 5000 })
    expect(navButton(host, '/both')).toBeTruthy()
    expect(navButton(host, '/front-only')).toBeNull()
    expect(host.textContent).not.toContain('前端独有正文')

    // 前端有规则通过但后端未下发：菜单不展示且直达内容拒绝
    await navigateTo('/front-only')
    expect(host.textContent).not.toContain('前端独有正文')
    expect(host.querySelector('[data-vamis-app] [role="alert"]')).toBeTruthy()

    // 后端菜单包含但前端 access 规则不通过：同样拒绝（forbidden 菜单可见，进壳内 403）
    expect(navButton(host, '/backend-only')).toBeTruthy()
    navButton(host, '/backend-only')!.click()
    await flushUi(5)
    await vi.waitFor(() => expect(window.location.pathname).toBe('/backend-only'), { timeout: 5000 })
    await vi.waitFor(() => expect(host.querySelector('[data-vamis-app] [role="alert"]')?.textContent).toContain('403'), { timeout: 5000 })

    expect(spyAddRoute.mock.calls.length).toBe(0)

    // 纯函数冲突校验：同 URL access 配置冲突抛 ProCompileError（INVALID_ACCESS_RULE）
    expect(() =>
      mergeMixedAdminPages(
        [{ label: 'A', url: '/dup', access: { codes: ['a'] } }],
        [{ label: 'A', url: '/dup', access: { codes: ['b'] } }],
      ),
    ).toThrow(ProCompileError)

    // pro-admin 挂载冲突时走壳错误边界展示 INVALID_ACCESS_RULE
    responder = ({ path }) => {
      if (path === '/api/mixed-conflict') {
        return jsonResponse({ status: 0, data: { pages: [{ label: 'B', url: '/dup-b', access: { codes: ['back'] }, schema: { type: 'page', body: 'x' } }] } })
      }
      return jsonResponse({ status: 0, data: {} })
    }
    const conflictMount = await mountAdmin({
      type: 'pro-admin',
      schemaUrl: '/api/mixed-conflict',
      access: { accessMode: 'mixed', subject: { userId: 'u1', roles: [], codes: [] } },
      pages: [{ label: 'A', url: '/dup-b', access: { codes: ['front'] }, schema: { type: 'page', body: 'y' } }],
    }, { path: '/dup-b' })
    await vi.waitFor(() => expect(conflictMount.host.querySelector('[data-pro-admin-error]')?.textContent).toContain('INVALID_ACCESS_RULE'), { timeout: 5000 })
    expect(spyAddRoute.mock.calls.length).toBe(0)
  })

  it('未就绪 0 受保护请求：subjectApi deferred 前业务列表/写请求 0 次，resolve 后才发起；失败显示 role=alert', { timeout: 25000 }, async () => {
    const gate = deferred<Response>()
    const requests = installFetchMock()
    responder = ({ path }) => {
      if (path === '/api/access-subject') return gate.promise
      if (path === '/api/protected/list') {
        return jsonResponse({ status: 0, data: { items: [{ id: 1, name: '受保护行ROW-1' }], total: 1, count: 1 } })
      }
      return jsonResponse({ status: 0, data: { ok: true } })
    }

    const { host } = await mountAdmin({
      type: 'pro-admin',
      access: {
        accessMode: 'frontend',
        subjectApi: '/api/access-subject',
        subject: { userId: 'u1', roles: [], codes: [] },
      },
      pages: [
        {
          label: '受保护列表页',
          url: '/protected-orders',
          access: { codes: ['protected:view'] },
          schema: {
            type: 'page',
            body: [
              { type: 'crud', api: '/api/protected/list', columns: [{ name: 'name', label: '名称' }] },
              { type: 'button', label: '写操作', actionType: 'ajax', api: '/api/protected/write' },
            ],
          },
        },
        loginPage,
      ],
    }, { path: '/protected-orders' })

    await new Promise((r) => setTimeout(r, 250))
    await flushUi(2)
    expect(host.querySelector('[data-pro-access-loading][role="status"]')).toBeTruthy()
    expect(requests.filter((r) => r.path.startsWith('/api/protected/')).length).toBe(0)
    expect(host.textContent).not.toContain('受保护行ROW-1')

    gate.resolve(jsonResponse({
      status: 0,
      data: { userId: 'u1', roles: ['viewer'], codes: ['protected:view'], permissionRevision: 1 },
    }))
    await vi.waitFor(() => expect(host.textContent).toContain('受保护行ROW-1'), { timeout: 5000 })
    expect(requests.filter((r) => r.path === '/api/protected/list').length).toBeGreaterThanOrEqual(1)
    expect(requests.filter((r) => r.path === '/api/protected/write')).toHaveLength(0)

    // subjectApi 失败分支：role=alert 且 0 受保护请求
    const failRequests = installFetchMock()
    responder = ({ path }) => {
      if (path === '/api/subject-fail') return jsonResponse({ status: 1, msg: 'subject boom' }, 500)
      return jsonResponse({ status: 0, data: {} })
    }
    const failed = await mountAdmin({
      type: 'pro-admin',
      access: { accessMode: 'frontend', subjectApi: '/api/subject-fail' },
      pages: [
        { label: '保护页', url: '/prot-fail', access: { codes: ['x'] }, schema: { type: 'page', api: '/api/protected/list' } },
      ],
    }, { path: '/prot-fail' })
    await vi.waitFor(() => expect(failed.host.querySelector('[data-pro-access-error][role="alert"]')).toBeTruthy(), { timeout: 5000 })
    expect(failRequests.filter((r) => r.path.startsWith('/api/protected/')).length).toBe(0)
  })

  it('权限变更即时复核当前页（反 Umi #6517）：内容切 403、菜单消失、在途请求 abort、切回恢复且根不重建', { timeout: 25000 }, async () => {
    const requests = installFetchMock()
    const slowSignals: AbortSignal[] = []
    const slowStarted = deferred<void>()
    responder = ({ path, init }) => {
      if (path === '/api/protected/slow') {
        const sig = init?.signal
        if (sig) slowSignals.push(sig)
        slowStarted.resolve()
        return new Promise<Response>((resolve, reject) => {
          sig?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
          setTimeout(() => resolve(jsonResponse({ status: 0, data: {} })), 30000)
        })
      }
      if (path === '/api/order-list') {
        return jsonResponse({ status: 0, data: { items: [{ id: 1, name: '订单数据标记AAA' }], total: 1, count: 1 } })
      }
      return jsonResponse({ status: 0, data: {} })
    }

    const ext: ProExtensionOptions = {
      wrapFetcher: (next) => {
        // 外层 3 参包装保证 requestApi 传递 signal，并把信号再透给业务记录
        return async (api, data, options) => {
          const url = typeof api === 'string' ? api : String(api?.url || '')
          if (url.includes('/api/protected/slow') && options?.signal) slowSignals.push(options.signal)
          return next(api, data, options)
        }
      },
    }

    const { host, accessRef } = await mountAdmin({
      type: 'pro-admin',
      access: {
        accessMode: 'frontend',
        subject: { userId: 'u1', roles: [], codes: ['order:view'], permissionRevision: 1 },
      },
      pages: [
        {
          label: '订单列表',
          url: '/orders',
          onDeny: 'hide',
          access: { codes: ['order:view'] },
          schema: {
            type: 'page',
            body: [
              { type: 'crud', api: '/api/order-list', columns: [{ name: 'name', label: '订单名' }] },
              { type: 'button', label: '触发慢请求', actionType: 'ajax', api: '/api/protected/slow' },
            ],
          },
        },
        loginPage,
      ],
      header: { type: 'gc-probe' },
    }, { path: '/orders', ext })

    await vi.waitFor(() => expect(host.textContent).toContain('订单数据标记AAA'), { timeout: 5000 })
    const shellBefore = host.querySelector('[data-vamis-app]')
    expect(shellBefore).toBeTruthy()
    expect(navButton(host, '/orders')).toBeTruthy()

    buttonByText(host, '触发慢请求')!.click()
    await vi.waitFor(() => expect(slowSignals.length).toBeGreaterThanOrEqual(1), { timeout: 5000 })
    expect(slowSignals.some((s) => s.aborted)).toBe(false)

    accessRef.current?.setSubject({ userId: 'u1', roles: [], codes: [], permissionRevision: 2 })
    await vi.waitFor(() => expect(slowSignals.some((s) => s.aborted)).toBe(true), { timeout: 5000 })
    await vi.waitFor(() => {
      expect(host.textContent).not.toContain('订单数据标记AAA')
      expect(host.querySelector('[data-vamis-app] [role="alert"]')?.textContent).toContain('403')
    }, { timeout: 5000 })
    await vi.waitFor(() => expect(navButton(host, '/orders')).toBeNull(), { timeout: 5000 })
    expect(window.location.pathname).toBe('/orders')
    expect(host.querySelector('[data-vamis-app]')).toBe(shellBefore)

    // 切回有权限主体：菜单与入口恢复
    accessRef.current?.setSubject({ userId: 'u1', roles: [], codes: ['order:view'], permissionRevision: 3 })
    await vi.waitFor(() => expect(navButton(host, '/orders')).toBeTruthy(), { timeout: 5000 })
    await vi.waitFor(() => expect(host.textContent).toContain('订单数据标记AAA'), { timeout: 5000 })
    expect(host.querySelector('[data-vamis-app]')).toBe(shellBefore)
    expect(requests.filter((r) => r.path === '/api/order-list').length).toBeGreaterThanOrEqual(1)
  })

  it('401/403 严格分离与登录守卫：未登录跳登录，401 清会话跳登录，403 保持登录留壳内', { timeout: 25000 }, async () => {
    // 1. 未登录直达受保护页 → 会话守卫跳登录页
    responder = () => jsonResponse({ status: 0, data: {} })
    const unauth = await mountAdmin({
      type: 'pro-admin',
      pages: [
        { label: '业务页', url: '/biz', schema: { type: 'page', body: '业务正文' } },
        loginPage,
      ],
    }, { path: '/biz', authenticated: false })
    await vi.waitFor(() => expect(window.location.pathname).toBe('/login'), { timeout: 5000 })

    // 2. 401 API → 会话登出跳登录，sessionStorage 清除
    responder = ({ path }) => {
      if (path === '/api/need-401') return jsonResponse({ message: 'unauthorized' }, 401)
      return jsonResponse({ status: 0, data: {} })
    }
    const m401 = await mountAdmin({
      type: 'pro-admin',
      pages: [
        {
          label: '401业务',
          url: '/biz-401',
          schema: { type: 'page', body: [{ type: 'button', label: '触发401', actionType: 'ajax', api: '/api/need-401' }] },
        },
        loginPage,
      ],
    }, { path: '/biz-401' })
    await vi.waitFor(() => expect(buttonByText(m401.host, '触发401')).toBeTruthy(), { timeout: 5000 })
    buttonByText(m401.host, '触发401')!.click()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/login'), { timeout: 5000 })
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull()

    // 3. 403 API → 保持登录态留在壳内原 URL
    responder = ({ path }) => {
      if (path === '/api/need-403') return jsonResponse({ message: 'forbidden' }, 403)
      return jsonResponse({ status: 0, data: {} })
    }
    const m403 = await mountAdmin({
      type: 'pro-admin',
      pages: [
        {
          label: '403业务',
          url: '/biz-403',
          schema: { type: 'page', body: [{ type: 'button', label: '触发403', actionType: 'ajax', api: '/api/need-403' }] },
        },
        loginPage,
      ],
    }, { path: '/biz-403' })
    await vi.waitFor(() => expect(buttonByText(m403.host, '触发403')).toBeTruthy(), { timeout: 5000 })
    buttonByText(m403.host, '触发403')!.click()
    await flushUi(8)
    expect(window.location.pathname).toBe('/biz-403')
    expect(sessionStorage.getItem(STORAGE_KEY)).toContain('tok-gc-1')
    expect(m403.host.querySelector('.vamis-app__aside')).toBeTruthy()
  })

  it('i18n 切换权限拒绝与 fallback 文案语言时表单草稿不丢、枚举 value 不变', { timeout: 25000 }, async () => {
    const locale = ref('zh-CN')
    const { host } = await mountAdmin({
      type: 'pro-admin',
      access: { accessMode: 'frontend', subject: { userId: 'u1', roles: [], codes: [] } },
      pages: [
        {
          label: '拒绝提示页',
          url: '/denied-i18n',
          onDeny: 'forbidden',
          access: { codes: ['i18n:view'] },
          schema: { type: 'page', body: '原正文' },
        },
        {
          label: '降级表单页',
          url: '/fallback-i18n',
          onDeny: 'fallback',
          access: { codes: ['i18n:fb'] },
          fallback: {
            type: 'page',
            body: [
              {
                type: 'form',
                body: [
                  { type: 'input-text', name: 'draftNote', label: 'Pro.access.draftLabel' },
                  {
                    type: 'select',
                    name: 'level',
                    label: '等级',
                    value: 'low',
                    options: [{ label: 'Pro.access.optionLow', value: 'low' }],
                  },
                ],
              },
            ],
          },
          schema: { type: 'page', body: '降级原页正文' },
        },
        loginPage,
      ],
    }, { path: '/denied-i18n', locale })

    await vi.waitFor(() => expect(host.querySelector('[data-vamis-app] [role="alert"]')?.textContent).toContain('当前账号没有访问该内容的权限'), { timeout: 5000 })
    locale.value = 'en-US'
    await vi.waitFor(() => expect(host.querySelector('[data-vamis-app] [role="alert"]')?.textContent).toContain('This account does not have permission to access this content'), { timeout: 5000 })

    // 切到带自定义表单 fallback 的页面并输入草稿
    await navigateTo('/fallback-i18n')
    await vi.waitFor(() => expect(host.textContent).toContain('Permission note'), { timeout: 5000 })
    const input = host.querySelector<HTMLInputElement>('input[name="draftNote"]')!
    expect(input).toBeTruthy()
    input.value = '草稿内容-保留我'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await flushUi(4)

    locale.value = 'zh-CN'
    await vi.waitFor(() => expect(host.textContent).toContain('权限说明备注'), { timeout: 5000 })
    expect(host.querySelector<HTMLInputElement>('input[name="draftNote"]')?.value).toBe('草稿内容-保留我')

    locale.value = 'en-US'
    await vi.waitFor(() => expect(host.textContent).toContain('Permission note'), { timeout: 5000 })
    expect(host.querySelector<HTMLInputElement>('input[name="draftNote"]')?.value).toBe('草稿内容-保留我')
    expect(JSON.stringify(host.innerHTML)).toContain('low')
  })

  it('50 次挂载/卸载循环后 DOM、定时器与 window popstate 监听回基线', { timeout: 25000 }, async () => {
    const activePopListeners = new Set<EventListenerOrEventListenerObject>()
    const protoAdd = Window.prototype.addEventListener
    const protoRemove = Window.prototype.removeEventListener
    vi.spyOn(Window.prototype, 'addEventListener').mockImplementation(function (this: Window, type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions) {
      if (type === 'popstate' && listener) activePopListeners.add(listener)
      return protoAdd.call(this, type, listener as EventListenerOrEventListenerObject, options)
    })
    vi.spyOn(Window.prototype, 'removeEventListener').mockImplementation(function (this: Window, type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | EventListenerOptions) {
      if (type === 'popstate' && listener) activePopListeners.delete(listener)
      return protoRemove.call(this, type, listener as EventListenerOrEventListenerObject, options)
    })

    const schema: SchemaObject = {
      type: 'pro-admin',
      storageKey: STORAGE_KEY,
      progressBar: true,
      access: { accessMode: 'frontend', subject: { userId: 'u1', roles: [], codes: [] } },
      pages: [
        { label: '首页', url: '/open', schema: { type: 'page', body: 'hi' } },
        loginPage,
      ],
    }

    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token: 'tok-base', role: 'user', name: 'u1' }))
    const beforeCount = document.querySelectorAll('.vamis-pro-admin').length
    const popBaseline = activePopListeners.size

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
    try {
      for (let i = 0; i < 50; i++) {
        window.history.replaceState(window.history.state, '', '/open')
        const host = document.createElement('div')
        document.body.appendChild(host)
        const app = createApp({ render: () => h(VamisRoot, { schema: schema as never }) }).use(createPinia())
        app.mount(host)
        app.unmount()
        host.remove()
      }
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
    await flushUi(4)
    expect(document.querySelectorAll('.vamis-pro-admin').length).toBe(beforeCount)
    expect(document.querySelectorAll('.vamis-pro-progress').length).toBe(0)
    expect(activePopListeners.size).toBe(popBaseline)
  })
})
