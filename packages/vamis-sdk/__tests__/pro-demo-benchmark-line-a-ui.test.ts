// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App, type Component } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, createProtocolFetcher, registerLocalePack, resolveRenderer, type PlainObject } from '@maxid-open/vamis-core'
import '@maxid-open/vamis'
import { OverlayHost, ToastHost } from '@maxid-open/vamis'
import { embed, type VamisScoped } from '../src/embed'
import { buildProDemoShellSchema } from '../../../playground/src/pro/server/bootstrap-schema'
import { proDemoLocalePack } from '../../../playground/src/pro/locales'
import { proDemoBlockRenderers } from '../../../playground/src/pro/blocks'
import { installMockFetch } from '../../../playground/src/mock/install'
import { handleProMock, resetProMock } from '../../../playground/src/pro/server/handler'

registerLocalePack(proDemoLocalePack)

type EntryKind = 'vue' | 'embed'
type MountedEntry = { unmount: () => void }

const BASE = '/api/pro-mock/benchmark'
const origWindowFetch = window.fetch
const fetchRecords: Array<{ url: string; method: string }> = []
const instances: MountedEntry[] = []

function walkNodes(node: unknown, visit: (rec: Record<string, unknown>) => void) {
  if (Array.isArray(node)) {
    for (const item of node) walkNodes(item, visit)
  } else if (node && typeof node === 'object') {
    const rec = node as Record<string, unknown>
    visit(rec)
    for (const v of Object.values(rec)) walkNodes(v, visit)
  }
}

function pageNodeByUrl(url: string, pages: Array<Record<string, unknown>>): Record<string, unknown> | undefined {
  for (const p of pages) {
    if (p.url === url) return p
    if (Array.isArray(p.children)) {
      const hit = pageNodeByUrl(url, p.children as Array<Record<string, unknown>>)
      if (hit) return hit
    }
  }
  return undefined
}

function purePageSchema(url: string): Record<string, unknown> {
  const shell = buildProDemoShellSchema({ role: 'admin' })
  const node = pageNodeByUrl(url, shell.pages as Array<Record<string, unknown>>)
  expect(node, `page ${url} must exist in shell schema`).toBeTruthy()
  return JSON.parse(JSON.stringify(node!.schema)) as Record<string, unknown>
}

function hasProRendererType(schema: unknown): boolean {
  let found = false
  walkNodes(schema, (rec) => {
    if (typeof rec.type === 'string' && rec.type.startsWith('pro-')) found = true
  })
  return found
}

beforeEach(() => {
  resetProMock()
  fetchRecords.length = 0
  window.history.replaceState({}, '', '/index.html')
  window.fetch = origWindowFetch
  installMockFetch()
  globalThis.fetch = window.fetch
  const mockedApiFetch = window.fetch
  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (String(url).includes('/preview-frame.html')) {
      return new Response('<!doctype html>', { status: 200 })
    }
    fetchRecords.push({ url: String(url), method: String(init?.method || 'GET').toUpperCase() })
    return mockedApiFetch(input, init)
  }) as typeof window.fetch
  globalThis.fetch = window.fetch
})

afterEach(async () => {
  while (instances.length) instances.pop()!.unmount()
  document.body.querySelectorAll('[data-vamis-overlay]').forEach((el) => el.remove())
  await flushUi(2)
  window.fetch = origWindowFetch
  globalThis.fetch = origWindowFetch
  window.history.replaceState({}, '', '/')
  resetProMock()
  vi.restoreAllMocks()
})

async function flushUi(rounds = 4) {
  for (let i = 0; i < rounds; i++) await nextTick()
  await new Promise((r) => setTimeout(r, 25))
  for (let i = 0; i < 3; i++) await nextTick()
}

function makeLineAFetcher() {
  return createProtocolFetcher({
    timeoutMs: 10000,
    transport: (url, init) => window.fetch(url, init),
  })
}

type EmbedRenderers = NonNullable<Parameters<typeof embed>[2]>['renderers']

