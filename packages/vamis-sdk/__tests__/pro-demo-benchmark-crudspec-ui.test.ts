// @vitest-environment happy-dom
// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from 'pinia'
import {
  createProtocolFetcher,
  registerLocalePack,
  resolveRenderer,
} from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import { compileResourceCrud, proLocalePack, type ProCrudSpec } from '@maxid-open/vamis-pro'
import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'
import { embed } from '../src/embed'
import AppShell from '../../../playground/src/App.vue'
import { router as singletonRouter } from '../../../playground/src/router'
import { installMockFetch } from '../../../playground/src/mock/install'
import { handleProMock, resetProMock } from '../../../playground/src/pro/server/handler'
import { buildProDemoShellSchema } from '../../../playground/src/pro/server/bootstrap-schema'
import { proDemoLocaleZhCN } from '../../../playground/src/pro/locales/zh-CN'
import { proDemoLocaleEnUS } from '../../../playground/src/pro/locales/en-US'
import {
  buildCrudDeclarativePage,
  buildCrudSpecDeclarativeConfig,
  buildDictCrudSpecConfig,
  buildTreeTableDeclarativePage,
} from '../../../playground/src/examples/pro/benchmark-declarative-pages'

registerLocalePack(proLocalePack)
registerLocalePack({ 'zh-CN': proDemoLocaleZhCN, 'en-US': proDemoLocaleEnUS })

type Rec = Record<string, unknown>
type Entry = 'sdk' | 'vue'
type Router = typeof singletonRouter

function findRepoRoot(): string {
  const fs = process.getBuiltinModule('node:fs')
  const path = process.getBuiltinModule('node:path')
  let cur = process.cwd()
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(cur, 'scripts/pro-benchmark-loc.mjs'))) return cur
    const parent = path.dirname(cur)
    if (parent === cur) break
    cur = parent
  }
  return path.resolve(process.cwd(), '../..')
}
const ITEMS_URL = '/api/pro-mock/benchmark/items'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const cleanups: Array<() => void> = []

interface StandaloneRow {
  id: number
  title: string
  status: string
  version: number
}

interface TransportCtx {
  method: string
  path: string
  query: URLSearchParams
  body: Rec
}

function allTypes(node: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(node)) {
    for (const n of node) allTypes(n, out)
  } else if (node && typeof node === 'object') {
    const rec = node as Rec
    if (typeof rec.type === 'string') out.add(rec.type)
    for (const v of Object.values(rec)) allTypes(v, out)
  }
  return out
}

function jsonReply(body: unknown, httpStatus = 200): Response {
  return new Response(JSON.stringify(body), {
    status: httpStatus,
    headers: { 'content-type': 'application/json' },
  })
}

function makeTransport(handler: (ctx: TransportCtx) => Promise<Response>) {
  return vi.fn(async (url: string, init: RequestInit = {}) => {
    const u = new URL(String(url), 'http://vamis.local')
    let body: Rec = {}
    if (typeof init.body === 'string' && init.body) {
      try { body = JSON.parse(init.body) as Rec } catch { body = {} }
    }
    return handler({
      method: String(init.method || 'GET').toUpperCase(),
      path: u.pathname,
      query: u.searchParams,
      body,
    })
  })
}

function mountDual(entry: Entry, schema: unknown, opts: {
  data?: Rec
  locale?: string
  transport?: ReturnType<typeof makeTransport>
  listPaths?: string[]
  notify?: ReturnType<typeof vi.fn>
} = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const notify = opts.notify || vi.fn()
  const locale = opts.locale || 'zh-CN'
  const transport = opts.transport
  const fetcher = transport
    ? createProtocolFetcher({
        defaultService: {
          format: 'vamis',
          isList: (api) => {
            const p = String(api.url || '').split('?')[0]
            return (opts.listPaths || [SA_LIST]).includes(p)
          },
        },
        timeoutMs: 3000,
        transport: transport as never,
      })
    : (async () => ({ status: 0, data: {} }))
  const env: Rec = { fetcher, notify, locale, parseLocation: false }
  let setLocale: (next: string) => void
  let unmountFn: () => void

  if (entry === 'vue') {
    const state = reactive({ locale, data: { ...(opts.data || {}) } })
    const app: App = createApp(defineComponent({
      setup() {
        return () => h(VamisRoot, {
          schema: schema as never,
          data: state.data,
          locale: state.locale,
          env: { ...env, locale: state.locale },
        })
      },
    }))
    app.use(createPinia())
    app.mount(host)
    let done = false
    unmountFn = () => { if (done) return; done = true; app.unmount(); host.remove() }
    setLocale = (next) => { state.locale = next }
  } else {
    const instance = embed(
      host,
      schema as never,
      { data: { ...(opts.data || {}) }, locale },
      { ...env, locale } as never,
    )
    let done = false
    unmountFn = () => { if (done) return; done = true; instance.unmount(); host.remove() }
    setLocale = (next) => instance.updateProps({ locale: next })
  }
  cleanups.push(unmountFn)
  return { host, notify, setLocale, unmount: unmountFn }
}

function topOverlay(): HTMLElement | undefined {
  const nodes = document.querySelectorAll<HTMLElement>('[data-vamis-overlay="dialog"], [data-vamis-overlay="drawer"]')
  return nodes.length ? nodes[nodes.length - 1] : undefined
}

function topDialog(): HTMLElement | undefined {
  const nodes = document.querySelectorAll<HTMLElement>('[data-vamis-overlay="dialog"]')
  return nodes.length ? nodes[nodes.length - 1] : undefined
}

function overlayBtn(label: string): HTMLButtonElement | undefined {
  const root = topOverlay()
  if (!root) return undefined
  return [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === label)
}

function hostBtn(host: ParentNode, label: string): HTMLButtonElement | undefined {
  return [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === label)
}

