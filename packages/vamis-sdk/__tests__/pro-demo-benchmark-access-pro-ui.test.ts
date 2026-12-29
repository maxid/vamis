// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type App, type Ref } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import { getCacheScopeState, type SchemaObject } from '@maxid-open/vamis-core'
import {
  provideProAdminHost,
  provideProExtensions,
  registerProRenderers,
  type ProAccessContext,
  type ProExtensionOptions,
} from '@maxid-open/vamis-pro/renderers'
import {
  ProCompileError,
  evaluateAccess,
  mergeMixedAdminPages,
  projectAdminMenuTree,
  type ProAccessRule,
} from '@maxid-open/vamis-pro'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import { installMockFetch } from '../../../playground/src/mock/install'
import { handleProMock, resetProMock } from '../../../playground/src/pro/server/handler'
import { buildProDemoShellSchema } from '../../../playground/src/pro/server/bootstrap-schema'
import { buildProDemoAdminSchema } from '../../../playground/src/pro/schema'
import { proDemoLocaleZhCN } from '../../../playground/src/pro/locales/zh-CN'
import { proDemoLocaleEnUS } from '../../../playground/src/pro/locales/en-US'
import '../../../playground/src/register-pro-locales'

registerProRenderers()

const SESSION_KEY = 'vamis-pro-demo-session'
const BASE = '/api/pro-mock/benchmark'
const TEST_PREFIX = '/__pro_access_pro_test__'
const origWindowFetch = window.fetch

type RouteRec = Record<string, any>
type Responder = (ctx: { path: string; url: string; method: string; init?: RequestInit }) => Response | undefined | Promise<Response | undefined>

let responder: Responder = () => undefined
let requestLog: Array<{ url: string; path: string; method: string }> = []
const apps: Array<{ app: App; host: HTMLElement }> = []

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

function installUnifiedFetch() {
  window.fetch = origWindowFetch
  installMockFetch()
  const mockFetch = window.fetch.bind(window)
  requestLog = []
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(rawInputUrl(input), window.location.origin)
    const method = String(init?.method || 'GET').toUpperCase()
    requestLog.push({ url: url.href, path: url.pathname, method })
    const custom = await responder({ path: url.pathname, url: url.href, method, init })
    if (custom) return custom
    if (url.pathname.includes('/preview-frame.html')) return new Response('<!doctype html>', { status: 200 })
    return mockFetch(input, init)
  })
  window.fetch = fn as unknown as typeof window.fetch
  globalThis.fetch = window.fetch
}

function seedSession(role: 'admin' | 'viewer' = 'admin', token?: string) {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      token: token || (role === 'admin' ? 'test-seed-token' : 'test-viewer-token'),
      role,
      name: role === 'admin' ? '系统管理员' : '访客用户',
    }),
  )
}

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  seedSession('admin')
  resetProMock()
  responder = () => undefined
  installUnifiedFetch()
})

afterEach(async () => {
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.host.remove()
  }
  await nextTick()
  window.fetch = origWindowFetch
  globalThis.fetch = origWindowFetch
  window.history.replaceState({}, '', '/')
  localStorage.clear()
  sessionStorage.clear()
  resetProMock()
  vi.restoreAllMocks()
})

async function unmountAll() {
  while (apps.length) {
    const item = apps.pop()!
    item.app.unmount()
    item.host.remove()
  }
  await nextTick()
}

async function flushUi(rounds = 4): Promise<void> {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 25))
  for (let i = 0; i < 3; i++) await nextTick()
}

async function navigateStandalone(path: string) {
  window.history.pushState(window.history.state, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  await flushUi(5)
}

async function mountShellAt(path: string) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const router = singletonRouter
  await router.push(path)
  await router.isReady()
  const app = createApp({ render() { return h(AppShell) } })
  app.use(createPinia())
  app.use(router)
  app.mount(host)
  apps.push({ app, host })
  await flushUi(5)
  return { app, host, router }
}

function buildStandaloneShell(role: 'admin' | 'viewer' = 'admin'): SchemaObject & { pages: RouteRec[] } {
  const shell = JSON.parse(JSON.stringify(buildProDemoShellSchema({ role }))) as SchemaObject & { pages: RouteRec[] }
  const base = buildProDemoAdminSchema({ role, loginLayout: 'split' })
  const out: RouteRec = { ...shell }
  delete out.schemaUrl
  delete out.basePath
  return {
    ...(out as SchemaObject & { pages: RouteRec[] }),
    storageKey: SESSION_KEY,
    loginRoutes: base.loginRoutes,
    loginEndpoints: base.loginEndpoints,
  }
}

async function mountStandaloneProAdmin(
  schema: SchemaObject,
  opts: {
    path: string
    locale?: Ref<string>
    ext?: ProExtensionOptions
    cacheScope?: Record<string, unknown>
    authenticated?: boolean
  },
) {
  window.history.replaceState(window.history.state, '', opts.path)
  sessionStorage.clear()
  if (opts.authenticated !== false) seedSession('admin', 'tok-access-pro-1')
  let accessCtx: ProAccessContext | null = null

  const Root = defineComponent({
    setup() {
      provideProAdminHost({
        ...(opts.cacheScope ? { env: { cacheScope: opts.cacheScope } } : {}),
        onAccessContext: (ctx) => { accessCtx = ctx },
      })
      if (opts.ext) provideProExtensions(opts.ext)
      return () =>
        h(VamisRoot, {
          schema: schema as never,
          ...(opts.locale ? { locale: opts.locale.value } : {}),
        })
    },
  })

  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(Root)
  app.use(createPinia())
  app.mount(host)
  apps.push({ app, host })
  await flushUi(6)
  return {
    app,
    host,
    accessRef: {
      get current(): ProAccessContext | null { return accessCtx },
    },
  }
}