function mountEntry(entry: EntryKind, schema: unknown, parent: HTMLElement, opts: { data?: PlainObject; renderers?: EmbedRenderers; updateLocation?: (to: string, replace?: boolean) => void } = {}): { host: HTMLElement; unmount: () => void } {
  const el = document.createElement('div')
  parent.appendChild(el)
  const fetcher = makeLineAFetcher()
  const notify = vi.fn()
  const data: PlainObject = {
    canApproveOrder: true,
    canViewAdminReport: true,
    ...(opts.data || {}),
  }
  const env = {
    fetcher,
    notify,
    locale: 'zh-CN',
    ...(opts.updateLocation ? { updateLocation: opts.updateLocation } : {}),
  }

  if (entry === 'vue') {
    const app: App = createApp({
      setup() {
        return () =>
          h(VamisRoot as Component, {
            schema,
            data,
            locale: 'zh-CN',
            env,
            ...(opts.renderers ? { renderers: opts.renderers } : {}),
          }, { default: () => [h(OverlayHost), h(ToastHost)] })
      },
    })
    app.use(createPinia())
    app.mount(el)
    let done = false
    const unmount = () => {
      if (done) return
      done = true
      app.unmount()
      el.remove()
      const idx = instances.findIndex((m) => m.unmount === unmount)
      if (idx >= 0) instances.splice(idx, 1)
    }
    instances.push({ unmount })
    return { host: el, unmount }
  }

  const handle: VamisScoped = embed(
    el,
    schema,
    {
      data,
      locale: 'zh-CN',
      ...(opts.renderers ? { renderers: opts.renderers } : {}),
    },
    env,
  )
  let done = false
  const unmount = () => {
    if (done) return
    done = true
    handle.unmount()
    el.remove()
    const idx = instances.findIndex((m) => m.unmount === unmount)
    if (idx >= 0) instances.splice(idx, 1)
  }
  instances.push({ unmount })
  return { host: el, unmount }
}

function btnByText(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === text)
}

async function clickBtnByText(root: ParentNode, text: string) {
  const btn = btnByText(root, text)
  expect(btn, `button "${text}" must exist`).toBeTruthy()
  btn!.click()
  await flushUi(3)
}

async function setNamedInput(root: ParentNode, name: string, value: string) {
  const input =
    root.querySelector<HTMLInputElement>(`input[name="${name}"]`) ||
    root.querySelector<HTMLInputElement>(`[data-name="${name}"] input:not([type="checkbox"]):not([type="radio"])`)
  expect(input, `input ${name} must exist`).toBeTruthy()
  input!.value = value
  input!.dispatchEvent(new Event('input', { bubbles: true }))
  input!.dispatchEvent(new Event('change', { bubbles: true }))
  await flushUi(2)
}

function topDialog(): HTMLElement | undefined {
  const all = document.querySelectorAll<HTMLElement>('[data-vamis-overlay="dialog"]')
  return all.length ? all[all.length - 1] : undefined
}

function rowEl(root: ParentNode, text: string): HTMLElement | undefined {
  return [...root.querySelectorAll<HTMLElement>('tr')].find((tr) => tr.textContent?.includes(text))
}

