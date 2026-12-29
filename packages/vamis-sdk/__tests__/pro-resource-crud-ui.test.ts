// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App, type PropType } from 'vue'
import { createPinia } from 'pinia'
import {
  createDefaultEnv,
  createProtocolFetcher,
  registerLocalePack,
  requestApi,
  resolveRenderer,
  useEnv,
  type RendererEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import { defineVamisBlock, useBlockValue } from '@maxid-open/vamis/blocks'
import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'
import proPkgJson from '../../vamis-pro/package.json'
import {
  ProCompileError,
  compileProStatFilterCards,
  compileResourceCrud,
  proLocalePack,
  validateProBindings,
} from '../../vamis-pro/src/index'
import { compileProPageNode, compileProResourceNode } from '../../vamis-pro/src/renderers/compile'
import { invalidateDictCache } from '../../vamis-pro/src/runtime'
import { embed } from '../src/embed'

registerLocalePack(proLocalePack)
registerLocalePack({
  'zh-CN': {
    'GbDict.status.pending': '待处理',
    'GbDict.status.done': '已完成',
  },
  'en-US': {
    'GbDict.status.pending': 'Pending',
    'GbDict.status.done': 'Done',
  },
})

type Rec = Record<string, unknown>
type Entry = 'sdk' | 'vue'

const LIST_PATH = '/api/gb-items'
const CREATE_PATH = '/api/gb-create'
const UPDATE_PATH = '/api/gb-update'
const REMOVE_PATH = '/api/gb-remove'
const BATCH_REMOVE_PATH = '/api/gb-batch-remove'

interface ItemRow {
  id: number
  code?: string
  title: string
  amount?: number
  status?: string
  version?: number
  [key: string]: unknown
}

interface Reply {
  httpStatus?: number
  body: unknown
  contentType?: string
}

interface TransportCtx {
  method: string
  path: string
  url: string
  query: URLSearchParams
  body: Rec
  init: RequestInit
}

const cleanups: Array<() => void> = []
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

beforeEach(() => {
  window.history.replaceState({}, '', '/index.html')
  localStorage.clear()
})

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
  document.body.innerHTML = ''
  window.history.replaceState({}, '', '/index.html')
  localStorage.clear()
  vi.restoreAllMocks()
})

function jsonReply(body: unknown, httpStatus = 200, contentType = 'application/json'): Response {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status: httpStatus,
    headers: { 'content-type': contentType },
  })
}

function sleepAbortable(ms: number, signal?: AbortSignal | null): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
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
      method: String(init.method || 'get').toUpperCase(),
      path: u.pathname,
      url: String(url),
      query: u.searchParams,
      body,
      init,
    })
  })
}

function callsFor(transport: ReturnType<typeof makeTransport>, path?: string, method?: string) {
  return transport.mock.calls.filter(([rawUrl, init]) => {
    const u = new URL(String(rawUrl), 'http://vamis.local')
    if (path && u.pathname !== path) return false
    const m = String((init as RequestInit | undefined)?.method || 'GET').toUpperCase()
    return method ? m === method.toUpperCase() : true
  })
}

function requestsTo(transport: ReturnType<typeof makeTransport>, path: string, method: string) {
  return callsFor(transport, path, method).map(([rawUrl, init]) => ({
    url: String(rawUrl),
    query: new URL(String(rawUrl), 'http://vamis.local').searchParams,
    body: (() => {
      try { return JSON.parse(String((init as RequestInit)?.body || '{}')) as Rec } catch { return {} as Rec }
    })(),
  }))
}

function writeCount(transport: ReturnType<typeof makeTransport>): number {
  return transport.mock.calls.filter(([, init]) => String((init as RequestInit | undefined)?.method || 'GET').toUpperCase() !== 'GET').length
}

function listGetCount(transport: ReturnType<typeof makeTransport>, listPath = LIST_PATH): number {
  return requestsTo(transport, listPath, 'GET').length
}

function errCalls(notify: ReturnType<typeof vi.fn>): number {
  return notify.mock.calls.filter((c) => c[0] === 'error').length
}

function succCalls(notify: ReturnType<typeof vi.fn>): number {
  return notify.mock.calls.filter((c) => c[0] === 'success').length
}

function mountDual(entry: Entry, schema: unknown, opts: {
  data?: Rec
  locale?: string
  fetcher?: unknown
  notify?: ReturnType<typeof vi.fn>
  renderers?: Rec
  timeoutMs?: number
  transport?: ReturnType<typeof makeTransport>
  listPaths?: string[]
} = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const notify = opts.notify || vi.fn()
  const locale = opts.locale || 'zh-CN'
  const transport = opts.transport
  const fetcher = opts.fetcher || (transport
    ? createProtocolFetcher({
        defaultService: {
          format: 'vamis',
          isList: (api) => {
            const p = String(api.url || '').split('?')[0]
            return (opts.listPaths || [LIST_PATH]).includes(p)
          },
        },
        timeoutMs: opts.timeoutMs ?? 2000,
        transport: transport as never,
      })
    : (async () => ({ status: 0, data: {} })))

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
          renderers: opts.renderers as never,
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
      { data: { ...(opts.data || {}) }, locale, renderers: opts.renderers as never },
      { ...env, locale } as never,
    )
    let done = false
    unmountFn = () => { if (done) return; done = true; instance.unmount(); host.remove() }
    setLocale = (next) => instance.updateProps({ locale: next })
  }
  cleanups.push(unmountFn)
  return { host, notify, transport, setLocale, unmount: unmountFn }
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