function findRoute(pages: RouteRec[], url: string): RouteRec | undefined {
  for (const item of pages) {
    if (item.url === url) return item
    if (Array.isArray(item.children)) {
      const hit = findRoute(item.children as RouteRec[], url)
      if (hit) return hit
    }
  }
  return undefined
}

function navButton(host: ParentNode, path: string): HTMLButtonElement | null {
  return host.querySelector<HTMLButtonElement>(`.vamis-app__nav[data-app-path="${path}"]`)
}

function btnByText(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').trim() === text)
}

async function clickExactButton(root: ParentNode, text: string) {
  const btn = btnByText(root, text)
  expect(btn, `button "${text}" must exist`).toBeTruthy()
  btn!.click()
  await flushUi(3)
}

function rowEl(root: ParentNode, text: string): HTMLElement | undefined {
  return [...root.querySelectorAll<HTMLElement>('tr')].find((tr) => (tr.textContent || '').includes(text))
}

async function setNamedInput(root: ParentNode, name: string, value: string) {
  const input = root.querySelector<HTMLInputElement>(`input[name="${name}"]`) ||
    root.querySelector<HTMLInputElement>(`[data-name="${name}"] input:not([type="checkbox"]):not([type="radio"])`)
  expect(input, `input ${name} must exist`).toBeTruthy()
  input!.value = value
  input!.dispatchEvent(new Event('input', { bubbles: true }))
  input!.dispatchEvent(new Event('change', { bubbles: true }))
  await flushUi(2)
}