function writeLog(filter: (rec: { path: string; method: string; body: Record<string, unknown> }) => boolean): Array<{ path: string; method: string; body: Record<string, unknown> }> {
  const payload = handleProMock({ method: 'GET', pathname: `${BASE}/requests`, query: { onlyWrite: '1' }, body: {} }) as {
    data?: { items?: Array<{ path: string; method: string; body: Record<string, unknown> }> }
  }
  return (payload.data?.items || []).filter(filter)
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

/** 线 A 双入口共用的业务流断言：CRUD 增改删 + 失败保留 + 取消 0 请求、树表联动、权限行级判权、表单提交。 */
async function runCoreFlow(hostEl: HTMLElement, entryKind: EntryKind): Promise<void> {
  // 1. /crud-general：取消 0 请求 -> 新建 -> 编辑失败保留输入 -> 恢复后成功 -> 删除取消 0 请求 -> 确认删除
  {
    window.history.replaceState({}, '', '/index.html')
    const m = mountEntry(entryKind, purePageSchema('/crud-general'), hostEl)
    try {
      const crudEl = await vi.waitFor(() => {
        const el = m.host.querySelector<HTMLElement>('.benchmark-general-crud')
        expect(el && rowEl(el, 'AST-1001')).toBeTruthy()
        return el!
      }, { timeout: 12000 })

      await clickBtnByText(crudEl, '新建资产')
      await vi.waitFor(() => expect(topDialog()).toBeTruthy(), { timeout: 8000 })
      await setNamedInput(topDialog()!, 'title', '线A取消新建')
      await clickBtnByText(topDialog()!, '取消')
      await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 8000 })
      expect(writeLog((r) => r.path === `${BASE}/items`)).toHaveLength(0)

      const newCode = `AST-LA-${entryKind}-01`
      const newTitle = `线A新建资产-${entryKind}`
      await clickBtnByText(crudEl, '新建资产')
      await vi.waitFor(() => expect(topDialog()).toBeTruthy(), { timeout: 8000 })
      await setNamedInput(topDialog()!, 'code', newCode)
      await setNamedInput(topDialog()!, 'title', newTitle)
      await clickBtnByText(topDialog()!, '确认新建')
      await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
      const newRow = await vi.waitFor(() => {
        const r = rowEl(crudEl, newCode)
        expect(r).toBeTruthy()
        return r!
      }, { timeout: 10000 })

      await clickBtnByText(newRow, '编辑')
      await vi.waitFor(() => topDialog()?.querySelector<HTMLInputElement>('input[name="title"]')?.value, { timeout: 8000 })
      await setMockScenario('writeBusinessError')
      const failTitle = `线A失败保留标题-${entryKind}`
      await setNamedInput(topDialog()!, 'title', failTitle)
      const beforeEditWrites = writeLog((r) => r.path.startsWith(`${BASE}/items/`) && !r.path.endsWith('/delete')).length
      await clickBtnByText(topDialog()!, '保存修改')
      await flushUi(6)
      expect(topDialog()).toBeTruthy()
      expect(topDialog()!.querySelector<HTMLInputElement>('input[name="title"]')!.value).toBe(failTitle)
      expect(writeLog((r) => r.path.startsWith(`${BASE}/items/`) && !r.path.endsWith('/delete')).length).toBe(beforeEditWrites + 1)
      await setMockScenario('normal')

      await clickBtnByText(topDialog()!, '保存修改')
      await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
      await vi.waitFor(() => expect(rowEl(crudEl, newCode)?.textContent || '').toContain(failTitle), { timeout: 10000 })

      const afterEditRow = rowEl(crudEl, newCode)!
      await clickBtnByText(afterEditRow, '删除')
      await vi.waitFor(() => expect(topDialog()).toBeTruthy(), { timeout: 8000 })
      await clickBtnByText(topDialog()!, '取消')
      await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 8000 })
      expect(writeLog((r) => r.path.endsWith('/delete'))).toHaveLength(0)
      expect(rowEl(crudEl, newCode)).toBeTruthy()

      await clickBtnByText(rowEl(crudEl, newCode)!, '删除')
      await vi.waitFor(() => expect(topDialog()).toBeTruthy(), { timeout: 8000 })
      await clickBtnByText(topDialog()!, '确认删除')
      await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 10000 })
      await vi.waitFor(() => expect(rowEl(crudEl, newCode)).toBeUndefined(), { timeout: 10000 })
      expect(writeLog((r) => r.path.endsWith('/delete'))).toHaveLength(1)
    } finally {
      m.unmount()
    }
  }

  // 2. /tree-master：点部门树节点 -> 右侧列表带 deptId 与 page=1 并更新行
  {
    window.history.replaceState({}, '', '/index.html')
    const m = mountEntry(entryKind, purePageSchema('/tree-master'), hostEl)
    try {
      const crudEl = await vi.waitFor(() => {
        const el = m.host.querySelector<HTMLElement>('.benchmark-tree-master-crud')
        expect(el && rowEl(el, 'AST-1001')).toBeTruthy()
        return el!
      }, { timeout: 12000 })
      await vi.waitFor(() => expect(m.host.querySelectorAll('.tree-master-dept-input .vamis-tree__label').length).toBeGreaterThan(0), { timeout: 8000 })
      const label = [...m.host.querySelectorAll<HTMLElement>('.tree-master-dept-input .vamis-tree__label')]
        .find((el) => el.textContent?.includes('Vamis 研发中心'))!
      expect(label).toBeTruthy()
      label.querySelector<HTMLElement>('.vamis-tree__content')!.click()

      await vi.waitFor(() => {
        const urls = fetchRecords
          .filter((c) => c.method === 'GET' && c.url.includes('/api/pro-mock/benchmark/items?'))
          .map((c) => c.url)
        expect(urls.some((u) => u.includes('deptId=d-dev') && u.includes('page=1'))).toBe(true)
      }, { timeout: 10000 })
      await flushUi(4)
      const rows = [...crudEl.querySelectorAll('tbody tr')]
      expect(rows.length).toBeGreaterThan(0)
      for (const tr of rows) {
        const t = tr.textContent || ''
        expect(t.includes('d-dev-web') || t.includes('d-dev-platform')).toBe(true)
      }
    } finally {
      m.unmount()
    }
  }

  // 3. /access-lab：切换模拟用户 simUserId -> 不同 ownerId 行按钮 disabled 状态对调
  {
    window.history.replaceState({}, '', '/index.html')
    const m = mountEntry(entryKind, purePageSchema('/access-lab'), hostEl)
    try {
      await vi.waitFor(() => expect(rowEl(m.host.querySelector('.acl-row-table')!, 'DOC-MINE')).toBeTruthy(), { timeout: 10000 })
      const mineBtn = () => btnByText(rowEl(m.host.querySelector('.acl-row-table')!, 'DOC-MINE')!, '编辑单据')!
      const otherBtn = () => btnByText(rowEl(m.host.querySelector('.acl-row-table')!, 'DOC-OTHER')!, '编辑单据')!
      expect(mineBtn().disabled).toBe(false)
      expect(otherBtn().disabled).toBe(true)
      await setNamedInput(m.host, 'simUserId', 'u-999')
      await vi.waitFor(() => {
        expect(mineBtn().disabled).toBe(true)
        expect(otherBtn().disabled).toBe(false)
      }, { timeout: 8000 })
    } finally {
      m.unmount()
    }
  }

  // 4. /form-basic：必填拦截后填值提交成功
  {
    window.history.replaceState({}, '', '/index.html')
    const m = mountEntry(entryKind, purePageSchema('/form-basic'), hostEl)
    try {
      const formEl = await vi.waitFor(() => {
        const el = m.host.querySelector<HTMLElement>('.benchmark-basic-form')
        expect(el?.querySelector('input[name="projectName"]')).toBeTruthy()
        return el!
      }, { timeout: 10000 })
      const submitBtn = (): HTMLButtonElement => {
        const byCls = formEl.querySelector<HTMLElement>('.form-basic-submit')
        return (byCls?.tagName === 'BUTTON' ? byCls : byCls?.querySelector('button')) as HTMLButtonElement || btnByText(formEl, '提交保存')!
      }
      const submitsBefore = writeLog((r) => r.path === `${BASE}/form-submit`).length
      submitBtn().click()
      await flushUi(5)
      expect(writeLog((r) => r.path === `${BASE}/form-submit`).length).toBe(submitsBefore)
      expect(formEl.querySelector('.vamis-form__error')).toBeTruthy()

      await setNamedInput(formEl, 'projectName', `线A表单项目-${entryKind}`)
      submitBtn().click()
      await vi.waitFor(() => {
        const logs = writeLog((r) => r.path === `${BASE}/form-submit`)
        expect(logs.length).toBe(submitsBefore + 1)
        expect(logs.at(-1)!.body.projectName).toBe(`线A表单项目-${entryKind}`)
      }, { timeout: 10000 })
    } finally {
      m.unmount()
    }
  }
}