async function selectDropdownOption(scope: ParentNode, optionLabel: string) {
  const select = scope.querySelector<HTMLElement>('.vamis-select')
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

async function submitFilter(host: ParentNode) {
  const form = host.querySelector<HTMLFormElement>('.vamis-crud-filter form')
  expect(form, 'filter form').toBeTruthy()
  form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle(40)
}

async function gotoPage(host: ParentNode, page: number) {
  const li = [...host.querySelectorAll<HTMLElement>('li[data-pager="page"]')].find((el) => el.textContent?.trim() === String(page))
  expect(li, `pager page ${page}`).toBeTruthy()
  li!.click()
  await settle(40)
}

function baseCrudSpec(overrides: Rec = {}): Rec {
  return {
    resource: 'Gadget',
    syncLocation: false,
    perPage: 2,
    view: { pageSize: 2, syncLocation: false },
    fields: [
      { name: 'title', label: '名称', type: 'input-text', required: true, filterable: false },
      { name: 'status', label: '状态', type: 'select', dict: 'status', filterable: true },
      { name: 'amount', label: '金额', type: 'input-number', filterable: false },
    ],
    dicts: {
      status: {
        options: [
          { label: '待处理', value: 'pending' },
          { label: '已完成', value: 'done' },
        ],
      },
    },
    actions: {
      list: { url: LIST_PATH, method: 'get' },
      create: { url: CREATE_PATH, method: 'post' },
      update: { url: UPDATE_PATH, method: 'post' },
      remove: { url: REMOVE_PATH, method: 'post' },
      batchRemove: { url: BATCH_REMOVE_PATH, method: 'post' },
    },
    ...overrides,
  }
}

function seedItems(): ItemRow[] {
  return [
    { id: 1, title: '设备甲', amount: 100, status: 'pending', version: 3 },
    { id: 2, title: '设备乙', amount: 200, status: 'pending', version: 5 },
    { id: 3, title: '设备丙', amount: 300, status: 'pending', version: 1 },
    { id: 4, title: '设备丁', amount: 400, status: 'pending', version: 2 },
    { id: 5, title: '设备戊', amount: 500, status: 'pending', version: 7 },
  ]
}

interface WriteMock {
  items: ItemRow[]
  delays: Record<string, number>
  failNext: Record<string, Reply | 'network'>
  transport: ReturnType<typeof makeTransport>
}

function createWriteMock(initial: ItemRow[] = seedItems()): WriteMock {
  const state: WriteMock = {
    items: structuredClone(initial),
    delays: {},
    failNext: {},
    transport: undefined as unknown as ReturnType<typeof makeTransport>,
  }
  const nextId = () => Math.max(0, ...state.items.map((i) => i.id)) + 1
  state.transport = makeTransport(async (ctx) => {
    const delay = state.delays[ctx.path] || 0
    if (delay > 0) await sleepAbortable(delay, ctx.init.signal)
    const scripted = state.failNext[ctx.path]
    if (scripted) {
      delete state.failNext[ctx.path]
      if (scripted === 'network') throw new TypeError('Mock socket closed')
      return jsonReply(scripted.body, scripted.httpStatus ?? 200, scripted.contentType || 'application/json')
    }
    if (ctx.path === LIST_PATH && ctx.method === 'GET') {
      const status = ctx.query.get('status')
      const filtered = status ? state.items.filter((i) => i.status === status) : state.items
      const page = Math.max(1, Number(ctx.query.get('page') || 1))
      const perPage = Math.max(1, Number(ctx.query.get('perPage') || 2))
      const start = (page - 1) * perPage
      return jsonReply({ status: 0, msg: '', data: { items: filtered.slice(start, start + perPage), total: filtered.length } })
    }
    if (ctx.path === CREATE_PATH && ctx.method === 'POST') {
      const row: ItemRow = {
        id: nextId(),
        title: String(ctx.body.title ?? ''),
        amount: Number(ctx.body.amount ?? 0),
        status: (ctx.body.status as string) || 'pending',
        version: 1,
      }
      state.items.unshift(row)
      return jsonReply({ status: 0, msg: '创建成功', data: row })
    }
    if (ctx.path === UPDATE_PATH && ctx.method === 'POST') {
      const idx = state.items.findIndex((i) => i.id === Number(ctx.body.id))
      if (idx >= 0) state.items[idx] = { ...state.items[idx]!, ...ctx.body }
      return jsonReply({ status: 0, msg: '保存成功', data: idx >= 0 ? state.items[idx] : {} })
    }
    if (ctx.path === REMOVE_PATH && ctx.method === 'POST') {
      state.items = state.items.filter((i) => i.id !== Number(ctx.body.id))
      return jsonReply({ status: 0, msg: '已删除', data: {} })
    }
    if (ctx.path === BATCH_REMOVE_PATH && ctx.method === 'POST') {
      const ids = String(ctx.body.ids || '').split(',').filter(Boolean).map(Number)
      state.items = state.items.filter((i) => !ids.includes(i.id))
      return jsonReply({ status: 0, msg: '批量删除完成', data: {} })
    }
    return jsonReply({ status: 404, msg: 'unexpected path' }, 404)
  })
  return state
}

function failReplyFor(kind: 'bizError' | 'http500' | 'forbidden'): Reply {
  if (kind === 'bizError') return { httpStatus: 200, body: { status: 7, msg: '业务规则拒绝保存', data: null } }
  if (kind === 'http500') return { httpStatus: 500, body: '<html><body>Internal Server Error boom</body></html>', contentType: 'text/html' }
  return { httpStatus: 403, body: { status: 403, msg: '没有执行该操作的权限', data: null } }
}

const ACTION_TARGET_PATH: Record<'create' | 'update' | 'remove' | 'batchRemove', string> = {
  create: CREATE_PATH,
  update: UPDATE_PATH,
  remove: REMOVE_PATH,
  batchRemove: BATCH_REMOVE_PATH,
}

async function openAction(host: ParentNode, kind: 'create' | 'update' | 'remove' | 'batchRemove', rowKeyText: string) {
  if (kind === 'create') {
    const b = hostBtn(host, '新建')
    expect(b, '新建 button').toBeTruthy()
    b!.click()
  } else if (kind === 'update') {
    const b = rowBtn(host, rowKeyText, '编辑')
    expect(b, 'row 编辑 button').toBeTruthy()
    b!.click()
  } else if (kind === 'remove') {
    const b = rowBtn(host, rowKeyText, '删除')
    expect(b, 'row 删除 button').toBeTruthy()
    b!.click()
  } else {
    const cb = host.querySelector<HTMLElement>('tbody .vamis-crud-check [data-slot="checkbox"]')
    expect(cb, 'first row checkbox').toBeTruthy()
    cb!.click()
    await settle(20)
    const bulk = [...host.querySelectorAll<HTMLButtonElement>('.vamis-crud-actions button')].find((b) => b.textContent?.trim() === '批量删除')
    expect(bulk, '批量删除 bulk button').toBeTruthy()
    bulk!.click()
  }
  await vi.waitFor(() => expect(topDialog()).toBeTruthy())
}

function assertButtonDisabledLike(btn: HTMLButtonElement | undefined) {
  expect(btn).toBeTruthy()
  const b = btn!
  expect(b.disabled || b.getAttribute('aria-disabled') === 'true' || b.classList.contains('is-disabled')).toBe(true)
}

/* ================================================================== */
/* DoD 2：纯 Schema 脱离 Pro 独立挂载（本 describe 最先执行，不调用 registerProRenderers） */
/* ================================================================== */

function allTypes(node: unknown, into = new Set<string>()): Set<string> {
  if (Array.isArray(node)) {
    for (const item of node) allTypes(item, into)
  } else if (node && typeof node === 'object') {
    const rec = node as Rec
    if (typeof rec.type === 'string') into.add(rec.type)
    for (const value of Object.values(rec)) allTypes(value, into)
  }
  return into
}

describe('DoD 2 纯编译 Schema 脱离 Pro 渲染器独立挂载（未注册任何 pro-*）', () => {
  const pureSpec = {
    resource: 'PureItem',
    syncLocation: false,
    fields: [
      { name: 'code', label: '编号' },
      { name: 'status', label: '状态', type: 'select', dict: 'status' },
    ],
    dicts: {
      status: {
        options: [
          { label: 'GbDict.status.pending', value: 'pending' },
          { label: 'GbDict.status.done', value: 'done' },
        ],
      },
    },
    actions: { list: { url: '/api/pure-gb-items' }, create: { url: '/api/pure-gb-create', method: 'post' } },
  }

  it('compileResourceCrud 产物 JSON 往返后在 VamisRoot 与 vamis.embed 下原生渲染且切语言生效', async () => {
    expect(resolveRenderer('pro-resource')).toBeNull()
    const compiled = JSON.parse(JSON.stringify(compileResourceCrud(pureSpec))) as Record<string, unknown>
    expect([...allTypes(compiled)].some((t) => t.startsWith('pro-'))).toBe(false)

    const transport = makeTransport(async (ctx) => {
      if (ctx.path === '/api/pure-gb-items') {
        return jsonReply({ status: 0, data: { items: [{ code: 'P-01', status: 'pending' }], total: 1 } })
      }
      return jsonReply({ status: 0, data: {} })
    })
    for (const entry of ['vue', 'sdk'] as const) {
      const m = mountDual(entry, compiled, { transport, listPaths: ['/api/pure-gb-items'] })
      await vi.waitFor(() => expect(m.host.textContent).toContain('P-01'), { timeout: 5000 })
      expect(m.host.textContent).toContain('编号')
      expect(m.host.textContent).toContain('待处理')
      expect(m.host.textContent).toContain('新建')
      expect(m.host.textContent).not.toContain('Pro.resource.create')
      if (entry === 'vue') {
        m.setLocale('en-US')
        await vi.waitFor(() => expect(m.host.textContent).toContain('Pending'), { timeout: 3000 })
        expect(m.host.textContent).toContain('Create')
      }
      m.unmount()
    }
  })

  it('pro-page fields/dicts 自动接线产物脱离 Pro 独立挂载渲染 property 与字典标签', async () => {
    const pageSchema = JSON.parse(JSON.stringify(compileProPageNode({
      type: 'pro-page',
      layout: 'detail',
      title: '纯详情',
      data: { code: 'P-9', status: 'done' },
      fields: [
        { name: 'code', label: '编号' },
        { name: 'status', label: '状态', dict: 'status' },
      ],
      dicts: pureSpec.dicts,
    }))) as Record<string, unknown>
    expect([...allTypes(pageSchema)].some((t) => t.startsWith('pro-'))).toBe(false)
    for (const entry of ['vue', 'sdk'] as const) {
      const m = mountDual(entry, pageSchema)
      await vi.waitFor(() => expect(m.host.querySelector('.vamis-property')).toBeTruthy())
      expect(m.host.textContent).toContain('P-9')
      expect(m.host.textContent).toContain('已完成')
      m.unmount()
    }
  })
})

/* ================================================================== */
/* 以下为依赖 registerProRenderers 的运行时测试块（统一在测试内注册） */
/* ================================================================== */

describe('pro-resource crudSpec 通用四写 WRITE-01 双入口矩阵', () => {
  function ensureProRegistered() {
    registerProRenderers()
    registerLocalePack(proLocalePack)
  }

  it.each(['sdk', 'vue'] as const)('取消创建/编辑/删除/批量删除均为 0 写请求并关闭弹层 (%s)', async (entry) => {
    ensureProRegistered()
    const mock = createWriteMock()
    const m = mountDual(entry, { type: 'pro-resource', crudSpec: baseCrudSpec() }, { transport: mock.transport })
    await vi.waitFor(() => expect(rowEl(m.host, '设备甲')).toBeTruthy(), { timeout: 5000 })

    for (const kind of ['create', 'update', 'remove', 'batchRemove'] as const) {
      await openAction(m.host, kind, '设备甲')
      const before = writeCount(mock.transport)
      const getsBefore = listGetCount(mock.transport)
      overlayBtn('取消')!.click()
      await vi.waitFor(() => expect(topOverlay()).toBeUndefined())
      await settle(30)
      expect(writeCount(mock.transport)).toBe(before)
      expect(listGetCount(mock.transport)).toBe(getsBefore)
    }
    m.unmount()
  })

  it.each(['sdk', 'vue'] as const)('创建连点单飞、在途禁用、成功定点 reload 且 store.query 不污染、保留筛选与 page=2 (%s)', async (entry) => {
    ensureProRegistered()
    const mock = createWriteMock()
    mock.delays[CREATE_PATH] = 160
    const m = mountDual(entry, { type: 'pro-resource', crudSpec: baseCrudSpec() }, { transport: mock.transport })
    await vi.waitFor(() => expect(rowEl(m.host, '设备甲')).toBeTruthy(), { timeout: 5000 })

    await selectDropdownOption(m.host.querySelector('.vamis-crud-filter')!, '待处理')
    await submitFilter(m.host)
    await vi.waitFor(() => expect(requestsTo(mock.transport, LIST_PATH, 'GET').at(-1)!.query.get('status')).toBe('pending'))
    await gotoPage(m.host, 2)
    await vi.waitFor(() => expect(requestsTo(mock.transport, LIST_PATH, 'GET').at(-1)!.query.get('page')).toBe('2'))
    expect(rowEl(m.host, '设备丙')).toBeTruthy()

    hostBtn(m.host, '新建')!.click()
    await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy())
    await typeInto(overlayInput('title')!, '新建筛选保留验证')

    const getsBefore = listGetCount(mock.transport)
    const confirmBtn = overlayBtn('确认')!
    confirmBtn.click()
    confirmBtn.click()
    confirmBtn.click()

    await vi.waitFor(() => {
      const b = overlayBtn('确认')
      expect(b && (b.disabled || b.getAttribute('aria-disabled') === 'true' || b.classList.contains('is-disabled') || b.classList.contains('is-loading'))).toBe(true)
    })
    expect(requestsTo(mock.transport, CREATE_PATH, 'POST')).toHaveLength(1)
    expect(writeCount(mock.transport)).toBe(1)

    await vi.waitFor(() => expect(topOverlay()).toBeUndefined(), { timeout: 5000 })
    await vi.waitFor(() => {
      const last = requestsTo(mock.transport, LIST_PATH, 'GET').at(-1)!
      expect(last.query.get('status')).toBe('pending')
      expect(last.query.get('page')).toBe('2')
    })
    expect(listGetCount(mock.transport)).toBe(getsBefore + 1)
    for (const r of requestsTo(mock.transport, LIST_PATH, 'GET').slice(-2)) {
      expect(r.query.has('title')).toBe(false)
      expect(r.query.has('amount')).toBe(false)
      expect(r.query.get('status')).toBe('pending')
    }
    expect(succCalls(m.notify)).toBe(1)
    expect(errCalls(m.notify)).toBe(0)
    m.unmount()
  })

  it.each(['sdk', 'vue'] as const)('编辑回显原行值、成功后保留 page=2 与 status 筛选、提交体白名单携带 version (%s)', async (entry) => {
    ensureProRegistered()
    const mock = createWriteMock()
    const m = mountDual(entry, { type: 'pro-resource', crudSpec: baseCrudSpec({ versionField: 'version' }) }, { transport: mock.transport })
    await vi.waitFor(() => expect(rowEl(m.host, '设备甲')).toBeTruthy(), { timeout: 5000 })

    await selectDropdownOption(m.host.querySelector('.vamis-crud-filter')!, '待处理')
    await submitFilter(m.host)
    await gotoPage(m.host, 2)
    await vi.waitFor(() => expect(rowEl(m.host, '设备丙')).toBeTruthy())
    // 第 2 页是 设备丙(id=3) 与 设备丁(id=4)
    const targetRow = rowEl(m.host, '设备丁')!
    expect(targetRow).toBeTruthy()

    rowBtn(m.host, '设备丁', '编辑')!.click()
    await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy())
    expect(overlayInput('title')!.value).toBe('设备丁')
    await typeInto(overlayInput('title')!, '设备丁-已改')

    const getsBefore = listGetCount(mock.transport)
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined(), { timeout: 5000 })
    await vi.waitFor(() => expect(listGetCount(mock.transport)).toBe(getsBefore + 1))

    const posts = requestsTo(mock.transport, UPDATE_PATH, 'POST')
    expect(posts).toHaveLength(1)
    expect(posts[0]!.body.title).toBe('设备丁-已改')
    expect(posts[0]!.body.id).toBe(4)
    expect(posts[0]!.body.version).toBe(2)
    expect(Object.keys(posts[0]!.body).sort()).toEqual(['amount', 'id', 'status', 'title', 'version'])
    const lastList = requestsTo(mock.transport, LIST_PATH, 'GET').at(-1)!
    expect(lastList.query.get('page')).toBe('2')
    expect(lastList.query.get('status')).toBe('pending')
    expect(lastList.query.has('title')).toBe(false)
    m.unmount()
  })

  it.each(['sdk', 'vue'] as const)('四写 × 三类失败：弹层不关、非默认输入保留、错误恰好 1 次、列表 0 重拉 (%s)', async (entry) => {
    ensureProRegistered()
    const mock = createWriteMock()
    const m = mountDual(entry, { type: 'pro-resource', crudSpec: baseCrudSpec() }, { transport: mock.transport })
    await vi.waitFor(() => expect(rowEl(m.host, '设备甲')).toBeTruthy(), { timeout: 5000 })

    const scenarios: Array<'bizError' | 'http500' | 'forbidden'> = ['bizError', 'http500', 'forbidden']
    for (const kind of ['create', 'update', 'remove', 'batchRemove'] as const) {
      const path = ACTION_TARGET_PATH[kind]
      await openAction(m.host, kind, '设备乙')
      const customText = `草稿-${kind}-非默认值`
      if (kind === 'create' || kind === 'update') {
        await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy())
        await typeInto(overlayInput('title')!, customText)
      }

      for (const scenario of scenarios) {
        mock.failNext[path] = failReplyFor(scenario)
        const getsBefore = listGetCount(mock.transport)
        const errBefore = errCalls(m.notify)
        const succBefore = succCalls(m.notify)
        const writesBefore = writeCount(mock.transport)

        overlayBtn('确认')!.click()
        await vi.waitFor(() => expect(errCalls(m.notify) - errBefore).toBe(1), { timeout: 5000 })
        await sleep(120)

        expect(errCalls(m.notify) - errBefore, `${kind}/${scenario} error once`).toBe(1)
        expect(succCalls(m.notify)).toBe(succBefore)
        expect(writeCount(mock.transport) - writesBefore).toBe(1)
        expect(listGetCount(mock.transport), `${kind}/${scenario} no list reload`).toBe(getsBefore)
        expect(topOverlay()).toBeTruthy()
        if (kind === 'create' || kind === 'update') {
          expect(overlayInput('title')!.value).toBe(customText)
        }
        const lastErr = String(m.notify.mock.calls.filter((c) => c[0] === 'error').at(-1)![1])
        expect(lastErr).not.toContain('<html')
      }
      overlayBtn('取消')!.click()
      await vi.waitFor(() => expect(topOverlay()).toBeUndefined())
    }
    m.unmount()
  }, 30000)

  it.each(['sdk', 'vue'] as const)('批量删除单次请求提交选中 ids 并刷新列表 (%s)', async (entry) => {
    ensureProRegistered()
    const mock = createWriteMock()
    const m = mountDual(entry, { type: 'pro-resource', crudSpec: baseCrudSpec() }, { transport: mock.transport })
    await vi.waitFor(() => expect(rowEl(m.host, '设备甲') && rowEl(m.host, '设备乙')).toBeTruthy(), { timeout: 5000 })

    const cbs = m.host.querySelectorAll<HTMLElement>('tbody .vamis-crud-check [data-slot="checkbox"]')
    cbs[0]!.click()
    await settle(15)
    m.host.querySelectorAll<HTMLElement>('tbody .vamis-crud-check [data-slot="checkbox"]')[1]!.click()
    await settle(20)
    const getsBefore = listGetCount(mock.transport)
    const bulk = [...m.host.querySelectorAll<HTMLButtonElement>('.vamis-crud-actions button')].find((b) => b.textContent?.trim() === '批量删除')!
    bulk.click()
    await vi.waitFor(() => expect(topDialog()).toBeTruthy())
    overlayBtn('确认')!.click()

    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 5000 })
    const posts = requestsTo(mock.transport, BATCH_REMOVE_PATH, 'POST')
    expect(posts).toHaveLength(1)
    expect(posts[0]!.body.ids).toBe('1,2')
    expect(writeCount(mock.transport)).toBe(1)
    await vi.waitFor(() => expect(listGetCount(mock.transport)).toBe(getsBefore + 1))
    expect(mock.items.map((i) => i.id)).not.toContain(1)
    expect(mock.items.map((i) => i.id)).not.toContain(2)
    m.unmount()
  })

  it.each(['sdk', 'vue'] as const)('末页删空自动页码收敛且最多补拉 1 次，最终停留在最大合法页 (%s)', async (entry) => {
    ensureProRegistered()
    // 3 条数据 perPage=2：第 1 页 2 条、第 2 页仅 id=3 一条
    const mock = createWriteMock(seedItems().slice(0, 3))
    const m = mountDual(entry, { type: 'pro-resource', crudSpec: baseCrudSpec() }, { transport: mock.transport })
    await vi.waitFor(() => expect(rowEl(m.host, '设备甲')).toBeTruthy(), { timeout: 5000 })
    await gotoPage(m.host, 2)
    await vi.waitFor(() => expect(rowEl(m.host, '设备丙')).toBeTruthy())
    expect(rowEl(m.host, '设备甲')).toBeUndefined()

    const getsBeforeDelete = listGetCount(mock.transport)
    rowBtn(m.host, '设备丙', '删除')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeTruthy())
    overlayBtn('确认')!.click()

    await vi.waitFor(() => {
      expect(rowEl(m.host, '设备甲')).toBeTruthy()
      expect(rowEl(m.host, '设备乙')).toBeTruthy()
      expect(rowEl(m.host, '设备丙')).toBeUndefined()
    }, { timeout: 5000 })
    const afterGets = requestsTo(mock.transport, LIST_PATH, 'GET').slice(getsBeforeDelete)
    expect(afterGets.length).toBeLessThanOrEqual(2)
    expect(afterGets.length).toBeGreaterThanOrEqual(1)
    expect(afterGets.at(-1)!.query.get('page')).toBe('1')
    expect(requestsTo(mock.transport, REMOVE_PATH, 'POST')).toHaveLength(1)
    m.unmount()
  })

  it.each(['sdk', 'vue'] as const)('超时与网络异常绝不自动重放写请求且保留输入 (%s)', async (entry) => {
    ensureProRegistered()
    // 1) 超时：写延迟 700ms > timeout 120ms
    const mock1 = createWriteMock()
    mock1.delays[CREATE_PATH] = 700
    const m1 = mountDual(entry, { type: 'pro-resource', crudSpec: baseCrudSpec() }, { transport: mock1.transport, timeoutMs: 120 })
    await vi.waitFor(() => expect(rowEl(m1.host, '设备甲')).toBeTruthy(), { timeout: 5000 })
    hostBtn(m1.host, '新建')!.click()
    await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy())
    await typeInto(overlayInput('title')!, '超时草稿保留值')
    const getsBefore1 = listGetCount(mock1.transport)
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(errCalls(m1.notify)).toBe(1), { timeout: 5000 })
    await sleep(260)
    expect(requestsTo(mock1.transport, CREATE_PATH, 'POST')).toHaveLength(1)
    expect(overlayInput('title')!.value).toBe('超时草稿保留值')
    expect(topOverlay()).toBeTruthy()
    expect(listGetCount(mock1.transport)).toBe(getsBefore1)
    expect(succCalls(m1.notify)).toBe(0)
    m1.unmount()

    // 2) 网络断连：fetcher/transport reject
    const mock2 = createWriteMock()
    mock2.failNext[CREATE_PATH] = 'network'
    const m2 = mountDual(entry, { type: 'pro-resource', crudSpec: baseCrudSpec() }, { transport: mock2.transport })
    await vi.waitFor(() => expect(rowEl(m2.host, '设备甲')).toBeTruthy(), { timeout: 5000 })
    hostBtn(m2.host, '新建')!.click()
    await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy())
    await typeInto(overlayInput('title')!, '断网草稿保留值')
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(errCalls(m2.notify)).toBe(1), { timeout: 5000 })
    await sleep(260)
    expect(requestsTo(mock2.transport, CREATE_PATH, 'POST')).toHaveLength(1)
    expect(overlayInput('title')!.value).toBe('断网草稿保留值')
    expect(topOverlay()).toBeTruthy()
    m2.unmount()
  }, 20000)

  it.each(['sdk', 'vue'] as const)('versionField 版本冲突返回 status 409 时保留本地输入与弹层并提示 (%s)', async (entry) => {
    ensureProRegistered()
    const mock = createWriteMock()
    mock.failNext[UPDATE_PATH] = { httpStatus: 200, body: { status: 409, msg: '数据版本冲突，请重新加载后重试' } }

    const m = mountDual(entry, { type: 'pro-resource', crudSpec: baseCrudSpec({ versionField: 'version' }) }, { transport: mock.transport })
    await vi.waitFor(() => expect(rowEl(m.host, '设备乙')).toBeTruthy(), { timeout: 5000 })
    rowBtn(m.host, '设备乙', '编辑')!.click()
    await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy())
    await typeInto(overlayInput('title')!, '并发编辑本地修改保留')

    const getsBefore = listGetCount(mock.transport)
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(errCalls(m.notify)).toBe(1), { timeout: 5000 })
    await sleep(120)
    expect(topOverlay()).toBeTruthy()
    expect(overlayInput('title')!.value).toBe('并发编辑本地修改保留')
    expect(String(m.notify.mock.calls.find((c) => c[0] === 'error')![1])).toContain('版本冲突')
    expect(listGetCount(mock.transport)).toBe(getsBefore)
    const failedBody = requestsTo(mock.transport, UPDATE_PATH, 'POST')[0]!.body
    expect(failedBody.version).toBe(5) // 设备乙原行 version=5

    overlayBtn('取消')!.click()
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())
    m.unmount()
  })

  it.each(['sdk', 'vue'] as const)('非 id 主键 primaryField=code 时编辑与删除精确作用于目标 code 行 (%s)', async (entry) => {
    ensureProRegistered()
    const rows: ItemRow[] = [
      { id: 11, code: 'CODE-A', title: '甲项', status: 'pending' },
      { id: 12, code: 'CODE-B', title: '乙项', status: 'pending' },
    ]
    const transport = makeTransport(async (ctx) => {
      if (ctx.path === LIST_PATH && ctx.method === 'GET') {
        return jsonReply({ status: 0, data: { items: rows, total: rows.length } })
      }
      return jsonReply({ status: 0, msg: 'ok', data: {} })
    })
    const crudSpec = baseCrudSpec({
      primaryField: 'code',
      fields: [
        { name: 'code', label: '编码', type: 'input-text', filterable: false },
        { name: 'title', label: '名称', type: 'input-text', filterable: false },
      ],
      actions: { list: { url: LIST_PATH }, update: { url: UPDATE_PATH, method: 'post' }, remove: { url: REMOVE_PATH, method: 'post' } },
    })
    delete (crudSpec as Rec).dicts
    const m = mountDual(entry, { type: 'pro-resource', crudSpec }, { transport })
    await vi.waitFor(() => expect(rowEl(m.host, 'CODE-A')).toBeTruthy(), { timeout: 5000 })

    // 编辑第二行 CODE-B
    rowBtn(m.host, 'CODE-B', '编辑')!.click()
    await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy())
    await typeInto(overlayInput('title')!, '乙项改名')
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(requestsTo(transport, UPDATE_PATH, 'POST')).toHaveLength(1))
    expect(requestsTo(transport, UPDATE_PATH, 'POST')[0]!.body.code).toBe('CODE-B')

    // 删除第一行 CODE-A
    rowBtn(m.host, 'CODE-A', '删除')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeTruthy())
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(requestsTo(transport, REMOVE_PATH, 'POST')).toHaveLength(1))
    expect(requestsTo(transport, REMOVE_PATH, 'POST')[0]!.body.code).toBe('CODE-A')
    m.unmount()
  })

  it.each(['sdk', 'vue'] as const)('未声明 remove 完全不出现删除按钮；access 拒绝按 hide/disable 生效且 disable 点击 0 写请求 (%s)', async (entry) => {
    ensureProRegistered()
    const mock = createWriteMock()
    const spec = baseCrudSpec({
      actions: {
        list: { url: LIST_PATH },
        create: { url: CREATE_PATH },
        remove: { url: REMOVE_PATH, access: 'canRemove === true', accessOnDeny: 'disable' },
        update: { url: UPDATE_PATH, access: 'canEdit === true', accessOnDeny: 'hide' },
      },
    })
    const compiled = compileResourceCrud(spec as never) as Rec
    const m = mountDual(entry, { type: 'pro-resource', crudSpec: spec }, {
      transport: mock.transport,
      data: { canRemove: false, canEdit: false },
    })
    await vi.waitFor(() => expect(rowEl(m.host, '设备甲')).toBeTruthy(), { timeout: 5000 })
    // 编辑按钮 accessOnDeny=hide：整页无编辑按钮
    expect(hostBtn(m.host, '编辑')).toBeUndefined()
    expect(hostBtn(m.host, '批量删除')).toBeUndefined() // 未声明 batchRemove
    // 删除按钮 accessOnDeny=disable：禁用且点击 0 写请求、不开弹层
    const removeBtn = rowBtn(m.host, '设备甲', '删除')
    assertButtonDisabledLike(removeBtn)
    removeBtn!.click()
    await settle(50)
    expect(topOverlay()).toBeUndefined()
    expect(writeCount(mock.transport)).toBe(0)

    // 完全未声明 remove：编译产物与 DOM 均无删除按钮
    const noRemoveSpec = baseCrudSpec({
      actions: { list: { url: LIST_PATH }, update: { url: UPDATE_PATH } },
    })
    const noRemoveCompiled = compileResourceCrud(noRemoveSpec as never) as Rec
    expect(JSON.stringify(noRemoveCompiled)).not.toContain('Pro.resource.remove')
    m.unmount()

    const m2 = mountDual(entry, { type: 'pro-resource', crudSpec: noRemoveSpec }, { transport: mock.transport })
    await vi.waitFor(() => expect(rowEl(m2.host, '设备甲')).toBeTruthy(), { timeout: 5000 })
    expect(hostBtn(m2.host, '删除')).toBeUndefined()
    expect(rowBtn(m2.host, '设备甲', '删除')).toBeUndefined()
    void compiled
    m2.unmount()
  })

  it.each(['sdk', 'vue'] as const)('presentation=drawer 时新增抽屉提交成功关闭抽屉并刷新列表 (%s)', async (entry) => {
    ensureProRegistered()
    const mock = createWriteMock()
    const m = mountDual(entry, {
      type: 'pro-resource',
      crudSpec: baseCrudSpec({ presentation: 'drawer', actions: { list: { url: LIST_PATH }, create: { url: CREATE_PATH, method: 'post' } } }),
    }, { transport: mock.transport })
    await vi.waitFor(() => expect(rowEl(m.host, '设备甲')).toBeTruthy(), { timeout: 5000 })
    hostBtn(m.host, '新建')!.click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="drawer"]')).toBeTruthy())
    await typeInto(overlayInput('title')!, '抽屉新建设备')
    const getsBefore = listGetCount(mock.transport)
    // drawer footer submit 按钮 label 为 确认
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="drawer"]')).toBeNull(), { timeout: 5000 })
    await vi.waitFor(() => expect(listGetCount(mock.transport)).toBeGreaterThan(getsBefore))
    expect(requestsTo(mock.transport, CREATE_PATH, 'POST')).toHaveLength(1)
    expect(mock.items.some((i) => i.title === '抽屉新建设备')).toBe(true)
    m.unmount()
  })
})

