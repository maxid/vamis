// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import {
  createProtocolFetcher,
  getRenderers,
  resolveRenderer,
  type PlainObject,
  type SchemaObject,
  type UiTemplate,
} from '@maxid-open/vamis-core'
import { computeSchemaHash, instantiateSchemaTemplate, validateTemplate } from '@maxid-open/vamis-core/template'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'
import { TemplateParamsPanel, type TemplateParamsApplyPayload } from '@maxid-open/vamis/template-panel'
import {
  PRO_CRUD_RESOURCE_TEMPLATE,
  PRO_DETAIL_TEMPLATE,
  PRO_PREFERENCES_FORM_TEMPLATE,
} from '@maxid-open/vamis-pro'
import { embed, type EmbedEnv } from '../src/embed'

type Rec = Record<string, any>
type Entry = 'vue' | 'sdk'
type Fetcher = NonNullable<EmbedEnv['fetcher']>

const cleanups: Array<() => void> = []

afterEach(async () => {
  while (cleanups.length) cleanups.pop()?.()
  await settle(40)
  document.body.innerHTML = ''
  window.history.replaceState({}, '', '/index.html')
  vi.restoreAllMocks()
})

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function settle(ms = 25) {
  for (let i = 0; i < 4; i++) await nextTick()
  if (ms > 0) await sleep(ms)
  await nextTick()
}

function instantiate(template: UiTemplate, params: Record<string, unknown> = {}): SchemaObject {
  const res = instantiateSchemaTemplate(template, params)
  if (!res.ok) throw new Error(`实例化失败: ${res.code} ${res.jsonPointer} ${res.message}`)
  return res.schema
}

function serializeSchema(schema: unknown): SchemaObject {
  return JSON.parse(JSON.stringify(schema)) as SchemaObject
}

function mountRuntime(
  entry: Entry,
  schema: SchemaObject,
  opts: { data?: PlainObject; fetcher?: Fetcher; notify?: ReturnType<typeof vi.fn> } = {},
) {
  const host = document.createElement('div')
  host.setAttribute('data-e1-template-probe', '')
  document.body.appendChild(host)
  const notify = opts.notify ?? vi.fn()
  const fetcher: Fetcher = opts.fetcher ?? (async () => ({ status: 0, msg: '', data: {} }))
  const runtimeEnv = { fetcher, notify, locale: 'zh-CN', parseLocation: false }
  let unmountRaw: () => void

  if (entry === 'sdk') {
    const handle = embed(host, schema, { data: opts.data, locale: 'zh-CN' }, { ...runtimeEnv })
    unmountRaw = () => handle.unmount()
  } else {
    const app: App = createApp(
      defineComponent({
        setup() {
          return () => h(VamisRoot, { schema, data: opts.data, locale: 'zh-CN', env: runtimeEnv })
        },
      }),
    )
    app.use(createPinia())
    app.mount(host)
    unmountRaw = () => app.unmount()
  }

  let done = false
  const unmount = () => {
    if (done) return
    done = true
    unmountRaw()
    host.remove()
  }
  cleanups.push(unmount)
  return { host, unmount, notify }
}

function mountPanel(props: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app: App = createApp({
    render: () => h(TemplateParamsPanel as never, props as never),
  })
  app.use(createPinia())
  app.mount(host)
  const unmount = () => {
    app.unmount()
    host.remove()
  }
  cleanups.push(unmount)
  return { host, unmount }
}

async function typeInto(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
}

function hostBtn(host: ParentNode, label: string): HTMLButtonElement | undefined {
  return [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === label)
}

function topDialog(): HTMLElement | undefined {
  const all = document.querySelectorAll<HTMLElement>('[data-vamis-overlay="dialog"]')
  return all.length ? all[all.length - 1] : undefined
}

function overlayBtn(label: string): HTMLButtonElement | undefined {
  const dialog = topDialog()
  return dialog ? hostBtn(dialog, label) : undefined
}

function overlayInput(name: string): HTMLInputElement | undefined {
  return topDialog()?.querySelector<HTMLInputElement>(`input[name="${name}"]`) ?? undefined
}

function assertCleanRendererHost(host: HTMLElement) {
  expect(host.querySelector('[data-slot="unknown-renderer"]')).toBeNull()
  expect(host.querySelector('.vamis-renderer-error')).toBeNull()
}