function overlayInput(name: string): HTMLInputElement | undefined {
  return topOverlay()?.querySelector<HTMLInputElement>(`input[name="${name}"]`) ?? undefined
}

async function typeInto(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
}

function rowEl(host: ParentNode, text: string): HTMLElement | undefined {
  return [...host.querySelectorAll<HTMLElement>('tbody tr')].find((tr) => tr.textContent?.includes(text))
}

function rowBtn(host: ParentNode, rowText: string, label: string): HTMLButtonElement | undefined {
  const tr = rowEl(host, rowText)
  return tr ? [...tr.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === label) : undefined
}

async function settle(ms = 30) {
  for (let i = 0; i < 3; i++) await nextTick()
  await sleep(ms)
  await nextTick()
}

async function selectDropdownOption(scope: ParentNode, optionLabel: string, selectIndex = 0) {
  const selects = scope.querySelectorAll<HTMLElement>('.vamis-select')
  const select = selects[selectIndex]
  expect(select, 'select root').toBeTruthy()
  select!.querySelector<HTMLElement>('.vamis-select__input')!.click()
  await vi.waitFor(() => {
    const items = [...document.querySelectorAll<HTMLElement>('[role="option"].vamis-select__item')]
    expect(items.some((el) => el.textContent?.trim() === optionLabel)).toBe(true)
  })
  const item = [...document.querySelectorAll<HTMLElement>('[role="option"].vamis-select__item')]
    .find((el) => el.textContent?.trim() === optionLabel)!
  item.click()
  await settle(25)
}

function requestsTo(transport: ReturnType<typeof makeTransport>, path: string, method?: string) {
  return transport.mock.calls
    .filter(([rawUrl, init]) => {
      const u = new URL(String(rawUrl), 'http://vamis.local')
      if (u.pathname !== path) return false
      return method ? String((init as RequestInit | undefined)?.method || 'GET').toUpperCase() === method : true
    })
    .map(([rawUrl, init]) => ({
      url: String(rawUrl),
      query: new URL(String(rawUrl), 'http://vamis.local').searchParams,
      body: (() => {
        try { return JSON.parse(String((init as RequestInit | undefined)?.body || '{}')) as Rec } catch { return {} as Rec }
      })(),
    }))
}

function writeCount(transport: ReturnType<typeof makeTransport>): number {
  return transport.mock.calls.filter(([, init]) => String((init as RequestInit | undefined)?.method || 'GET').toUpperCase() !== 'GET').length
}

const SA_LIST = '/api/pro-mock/crudspec-standalone/list'
const SA_CREATE = '/api/pro-mock/crudspec-standalone/create'
const SA_UPDATE = '/api/pro-mock/crudspec-standalone/update'

function makeStandaloneSpec(withRemove: boolean): ProCrudSpec {
  return {
    resource: 'StandaloneDevice',
    name: withRemove ? 'StandaloneCrudSpec' : 'StandaloneReadOnlyCrud',
    primaryField: 'id',
    versionField: 'version',
    syncLocation: false,
    persistColumnsKey: withRemove ? 'sa-crud-cols' : 'sa-crud-readonly-cols',
    view: { pageSize: 10, syncLocation: false },
    dicts: {
      saStatus: {
        options: [
          { label: '启用', value: 'enabled' },
          { label: '停用', value: 'disabled' },
        ],
      },
    },
    fields: [
      { name: 'title', label: '资产名称', type: 'input-text', required: true, filterable: false },
      { name: 'status', label: '状态', type: 'select', dict: 'saStatus', filterable: false },
    ],
    actions: {
      list: { url: SA_LIST, method: 'get' },
      create: { url: SA_CREATE, method: 'post' },
      update: { url: SA_UPDATE, method: 'post' },
      ...(withRemove ? { remove: { url: '/api/pro-mock/crudspec-standalone/remove', method: 'post' } } : {}),
    },
  }
}

function createStandaloneMock() {
  const items: StandaloneRow[] = [
    { id: 1, title: '独立设备甲', status: 'enabled', version: 1 },
    { id: 2, title: '独立设备乙', status: 'disabled', version: 3 },
  ]
  let seq = 100
  const transport = makeTransport(async (ctx) => {
    if (ctx.path === SA_LIST && ctx.method === 'GET') {
      return jsonReply({ status: 0, data: { items: structuredClone(items), total: items.length } })
    }
    if (ctx.path === SA_CREATE && ctx.method === 'POST') {
      const row: StandaloneRow = {
        id: ++seq,
        title: String(ctx.body.title || ''),
        status: String(ctx.body.status || 'enabled'),
        version: 1,
      }
      items.unshift(row)
      return jsonReply({ status: 0, msg: '创建成功', data: row })
    }
    if (ctx.path === SA_UPDATE && ctx.method === 'POST') {
      const row = items.find((r) => r.id === Number(ctx.body.id))
      if (!row) return jsonReply({ status: 4044, msg: '记录不存在' })
      if (Number(ctx.body.version) !== row.version) {
        return jsonReply({ status: 409, msg: '数据版本冲突，请刷新后重试' })
      }
      row.title = String(ctx.body.title ?? row.title)
      row.version += 1
      return jsonReply({ status: 0, msg: '保存成功', data: structuredClone(row) })
    }
    return jsonReply({ status: 0, data: {} })
  })
  return { items, transport }
}

/* ================================================================== */
/* A 组：必须先于任何 registerProRenderers() 调用执行                      */
/* ================================================================== */