describe('DoD 4 字典同源、切语言与缓存精确失效', () => {
  const dictCrudSpec = {
    resource: 'DictGadget',
    syncLocation: false,
    fields: [
      { name: 'keyword', label: '关键词', type: 'input-text', filterable: true },
      { name: 'status', label: '状态', type: 'select', dict: 'status', filterable: true },
      { name: 'title', label: '名称', type: 'input-text', filterable: false },
    ],
    dicts: {
      status: {
        options: [
          { label: 'GbDict.status.pending', value: 'pending' },
          { label: 'GbDict.status.done', value: 'done' },
        ],
      },
    },
    detail: true,
    actions: {
      list: { url: LIST_PATH },
      update: { url: UPDATE_PATH, method: 'post' },
    },
  }

  it.each(['sdk', 'vue'] as const)('同一 dict 驱动查询下拉/编辑下拉/列表 mapping/详情 property，切语言四处 label 变英文而 value/草稿不变 (%s)', async (entry) => {
    registerProRenderers()
    const mock = createWriteMock()
    const m = mountDual(entry, { type: 'pro-resource', crudSpec: dictCrudSpec }, { transport: mock.transport })
    await vi.waitFor(() => expect(m.host.querySelectorAll('tbody .vamis-mapping').length).toBeGreaterThanOrEqual(2), { timeout: 5000 })
    expect(m.host.querySelector('.vamis-crud-filter input[name="keyword"]')).toBeTruthy()

    // 1) 中文态：查询下拉 label
    await selectDropdownOption(m.host.querySelector('.vamis-crud-filter')!, '待处理')
    const filterSingle = () => m.host.querySelector<HTMLElement>('.vamis-crud-filter .vamis-select__single')?.textContent?.trim()
    expect(filterSingle()).toBe('待处理')
    await submitFilter(m.host)
    await vi.waitFor(() => expect(requestsTo(mock.transport, LIST_PATH, 'GET').at(-1)!.query.get('status')).toBe('pending'))

    // 列表 mapping 中文标签（mock 只过滤 status，数据行 status=pending）
    await vi.waitFor(() => expect([...m.host.querySelectorAll('tbody .vamis-mapping')].some((el) => el.textContent?.trim() === '待处理')).toBe(true))
    const listsGetsBeforeLocale = listGetCount(mock.transport)

    // 未提交的关键词草稿
    const kwInput = m.host.querySelector<HTMLInputElement>('.vamis-crud-filter input[name="keyword"]')!
    await typeInto(kwInput, '草稿保留词XYZ')

    // 2) 中文态：编辑下拉 label 与详情 property mapping label
    rowBtn(m.host, '设备甲', '编辑')!.click()
    await vi.waitFor(() => expect(overlayInput('keyword') || topOverlay()?.querySelector('.vamis-select')).toBeTruthy())
    expect(topOverlay()!.querySelector('.vamis-select__single')?.textContent?.trim()).toBe('待处理')
    overlayBtn('取消')!.click()
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())

    rowBtn(m.host, '设备甲', '详情')!.click()
    await vi.waitFor(() => expect(topOverlay()?.querySelector('.vamis-property')).toBeTruthy())
    expect(topOverlay()!.querySelector('.vamis-property')!.textContent).toContain('待处理')
    overlayBtn('关闭')!.click()
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())

    // 3) 切语言为 en-US：查询下拉、列表 mapping 立即更新；value 与草稿不变；不触发列表重拉
    m.setLocale('en-US')
    await vi.waitFor(() => expect(filterSingle()).toBe('Pending'), { timeout: 5000 })
    await vi.waitFor(() => expect([...m.host.querySelectorAll('tbody .vamis-mapping')].some((el) => el.textContent?.trim() === 'Pending')).toBe(true))
    expect(m.host.querySelector<HTMLInputElement>('.vamis-crud-filter input[name="keyword"]')!.value).toBe('草稿保留词XYZ')
    expect(listGetCount(mock.transport)).toBe(listsGetsBeforeLocale)

    // 查询下拉展开选项 label 全英文
    m.host.querySelector<HTMLElement>('.vamis-crud-filter .vamis-select__input')!.click()
    await vi.waitFor(() => {
      const labels = [...document.querySelectorAll('[role="option"].vamis-select__item')].map((el) => el.textContent?.trim())
      expect(labels).toEqual(expect.arrayContaining(['Pending', 'Done']))
    })
    document.body.click()
    await settle(30)

    // 4) en-US 下编辑下拉 label 为英文，提交 body 的 status 仍为原 value 'pending'
    const editBtn = rowBtn(m.host, '设备甲', 'Edit')
    expect(editBtn).toBeTruthy()
    editBtn!.click()
    await vi.waitFor(() => expect(topOverlay()?.querySelector('.vamis-select__single')).toBeTruthy())
    expect(topOverlay()!.querySelector('.vamis-select__single')!.textContent?.trim()).toBe('Pending')
    overlayBtn('Confirm')!.click()
    await vi.waitFor(() => expect(requestsTo(mock.transport, UPDATE_PATH, 'POST')).toHaveLength(1), { timeout: 5000 })
    expect(requestsTo(mock.transport, UPDATE_PATH, 'POST')[0]!.body.status).toBe('pending')
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())

    // 5) en-US 下详情 property mapping label 为英文
    const detailBtn = rowBtn(m.host, '设备甲', 'Details')
    expect(detailBtn).toBeTruthy()
    detailBtn!.click()
    await vi.waitFor(() => expect(topOverlay()?.querySelector('.vamis-property')).toBeTruthy())
    expect(topOverlay()!.querySelector('.vamis-property')!.textContent).toContain('Pending')
    overlayBtn('Close')!.click()
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined())
    m.unmount()
  }, 15000)

  it('invalidateDictCache 精确失效目标字典缓存而不失效无关 URL 缓存，dicts 字典键解析同样生效', async () => {
    let dictVersion = 1
    const dictUrl = '/api/gb-dict-status'
    const otherUrl = '/api/gb-unrelated'
    const transport = makeTransport(async (ctx) => {
      if (ctx.path === dictUrl) return jsonReply({ status: 0, data: [{ label: `状态V${dictVersion}`, value: 'pending' }] })
      if (ctx.path === otherUrl) return jsonReply({ status: 0, data: [{ label: '无关数据', value: 'x' }] })
      return jsonReply({ status: 0, data: {} })
    })
    const fetcher = createProtocolFetcher({
      defaultService: { format: 'vamis', isList: () => false },
      transport: transport as never,
    })
    const env = createDefaultEnv({ fetcher, locale: 'zh-CN' })

    const fetchOnce = async (url: string) => {
      const r = await requestApi({ url, method: 'get', cache: 60000 }, { env, data: {}, reason: 'init' })
      expect(r.ok).toBe(true)
      return r.data as Array<{ label: string }>
    }
    const countFor = (path: string) => transport.mock.calls.filter(([u]) => new URL(String(u), 'http://vamis.local').pathname === path).length

    // 预热：同 URL 各拉 2 次，各只发 1 次真实请求
    const firstA = await fetchOnce(dictUrl)
    await fetchOnce(dictUrl)
    await fetchOnce(otherUrl)
    await fetchOnce(otherUrl)
    expect(firstA[0]!.label).toBe('状态V1')
    expect(countFor(dictUrl)).toBe(1)
    expect(countFor(otherUrl)).toBe(1)

    // 字典数据更新 V2：不失效时仍命中旧缓存；invalidateDictCache 精确失效 A 后拿到 V2，B 缓存仍命中不发新请求
    dictVersion = 2
    const cachedA = await fetchOnce(dictUrl)
    expect(cachedA[0]!.label).toBe('状态V1')
    const cleared = invalidateDictCache(env, dictUrl)
    expect(cleared).toBeGreaterThanOrEqual(1)
    const freshA = await fetchOnce(dictUrl)
    expect(freshA[0]!.label).toBe('状态V2')
    expect(countFor(dictUrl)).toBe(2)
    await fetchOnce(otherUrl)
    expect(countFor(otherUrl)).toBe(1)

    // 通过 dicts 字典键映射失效（source url 形态）只清 A，不清 B
    dictVersion = 3
    const clearedByKey = invalidateDictCache(env, 'status', { status: { source: { url: dictUrl } } })
    expect(clearedByKey).toBeGreaterThanOrEqual(1)
    expect((await fetchOnce(dictUrl))[0]!.label).toBe('状态V3')
    expect(countFor(dictUrl)).toBe(3)
    await fetchOnce(otherUrl)
    expect(countFor(otherUrl)).toBe(1)
  })

  it('挂载组件调用 invalidateDictCache 后配合 reload 拉取新字典 label，引用方刷新机制验证', async () => {
    registerProRenderers()
    let label = '旧标签'
    const transport = makeTransport(async (ctx) => {
      if (ctx.path === '/api/gb-cached-source') return jsonReply({ status: 0, data: [{ label, value: 'v1' }] })
      return jsonReply({ status: 0, data: {} })
    })
    let capturedEnv: RendererEnv | undefined
    const Probe = defineComponent({
      setup() {
        capturedEnv = useEnv()
        return () => h('span')
      },
    })
    const schema = {
      type: 'page',
      body: [
        { type: 'env-probe' },
        {
          type: 'form',
          wrapWithPanel: true,
          body: [{ type: 'select', name: 'remoteDict', label: '远程字典', source: { method: 'get', url: '/api/gb-cached-source', cache: 60000 } }],
        },
      ],
    }
    const m2 = mountDual('vue', schema, {
      transport,
      renderers: { 'env-probe': { type: 'env-probe', component: Probe, wrap: false } },
    })
    await vi.waitFor(() => expect(capturedEnv).toBeTruthy())
    // 预热该 env 分区下 select source 与无关缓存
    await requestApi({ url: '/api/gb-cached-source', method: 'get', cache: 60000 }, { env: capturedEnv!, data: {}, reason: 'init' })
    await requestApi({ url: '/api/gb-cached-source', method: 'get', cache: 60000 }, { env: capturedEnv!, data: {}, reason: 'init' })
    label = '新标签'
    const beforeInvalidateCount = callsFor(transport, '/api/gb-cached-source').length
    const cleared = invalidateDictCache(capturedEnv!, { urlPrefix: '/api/gb-cached-source' })
    expect(cleared).toBeGreaterThanOrEqual(1)
    await requestApi({ url: '/api/gb-cached-source', method: 'get', cache: 60000 }, { env: capturedEnv!, data: {}, reason: 'init' })
    expect(callsFor(transport, '/api/gb-cached-source').length).toBe(beforeInvalidateCount + 1)
    m2.unmount()
  })
})