function assertNoProRenderers() {
  expect(resolveRenderer('pro-admin')).toBeNull()
  expect(resolveRenderer('pro-resource')).toBeNull()
  expect(resolveRenderer('pro-page')).toBeNull()
  expect(resolveRenderer('pro-login')).toBeNull()
}

interface CrudRoute {
  listPath: string
  createPath: string
  seed: Array<Rec>
}

function jsonResponse(body: unknown, httpStatus = 200) {
  return new Response(JSON.stringify(body), {
    status: httpStatus,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

function createCrudBackend(routes: CrudRoute[]) {
  const rows = new Map<string, Rec[]>()
  const createToList = new Map<string, string>()
  const listPaths = new Set<string>()
  for (const r of routes) {
    rows.set(r.listPath, structuredClone(r.seed))
    createToList.set(r.createPath, r.listPath)
    listPaths.add(r.listPath)
  }
  const failNextCreate = new Set<string>()

  const transport = vi.fn(async (rawUrl: string, init: RequestInit = {}) => {
    const u = new URL(String(rawUrl), 'http://vamis.local')
    const path = u.pathname
    const method = String(init.method || 'GET').toUpperCase()
    if (method === 'GET' && (listPaths.has(path) || path.startsWith('/api/e1-iter-list-'))) {
      const items = rows.get(path) || [{ id: 1, title: `行-${path}`, status: 'active' }]
      return jsonResponse({ status: 0, msg: '', data: { items: items.map((x) => ({ ...x })), total: items.length } })
    }
    if (method === 'POST' && createToList.has(path)) {
      if (failNextCreate.has(path)) {
        failNextCreate.delete(path)
        return jsonResponse({ status: 7, msg: '模拟新建失败', data: null })
      }
      const body = JSON.parse(String(init.body || '{}')) as Rec
      const listPath = createToList.get(path)!
      const list = rows.get(listPath) || []
      const id = 1000 + list.length + 1
      list.unshift({ id, title: String(body.title ?? ''), status: String(body.status ?? 'active') })
      rows.set(listPath, list)
      return jsonResponse({ status: 0, msg: '', data: { id } })
    }
    if (method === 'GET') {
      return jsonResponse({ status: 0, msg: '', data: { items: [], total: 0 } })
    }
    return jsonResponse({ status: 404, msg: '未绑定接口', data: null }, 404)
  })

  const fetcher = createProtocolFetcher({
    defaultService: {
      format: 'vamis',
      isList: (api) => {
        const p = String(api.url || '').split('?')[0]
        return listPaths.has(p) || p.startsWith('/api/e1-iter-list-')
      },
    },
    timeoutMs: 5000,
    transport,
  })

  const countCalls = (path?: string, method?: string) =>
    transport.mock.calls.filter(([rawUrl, init]) => {
      const u = new URL(String(rawUrl), 'http://vamis.local')
      if (path && u.pathname !== path) return false
      const m = String((init as RequestInit | undefined)?.method || 'GET').toUpperCase()
      return method ? m === method.toUpperCase() : true
    }).length

  return {
    transport,
    fetcher,
    failNextCreate,
    listGetCount: (path: string) => countCalls(path, 'GET'),
    postCount: (path?: string) => countCalls(path, 'POST'),
  }
}

function overlayResidualCount() {
  return document.body.querySelectorAll('[data-vamis-overlay], [role="dialog"], [data-slot="dialog-overlay"]').length
}

function createRealTimerTracker() {
  const timeouts = new Set<unknown>()
  const intervals = new Set<unknown>()
  const g = globalThis as unknown as Record<string, (...args: never[]) => unknown>
  const orig = {
    setTimeout: g.setTimeout,
    clearTimeout: g.clearTimeout,
    setInterval: g.setInterval,
    clearInterval: g.clearInterval,
  }

  g.setTimeout = ((handler: unknown, timeout?: number, ...args: unknown[]) => {
    let id: unknown
    const cb =
      typeof handler === 'function'
        ? (...cbArgs: unknown[]) => {
            timeouts.delete(id)
            ;(handler as (...cbArgs: unknown[]) => void)(...cbArgs)
          }
        : handler
    id = orig.setTimeout!(cb as never, timeout as never, ...(args as never[]))
    timeouts.add(id)
    return id
  }) as never

  g.clearTimeout = ((id: unknown) => {
    timeouts.delete(id)
    return orig.clearTimeout!(id as never)
  }) as never

  g.setInterval = ((handler: unknown, timeout?: number, ...args: unknown[]) => {
    const id = orig.setInterval!(handler as never, timeout as never, ...(args as never[]))
    intervals.add(id)
    return id
  }) as never

  g.clearInterval = ((id: unknown) => {
    intervals.delete(id)
    return orig.clearInterval!(id as never)
  }) as never

  return {
    snapshot: () => ({ pendingTimeouts: timeouts.size, activeIntervals: intervals.size }),
    restore: () => {
      g.setTimeout = orig.setTimeout!
      g.clearTimeout = orig.clearTimeout!
      g.setInterval = orig.setInterval!
      g.clearInterval = orig.clearInterval!
    },
  }
}

describe('E-1 脱离 Pro 的模板契约与第 0 档 TemplateParamsPanel 联测', () => {
  it('包根导出三个模板 validateTemplate 全过，当前环境 pro-* 渲染器均未注册', () => {
    for (const t of [PRO_CRUD_RESOURCE_TEMPLATE, PRO_DETAIL_TEMPLATE, PRO_PREFERENCES_FORM_TEMPLATE]) {
      const vt = validateTemplate(t)
      expect(vt.diagnostics.filter((d) => d.severity === 'error')).toEqual([])
      expect(vt.valid).toBe(true)
    }
    assertNoProRenderers()
  })

  it('CRUD 模板第 0 档面板：参数控件渲染、草稿预览、确认 apply 载荷已含实例化纯原生 Schema', async () => {
    const backend = createCrudBackend([
      {
        listPath: '/api/template-items-e1',
        createPath: '/api/template-items-e1/create',
        seed: [{ id: 1, title: '面板预览初始行', status: 'active' }],
      },
    ])
    const applies: TemplateParamsApplyPayload[] = []
    const { host } = mountPanel({
      template: PRO_CRUD_RESOURCE_TEMPLATE,
      showPreview: true,
      vamisEnv: { fetcher: backend.fetcher, notify: vi.fn(), locale: 'zh-CN' },
      onApply: (p: TemplateParamsApplyPayload) => applies.push(p),
    })
    await settle()

    expect(host.querySelector('[data-template-panel]')).toBeTruthy()
    expect(host.querySelector('.vamis-editor-shell')).toBeNull()
    const paramNames = Object.keys((PRO_CRUD_RESOURCE_TEMPLATE.spec.params as Rec).properties)
    for (const name of paramNames) {
      expect(host.querySelector(`input[name="${name}"]`), `参数控件 input[name="${name}"]`).toBeTruthy()
    }
    expect(host.querySelector<HTMLInputElement>('input[name="listUrl"]')!.value).toBe('/api/items')

    await typeInto(host.querySelector<HTMLInputElement>('input[name="listUrl"]')!, '/api/template-items-e1')
    await typeInto(host.querySelector<HTMLInputElement>('input[name="pageTitle"]')!, 'E1面板资源页')
    await typeInto(host.querySelector<HTMLInputElement>('input[name="crudName"]')!, 'CrudPanelE1')
    await typeInto(host.querySelector<HTMLInputElement>('input[name="createUrl"]')!, '/api/template-items-e1/create')
    await settle()

    expect(applies).toHaveLength(0)
    expect(host.querySelector('[data-template-panel-preview]')?.textContent).toContain('E1面板资源页')

    ;(host.querySelector('[data-template-panel-apply]') as HTMLButtonElement).click()
    await settle()

    expect(applies).toHaveLength(1)
    const payload = applies[0]!
    expect(payload.params.listUrl).toBe('/api/template-items-e1')
    expect(payload.params.crudName).toBe('CrudPanelE1')
    const schema = payload.schema as Rec
    expect(schema.title).toBe('E1面板资源页')
    expect(schema.body[0].api).toEqual({ url: '/api/template-items-e1' })
    expect(schema.body[0].name).toBe('CrudPanelE1')
    expect(schema.body[0].headerToolbar[0].dialog.body.onEvent.submitSucc.actions[0].target).toBe('CrudPanelE1')
    expect(payload.forceReset).toBe(false)
    expect(payload.hash).toBe(computeSchemaHash(payload.schema))
    expect(payload.baseSchemaHash).toBe(payload.hash)

    // 交叉核对：面板内部已调用 instantiateSchemaTemplate，直接用 payload.params 调纯函数结果一致
    const direct = instantiate(PRO_CRUD_RESOURCE_TEMPLATE, payload.params)
    expect(JSON.parse(JSON.stringify(direct))).toEqual(JSON.parse(JSON.stringify(payload.schema)))
    assertNoProRenderers()
  })

  it('详情模板与偏好设置模板经第 0 档面板填参并 apply，产出已替换参数的实例化 Schema', async () => {
    const detailApplies: TemplateParamsApplyPayload[] = []
    const detailPanel = mountPanel({
      template: PRO_DETAIL_TEMPLATE,
      showPreview: false,
      onApply: (p: TemplateParamsApplyPayload) => detailApplies.push(p),
    })
    await settle()
    for (const name of Object.keys((PRO_DETAIL_TEMPLATE.spec.params as Rec).properties)) {
      expect(detailPanel.host.querySelector(`input[name="${name}"]`), `详情参数控件 ${name}`).toBeTruthy()
    }
    await typeInto(detailPanel.host.querySelector<HTMLInputElement>('input[name="detailTitle"]')!, 'E1面板详情页')
    await typeInto(detailPanel.host.querySelector<HTMLInputElement>('input[name="nameLabel"]')!, 'E1名称标签')
    ;(detailPanel.host.querySelector('[data-template-panel-apply]') as HTMLButtonElement).click()
    await settle()
    expect(detailApplies).toHaveLength(1)
    expect((detailApplies[0]!.schema as Rec).title).toBe('E1面板详情页')
    expect((detailApplies[0]!.schema as Rec).body[0].items[0].label).toBe('E1名称标签')
    detailPanel.unmount()

    const prefApplies: TemplateParamsApplyPayload[] = []
    const prefPanel = mountPanel({
      template: PRO_PREFERENCES_FORM_TEMPLATE,
      showPreview: false,
      onApply: (p: TemplateParamsApplyPayload) => prefApplies.push(p),
    })
    await settle()
    expect(prefPanel.host.querySelector('input[name="formTitle"]')).toBeTruthy()
    expect(prefPanel.host.querySelector('.vamis-switch')).toBeTruthy()
    expect(prefPanel.host.textContent).toContain('默认开启深色模式')
    await typeInto(prefPanel.host.querySelector<HTMLInputElement>('input[name="formTitle"]')!, 'E1面板偏好页')
    await typeInto(prefPanel.host.querySelector<HTMLInputElement>('input[name="displayNameLabel"]')!, 'E1显示名标签')
    await typeInto(prefPanel.host.querySelector<HTMLInputElement>('input[name="defaultDisplayName"]')!, '面板默认名')
    ;(prefPanel.host.querySelector('[data-template-panel-apply]') as HTMLButtonElement).click()
    await settle()
    expect(prefApplies).toHaveLength(1)
    const prefSchema = prefApplies[0]!.schema as Rec
    expect(prefSchema.title).toBe('E1面板偏好页')
    expect(prefSchema.body[0].body[0].label).toBe('E1显示名标签')
    expect(prefSchema.body[0].data.displayName).toBe('面板默认名')
    expect(prefPanel.host.querySelector('[data-template-panel-error]')).toBeNull()
    assertNoProRenderers()
  })
})

describe('E-1 同环境重复实例化隔离与脱离 Pro 双入口运行', () => {
  it.each(['vue', 'sdk'] as const)('入口 %s：相同模板相同 id 实例 A/B 并列同页挂载，A 提交只定点刷新 A 不串 B', async (entry) => {
    const schemaA = instantiate(PRO_CRUD_RESOURCE_TEMPLATE, {
      crudName: 'CrudA',
      pageTitle: '隔离列表A',
      listUrl: '/api/tpl-a',
      createUrl: '/api/tpl-create-a',
      createButtonLabel: '新建A',
    })
    const schemaB = instantiate(PRO_CRUD_RESOURCE_TEMPLATE, {
      crudName: 'CrudB',
      pageTitle: '隔离列表B',
      listUrl: '/api/tpl-b',
      createUrl: '/api/tpl-create-b',
      createButtonLabel: '新建B',
    })
    const combined: SchemaObject = {
      type: 'page',
      title: '双实例隔离页',
      body: [schemaA, schemaB],
    }
    const backend = createCrudBackend([
      { listPath: '/api/tpl-a', createPath: '/api/tpl-create-a', seed: [{ id: 11, title: 'ROW-A-初始行', status: 'active' }] },
      { listPath: '/api/tpl-b', createPath: '/api/tpl-create-b', seed: [{ id: 22, title: 'ROW-B-初始行', status: 'active' }] },
    ])
    const m = mountRuntime(entry, serializeSchema(combined), { fetcher: backend.fetcher })
    await vi.waitFor(() => {
      expect(m.host.textContent).toContain('ROW-A-初始行')
      expect(m.host.textContent).toContain('ROW-B-初始行')
    }, { timeout: 5000 })
    await settle(50)
    assertCleanRendererHost(m.host)
    assertNoProRenderers()

    const aGetsBefore = backend.listGetCount('/api/tpl-a')
    const bGetsBefore = backend.listGetCount('/api/tpl-b')
    expect(aGetsBefore).toBeGreaterThanOrEqual(1)
    expect(bGetsBefore).toBeGreaterThanOrEqual(1)

    hostBtn(m.host, '新建A')!.click()
    await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy(), { timeout: 5000 })
    await typeInto(overlayInput('title')!, 'A实例新建成功标题')
    overlayBtn('确认')!.click()

    await vi.waitFor(() => expect(backend.postCount('/api/tpl-create-a')).toBe(1), { timeout: 5000 })
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 5000 })
    await vi.waitFor(() => expect(m.host.textContent).toContain('A实例新建成功标题'), { timeout: 5000 })
    await settle(60)

    expect(backend.listGetCount('/api/tpl-a')).toBe(aGetsBefore + 1)
    expect(backend.listGetCount('/api/tpl-b')).toBe(bGetsBefore)
    expect(backend.postCount('/api/tpl-create-b')).toBe(0)
    m.unmount()
  })

  it.each(['vue', 'sdk'] as const)('入口 %s：CRUD 实例化产物脱离 Pro 跑通 WRITE-01（取消 0 POST、成功刷新、失败保留弹窗与输入）', async (entry) => {
    const listPath = `/api/e1-dual-items-${entry}`
    const createPath = `/api/e1-dual-create-${entry}`
    const schema = instantiate(PRO_CRUD_RESOURCE_TEMPLATE, {
      crudName: `DualCrud_${entry}`,
      pageTitle: `双入口CRUD标题-${entry}`,
      listUrl: listPath,
      createUrl: createPath,
      createButtonLabel: `新建E1-${entry}`,
    })
    const backend = createCrudBackend([
      { listPath, createPath, seed: [{ id: 1, title: `E1初始行-${entry}`, status: 'active' }] },
    ])
    const m = mountRuntime(entry, serializeSchema(schema), { fetcher: backend.fetcher })
    await vi.waitFor(() => expect(m.host.textContent).toContain(`E1初始行-${entry}`), { timeout: 5000 })
    assertCleanRendererHost(m.host)
    assertNoProRenderers()

    const createBtnLabel = `新建E1-${entry}`
    const getsInitial = backend.listGetCount(listPath)

    // 1. 打开弹窗点取消：0 POST、不刷新列表
    hostBtn(m.host, createBtnLabel)!.click()
    await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy(), { timeout: 5000 })
    await typeInto(overlayInput('title')!, '取消不应提交')
    overlayBtn('取消')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 5000 })
    await settle(30)
    expect(backend.postCount(createPath)).toBe(0)
    expect(backend.listGetCount(listPath)).toBe(getsInitial)

    // 2. 填表确认成功：POST 发出，成功后弹窗关闭且列表重新拉取并展示新行
    hostBtn(m.host, createBtnLabel)!.click()
    await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy(), { timeout: 5000 })
    await typeInto(overlayInput('title')!, `E1成功新建行-${entry}`)
    overlayBtn('确认')!.click()
    await vi.waitFor(() => expect(backend.postCount(createPath)).toBe(1), { timeout: 5000 })
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 5000 })
    await vi.waitFor(() => expect(m.host.textContent).toContain(`E1成功新建行-${entry}`), { timeout: 5000 })
    expect(backend.listGetCount(listPath)).toBeGreaterThan(getsInitial)

    // 3. 模拟业务码失败：弹窗不关闭、输入保留、列表不重拉
    backend.failNextCreate.add(createPath)
    hostBtn(m.host, createBtnLabel)!.click()
    await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy(), { timeout: 5000 })
    await typeInto(overlayInput('title')!, '失败保留输入值')
    const getsBeforeFail = backend.listGetCount(listPath)
    const errBefore = m.notify.mock.calls.filter((c) => c[0] === 'error').length
    overlayBtn('确认')!.click()

    await vi.waitFor(() => expect(backend.postCount(createPath)).toBe(2), { timeout: 5000 })
    await settle(80)
    expect(topDialog()).toBeTruthy()
    expect(overlayInput('title')!.value).toBe('失败保留输入值')
    expect(backend.listGetCount(listPath)).toBe(getsBeforeFail)
    expect(m.notify.mock.calls.filter((c) => c[0] === 'error').length).toBeGreaterThan(errBefore)

    m.unmount()
    await settle(30)
    expect(document.body.querySelector('[data-e1-template-probe]')).toBeNull()
    assertNoProRenderers()
  })

  it.each(['vue', 'sdk'] as const)('入口 %s：详情与偏好设置产物脱离 Pro 用传入 data 渲染字段、switch 生效且输入可写', async (entry) => {
    const detailSchema = instantiate(PRO_DETAIL_TEMPLATE, {
      detailTitle: `独立详情标题-${entry}`,
      nameLabel: `独立名称标签-${entry}`,
      statusLabel: '独立状态标签',
    })
    const detailBackend = createCrudBackend([])
    const detailMount = mountRuntime(entry, serializeSchema(detailSchema), {
      data: { name: `E1详情实体-${entry}`, status: '运行中', owner: '林工' },
      fetcher: detailBackend.fetcher,
    })
    await vi.waitFor(() => expect(detailMount.host.textContent).toContain(`独立详情标题-${entry}`), { timeout: 5000 })
    expect(detailMount.host.querySelector('.vamis-property')).toBeTruthy()
    expect(detailMount.host.textContent).toContain(`独立名称标签-${entry}`)
    expect(detailMount.host.textContent).toContain(`E1详情实体-${entry}`)
    expect(detailMount.host.textContent).toContain('运行中')
    expect(detailMount.host.textContent).toContain('林工')
    assertCleanRendererHost(detailMount.host)
    expect(detailBackend.transport.mock.calls.length).toBe(0)
    detailMount.unmount()

    const prefSchema = instantiate(PRO_PREFERENCES_FORM_TEMPLATE, {
      formTitle: `独立偏好标题-${entry}`,
      displayNameLabel: `独立显示名-${entry}`,
      defaultDisplayName: '初始偏好名',
      defaultDarkMode: true,
      defaultTheme: 'dark',
    })
    const prefMount = mountRuntime(entry, serializeSchema(prefSchema))
    await vi.waitFor(() => expect(prefMount.host.querySelector('input[name="displayName"]')).toBeTruthy(), { timeout: 5000 })
    expect(prefMount.host.textContent).toContain(`独立偏好标题-${entry}`)
    expect(prefMount.host.textContent).toContain(`独立显示名-${entry}`)
    expect(prefMount.host.textContent).toContain('深色模式')
    expect(prefMount.host.querySelector('.vamis-switch')).toBeTruthy()
    expect(prefMount.host.querySelector('.vamis-switch.is-checked')).toBeTruthy()
    const input = prefMount.host.querySelector<HTMLInputElement>('input[name="displayName"]')!
    expect(input.value).toBe('初始偏好名')
    await typeInto(input, '改写后的偏好名')
    await settle()
    expect(input.value).toBe('改写后的偏好名')
    assertCleanRendererHost(prefMount.host)
    prefMount.unmount()
    assertNoProRenderers()
  })
})