describe('A 组：crudSpec 纯编译产物脱离 Pro 在 VamisRoot 与 vamis.embed 独立挂载', () => {
  it('compileResourceCrud 产物 JSON 往返后全树无 pro-* type 且全局未注册 pro-resource', () => {
    expect(resolveRenderer('pro-resource')).toBeNull()
    expect(resolveRenderer('pro-page')).toBeNull()
    const compiled = JSON.parse(JSON.stringify(compileResourceCrud(makeStandaloneSpec(true)))) as Rec
    expect(compiled.type).toBe('crud')
    expect(compiled.persistKey).toBe('sa-crud-cols')
    expect([...allTypes(compiled)].some((t) => t.startsWith('pro-'))).toBe(false)
    expect(resolveRenderer('pro-resource')).toBeNull()
  })

  it.each(['vue', 'sdk'] as const)('%s 入口独立跑通列表/取消 0 写/新建成功重拉/编辑回填与 409 冲突保留', { timeout: 30000 }, async (entry) => {
    expect(resolveRenderer('pro-resource')).toBeNull()
    const spec = makeStandaloneSpec(true)
    const compiled = JSON.parse(JSON.stringify(compileResourceCrud(spec))) as Rec
    const mock = createStandaloneMock()
    const m = mountDual(entry, compiled, { transport: mock.transport, listPaths: [SA_LIST] })
    try {
      await vi.waitFor(() => expect(rowEl(m.host, '独立设备甲')).toBeTruthy(), { timeout: 8000 })
      expect(m.host.textContent).toContain('启用')
      expect(m.host.querySelector('[data-slot="unknown-renderer"]')).toBeNull()

      hostBtn(m.host, '新建')!.click()
      await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy())
      await typeInto(overlayInput('title')!, '取消草稿不写')
      overlayBtn('取消')!.click()
      await vi.waitFor(() => expect(topOverlay()).toBeUndefined())
      expect(writeCount(mock.transport)).toBe(0)

      const getsBeforeCreate = requestsTo(mock.transport, SA_LIST, 'GET').length
      hostBtn(m.host, '新建')!.click()
      await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy())
      await typeInto(overlayInput('title')!, '独立新建成功行')
      overlayBtn('确认')!.click()
      await vi.waitFor(() => expect(topOverlay()).toBeUndefined(), { timeout: 8000 })
      await vi.waitFor(() => expect(rowEl(m.host, '独立新建成功行')).toBeTruthy(), { timeout: 8000 })
      expect(requestsTo(mock.transport, SA_CREATE, 'POST')).toHaveLength(1)
      expect(requestsTo(mock.transport, SA_LIST, 'GET').length).toBeGreaterThan(getsBeforeCreate)

      rowBtn(m.host, '独立设备甲', '编辑')!.click()
      await vi.waitFor(() => expect(overlayInput('title')?.value).toBe('独立设备甲'))
      mock.items.find((r) => r.id === 1)!.version = 9
      await typeInto(overlayInput('title')!, '冲突后本地保留标题')
      const writesBefore = writeCount(mock.transport)
      const errBefore = m.notify.mock.calls.filter((c) => c[0] === 'error').length
      overlayBtn('确认')!.click()
      await vi.waitFor(() => {
        expect(m.notify.mock.calls.filter((c) => c[0] === 'error').length).toBe(errBefore + 1)
      }, { timeout: 8000 })
      await sleep(80)
      expect(topOverlay()).toBeTruthy()
      expect(overlayInput('title')!.value).toBe('冲突后本地保留标题')
      expect(writeCount(mock.transport)).toBe(writesBefore + 1)
      expect(requestsTo(mock.transport, SA_UPDATE, 'POST')).toHaveLength(1)
      expect(String(m.notify.mock.calls.filter((c) => c[0] === 'error').at(-1)![1])).toContain('版本冲突')
    } finally {
      m.unmount()
    }
  })

  it.each(['vue', 'sdk'] as const)('%s 入口未声明 remove 的纯编译产物不出现删除按钮', { timeout: 20000 }, async (entry) => {
    const compiled = JSON.parse(JSON.stringify(compileResourceCrud(makeStandaloneSpec(false)))) as Rec
    expect(JSON.stringify(compiled)).not.toContain('Pro.resource.remove')
    const mock = createStandaloneMock()
    const m = mountDual(entry, compiled, { transport: mock.transport, listPaths: [SA_LIST] })
    try {
      await vi.waitFor(() => expect(rowEl(m.host, '独立设备甲')).toBeTruthy(), { timeout: 8000 })
      expect(hostBtn(m.host, '删除')).toBeUndefined()
      expect(hostBtn(m.host, '批量删除')).toBeUndefined()
      expect(rowBtn(m.host, '独立设备甲', '编辑')).toBeTruthy()
    } finally {
      m.unmount()
    }
  })
})

/* ================================================================== */
/* B 组：注册 Pro 渲染器后的演示站壳内交互与指标复测                      */
/* ================================================================== */

interface MountedShell { app: App; host: HTMLElement; router: Router }
const shells: MountedShell[] = []
const origWindowFetch = window.fetch
const apiCalls: Array<{ url: string; method: string }> = []

async function flushUi(rounds = 4) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 25))
  for (let i = 0; i < 3; i++) await nextTick()
}

async function mountShellAt(path: string) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const router: Router = singletonRouter
  await router.push(path)
  await router.isReady()
  const app = createApp({ render: () => h(AppShell) })
  app.use(createPinia())
  app.use(router)
  app.mount(host)
  shells.push({ app, host, router })
  await flushUi(4)
  return { host, app }
}

async function unmountShells() {
  while (shells.length) {
    const item = shells.pop()!
    item.app.unmount()
    item.host.remove()
  }
  await flushUi(2)
}

function pathnameOf(url: string): string {
  return new URL(url, window.location.origin).pathname
}

function callsForPath(path: string, method?: string) {
  return apiCalls.filter((c) => pathnameOf(c.url) === path && (!method || c.method === method))
}

function isItemWriteCall(c: { url: string; method: string }): boolean {
  const p = pathnameOf(c.url)
  return c.method !== 'GET' && (p === ITEMS_URL || p.startsWith(`${ITEMS_URL}/`))
}

async function setMockScenario(scenario: string) {
  const res = await window.fetch('/api/pro-mock/control/scenario', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenario }),
  })
  expect(res.status).toBe(200)
  await flushUi(2)
}