describe('DoD 5 敏感字段 URL 边界与显式接口集合', () => {
  it('sensitive 字段不进筛选/URL/hash，请求 URL 集合严格等于显式声明集合（无猜测 URL 请求）', async () => {
    registerProRenderers()
    const explicitListUrl = '/api/gb-explicit-devices'
    const transport = makeTransport(async (ctx) => {
      if (ctx.path === explicitListUrl) return jsonReply({ status: 0, data: { items: [{ id: 1, code: 'S-1' }], total: 1 } })
      return jsonReply({ status: 0, data: {} })
    })
    const crudSpec = {
      resource: 'SecretDevice',
      fields: [
        { name: 'keyword', label: '关键词', type: 'input-text', filterable: true },
        { name: 'secretKey', label: '密钥', type: 'input-text', sensitive: true, filterable: true },
      ],
      actions: { list: { url: explicitListUrl } },
    }
    // 纯编译断言：sensitive 字段不在 filter body 中
    const compiled = compileProResourceNode({ type: 'pro-resource', crudSpec }) as SchemaObject
    const filterBody = (compiled.filter as SchemaObject).body as SchemaObject[]
    expect(filterBody.map((i) => i.name)).toEqual(['keyword'])

    const appSchema = {
      type: 'app',
      pages: [{ label: '设备页', url: '/devices', schema: { type: 'pro-resource', crudSpec } }],
    }
    window.history.replaceState({}, '', '/index.html#/devices')
    const m = mountDual('vue', appSchema, {
      transport,
      listPaths: [explicitListUrl],
      data: { secretKey: 'top-secret-value-778899' },
    })
    await vi.waitFor(() => expect(m.host.querySelector('.vamis-crud-filter input[name="keyword"]')).toBeTruthy(), { timeout: 5000 })
    expect(m.host.querySelector('input[name="secretKey"]')).toBeNull()
    await typeInto(m.host.querySelector<HTMLInputElement>('.vamis-crud-filter input[name="keyword"]')!, 'kw-123')
    await submitFilter(m.host)
    await vi.waitFor(() => expect(window.location.href).toContain('keyword='), { timeout: 5000 })

    expect(window.location.href).not.toContain('secretKey')
    expect(window.location.hash).not.toContain('secretKey')
    expect(window.location.href).not.toContain('top-secret-value-778899')
    expect(window.location.hash).not.toContain('top-secret-value-778899')

    const requestedPaths = new Set(transport.mock.calls.map(([u]) => new URL(String(u), 'http://vamis.local').pathname))
    expect([...requestedPaths]).toEqual([explicitListUrl])
    for (const [rawUrl] of transport.mock.calls) {
      expect(String(rawUrl)).not.toContain('secretKey')
      expect(String(rawUrl)).not.toContain('top-secret-value-778899')
      expect(String(rawUrl)).not.toContain('SecretDevice')
    }
    m.unmount()
  })
})