describe('E-1 连续 50 次实例化/挂载/卸载资源基线', () => {
  it('轮换三模板连续 50 次实例化/挂载/卸载：参数逐次生效，DOM、弹层、定时器与全局渲染器注册表回基线', async () => {
    const tracker = createRealTimerTracker()
    try {
      const backend = createCrudBackend([])

      // 预热一次以消除一次性惰性挂载副作用，再记录基线
      const warm = mountRuntime('vue', instantiate(PRO_PREFERENCES_FORM_TEMPLATE, { formTitle: '预热挂载' }), { fetcher: backend.fetcher })
      await vi.waitFor(() => expect(warm.host.textContent).toContain('预热挂载'))
      warm.unmount()
      await settle(50)

      const baseline = {
        timers: tracker.snapshot(),
        rendererRegistryCount: getRenderers().length,
        probeNodes: document.querySelectorAll('[data-e1-template-probe]').length,
        overlayNodes: overlayResidualCount(),
        bodyElements: document.body.getElementsByTagName('*').length,
        bodyChildNodes: document.body.childNodes.length,
      }

      for (let i = 1; i <= 50; i++) {
        const kind = i % 3
        let schema: SchemaObject
        let marker: string
        if (kind === 1) {
          marker = `迭代CRUD页-${i}`
          schema = instantiate(PRO_CRUD_RESOURCE_TEMPLATE, {
            crudName: `CrudIter${i}`,
            pageTitle: marker,
            listUrl: `/api/e1-iter-list-${i}`,
            createUrl: `/api/e1-iter-create-${i}`,
          })
        } else if (kind === 2) {
          marker = `迭代详情页-${i}`
          schema = instantiate(PRO_DETAIL_TEMPLATE, { detailTitle: marker })
        } else {
          marker = `迭代偏好页-${i}`
          schema = instantiate(PRO_PREFERENCES_FORM_TEMPLATE, { formTitle: marker })
        }

        const m = mountRuntime((i % 2 === 0 ? 'vue' : 'sdk') as Entry, serializeSchema(schema), { fetcher: backend.fetcher })
        await vi.waitFor(() => expect(m.host.textContent).toContain(marker), { timeout: 5000 })
        m.unmount()
        expect(m.host.innerHTML).toBe('')
        expect(document.querySelectorAll('[data-e1-template-probe]')).toHaveLength(0)
      }

      await settle(80)
      const after = {
        timers: tracker.snapshot(),
        rendererRegistryCount: getRenderers().length,
        probeNodes: document.querySelectorAll('[data-e1-template-probe]').length,
        overlayNodes: overlayResidualCount(),
        bodyElements: document.body.getElementsByTagName('*').length,
        bodyChildNodes: document.body.childNodes.length,
      }
      expect(after).toEqual(baseline)
      expect(after.timers).toEqual({ pendingTimeouts: 0, activeIntervals: 0 })
      expect(after.probeNodes).toBe(0)
      expect(after.overlayNodes).toBe(0)
      assertNoProRenderers()
      console.log('[E1 50x baseline]', JSON.stringify({ iterations: 50, baseline, after }))
    } finally {
      tracker.restore()
    }
  })

  it('额外 10 次打开新建弹窗再取消关闭再卸载：无弹层/Teleport 节点残留、0 新建 POST', async () => {
    const listPath = '/api/e1-dialog-loop-list'
    const createPath = '/api/e1-dialog-loop-create'
    const backend = createCrudBackend([
      { listPath, createPath, seed: [{ id: 1, title: '弹窗循环行', status: 'active' }] },
    ])

    for (let i = 1; i <= 10; i++) {
      const schema = instantiate(PRO_CRUD_RESOURCE_TEMPLATE, {
        crudName: `DialogLoopCrud${i}`,
        pageTitle: `弹窗循环页${i}`,
        listUrl: listPath,
        createUrl: createPath,
        createButtonLabel: `循环新建${i}`,
      })
      const m = mountRuntime(i % 2 === 0 ? 'vue' : 'sdk', serializeSchema(schema), { fetcher: backend.fetcher })
      await vi.waitFor(() => expect(m.host.textContent).toContain(`弹窗循环页${i}`), { timeout: 5000 })
      hostBtn(m.host, `循环新建${i}`)!.click()
      await vi.waitFor(() => expect(overlayInput('title')).toBeTruthy(), { timeout: 5000 })
      overlayBtn('取消')!.click()
      await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 5000 })
      m.unmount()
      await settle(20)
      expect(document.querySelectorAll('[data-e1-template-probe]')).toHaveLength(0)
      expect(overlayResidualCount()).toBe(0)
    }

    await settle(50)
    expect(document.body.querySelectorAll('[data-e1-template-probe]')).toHaveLength(0)
    expect(overlayResidualCount()).toBe(0)
    expect(backend.postCount(createPath)).toBe(0)
    assertNoProRenderers()
    console.log('[E1 10x dialog baseline]', JSON.stringify({ iterations: 10, postCount: backend.postCount(createPath), overlayNodes: overlayResidualCount() }))
  })
})