async function openRowDialog(host: ParentNode, rowText: string, btnLabel: string) {
  const btn = rowBtn(host, rowText, btnLabel)
  expect(btn, `row "${rowText}" button "${btnLabel}"`).toBeTruthy()
  btn!.click()
  await vi.waitFor(() => expect(topDialog()).toBeTruthy(), { timeout: 8000 })
  return topDialog()!
}

async function closeDialogBy(label: string) {
  overlayBtn(label)!.click()
  await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 8000 })
  await flushUi(2)
}

async function clickByText(root: ParentNode, selector: string, text: string) {
  const el = [...root.querySelectorAll<HTMLElement>(selector)].find((n) => n.textContent?.trim() === text)
  expect(el, `${selector} "${text}"`).toBeTruthy()
  el!.click()
  await flushUi(3)
}

function checkboxChecked(cb: HTMLElement): boolean {
  return cb.getAttribute('aria-checked') === 'true' || cb.getAttribute('data-state') === 'checked'
}

async function setRowChecked(host: ParentNode, rowText: string, want: boolean) {
  const tr = rowEl(host, rowText)
  expect(tr, `row ${rowText}`).toBeTruthy()
  const cb = tr!.querySelector<HTMLElement>('.vamis-crud-check [data-slot="checkbox"]')
  expect(cb, `checkbox in ${rowText}`).toBeTruthy()
  if (checkboxChecked(cb!) !== want) {
    cb!.click()
    await settle(30)
  }
  const after = rowEl(host, rowText)!.querySelector<HTMLElement>('.vamis-crud-check [data-slot="checkbox"]')!
  expect(checkboxChecked(after)).toBe(want)
}