describe('DoD 6 pro-page fields/dicts/tree 接线与指标卡下钻', () => {
  it.each(['sdk', 'vue'] as const)('pro-page detail 按 fields/dicts 生成 property（字典标签、span、visibleOn）且显式 items 优先 (%s)', async (entry) => {
    registerProRenderers()
    const detailSchema = {
      type: 'pro-page',
      layout: 'detail',
      title: '设备详情',
      data: { code: 'X-100', status: 'pending', showExtra: true },
      dicts: { status: { options: [{ label: '待处理', value: 'pending' }, { label: '已完成', value: 'done' }] } },
      fields: [
        { name: 'code', label: '编号', colSpan: 2 },
        { name: 'status', label: '状态', type: 'select', dict: 'status' },
        { name: 'note', label: '隐藏字段', content: '不应出现', visibleOn: 'showExtra === false' },
      ],
    }
    const pureCompiled = compileProPageNode(detailSchema as never) as SchemaObject
    const items = ((pureCompiled.body as SchemaObject[])[0]!.items) as SchemaObject[]
    expect(items[0]!.span).toBe(2)
    expect(items[1]!.span).toBe(1)

    const m = mountDual(entry, detailSchema)
    await vi.waitFor(() => expect(m.host.querySelector('.vamis-property')).toBeTruthy())
    const propText = () => m.host.querySelector('.vamis-property')!.textContent || ''
    expect(propText()).toContain('编号')
    expect(propText()).toContain('X-100')
    expect(propText()).toContain('状态')
    expect(propText()).toContain('待处理')
    expect(propText()).not.toContain('隐藏字段')
    m.unmount()

    const explicit = {
      type: 'pro-page',
      layout: 'detail',
      items: [{ label: '手写标签', content: '手写内容', span: 1 }],
      fields: [{ name: 'code', label: '自动编号' }],
    }
    const m2 = mountDual(entry, explicit)
    await vi.waitFor(() => expect(m2.host.querySelector('.vamis-property')).toBeTruthy())
    expect(m2.host.querySelector('.vamis-property')!.textContent).toContain('手写标签')
    expect(m2.host.querySelector('.vamis-property')!.textContent).toContain('手写内容')
    expect(m2.host.querySelector('.vamis-property')!.textContent).not.toContain('自动编号')
    m2.unmount()
  })

  it.each(['sdk', 'vue'] as const)('pro-page form 按 fields/dicts 生成表单项 (%s)', async (entry) => {
    registerProRenderers()
    const m = mountDual(entry, {
      type: 'pro-page',
      layout: 'form',
      title: '表单接线',
      fields: [
        { name: 'title', label: '标题', type: 'input-text' },
        { name: 'status', label: '状态', type: 'select', dict: 'status' },
      ],
      dicts: { status: { options: [{ label: '开启', value: 'on' }] } },
    })
    await vi.waitFor(() => expect(m.host.querySelector('input[name="title"]')).toBeTruthy())
    expect(m.host.textContent).toContain('标题')
    expect(m.host.textContent).toContain('状态')
    m.unmount()
  })

  it.each(['sdk', 'vue'] as const)('tree-table 点击左树节点后右侧 CRUD query 含 field=id、page 归 1 且只发 1 次列表请求 (%s)', async (entry) => {
    registerProRenderers()
    const treeUrl = '/api/gb-tree-depts'
    const mock = createWriteMock(seedItems().slice(0, 4))
    const transport = makeTransport(async (ctx) => {
      if (ctx.path === treeUrl) {
        return jsonReply({ status: 0, data: [{ label: '研发部', value: 10 }, { label: '销售部', value: 20 }] })
      }
      if (ctx.path === LIST_PATH) {
        const page = Number(ctx.query.get('page') || 1)
        const perPage = Number(ctx.query.get('perPage') || 2)
        return jsonReply({ status: 0, data: { items: mock.items.slice((page - 1) * perPage, page * perPage), total: mock.items.length } })
      }
      return jsonReply({ status: 0, data: {} })
    })
    const m = mountDual(entry, {
      type: 'pro-page',
      layout: 'tree-table',
      title: '部门右表',
      tree: { source: { url: treeUrl }, field: 'deptId' },
      crudSpec: {
        resource: 'DeptOrder',
        syncLocation: false,
        view: { pageSize: 2, syncLocation: false },
        fields: [{ name: 'title', label: '名称' }],
        actions: { list: { url: LIST_PATH } },
      },
    }, { transport })
    await vi.waitFor(() => expect(Boolean(rowEl(m.host, '设备甲')) && m.host.textContent.includes('研发部')).toBe(true), { timeout: 5000 })
    await gotoPage(m.host, 2)
    await vi.waitFor(() => expect(requestsTo(transport, LIST_PATH, 'GET').at(-1)!.query.get('page')).toBe('2'))

    const beforeClickCount = listGetCount(transport, LIST_PATH)
    const nodeText = [...m.host.querySelectorAll<HTMLElement>('.vamis-tree__text')].find((el) => el.textContent?.trim() === '研发部')
    expect(nodeText).toBeTruthy()
    nodeText!.click()

    await vi.waitFor(() => {
      const last = requestsTo(transport, LIST_PATH, 'GET').at(-1)!
      expect(last.query.get('deptId')).toBe('10')
      expect(last.query.get('page')).toBe('1')
    }, { timeout: 5000 })
    await sleep(80)
    expect(listGetCount(transport, LIST_PATH)).toBe(beforeClickCount + 1)

    const beforeSecond = listGetCount(transport, LIST_PATH)
    const secondNode = [...m.host.querySelectorAll<HTMLElement>('.vamis-tree__text')].find((el) => el.textContent?.trim() === '销售部')!
    secondNode.click()
    await vi.waitFor(() => expect(requestsTo(transport, LIST_PATH, 'GET').at(-1)!.query.get('deptId')).toBe('20'), { timeout: 5000 })
    await sleep(60)
    expect(listGetCount(transport, LIST_PATH)).toBe(beforeSecond + 1)
    m.unmount()
  })

  it.each(['sdk', 'vue'] as const)('compileProStatFilterCards 点击指标卡后目标 CRUD 按 filterField=filterValue 且 page=1 刷新 (%s)', async (entry) => {
    const statCards = compileProStatFilterCards({
      cards: [
        { label: '待处理指标', value: 4, filterField: 'status', filterValue: 'pending' },
        { label: '已完成指标', value: 1, filterField: 'status', filterValue: 'done' },
      ],
      target: 'statTargetCrud',
    })
    const pageSchema = {
      type: 'page',
      body: [
        statCards,
        {
          type: 'crud',
          name: 'statTargetCrud',
          syncLocation: false,
          perPage: 2,
          api: { method: 'get', url: LIST_PATH },
          columns: [{ name: 'title', label: '名称' }],
        },
      ],
    }
    const transport = makeTransport(async (ctx) => {
      if (ctx.path === LIST_PATH) {
        const status = ctx.query.get('status')
        const all = seedItems()
        const filtered = status ? all.filter((i) => i.status === status) : all
        return jsonReply({ status: 0, data: { items: filtered.slice(0, 2), total: filtered.length } })
      }
      return jsonReply({ status: 0, data: {} })
    })
    const m = mountDual(entry, pageSchema, { transport })
    await vi.waitFor(() => expect(rowEl(m.host, '设备甲')).toBeTruthy(), { timeout: 5000 })
    await gotoPage(m.host, 2)
    expect(requestsTo(transport, LIST_PATH, 'GET').at(-1)!.query.get('page')).toBe('2')

    const cardBody = [...m.host.querySelectorAll<HTMLElement>('.vamis-card')].find((el) => el.textContent?.includes('待处理指标'))?.querySelector<HTMLElement>('.vamis-card-body')
    expect(cardBody).toBeTruthy()
    const before = listGetCount(transport, LIST_PATH)
    cardBody!.click()
    await vi.waitFor(() => {
      const last = requestsTo(transport, LIST_PATH, 'GET').at(-1)!
      expect(last.query.get('status')).toBe('pending')
      expect(last.query.get('page')).toBe('1')
    }, { timeout: 5000 })
    await sleep(60)
    expect(listGetCount(transport, LIST_PATH)).toBe(before + 1)

    const secondCard = [...m.host.querySelectorAll<HTMLElement>('.vamis-card')].find((el) => el.textContent?.includes('已完成指标'))!.querySelector<HTMLElement>('.vamis-card-body')!
    const before2 = listGetCount(transport, LIST_PATH)
    secondCard.click()
    await vi.waitFor(() => expect(requestsTo(transport, LIST_PATH, 'GET').at(-1)!.query.get('status')).toBe('done'), { timeout: 5000 })
    await sleep(60)
    expect(listGetCount(transport, LIST_PATH)).toBe(before2 + 1)
    m.unmount()
  })
})