describe('线 A：原生 Schema 脱离 Pro 渲染器在 VamisRoot 与 vamis.embed 双入口独立运行', () => {
  it('运行端不注册任何 pro-* type，目标内层页均为纯原生 Schema 并输出纯原生清单', () => {
    expect(resolveRenderer('pro-admin')).toBeNull()
    expect(resolveRenderer('pro-resource')).toBeNull()
    expect(resolveRenderer('pro-page')).toBeNull()

    const shell = buildProDemoShellSchema({ role: 'admin' })
    const pureNativeUrls: string[] = []
    const nonPureUrls: Array<{ url: string; rootType: string; proTypes: string[] }> = []
    const visitPage = (node: unknown) => {
      if (!node || typeof node !== 'object') return
      const rec = node as Record<string, unknown>
      if (typeof rec.url === 'string' && rec.schema) {
        const proTypes = new Set<string>()
        walkNodes(rec.schema, (n) => {
          if (typeof n.type === 'string' && n.type.startsWith('pro-')) proTypes.add(n.type)
        })
        const s = rec.schema as Record<string, unknown>
        if (s.type === 'page' && proTypes.size === 0) pureNativeUrls.push(rec.url)
        else nonPureUrls.push({ url: rec.url, rootType: String(s.type || ''), proTypes: [...proTypes] })
      }
      if (Array.isArray(rec.children)) for (const c of rec.children) visitPage(c)
    }
    for (const p of shell.pages as Array<Record<string, unknown>>) visitPage(p)
    console.info('LINE_A_PURE_NATIVE_URLS=' + JSON.stringify(pureNativeUrls))
    console.info('LINE_A_NON_PURE_PAGES=' + JSON.stringify(nonPureUrls))

    for (const target of ['/crud-general', '/tree-master', '/access-lab', '/form-basic', '/form-advanced', '/form-validation']) {
      expect(pureNativeUrls, `${target} must be pure native page schema`).toContain(target)
      expect(hasProRendererType(purePageSchema(target))).toBe(false)
    }
    expect(purePageSchema('/blocks-lab').type).toBe('page')
    expect(resolveRenderer('demo-threshold-matrix')).toBeNull()
  })

  it.each(['vue', 'embed'] as const)('%s 入口 runCoreFlow 全链路（CRUD/树表/权限/表单）脱离 Pro 独立通过', { timeout: 90000 }, async (entryKind) => {
    expect(resolveRenderer('pro-admin')).toBeNull()
    expect(resolveRenderer('pro-resource')).toBeNull()
    const host = document.createElement('div')
    document.body.appendChild(host)
    try {
      await runCoreFlow(host, entryKind)
    } finally {
      host.remove()
    }
    expect(resolveRenderer('pro-admin')).toBeNull()
    expect(resolveRenderer('pro-resource')).toBeNull()
  })

  it.each(['vue', 'embed'] as const)('%s 入口原生 type: app 壳独立路由切换列表页与表单页', { timeout: 40000 }, async (entryKind) => {
    window.history.replaceState({}, '', '/index.html#/list')
    const listSchema = purePageSchema('/crud-general')
    const formSchema = purePageSchema('/form-basic')
    const appSchema = {
      type: 'app',
      brandName: '原生独立应用',
      pages: [
        { label: '列表', url: '/list', schema: listSchema },
        { label: '表单', url: '/form', schema: formSchema },
      ],
    }
    const updateLocation = (to: string) => {
      const target = to.startsWith('#') ? `${window.location.pathname}${window.location.search}${to}` : to
      window.history.replaceState({}, '', target)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    }
    const host = document.createElement('div')
    document.body.appendChild(host)
    const m = mountEntry(entryKind, appSchema, host, { updateLocation })
    try {
      await vi.waitFor(() => expect(m.host.textContent).toContain('AST-1001'), { timeout: 12000 })
      const navBtn = [...m.host.querySelectorAll<HTMLElement>('.vamis-app__nav')].find((b) => b.textContent?.trim() === '表单')!
      expect(navBtn).toBeTruthy()
      navBtn.click()
      await vi.waitFor(() => expect(m.host.querySelector('input[name="projectName"]')).toBeTruthy(), { timeout: 10000 })
      expect(window.location.hash).toContain('/form')
    } finally {
      m.unmount()
      host.remove()
    }
  })

  it('embed 对 /blocks-lab 仅经本地 renderers 注入 Block 可用且零全局注册污染', { timeout: 30000 }, async () => {
    expect(resolveRenderer('demo-threshold-matrix')).toBeNull()
    expect(resolveRenderer('demo-pipeline-board')).toBeNull()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const m = mountEntry('embed', purePageSchema('/blocks-lab'), host, { renderers: proDemoBlockRenderers })
    try {
      await vi.waitFor(() => {
        expect(m.host.querySelector('[data-block="demo-threshold-matrix"]')).toBeTruthy()
        expect(m.host.querySelector('[data-block="demo-pipeline-board"] [data-card-id="pipe-1"]')).toBeTruthy()
      }, { timeout: 10000 })
      expect(m.host.querySelector('[data-slot="unknown-renderer"]')).toBeNull()
      expect(resolveRenderer('demo-threshold-matrix')).toBeNull()
      expect(resolveRenderer('demo-pipeline-board')).toBeNull()
    } finally {
      m.unmount()
      host.remove()
    }
  })
})