describe('B 组：演示站声明内聚对照页壳内交互、字典四视图与行数指标复测', () => {
  beforeEach(() => {
    registerProRenderers()
    sessionStorage.clear()
    sessionStorage.setItem('vamis-pro-demo-session', JSON.stringify({ token: 'test-seed-token', role: 'admin', name: '系统管理员' }))
    localStorage.clear()
    resetProMock()
    apiCalls.length = 0
    window.history.replaceState({}, '', '/index.html')
    window.fetch = origWindowFetch
    installMockFetch()
    const mockedApiFetch = window.fetch
    window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      if (String(url).includes('/preview-frame.html')) {
        return new Response('<!doctype html>', { status: 200 })
      }
      apiCalls.push({ url: String(url), method: String(init?.method || 'GET').toUpperCase() })
      return mockedApiFetch(input, init)
    }) as typeof window.fetch
    globalThis.fetch = window.fetch
  })

  afterEach(async () => {
    await unmountShells()
    while (cleanups.length) cleanups.pop()?.()
    document.body.querySelectorAll('[data-vamis-overlay], [data-vamis-toast="host"]').forEach((el) => el.remove())
    await flushUi(2)
    window.fetch = origWindowFetch
    globalThis.fetch = origWindowFetch
    window.history.replaceState({}, '', '/')
    localStorage.clear()
    sessionStorage.clear()
    resetProMock()
    vi.restoreAllMocks()
  })

  it('词包 zh/en 键集严格相等，新菜单分组在 pages 末尾且叶子带 icon/词包 label，原基线节点不变', () => {
    expect(Object.keys(proDemoLocaleZhCN).sort()).toEqual(Object.keys(proDemoLocaleEnUS).sort())
    expect(proDemoLocaleZhCN['ProDemo.declDict.enabled']).toBe('启用')
    expect(proDemoLocaleEnUS['ProDemo.declDict.enabled']).toBe('Enabled')
    expect(proDemoLocaleZhCN['ProDemo.nav.declarativeScenes']).toBe('声明内聚对照')

    const shell = buildProDemoShellSchema({ role: 'admin' })
    expect(shell.pages.every((p) => Boolean(p.schema) || Array.isArray(p.children))).toBe(true)
    expect(JSON.parse(JSON.stringify(shell))).toEqual(shell)
    const lastGroup = shell.pages.at(-1)! as unknown as Rec
    expect(lastGroup.label).toBe('ProDemo.nav.declarativeScenes')
    expect(typeof lastGroup.icon).toBe('string')
    const children = lastGroup.children as Array<Rec>
    expect(children.map((c) => c.url)).toEqual([
      '/crud-declarative',
      '/dict-declarative',
      '/detail-declarative',
      '/tree-table-declarative',
    ])
    for (const c of children) {
      expect(typeof c.icon).toBe('string')
      expect(String(c.label)).toMatch(/^ProDemo\./)
      expect(c.schema).toBeTruthy()
    }
    const allUrls: string[] = []
    const walk = (arr: Array<Rec>) => {
      for (const n of arr) {
        if (typeof n.url === 'string') allUrls.push(n.url)
        if (Array.isArray(n.children)) walk(n.children as Array<Rec>)
      }
    }
    walk(shell.pages as unknown as Array<Rec>)
    for (const base of ['/crud-general', '/orders', '/dashboard', '/tree-master', '/detail-basic', '/system/dict']) {
      expect(allUrls).toContain(base)
    }
  })

  it('/crud-declarative 壳内真实渲染 crudSpec、自检卡标签、sensitive 不进筛选与 URL、title 筛选正常', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/crud-declarative')
    await vi.waitFor(() => expect(rowEl(host, 'AST-1001')).toBeTruthy(), { timeout: 12000 })
    expect(host.querySelector('.pro-page-crud-declarative')).toBeTruthy()
    expect(host.querySelector('[data-slot="unknown-renderer"]')).toBeNull()
    expect(rowEl(host, 'AST-1001')!.querySelector('.vamis-mapping')?.textContent?.trim()).toBe('启用')
    expect(host.querySelector('.decl-compare-banner')?.textContent).toContain('/crud-general')

    const selfCheck = host.querySelector('.pro-benchmark-self-check')!
    selfCheck.querySelector<HTMLElement>('.vamis-collapse__header')?.click()
    await flushUi(3)
    expect(selfCheck.textContent).toContain('pro-* 内聚')
    expect(selfCheck.textContent).not.toContain('ProDemo.decl')

    const filterEl = host.querySelector('.vamis-crud-filter')!
    expect(filterEl).toBeTruthy()
    expect(filterEl.querySelector('input[name="title"]')).toBeTruthy()
    expect(filterEl.querySelector('[name="secretNote"]')).toBeNull()
    expect(filterEl.querySelector('.vamis-select')).toBeTruthy()

    const titleFilter = filterEl.querySelector<HTMLInputElement>('input[name="title"]')!
    await typeInto(titleFilter, '边缘计算节点-01')
    hostBtn(filterEl, '查询')!.click()
    await vi.waitFor(() => {
      const gets = callsForPath(ITEMS_URL, 'GET')
      expect(gets.some((c) => new URL(c.url, window.location.origin).searchParams.get('title') === '边缘计算节点-01')).toBe(true)
    }, { timeout: 10000 })
    for (const call of callsForPath(ITEMS_URL, 'GET')) {
      expect(call.url).not.toContain('secretNote')
    }
    await vi.waitFor(() => expect(rowEl(host, 'AST-1001')).toBeTruthy())
    expect(rowEl(host, 'AST-1002')).toBeUndefined()
  })

  it('/crud-declarative WRITE-01 新建取消 0 写、连点两次单飞 1 POST、列表 URL 无表单字段污染', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/crud-declarative')
    await vi.waitFor(() => expect(rowEl(host, 'AST-1001')).toBeTruthy(), { timeout: 12000 })

    hostBtn(host, '新建')!.click()
    await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy())
    await typeInto(overlayInput('title')!, '壳内取消新建资产')
    overlayBtn('取消')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeUndefined())
    await settle(40)
    expect(callsForPath(ITEMS_URL, 'POST')).toHaveLength(0)

    const newTitle = '壳内单飞新建资产甲'
    hostBtn(host, '新建')!.click()
    await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy())
    await typeInto(overlayInput('title')!, newTitle)
    const getsBefore = callsForPath(ITEMS_URL, 'GET').length
    const confirmBtn = overlayBtn('确认')!
    confirmBtn.click()
    confirmBtn.click()

    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => expect(rowEl(host, newTitle)).toBeTruthy(), { timeout: 10000 })
    await settle(120)
    expect(callsForPath(ITEMS_URL, 'POST')).toHaveLength(1)
    const getsAfter = callsForPath(ITEMS_URL, 'GET')
    expect(getsAfter.length).toBeGreaterThan(getsBefore)
    for (const g of getsAfter.slice(getsBefore - 1)) {
      const q = new URL(g.url, window.location.origin).searchParams
      expect(q.has('amount')).toBe(false)
      expect(q.has('ownerId')).toBe(false)
      expect(q.has('secretNote')).toBe(false)
      expect(g.url).not.toContain(encodeURIComponent(newTitle))
    }
  })

  it('/crud-declarative 编辑回填、真实并发 version 推高 409 冲突与 500/业务失败保留输入只提示一次', { timeout: 40000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/crud-declarative')
    await vi.waitFor(() => expect(rowEl(host, 'AST-1001')).toBeTruthy(), { timeout: 12000 })

    const dialog = await openRowDialog(host, 'AST-1001', '编辑')
    await vi.waitFor(() => expect(dialog.querySelector<HTMLInputElement>('input[name="title"]')?.value).toBe('边缘计算节点-01'))
    expect(dialog.querySelector<HTMLInputElement>('input[name="amount"]')?.value).toBe('1335')
    expect(dialog.querySelector('.vamis-select__single')?.textContent?.trim()).toBe('启用')

    const concurrent = await window.fetch(`${ITEMS_URL}/item-1`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: 1, title: '他人并发已修改标题' }),
    })
    const concurrentJson = (await concurrent.json()) as { status: number; data?: { version: number } }
    expect(concurrentJson.status).toBe(0)
    expect(concurrentJson.data?.version).toBe(2)

    const updateUrl = `${ITEMS_URL}/item-1`
    const uiUpdatesBefore = callsForPath(updateUrl, 'POST').length
    const localDraft = '本地并发冲突保留草稿'
    await typeInto(overlayInput('title')!, localDraft)
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(document.body.textContent || '').toContain('数据已被他人修改'), { timeout: 10000 })
    await settle(100)
    expect(topDialog()).toBeTruthy()
    expect(overlayInput('title')!.value).toBe(localDraft)
    expect(callsForPath(updateUrl, 'POST')).toHaveLength(uiUpdatesBefore + 1)
    await closeDialogBy('取消')

    await openRowDialog(host, 'AST-1002', '编辑')
    const failDraft = '失败场景统一草稿值'
    await typeInto(overlayInput('title')!, failDraft)

    await setMockScenario('writeBusinessError')
    const writesBeforeBiz = apiCalls.filter((c) => c.method === 'POST' && pathnameOf(c.url).startsWith(`${ITEMS_URL}/`)).length
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(document.body.textContent || '').toContain('模拟写入被业务规则拒绝'), { timeout: 10000 })
    await settle(100)
    expect(topDialog()).toBeTruthy()
    expect(overlayInput('title')!.value).toBe(failDraft)
    expect([...document.querySelectorAll('.vamis-toast')].filter((el) => el.textContent?.includes('模拟写入被业务规则拒绝'))).toHaveLength(1)
    const writesAfterBiz = apiCalls.filter((c) => c.method === 'POST' && pathnameOf(c.url).startsWith(`${ITEMS_URL}/`)).length
    expect(writesAfterBiz - writesBeforeBiz).toBe(1)

    await setMockScenario('writeFail500')
    const writesBefore500 = apiCalls.filter((c) => c.method === 'POST' && pathnameOf(c.url).startsWith(`${ITEMS_URL}/`)).length
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(document.body.textContent || '').toContain('服务端模拟异常'), { timeout: 10000 })
    await settle(100)
    expect(topDialog()).toBeTruthy()
    expect(overlayInput('title')!.value).toBe(failDraft)
    expect([...document.querySelectorAll('.vamis-toast')].filter((el) => el.textContent?.includes('服务端模拟异常'))).toHaveLength(1)
    expect(apiCalls.filter((c) => c.method === 'POST' && pathnameOf(c.url).startsWith(`${ITEMS_URL}/`)).length - writesBefore500).toBe(1)

    await setMockScenario('normal')
    await closeDialogBy('取消')
  })

  it('/crud-declarative 行删除与批量删除二次确认取消 0 请求、确认后 ids 精确且列表重拉收敛', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/crud-declarative')
    await vi.waitFor(() => expect(rowEl(host, 'AST-1003') && rowEl(host, 'AST-1004')).toBeTruthy(), { timeout: 12000 })

    const rowDeleteUrl = (id: string) => `${ITEMS_URL}/${id}/delete`
    rowBtn(host, 'AST-1003', '删除')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeTruthy())
    overlayBtn('取消')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeUndefined())
    await settle(30)
    expect(callsForPath(rowDeleteUrl('item-3'), 'POST')).toHaveLength(0)
    expect(rowEl(host, 'AST-1003')).toBeTruthy()

    rowBtn(host, 'AST-1003', '删除')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeTruthy())
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => expect(rowEl(host, 'AST-1003')).toBeUndefined(), { timeout: 10000 })
    expect(callsForPath(rowDeleteUrl('item-3'), 'POST')).toHaveLength(1)

    await setRowChecked(host, 'AST-1004', true)
    await setRowChecked(host, 'AST-1005', true)
    const batchUrl = `${ITEMS_URL}/batch-delete`
    const bulk1 = [...host.querySelectorAll<HTMLButtonElement>('button')]
      .find((b) => b.textContent?.trim() === '批量删除' && !b.disabled)
    expect(bulk1, 'bulk remove button').toBeTruthy()
    bulk1!.click()
    await vi.waitFor(() => expect(topDialog()).toBeTruthy())
    overlayBtn('取消')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeUndefined())
    await settle(30)
    expect(callsForPath(batchUrl, 'POST')).toHaveLength(0)
    expect(rowEl(host, 'AST-1004') && rowEl(host, 'AST-1005')).toBeTruthy()

    await setRowChecked(host, 'AST-1004', true)
    await setRowChecked(host, 'AST-1005', true)
    const bulk2 = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === '批量删除' && !b.disabled)!
    const getsBeforeBatch = callsForPath(ITEMS_URL, 'GET').length
    bulk2.click()
    await vi.waitFor(() => expect(topDialog()).toBeTruthy())
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
    await vi.waitFor(() => {
      expect(rowEl(host, 'AST-1004')).toBeUndefined()
      expect(rowEl(host, 'AST-1005')).toBeUndefined()
    }, { timeout: 10000 })
    await settle(50)

    expect(callsForPath(batchUrl, 'POST')).toHaveLength(1)
    const reqPayload = handleProMock({ method: 'GET', pathname: '/api/pro-mock/benchmark/requests', query: { onlyWrite: '1' }, body: {} }) as {
      data?: { items?: Array<{ path: string; body: Record<string, unknown> }> }
    }
    const serverBatch = (reqPayload.data?.items || []).filter((r) => r.path === batchUrl)
    expect(serverBatch).toHaveLength(1)
    const idsRaw = serverBatch[0]!.body.ids
    const ids = (Array.isArray(idsRaw) ? idsRaw.map(String) : String(idsRaw).split(',').filter(Boolean)).sort()
    expect(ids).toEqual(['item-4', 'item-5'])
    expect(callsForPath(ITEMS_URL, 'GET').length).toBeGreaterThan(getsBeforeBatch)
  })

  it('/dict-declarative 壳内筛选/表单/列表 mapping/详情四视图同源、缓存边界说明与英文 locale 渲染', { timeout: 35000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/dict-declarative')
    await vi.waitFor(() => expect(rowEl(host, 'AST-1001')).toBeTruthy(), { timeout: 12000 })
    expect(host.querySelector('.decl-dict-cache-note')?.textContent).toContain('invalidateDictCache')
    expect(host.querySelector('.decl-dict-cache-note')?.textContent).toContain('标准 reload')

    const filterEl = host.querySelector('.vamis-crud-filter')!
    await selectDropdownOption(filterEl, '启用')
    expect(filterEl.querySelector('.vamis-select__single')?.textContent?.trim()).toBe('启用')
    await typeInto(filterEl.querySelector<HTMLInputElement>('input[name="title"]')!, '边缘计算节点-01')
    hostBtn(filterEl, '查询')!.click()
    await vi.waitFor(() => {
      const gets = callsForPath(ITEMS_URL, 'GET')
      expect(gets.some((c) => new URL(c.url, window.location.origin).searchParams.get('status') === 'enabled')).toBe(true)
    }, { timeout: 10000 })
    await vi.waitFor(() => {
      const maps = [...host.querySelectorAll('tbody .vamis-mapping')].map((el) => el.textContent?.trim())
      expect(maps.length).toBeGreaterThan(0)
      expect(maps.every((t) => t === '启用')).toBe(true)
    }, { timeout: 10000 })

    hostBtn(host, '新建')!.click()
    await vi.waitFor(() => expect(topDialog()?.querySelector('.vamis-select')).toBeTruthy())
    const createSelect = topDialog()!.querySelector<HTMLElement>('.vamis-select')!
    createSelect.querySelector<HTMLElement>('.vamis-select__input')!.click()
    await vi.waitFor(() => {
      const labels = [...document.querySelectorAll<HTMLElement>('[role="option"].vamis-select__item')].map((el) => el.textContent?.trim())
      expect(labels).toEqual(expect.arrayContaining(['启用', '停用', '维修中']))
    })
    clickByText(document.body, '[role="option"].vamis-select__item', '启用')
    await vi.waitFor(() => expect(topDialog()!.querySelector('.vamis-select__single')?.textContent?.trim()).toBe('启用'))
    await closeDialogBy('取消')

    await openRowDialog(host, 'AST-1001', '编辑')
    expect(topDialog()!.querySelector('.vamis-select__single')?.textContent?.trim()).toBe('启用')
    await closeDialogBy('取消')

    await openRowDialog(host, 'AST-1001', '详情')
    expect(topDialog()!.querySelector('.vamis-property')?.textContent || '').toContain('启用')
    await closeDialogBy('关闭')

    const selfCheck = host.querySelector('.pro-benchmark-self-check')!
    selfCheck.querySelector<HTMLElement>('.vamis-collapse__header')?.click()
    await flushUi(3)
    expect(selfCheck.textContent).toContain('pro-* 内聚')
    expect(selfCheck.textContent).toContain('/system/dict')
    expect(selfCheck.textContent).not.toContain('ProDemo.declDict.')

    await unmountShells()
    const enMount = await mountShellAt('/pro/demo/dict-declarative?locale=en-US')
    await vi.waitFor(() => expect([...enMount.host.querySelectorAll('tbody .vamis-mapping')].some((el) => el.textContent?.trim() === 'Enabled')).toBe(true), { timeout: 12000 })
    expect(enMount.host.querySelector('.vamis-app__aside, .vamis-app__nav')?.textContent || '').toContain('Declarative Cohesion')
    expect(enMount.host.textContent || '').not.toContain('ProDemo.declDict.')
  })

  it('原地切语言（响应式 locale）四视图 label 变英文 Enabled、业务 value 与未提交草稿不变', { timeout: 30000 }, async () => {
    const rows = [
      { id: 1, code: 'LC-1', title: '字典设备甲', status: 'enabled', amount: 100, ownerId: 'u1', version: 1 },
      { id: 2, code: 'LC-2', title: '字典设备乙', status: 'enabled', amount: 200, ownerId: 'u2', version: 1 },
    ]
    const transport = makeTransport(async (ctx) => {
      if (ctx.path === ITEMS_URL && ctx.method === 'GET') {
        const status = ctx.query.get('status')
        const filtered = status ? rows.filter((r) => r.status === status) : rows
        return jsonReply({ status: 0, data: { items: filtered, total: filtered.length } })
      }
      if (ctx.path === `${ITEMS_URL}/1` && ctx.method === 'POST') {
        rows[0] = { ...rows[0]!, title: String(ctx.body.title || rows[0]!.title) }
        return jsonReply({ status: 0, data: rows[0] })
      }
      return jsonReply({ status: 0, data: {} })
    })
    const m = mountDual('vue', { type: 'pro-resource', resource: 'Device', crudSpec: buildDictCrudSpecConfig() }, {
      transport,
      listPaths: [ITEMS_URL],
    })
    try {
      await vi.waitFor(() => expect(rowEl(m.host, '字典设备甲')).toBeTruthy(), { timeout: 8000 })
      const filterEl = m.host.querySelector<HTMLElement>('.vamis-crud-filter')!
      await selectDropdownOption(filterEl, '启用')
      expect(filterEl.querySelector('.vamis-select__single')?.textContent?.trim()).toBe('启用')
      await typeInto(filterEl.querySelector<HTMLInputElement>('input[name="title"]')!, '未提交草稿XYZ')

      await vi.waitFor(() => expect([...m.host.querySelectorAll('tbody .vamis-mapping')].some((el) => el.textContent?.trim() === '启用')).toBe(true))
      await openRowDialog(m.host, '字典设备甲', '编辑')
      expect(topDialog()!.querySelector('.vamis-select__single')?.textContent?.trim()).toBe('启用')
      await closeDialogBy('取消')
      await openRowDialog(m.host, '字典设备甲', '详情')
      expect(topDialog()!.querySelector('.vamis-property')?.textContent || '').toContain('启用')
      await closeDialogBy('关闭')

      m.setLocale('en-US')
      await vi.waitFor(() => expect(filterEl.querySelector('.vamis-select__single')?.textContent?.trim()).toBe('Enabled'), { timeout: 5000 })
      await vi.waitFor(() => expect([...m.host.querySelectorAll('tbody .vamis-mapping')].some((el) => el.textContent?.trim() === 'Enabled')).toBe(true))
      expect(filterEl.querySelector<HTMLInputElement>('input[name="title"]')!.value).toBe('未提交草稿XYZ')

      filterEl.querySelector<HTMLElement>('.vamis-select__input')!.click()
      await vi.waitFor(() => {
        const labels = [...document.querySelectorAll<HTMLElement>('[role="option"].vamis-select__item')].map((el) => el.textContent?.trim())
        expect(labels).toEqual(expect.arrayContaining(['Enabled', 'Disabled', 'Repairing']))
      })
      await clickByText(document.body, '[role="option"].vamis-select__item', 'Enabled')

      await openRowDialog(m.host, '字典设备甲', 'Edit')
      expect(topDialog()!.querySelector('.vamis-select__single')?.textContent?.trim()).toBe('Enabled')
      overlayBtn('Confirm')!.click()
      await vi.waitFor(() => expect(requestsTo(transport, `${ITEMS_URL}/1`, 'POST')).toHaveLength(1), { timeout: 8000 })
      expect(requestsTo(transport, `${ITEMS_URL}/1`, 'POST')[0]!.body.status).toBe('enabled')
      await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 8000 })

      await openRowDialog(m.host, '字典设备甲', 'Details')
      expect(topDialog()!.querySelector('.vamis-property')?.textContent || '').toContain('Enabled')
      await closeDialogBy('Close')
    } finally {
      m.unmount()
    }
  })

  it('/detail-declarative 由 pro-page fields/dicts 自动渲染 property、跨列 colspan 与字典标签', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/detail-declarative')
    await vi.waitFor(() => expect(host.querySelector('.pro-page-detail-declarative .vamis-property')).toBeTruthy(), { timeout: 12000 })
    const prop = host.querySelector('.pro-page-detail-declarative .vamis-property')!
    const text = prop.textContent || ''
    for (const label of ['资产编码', '资产名称', '资产状态', '金额', '资产分类', '负责人']) {
      expect(text).toContain(label)
    }
    expect(text).toContain('AST-1001')
    expect(text).toContain('启用')
    expect(text).not.toContain('ProDemo.')
    expect(prop.querySelector('td[colspan="3"]')).toBeTruthy()
    expect(prop.querySelector('td[colspan="1"]')).toBeTruthy()
    expect(host.querySelector('.decl-compare-banner')?.textContent).toContain('/detail-basic')
    expect(host.querySelector('.pro-benchmark-self-check')?.textContent).toContain('pro-* 内聚')
  })

  it('/tree-table-declarative 左树部门节点点击驱动右侧 CRUD deptId 过滤、page 归 1 且仅 1 次请求', { timeout: 30000 }, async () => {
    const { host } = await mountShellAt('/pro/demo/tree-table-declarative')
    await vi.waitFor(() => {
      expect(rowEl(host, 'AST-1001')).toBeTruthy()
      expect(host.textContent).toContain('前端研发组')
    }, { timeout: 12000 })

    const page2 = [...host.querySelectorAll<HTMLElement>('li[data-pager="page"]')].find((el) => el.textContent?.trim() === '2')
    expect(page2).toBeTruthy()
    page2!.click()
    await vi.waitFor(() => {
      const gets = callsForPath(ITEMS_URL, 'GET')
      expect(gets.at(-1) && new URL(gets.at(-1)!.url, window.location.origin).searchParams.get('page')).toBe('2')
    }, { timeout: 10000 })
    await settle(80)

    const getsBefore = callsForPath(ITEMS_URL, 'GET').length
    const label = [...host.querySelectorAll<HTMLElement>('.vamis-tree__label')].find((el) => el.textContent?.includes('前端研发组'))
    expect(label, 'tree label 前端研发组').toBeTruthy()
    const clickTarget = label!.querySelector<HTMLElement>('.vamis-tree__content') || label!
    clickTarget.click()

    await vi.waitFor(() => {
      const gets = callsForPath(ITEMS_URL, 'GET')
      const last = gets.at(-1)
      expect(last).toBeTruthy()
      const q = new URL(last!.url, window.location.origin).searchParams
      expect(q.get('deptId')).toBe('d-dev-web')
      expect(q.get('page')).toBe('1')
    }, { timeout: 10000 })
    await settle(120)
    expect(callsForPath(ITEMS_URL, 'GET').length).toBe(getsBefore + 1)

    const rows = [...host.querySelectorAll<HTMLElement>('tbody tr')].filter((tr) => !tr.textContent?.includes('暂无数据') && tr.querySelectorAll('td').length > 1)
    expect(rows.length).toBeGreaterThan(0)
    for (const tr of rows) {
      expect(tr.textContent || '').toContain('d-dev-web')
    }
    expect(host.querySelector('.pro-benchmark-self-check')?.textContent).toContain('pro-* 内聚')
  })

  it('行数脚本实测：整页面 builder 与核心 crudSpec 配置相对原生基线降幅均 ≥60%，树表指标记录', { timeout: 20000 }, () => {
    const { execFileSync } = process.getBuiltinModule('node:child_process')
    const repoRoot = findRepoRoot()
    const declFile = 'playground/src/examples/pro/benchmark-declarative-pages.ts'
    const baseFile = 'playground/src/examples/pro/benchmark-list-pages.ts'
    const out = execFileSync('node', [
      'scripts/pro-benchmark-loc.mjs',
      '--json',
      '--pair', `crud-page=${baseFile}#buildCrudGeneralPage`,
      '--pair', `crud-decl-page=${declFile}#buildCrudDeclarativePage`,
      '--pair', `crud-spec=${baseFile}#buildCrudGeneralPage`,
      '--pair', `crud-spec-config=${declFile}#buildCrudSpecDeclarativeConfig`,
      '--pair', `tree-page=${baseFile}#buildTreeMasterPage`,
      '--pair', `tree-decl-page=${declFile}#buildTreeTableDeclarativePage`,
    ], { cwd: repoRoot, encoding: 'utf8' })
    const report = JSON.parse(out) as {
      pairs: Array<{ scenario: string; native: { effectiveLines: number }; declarative: { effectiveLines: number }; reductionPercent: number }>
    }
    console.info('D_B2_LOC_JSON=' + JSON.stringify(report))
    expect(report.pairs).toHaveLength(3)
    const pagePair = report.pairs[0]!
    expect(pagePair.native.effectiveLines).toBe(156)
    expect(pagePair.declarative.effectiveLines).toBeLessThanOrEqual(70)
    expect(pagePair.reductionPercent).toBeGreaterThanOrEqual(60)

    const specPair = report.pairs[1]!
    expect(specPair.reductionPercent).toBeGreaterThanOrEqual(60)

    expect(buildCrudDeclarativePage().type).toBe('page')
    expect(buildTreeTableDeclarativePage().type).toBe('page')
    const crudCompiled = compileResourceCrud(buildCrudSpecDeclarativeConfig()) as Rec
    expect(crudCompiled.persistKey).toBe('pro-demo-crud-declarative-cols')
    expect(crudCompiled.name).toBe('DeviceCrudSpec')
  })
})