describe('C10（DoD 8）自定义 Block biz-score 与 compileResourceCrud 协同及作用域隔离', () => {
  function createScoreComponent(markerClass: string) {
    return defineComponent({
      props: {
        schema: { type: Object as PropType<SchemaObject>, required: true },
        disabled: { type: Boolean, default: false },
      },
      setup(props) {
        const valueApi = useBlockValue(() => props.schema)
        return () => {
          const propsBag = (props.schema.props as Rec | undefined) || {}
          const max = props.schema.max ?? propsBag.max ?? ''
          const prefix = props.schema.prefix ?? propsBag.prefix ?? ''
          const isDis = props.disabled || valueApi.disabled.value
          return h('input', {
            type: 'number',
            class: `biz-score-input ${markerClass}`,
            value: valueApi.value.value === undefined || valueApi.value.value === null ? '' : valueApi.value.value,
            disabled: isDis,
            'data-max': String(max),
            'data-prefix': String(prefix),
            'data-disabled': isDis ? '1' : '0',
            onInput: (e: Event) => {
              const raw = (e.target as HTMLInputElement).value
              valueApi.setValue(raw === '' ? undefined : Number(raw))
            },
          })
        }
      },
    })
  }

  function blockDef(markerClass: string) {
    return defineVamisBlock({
      type: 'biz-score',
      component: createScoreComponent(markerClass),
      contract: {
        protocol: 1,
        name: '业务评分输入',
        description: 'C10 验收用自定义评分 Block',
        formItem: true,
        propsSchema: { type: 'object', additionalProperties: true },
      },
    })
  }

  function bizCrudSpec(extraField: Rec = {}): Rec {
    return {
      resource: 'ScoredItem',
      syncLocation: false,
      fields: [
        { name: 'title', label: '名称', type: 'input-text', filterable: false },
        { name: 'score', label: '评分', type: 'biz-score', required: true, formProps: { max: 50, prefix: 'P' }, ...extraField },
      ],
      actions: { list: { url: LIST_PATH }, create: { url: CREATE_PATH, method: 'post' }, update: { url: UPDATE_PATH, method: 'post' } },
    }
  }

  it.each(['sdk', 'vue'] as const)('biz-score 表单读写/白名单提交/required 生效，列表列解耦为纯文本且 display.list 显式片段优先 (%s)', async (entry) => {
    registerProRenderers()
    const def = blockDef('impl-main')
    const spec = bizCrudSpec()
    const compiled = compileResourceCrud(spec as never) as SchemaObject
    const scoreCol = (compiled.columns as SchemaObject[]).find((c) => c.name === 'score')!
    expect(scoreCol).toEqual({ name: 'score', label: '评分' }) // 纯文本列，无 type

    const withDisplay = compileResourceCrud(bizCrudSpec({ display: { list: { type: 'tag' } } }) as never) as SchemaObject
    const tagCol = (withDisplay.columns as SchemaObject[]).find((c) => c.name === 'score')!
    expect(tagCol).toMatchObject({ type: 'tag', name: 'score', label: '评分' })

    const transport = makeTransport(async (ctx) => {
      if (ctx.path === LIST_PATH) {
        return jsonReply({ status: 0, data: { items: [{ id: 1, title: '行一', score: 12 }], total: 1 } })
      }
      if (ctx.path === CREATE_PATH) return jsonReply({ status: 0, msg: 'ok', data: {} })
      return jsonReply({ status: 0, msg: 'ok', data: {} })
    })
    const m = mountDual(entry, { type: 'pro-resource', crudSpec: spec }, {
      transport,
      renderers: { 'biz-score': def.renderer },
    })
    await vi.waitFor(() => expect(rowEl(m.host, '行一')).toBeTruthy(), { timeout: 5000 })
    // 列表单元格无 Block 输入框，显示原始值文本
    expect(m.host.querySelectorAll('tbody input.biz-score-input').length).toBe(0)
    expect(rowEl(m.host, '行一')!.textContent).toContain('12')

    // display.list: { type: 'tag' } 挂载验证（另挂一份）
    const mTag = mountDual(entry, { type: 'pro-resource', crudSpec: bizCrudSpec({ display: { list: { type: 'tag' } } }) }, {
      transport,
      renderers: { 'biz-score': def.renderer },
    })
    await vi.waitFor(() => expect(rowEl(mTag.host, '行一')).toBeTruthy(), { timeout: 5000 })
    expect(mTag.host.querySelectorAll('tbody input.biz-score-input').length).toBe(0)
    mTag.unmount()

    // 新建表单：组件正常渲染、max/prefix 透传可读
    hostBtn(m.host, '新建')!.click()
    await vi.waitFor(() => expect(topOverlay()?.querySelector('.biz-score-input')).toBeTruthy())
    const scoreInput = topOverlay()!.querySelector<HTMLInputElement>('.biz-score-input')!
    expect(scoreInput.getAttribute('data-max')).toBe('50')
    expect(scoreInput.getAttribute('data-prefix')).toBe('P')

    // required 为空时拦截提交：0 写请求且弹层不关
    const writesBeforeEmpty = writeCount(transport)
    overlayBtn('确认')!.click()
    await settle(100)
    expect(writeCount(transport)).toBe(writesBeforeEmpty)
    expect(topOverlay()).toBeTruthy()

    // 输入 score=42 提交：白名单携带 score
    await typeInto(scoreInput, '42')
    await settle(20)
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(requestsTo(transport, CREATE_PATH, 'POST')).toHaveLength(1), { timeout: 5000 })
    const body = requestsTo(transport, CREATE_PATH, 'POST')[0]!.body
    expect('score' in body).toBe(true)
    expect(Number(body.score)).toBe(42)
    await vi.waitFor(() => expect(topOverlay()).toBeUndefined(), { timeout: 5000 })
    m.unmount()

    // disabledOn 生效（表达式基于当前行字段 title 求值）
    const mDis = mountDual(entry, { type: 'pro-resource', crudSpec: bizCrudSpec({ disabledOn: "title === '行一'" }) }, {
      transport,
      renderers: { 'biz-score': def.renderer },
    })
    await vi.waitFor(() => expect(rowEl(mDis.host, '行一')).toBeTruthy(), { timeout: 5000 })
    rowBtn(mDis.host, '行一', '编辑')!.click()
    await vi.waitFor(() => expect(topOverlay()?.querySelector('.biz-score-input')).toBeTruthy())
    expect((topOverlay()!.querySelector<HTMLInputElement>('.biz-score-input')!).disabled).toBe(true)
    mDis.unmount()
  })

  it('局部 :renderers 与 embed renderers 作用域隔离：A/B 不串染、卸载互不影响、全局 resolveRenderer 始终为 null', async () => {
    const defA = blockDef('impl-a')
    const defB = blockDef('impl-b')
    const formSchema = { type: 'form', wrapWithPanel: true, body: [{ type: 'biz-score', name: 'score', label: '评分' }] }

    expect(resolveRenderer('biz-score')).toBeNull()
    const mA = mountDual('vue', formSchema, { renderers: { 'biz-score': defA.renderer } })
    const mB = mountDual('vue', formSchema, { renderers: { 'biz-score': defB.renderer } })
    await vi.waitFor(() => expect(mA.host.querySelector('.impl-a') && mB.host.querySelector('.impl-b')).toBeTruthy())
    expect(mA.host.querySelector('.impl-b')).toBeNull()
    expect(mB.host.querySelector('.impl-a')).toBeNull()
    expect(resolveRenderer('biz-score')).toBeNull()

    mA.unmount()
    await settle(20)
    expect(mB.host.querySelector('.impl-b')).toBeTruthy()
    expect(resolveRenderer('biz-score')).toBeNull()

    // vamis.embed renderers 注入
    const mEmbed = mountDual('sdk', formSchema, { renderers: { 'biz-score': defA.renderer } })
    await vi.waitFor(() => expect(mEmbed.host.querySelector('.impl-a')).toBeTruthy())
    expect(mEmbed.host.querySelector('.impl-b')).toBeNull()
    expect(resolveRenderer('biz-score')).toBeNull()
    mB.unmount()
    mEmbed.unmount()
    expect(resolveRenderer('biz-score')).toBeNull()
  })

  it('validateProBindings customTypes 白名单精确命中 Block 节点路径，formProps 函数/adaptor/onClick 编译抛错，包依赖边界合规', () => {
    const spec = bizCrudSpec()
    const compiled = compileResourceCrud(spec as never) as SchemaObject
    expect(validateProBindings(compiled, { customTypes: ['biz-score'] })).toEqual([])
    const diags = validateProBindings(compiled)
    expect(diags.length).toBeGreaterThan(0)
    expect(diags.every((d) => d.type === 'biz-score' && d.level === 'error')).toBe(true)
    expect(diags.some((d) => d.path.includes('dialog') && d.path.endsWith('.body[1]'))).toBe(true)

    for (const badFormProps of [{ max: () => 1 }, { adaptor: 'fn' }, { onClick: 'fn' }]) {
      expect(() => compileResourceCrud(bizCrudSpec({ formProps: badFormProps }) as never)).toThrow(ProCompileError)
    }

    const pkg = proPkgJson as unknown as Rec
    expect(Object.keys((pkg.dependencies || {}) as Rec)).toEqual([])
    const devDeps = Object.keys((pkg.devDependencies || {}) as Rec).filter((k) => k.startsWith('@maxid-open/'))
    expect(devDeps).toEqual(['@maxid-open/vamis-core'])
  })
})