async function chooseSelectField(root: ParentNode, fieldName: string, optionLabel: string) {
  const wrapper = root.querySelector<HTMLElement>(`[data-name="${fieldName}"]`)
  expect(wrapper, `field wrapper ${fieldName} must exist`).toBeTruthy()
  const trigger = wrapper!.querySelector<HTMLElement>('.vamis-select__input')
  expect(trigger).toBeTruthy()
  trigger!.click()
  await vi.waitFor(() => {
    const items = [...document.querySelectorAll<HTMLElement>('.vamis-select__popover .vamis-select__item')]
    expect(items.some((el) => (el.textContent || '').trim() === optionLabel)).toBe(true)
  }, { timeout: 8000 })
  const item = [...document.querySelectorAll<HTMLElement>('.vamis-select__popover .vamis-select__item')]
    .find((el) => (el.textContent || '').trim() === optionLabel)!
  item.click()
  await flushUi(4)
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

function loginPageForMix() {
  return {
    label: '登录',
    url: '/login',
    bare: true,
    visible: false,
    schema: { type: 'pro-login', mode: 'password', api: '/api/pro-mock/auth/login' },
  }
}

describe('D-B3 演示站 ProAccess 声明式对照与整壳内聚复测', () => {
  it('词包键集严格一致且新增声明区纯 Schema JSON 往返无 Pro 节点类型残留', () => {
    expect(Object.keys(proDemoLocaleZhCN).sort()).toEqual(Object.keys(proDemoLocaleEnUS).sort())
    for (const key of Object.keys(proDemoLocaleZhCN)) {
      if (!key.startsWith('ProDemo.accessPro.')) continue
      expect(proDemoLocaleZhCN[key]).toBeTruthy()
      expect(proDemoLocaleEnUS[key]).toBeTruthy()
    }
    const shell = buildProDemoShellSchema({ role: 'admin' })
    for (const url of ['/access-lab', '/menu-visibility', '/system/role-menu']) {
      const node = findRoute(shell.pages as RouteRec[], url)!
      expect(node).toBeTruthy()
      const s = JSON.parse(JSON.stringify(node.schema)) as RouteRec
      expect(s.type).toBe('page')
      const types: string[] = []
      const walk = (n: unknown) => {
        if (Array.isArray(n)) { n.forEach(walk); return }
        if (n && typeof n === 'object') {
          const rec = n as RouteRec
          if (typeof rec.type === 'string') types.push(rec.type)
          Object.values(rec).forEach(walk)
        }
      }
      walk(s)
      expect(types.some((t) => t.startsWith('pro-'))).toBe(false)
    }
    expect(JSON.parse(JSON.stringify(shell))).toEqual(shell)
  })

  it('整壳权限变更即时复核当前路由（反 #6517）：URL/根 DOM 不变切 403、菜单隐藏、在途 abort、缓存分区 permissionRevision 更新并恢复', { timeout: 30000 }, async () => {
    const spyAddRoute = vi.spyOn(singletonRouter, 'addRoute')
    const cacheScope: Record<string, unknown> = { userId: 'u-001', permissionRevision: 1 }
    const slowSignals: AbortSignal[] = []
    const slowStarted = deferred<void>()
    let partitionCalls = 0

    responder = ({ path, init }) => {
      if (path === `${TEST_PREFIX}/slow`) {
        const sig = init?.signal
        if (sig) slowSignals.push(sig)
        slowStarted.resolve()
        return new Promise<Response>((resolve, reject) => {
          sig?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
          setTimeout(() => resolve(jsonResponse({ status: 0, data: { ok: true } })), 30000)
        })
      }
      if (path === `${TEST_PREFIX}/partition-list`) {
        partitionCalls += 1
        return jsonResponse({
          status: 0,
          data: { items: [{ id: 1, name: `分区数据ROW-${partitionCalls}` }], total: 1, count: 1 },
        })
      }
      return undefined
    }

    const ext: ProExtensionOptions = {
      wrapFetcher: (next) => {
        return async (api, data, options) => {
          const url = typeof api === 'string' ? api : String((api as { url?: string })?.url || '')
          if (url.includes(`${TEST_PREFIX}/slow`) && options?.signal) slowSignals.push(options.signal)
          return next(api, data, options)
        }
      },
    }

    const shell = buildStandaloneShell('admin')
    const labRoute = findRoute(shell.pages, '/access-lab')!
    labRoute.access = { codes: { all: ['demo:page:view'] } }
    labRoute.onDeny = 'hide'
    const labSchema = labRoute.schema as RouteRec
    labSchema.body = [
      ...(labSchema.body as unknown[]),
      {
        type: 'container',
        body: [
          { type: 'button', label: '触发壳内慢请求', className: 'shell-pro-slow-btn', actionType: 'ajax', api: `${TEST_PREFIX}/slow` },
          { type: 'service', className: 'shell-pro-partition-service', api: { method: 'get', url: `${TEST_PREFIX}/partition-list`, cache: 60000 }, body: [{ type: 'tpl', className: 'shell-pro-partition-marker', tpl: '${items[0].name}' }] },
        ],
      },
    ]
    shell.access = {
      accessMode: 'frontend',
      subject: { userId: 'u-001', roles: ['admin'], codes: ['demo:page:view'], permissionRevision: 1 },
    }

    const { host, accessRef } = await mountStandaloneProAdmin(shell, { path: '/access-lab', ext, cacheScope })
    await vi.waitFor(() => expect(host.querySelector('.pro-page-access-lab')).toBeTruthy(), { timeout: 8000 })
    await vi.waitFor(() => expect(host.querySelector('.shell-pro-partition-marker')?.textContent || '').toContain('分区数据ROW-'), { timeout: 8000 })
    expect(host.querySelector('.pro-access-declarative-lab')).toBeTruthy()
    expect(accessRef.current).toBeTruthy()
    const shellBefore = host.querySelector('[data-vamis-app]')
    expect(shellBefore).toBeTruthy()
    expect(navButton(host, '/access-lab')).toBeTruthy()
    expect(window.location.pathname).toBe('/access-lab')
    const state0 = getCacheScopeState(cacheScope)
    const epochBefore = state0.epoch
    const partitionCallsBefore = partitionCalls

    await clickExactButton(host, '触发壳内慢请求')
    await vi.waitFor(() => expect(slowSignals.length).toBeGreaterThanOrEqual(1), { timeout: 5000 })
    expect(slowSignals.some((s) => s.aborted)).toBe(false)

    accessRef.current!.setSubject({ userId: 'u-001', roles: ['viewer'], codes: [], permissionRevision: 2 })
    await vi.waitFor(() => expect(slowSignals.some((s) => s.aborted)).toBe(true), { timeout: 5000 })
    await vi.waitFor(() => {
      expect(host.querySelector('.pro-page-access-lab')).toBeNull()
      expect(host.querySelector('[data-vamis-app] [role="alert"]')?.textContent || '').toContain('403')
    }, { timeout: 5000 })
    await vi.waitFor(() => expect(navButton(host, '/access-lab')).toBeNull(), { timeout: 5000 })
    expect(window.location.pathname).toBe('/access-lab')
    expect(host.querySelector('[data-vamis-app]')).toBe(shellBefore)
    expect(sessionStorage.getItem(SESSION_KEY)).toContain('tok-access-pro-1')

    const stateAfterDeny = { ...getCacheScopeState(cacheScope) }
    expect(stateAfterDeny.permissionRevision).toBe('2')
    expect(stateAfterDeny.userId).toBe('u-001')
    expect(stateAfterDeny.epoch).toBeGreaterThan(epochBefore)

    accessRef.current!.setSubject({ userId: 'u-001', roles: ['admin'], codes: ['demo:page:view'], permissionRevision: 3 })
    await vi.waitFor(() => expect(navButton(host, '/access-lab')).toBeTruthy(), { timeout: 8000 })
    await vi.waitFor(() => {
      expect(host.querySelector('.pro-page-access-lab')).toBeTruthy()
      expect(host.querySelector('.pro-access-declarative-lab')).toBeTruthy()
    }, { timeout: 8000 })
    expect(getCacheScopeState(cacheScope).permissionRevision).toBe('3')
    expect(getCacheScopeState(cacheScope).epoch).toBeGreaterThan(stateAfterDeny.epoch)
    expect(host.querySelector('[data-vamis-app]')).toBe(shellBefore)
    expect(window.location.pathname).toBe('/access-lab')
    expect(partitionCalls).toBeGreaterThan(partitionCallsBefore)
    expect(spyAddRoute.mock.calls.length).toBe(0)
  })

  it('frontend 四态 onDeny 与节点 disable/fallback/accessExpr 由 rules 一份规则驱动，切语言英文提示且无 key 残留', { timeout: 30000 }, async () => {
    const shell = buildStandaloneShell('admin')
    const menuHide = findRoute(shell.pages, '/menu-visibility')!
    menuHide.access = 'viewMenuVis'
    menuHide.onDeny = 'hide'
    const menuForbid = findRoute(shell.pages, '/access-lab')!
    menuForbid.access = 'viewAccessLab'
    menuForbid.onDeny = 'forbidden'
    const menuFallback = findRoute(shell.pages, '/orders')!
    menuFallback.access = 'viewOrders'
    menuFallback.onDeny = 'fallback'
    menuFallback.fallback = { type: 'page', body: [{ type: 'tpl', tpl: '订单降级占位内容-可恢复', className: 'orders-access-fallback' }] }

    shell.pages.push({
      label: '壳级按钮行级实验室',
      url: '/shell-btn-lab',
      visible: false,
      schema: {
        type: 'page',
        body: [
          { type: 'button', label: '壳级-权限码写按钮', className: 'shell-pro-btn-disable', actionType: 'ajax', api: `${TEST_PREFIX}/btn-write`, access: { codes: ['btn:write'] }, accessOnDeny: 'disable' },
          { type: 'button', label: '壳级-权限码降级按钮', className: 'shell-pro-btn-fallback', access: { codes: ['btn:view'] }, accessOnDeny: 'fallback' },
          {
            type: 'table',
            className: 'shell-pro-row-table',
            data: [
              { id: 'r1', ownerId: 'u-100', title: '行甲-100' },
              { id: 'r2', ownerId: 'u-200', title: '行乙-200' },
            ],
            columns: [
              { name: 'title', label: '行标题' },
              {
                type: 'operation',
                label: '操作',
                buttons: [
                  { type: 'button', label: '壳级-行编辑', className: 'shell-pro-row-edit', accessExpr: 'ownerId == accessSubject.userId', accessOnDeny: 'disable' },
                ],
              },
            ],
          },
        ],
      },
    } as RouteRec)

    shell.access = {
      accessMode: 'frontend',
      rules: {
        viewMenuVis: { codes: { any: ['menu:view'] } },
        viewAccessLab: { roles: { any: ['admin', 'security'] } } satisfies ProAccessRule,
        viewOrders: { codes: { all: ['order:view'] } },
      } as Record<string, ProAccessRule>,
      subject: { userId: 'u-100', roles: ['viewer'], codes: [], permissionRevision: 1 },
    }

    const locale = ref('zh-CN')
    responder = ({ path }) => {
      if (path === `${TEST_PREFIX}/btn-write`) return jsonResponse({ status: 0, data: { ok: true } })
      return undefined
    }

    const { host, accessRef } = await mountStandaloneProAdmin(shell, { path: '/access-lab', locale })

    await vi.waitFor(() => {
      expect(host.querySelector('[data-vamis-app] [role="alert"]')?.textContent || '').toContain('当前账号没有访问该内容的权限')
    }, { timeout: 8000 })
    expect(host.querySelector('.pro-page-access-lab')).toBeNull()
    expect(navButton(host, '/access-lab')).toBeTruthy()
    expect(navButton(host, '/menu-visibility')).toBeNull()
    expect(navButton(host, '/orders')).toBeTruthy()

    // 切语言：权限提示文案变英文，无 Pro.access. key 残留
    locale.value = 'en-US'
    await vi.waitFor(() => {
      expect(host.querySelector('[data-vamis-app] [role="alert"]')?.textContent || '').toContain('This account does not have permission to access this content')
    }, { timeout: 8000 })
    expect(host.textContent || '').not.toContain('Pro.access.')
    locale.value = 'zh-CN'
    await vi.waitFor(() => {
      expect(host.querySelector('[data-vamis-app] [role="alert"]')?.textContent || '').toContain('当前账号没有访问该内容的权限')
    }, { timeout: 8000 })

    // hide 菜单项直达 URL 同样被守卫为壳内 403，URL 不变
    await navigateStandalone('/menu-visibility')
    expect(window.location.pathname).toBe('/menu-visibility')
    expect(host.querySelector('[data-vamis-app] [role="alert"]')).toBeTruthy()

    // fallback 菜单项可见，进入显示自定义降级 Schema
    await navigateStandalone('/orders')
    await vi.waitFor(() => expect(host.querySelector('.orders-access-fallback')?.textContent || '').toContain('订单降级占位内容-可恢复'), { timeout: 8000 })

    // 按钮 disable / fallback 与行级 accessExpr 初始态
    await navigateStandalone('/shell-btn-lab')
    await vi.waitFor(() => expect(btnByText(host, '壳级-权限码写按钮')).toBeTruthy(), { timeout: 8000 })
    const writeBtn = () => btnByText(host, '壳级-权限码写按钮')!
    expect(writeBtn().disabled).toBe(true)
    writeBtn().click()
    await flushUi(3)
    expect(requestLog.filter((r) => r.path === `${TEST_PREFIX}/btn-write`).length).toBe(0)
    expect(btnByText(host, '壳级-权限码降级按钮')).toBeUndefined()
    expect(host.textContent || '').toContain('当前账号没有访问该内容的权限')

    const rowEditIn = (rowText: string) => [...rowEl(host, rowText)!.querySelectorAll<HTMLButtonElement>('button')]
      .find((b) => (b.textContent || '').trim() === '壳级-行编辑')!
    const rowEdits = () => [rowEditIn('行甲-100'), rowEditIn('行乙-200')]
    expect(rowEdits()[0].disabled).toBe(false)
    expect(rowEdits()[1].disabled).toBe(true)

    // 一份主体变更同时驱动：hide 菜单出现、forbidden 页放行、fallback 菜单恢复原页、按钮 disable/fallback 与行级 accessExpr 对调
    accessRef.current!.setSubject({
      userId: 'u-200',
      roles: ['security'],
      codes: ['menu:view', 'order:view', 'btn:write', 'btn:view'],
      permissionRevision: 2,
    })
    await vi.waitFor(() => expect(navButton(host, '/menu-visibility')).toBeTruthy(), { timeout: 8000 })
    await vi.waitFor(() => {
      expect(writeBtn().disabled).toBe(false)
      expect(btnByText(host, '壳级-权限码降级按钮')).toBeTruthy()
      expect(rowEdits()[0].disabled).toBe(true)
      expect(rowEdits()[1].disabled).toBe(false)
    }, { timeout: 8000 })
    writeBtn().click()
    await vi.waitFor(() => expect(requestLog.filter((r) => r.path === `${TEST_PREFIX}/btn-write`).length).toBe(1), { timeout: 5000 })

    navButton(host, '/access-lab')!.click()
    await vi.waitFor(() => expect(host.querySelector('.pro-page-access-lab')).toBeTruthy(), { timeout: 8000 })
    await navigateStandalone('/orders')
    await vi.waitFor(() => expect(host.querySelector('.pro-demo-page-orders')).toBeTruthy(), { timeout: 8000 })
    expect(host.querySelector('.orders-access-fallback')).toBeNull()
    expect(sessionStorage.getItem(SESSION_KEY)).toContain('tok-access-pro-1')
  })

  it('addRoute 0 调用与 401/403 分离：401 清会话跳登录，权限 403 保留登录态留在壳内', { timeout: 30000 }, async () => {
    const spyAddRoute = vi.spyOn(singletonRouter, 'addRoute')

    // 403：权限 forbidden 保持登录态留在壳内
    const shell403 = buildStandaloneShell('admin')
    const menuVis = findRoute(shell403.pages, '/menu-visibility')!
    menuVis.access = { codes: ['forbid:view'] }
    menuVis.onDeny = 'forbidden'
    const m403 = await mountStandaloneProAdmin({ ...shell403, access: { accessMode: 'frontend', subject: { userId: 'u1', roles: [], codes: [], permissionRevision: 1 } } }, { path: '/access-lab' })
    await vi.waitFor(() => expect(navButton(m403.host, '/menu-visibility')).toBeTruthy(), { timeout: 8000 })
    navButton(m403.host, '/menu-visibility')!.click()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/menu-visibility'), { timeout: 8000 })
    await vi.waitFor(() => {
      expect(m403.host.querySelector('[data-vamis-app] [role="alert"]')?.textContent || '').toContain('403')
    }, { timeout: 8000 })
    expect(m403.host.querySelector('.pro-page-access-lab')).toBeNull()
    expect(m403.host.querySelector('.vamis-app__aside')).toBeTruthy()
    expect(sessionStorage.getItem(SESSION_KEY)).toContain('tok-access-pro-1')
    expect(window.location.pathname).not.toBe('/login')
    await unmountAll()

    // 401：API 返回真实 mock 401，经 pro-admin 原生 session fetcher 清会话跳登录
    sessionStorage.clear()
    const shell401 = buildStandaloneShell('admin')
    const lab401 = findRoute(shell401.pages, '/access-lab')!
    const schema401 = lab401.schema as RouteRec
    schema401.body = [
      { type: 'button', label: '壳内触发401请求', className: 'shell-pro-401-btn', actionType: 'ajax', api: '/api/pro-mock/benchmark/expired-probe?mockScenario=unauthorized401' },
      ...(schema401.body as unknown[]),
    ]
    const m401 = await mountStandaloneProAdmin({ ...shell401, access: { accessMode: 'frontend', subject: { userId: 'u1', roles: [], codes: ['demo:page:view'], permissionRevision: 1 } } }, { path: '/access-lab' })
    await vi.waitFor(() => expect(btnByText(m401.host, '壳内触发401请求')).toBeTruthy(), { timeout: 8000 })
    expect(sessionStorage.getItem(SESSION_KEY)).toContain('tok-access-pro-1')
    btnByText(m401.host, '壳内触发401请求')!.click()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/login'), { timeout: 8000 })
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
    expect(m401.host.textContent || '').not.toContain('Pro.access.')
    expect(spyAddRoute.mock.calls.length).toBe(0)
  })

  it('三种 accessMode（frontend / backend / mixed）在演示站 pages 与 schemaUrl 下发下符合规则与冲突契约', { timeout: 30000 }, async () => {
    const spyAddRoute = vi.spyOn(singletonRouter, 'addRoute')

    // frontend：evaluateAccess 纯函数与壳内一致
    expect(evaluateAccess({ codes: { all: ['demo:page:view'] } }, { userId: 'u1', roles: [], codes: ['demo:page:view'] })).toBe(true)
    expect(evaluateAccess({ roles: { any: ['admin', 'security'] } }, { userId: 'u1', roles: ['viewer'], codes: [] })).toBe(false)

    // backend：菜单完全来自 /api/pro-mock/bootstrap 下发 pages，本地多余业务菜单不混入，未下发 URL 直达壳内 403
    const shellForBackend = buildStandaloneShell('admin')
    shellForBackend.pages.push({
      label: '本地多余业务菜单-PRO测试',
      url: '/local-only-menu-pro-test',
      schema: { type: 'page', body: '本地多余正文-PRO测试' },
    } as RouteRec)
    const mBackend = await mountStandaloneProAdmin({
      ...shellForBackend,
      pages: shellForBackend.pages,
      schemaUrl: '/api/pro-mock/bootstrap?role=viewer&loginLayout=split',
      access: { accessMode: 'backend' },
    }, { path: '/access-lab' })
    await vi.waitFor(() => expect(mBackend.host.querySelector('.pro-page-access-lab')).toBeTruthy(), { timeout: 10000 })
    expect(navButton(mBackend.host, '/local-only-menu-pro-test')).toBeNull()
    expect(mBackend.host.textContent || '').not.toContain('本地多余正文-PRO测试')
    expect(mBackend.host.textContent || '').not.toContain('本地多余业务菜单-PRO测试')

    await navigateStandalone('/unlisted-not-issued-pro-url')
    await vi.waitFor(() => {
      expect(mBackend.host.querySelector('[data-vamis-app] [role="alert"]')?.textContent || '').toContain('403')
    }, { timeout: 8000 })
    expect(window.location.pathname).toBe('/unlisted-not-issued-pro-url')
    expect(mBackend.host.querySelector('.vamis-app__aside')).toBeTruthy()
    expect(sessionStorage.getItem(SESSION_KEY)).toContain('tok-access-pro-1')
    await unmountAll()

    // mixed：需同时满足前端 access 规则与后端下发菜单包含；本地独有 URL 直达拒绝（顶层 URL 键匹配 + 真实演示页 schema）
    const demoAccessPage = JSON.parse(JSON.stringify(findRoute(shellForBackend.pages, '/access-lab')!.schema))
    const demoMenuVisPage = JSON.parse(JSON.stringify(findRoute(shellForBackend.pages, '/menu-visibility')!.schema))
    responder = ({ path }) => {
      if (path === `${TEST_PREFIX}/mixed-shell`) {
        return jsonResponse({
          status: 0,
          data: {
            pages: [
              { label: '双端共享开放页', url: '/mix-shared-open', schema: { type: 'page', body: '双端共享开放正文-MIXOK' } },
              { label: '双端权限实验室', url: '/mix-access-lab', schema: demoAccessPage },
              { label: '后端有但前端规则拒绝', url: '/mix-forbid-by-front', schema: { type: 'page', body: '后端下发不应直接泄露正文' } },
              loginPageForMix(),
            ],
          },
        })
      }
      return undefined
    }
    const localPagesForMix = [
      { label: '双端共享开放页', url: '/mix-shared-open', schema: { type: 'page', body: '双端共享开放正文-MIXOK' } },
      { label: '双端权限实验室', url: '/mix-access-lab', access: { codes: ['mix:view'] }, onDeny: 'forbidden', schema: demoAccessPage },
      { label: '前端有规则但后端未下发', url: '/mix-front-only', access: { codes: ['mix:view'] }, onDeny: 'forbidden', schema: demoMenuVisPage },
      { label: '后端有但前端规则拒绝', url: '/mix-forbid-by-front', access: { codes: ['mix:other'] }, onDeny: 'forbidden', schema: { type: 'page', body: '前端不应显示' } },
      { label: '本地公开对照页', url: '/mix-open-page', schema: demoMenuVisPage },
      loginPageForMix(),
    ]
    const mMixed = await mountStandaloneProAdmin({
      type: 'pro-admin',
      brandName: 'mixed 模式演示壳',
      storageKey: SESSION_KEY,
      loginRoutes: ['/login'],
      schemaUrl: `${TEST_PREFIX}/mixed-shell`,
      pages: localPagesForMix,
      access: {
        accessMode: 'mixed',
        subject: { userId: 'u1', roles: [], codes: [], permissionRevision: 1 },
      },
    }, { path: '/mix-shared-open' })
    await vi.waitFor(() => expect(mMixed.host.textContent || '').toContain('双端共享开放正文-MIXOK'), { timeout: 8000 })
    // 后端未下发 /mix-front-only：菜单不展示且直达拒绝
    expect(navButton(mMixed.host, '/mix-front-only')).toBeNull()
    await navigateStandalone('/mix-front-only')
    expect(mMixed.host.textContent || '').not.toContain('菜单显隐四态对照矩阵')
    expect(mMixed.host.querySelector('[data-vamis-app] [role="alert"]')).toBeTruthy()

    // 前端规则拒绝（缺 mix:other）但后端下发包含：菜单可见（forbidden），点击进入壳内 403
    expect(navButton(mMixed.host, '/mix-forbid-by-front')).toBeTruthy()
    navButton(mMixed.host, '/mix-forbid-by-front')!.click()
    await vi.waitFor(() => expect(window.location.pathname).toBe('/mix-forbid-by-front'), { timeout: 8000 })
    await vi.waitFor(() => {
      expect(mMixed.host.querySelector('[data-vamis-app] [role="alert"]')?.textContent || '').toContain('403')
    }, { timeout: 8000 })
    expect(mMixed.host.textContent || '').not.toContain('后端下发不应直接泄露正文')

    // 双端共有且前端规则要求 mix:view：初始 codes 为空直达 /mix-access-lab 也拒绝；补 mix:view 后恢复
    await navigateStandalone('/mix-access-lab')
    await vi.waitFor(() => {
      expect(mMixed.host.querySelector('[data-vamis-app] [role="alert"]')?.textContent || '').toContain('403')
    }, { timeout: 8000 })
    mMixed.accessRef.current!.setSubject({ userId: 'u1', roles: [], codes: ['mix:view'], permissionRevision: 2 })
    await vi.waitFor(() => expect(mMixed.host.querySelector('.pro-access-declarative-lab')).toBeTruthy(), { timeout: 8000 })
    expect(mMixed.host.querySelector('[data-vamis-app]')).toBeTruthy()
    expect(sessionStorage.getItem(SESSION_KEY)).toContain('tok-access-pro-1')

    // 纯函数：mixed 同 URL access 冲突抛 ProCompileError
    expect(() =>
      mergeMixedAdminPages(
        [{ label: 'A', url: '/dup-mix', access: { codes: ['front:code'] } }],
        [{ label: 'A', url: '/dup-mix', access: { codes: ['back:code'] } }],
      ),
    ).toThrow(ProCompileError)
    expect(spyAddRoute.mock.calls.length).toBe(0)
  })

  it('/access-lab 集成：声明版按钮组与原手写模拟器共享数据域结果一致、自检卡保留旧文案、英文词包无 key 残留', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/access-lab')
    const lab = await vi.waitFor(() => {
      const el = host.querySelector<HTMLElement>('.pro-access-declarative-lab')
      expect(el && rowEl(el, 'SIM-P1')).toBeTruthy()
      return el!
    }, { timeout: 10000 })

    expect(lab.textContent || '').toContain('ProAccess 声明式权限对照（共享模拟器数据域）')
    expect(lab.textContent || '').not.toContain('ProDemo.')
    expect(host.textContent || '').not.toContain('ProDemo.accessPro.')

    const selfCheck = host.querySelector('.pro-benchmark-self-check')!
    expect(selfCheck).toBeTruthy()
    expect(selfCheck.textContent || '').toContain('身份模拟器不包 Form')
    expect(selfCheck.textContent || '').toContain('ProAccess 声明式对照')

    const proVisibleBtn = () => btnByText(lab, '声明版-仅 admin 可见')
    const proRoleDisable = () => btnByText(lab, '声明版-角色禁用')!
    const proCodeEdit = () => btnByText(lab, '声明版-权限码编辑')!
    const proCodeHide = () => btnByText(lab, '声明版-权限码隐藏按钮')
    const proMineRowBtn = () => [...rowEl(lab, 'SIM-P1')!.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').trim() === '声明版-编辑行')!
    const proOtherRowBtn = () => [...rowEl(lab, 'SIM-P2')!.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').trim() === '声明版-编辑行')!
    const nativeMineBtn = () => btnByText(rowEl(host.querySelector('.acl-row-table')!, 'DOC-MINE')!, '编辑单据')!
    const nativeOtherBtn = () => btnByText(rowEl(host.querySelector('.acl-row-table')!, 'DOC-OTHER')!, '编辑单据')!

    // 初始一致
    expect(proVisibleBtn()).toBeTruthy()
    expect(proRoleDisable().disabled).toBe(false)
    expect(proCodeEdit().disabled).toBe(false)
    expect(proCodeHide()).toBeTruthy()
    expect(proMineRowBtn().disabled).toBe(false)
    expect(proOtherRowBtn().disabled).toBe(true)

    // 切 userId：两组行按钮同步对调
    await setNamedInput(host, 'simUserId', 'u-999')
    await vi.waitFor(() => {
      expect(proMineRowBtn().disabled).toBe(true)
      expect(proOtherRowBtn().disabled).toBe(false)
      expect(nativeMineBtn().disabled).toBe(true)
      expect(nativeOtherBtn().disabled).toBe(false)
    }, { timeout: 8000 })

    // 切角色：两组显隐与禁用一致
    await chooseSelectField(host, 'simRole', 'viewer（访客）')
    await vi.waitFor(() => {
      expect(proVisibleBtn()).toBeUndefined()
      expect(btnByText(host, '仅 admin 可见按钮')).toBeUndefined()
      expect(proRoleDisable().disabled).toBe(true)
      expect(btnByText(host, '角色控制禁用按钮')!.disabled).toBe(true)
    }, { timeout: 8000 })

    // 切权限码：两组禁用一致，声明版 hide 按钮同步隐藏
    await chooseSelectField(host, 'simCodeOrderEdit', '无权限码（no）')
    await vi.waitFor(() => {
      expect(proCodeEdit().disabled).toBe(true)
      expect(btnByText(host, '权限码控制编辑按钮')!.disabled).toBe(true)
      expect(proCodeHide()).toBeUndefined()
    }, { timeout: 8000 })

    // 英文模式词包渲染
    await unmountAll()
    seedSession('admin')
    const enMount = await mountShellAt('/pro/demo/access-lab?locale=en-US')
    const enLab = await vi.waitFor(() => {
      const el = enMount.host.querySelector<HTMLElement>('.pro-access-declarative-lab')
      expect(el && rowEl(el, 'SIM-P1')).toBeTruthy()
      return el!
    }, { timeout: 10000 })
    expect(enLab.textContent || '').toContain('Declarative ProAccess Comparison')
    expect(enLab.textContent || '').not.toContain('ProDemo.')
  })

  it('/menu-visibility 集成：projectAdminMenuTree 投影摘要渲染、A/B 切换子级显隐、隐藏子 URL 直达可访问与 flatMenu 纯函数校验', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/menu-visibility')
    const lab = await vi.waitFor(() => {
      const el = host.querySelector<HTMLElement>('.pro-menu-projection-lab')
      expect(el && el.querySelector('.menu-pro-projected-table-a')).toBeTruthy()
      return el!
    }, { timeout: 10000 })

    expect(lab.textContent || '').toContain('ProAccess 菜单树声明式投影对照')
    expect(lab.textContent || '').not.toContain('ProDemo.')
    expect(host.querySelector('.pro-benchmark-self-check')?.textContent || '').toContain('A 正常可见可访问')

    // 状态 A：flatMenu 目录被移除、子项提升为一级；hideChildrenInMenu 子级标隐藏
    const tableA = lab.querySelector<HTMLElement>('.menu-pro-projected-table-a')!
    expect(tableA.textContent || '').not.toContain('扁平化示例目录')
    const promotedRow = rowEl(tableA, '扁平提升子项甲')!
    expect(promotedRow.textContent || '').toContain('一级')
    expect(rowEl(tableA, '扁平提升子项乙')?.textContent || '').toContain('面包屑隐藏标记保留')
    const hiddenChildRow = rowEl(tableA, '子级隐藏演示目录 / 目录子项-隐藏路由甲')!
    expect(hiddenChildRow.textContent || '').toContain('菜单隐藏（visible:false）')
    expect(lab.querySelector('.menu-pro-projection-state-b')).toBeNull()
    expect(lab.querySelector('.menu-pro-json-summary-a')?.textContent || '').toContain('"visible":false')

    // 纯函数 flatMenu 校验：扁平目录被移除，子项提升到父级原位置，原输入不被修改
    const sourcePages = [
      { label: '目录外页', url: '/outside' },
      { label: '扁平目录', flatMenu: true, children: [{ label: '子甲', url: '/c-a' }, { label: '子乙', url: '/c-b' }] },
      { label: '普通目录', children: [{ label: '子丙', url: '/c-c' }] },
    ]
    const projectedPure = projectAdminMenuTree(sourcePages)
    expect(projectedPure.map((n) => n.label)).toEqual(['目录外页', '子甲', '子乙', '普通目录'])
    expect(sourcePages[1]).toMatchObject({ label: '扁平目录', flatMenu: true })
    expect(JSON.stringify(projectedPure)).not.toContain('扁平目录')

    // 点击切换 A/B：子级菜单由隐藏变可见
    await clickExactButton(lab, '声明投影-显示子级（状态B）')
    await vi.waitFor(() => {
      expect(lab.querySelector('.menu-pro-projection-state-a')).toBeNull()
      expect(lab.querySelector('.menu-pro-projected-table-b')).toBeTruthy()
    }, { timeout: 8000 })
    const tableB = lab.querySelector<HTMLElement>('.menu-pro-projected-table-b')!
    expect(rowEl(tableB, '子级隐藏演示目录 / 目录子项-隐藏路由甲')?.textContent || '').toContain('菜单可见')
    expect(rowEl(tableB, '子级隐藏演示目录 / 目录子项-隐藏路由甲')?.textContent || '').not.toContain('菜单隐藏（visible:false）')

    // 直达被 hideChildrenInMenu 隐藏的子路由 URL（真实演示路由 /menu-vis-hidden）→ 页面可访问非 404
    await clickExactButton(lab, '声明投影-直达隐藏子路由 URL')
    await vi.waitFor(() => expect(window.location.pathname).toBe('/pro/demo/menu-vis-hidden'), { timeout: 10000 })
    await vi.waitFor(() => expect(document.querySelector('.menu-vis-hidden-body')?.textContent || '').toContain('隐藏'), { timeout: 10000 })
    expect(host.querySelector('.menu-vis-hidden-body')?.textContent || '').not.toContain('404')
    expect(navButton(host, '/menu-vis-hidden')).toBeNull()
  })

  it('/system/role-menu 集成：声明版权限码按钮随模拟 codes 显隐禁用，原角色菜单勾选保存预览流程不变', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/system/role-menu')
    const lab = await vi.waitFor(() => {
      const el = host.querySelector<HTMLElement>('.pro-role-menu-declarative-lab')
      expect(el && btnByText(el, '声明版-新增')).toBeTruthy()
      return el!
    }, { timeout: 10000 })
    await vi.waitFor(() => {
      const box = host.querySelector('.role-menu-input-tree')!
      expect(box.querySelectorAll('[role="checkbox"]').length).toBeGreaterThan(3)
    }, { timeout: 10000 })

    expect(lab.textContent || '').toContain('ProAccess 权限码 → 按钮声明投影对照')
    expect(lab.textContent || '').not.toContain('ProDemo.')
    expect(host.querySelector('.pro-benchmark-self-check')?.textContent || '').toContain('角色选择驱动 Form initApi')

    // 初始 codes = add + edit：新增/编辑可用，删除按 hide 隐藏
    expect(btnByText(lab, '声明版-新增')!.disabled).toBe(false)
    expect(btnByText(lab, '声明版-编辑')!.disabled).toBe(false)
    expect(btnByText(lab, '声明版-删除')).toBeUndefined()
    expect(lab.querySelector('.role-menu-pro-codes-text')?.textContent || '').not.toContain('system:user:remove')

    // 切全量 codes：删除按钮出现且可用
    await clickExactButton(lab, '声明版切换全量 codes')
    await vi.waitFor(() => {
      expect(btnByText(lab, '声明版-删除')).toBeTruthy()
      expect(btnByText(lab, '声明版-删除')!.disabled).toBe(false)
    }, { timeout: 8000 })
    expect(lab.querySelector('.role-menu-pro-codes-text')?.textContent || '').toContain('system:user:remove')

    // 切空 codes：新增/编辑禁用，删除隐藏
    await clickExactButton(lab, '声明版切换空 codes')
    await vi.waitFor(() => {
      expect(btnByText(lab, '声明版-新增')!.disabled).toBe(true)
      expect(btnByText(lab, '声明版-编辑')!.disabled).toBe(true)
      expect(btnByText(lab, '声明版-删除')).toBeUndefined()
    }, { timeout: 8000 })

    // 角色菜单勾选保存后通过壳动作 proReloadMenus 真实驱动左侧导航（权限树与左侧同源）
    await vi.waitFor(() => expect(host.querySelector('.role-menu-preview-summary')?.textContent || '').toContain('通用增删改查'), { timeout: 10000 })
    expect(host.querySelector('.vamis-app__aside [data-app-path="/form-basic"]')).toBeTruthy()
    const treeBox = host.querySelector('.role-menu-input-tree')!
    const basicLabel = [...treeBox.querySelectorAll<HTMLElement>('.vamis-tree__label')]
      .find((el) => el.querySelector('.vamis-tree__text')?.textContent?.trim() === '基础表单')!
    expect(basicLabel).toBeTruthy()
    basicLabel.querySelector<HTMLElement>('.vamis-tree__check')!.click()
    await flushUi(4)
    await clickExactButton(host.querySelector('.role-menu-form')!, '保存角色菜单权限')
    await vi.waitFor(() => {
      const payload = handleProMock({ method: 'GET', pathname: `${BASE}/requests`, query: { onlyWrite: '1' }, body: {} }) as { data?: { items?: Array<Record<string, any>> } }
      const posts = (payload.data?.items || []).filter((p) => String(p.path).includes('/roles/admin/menus'))
      expect(posts.length).toBe(1)
      expect(Array.isArray(posts[0]!.body.menuIds)).toBe(true)
      expect(posts[0]!.body.menuIds).not.toContain('menu:/form-basic')
    }, { timeout: 10000, interval: 60 })
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__aside [data-app-path="/form-basic"]')).toBeNull(), { timeout: 10000 })
    await vi.waitFor(() => expect(host.querySelector('.role-menu-preview-summary')?.textContent || '').not.toContain('基础表单'), { timeout: 10000 })
  })
})

