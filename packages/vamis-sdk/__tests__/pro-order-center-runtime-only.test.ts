import { afterEach, describe, expect, it, vi } from 'vitest'
import readonlyExportJson from '../../vamis-pro/test-fixtures/order-center-export.zh-CN.json'
import writeExportJson from '../../vamis-pro/test-fixtures/order-center-write-export.zh-CN.json'
import selfSourceText from './pro-order-center-runtime-only.test.ts?raw'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, createProtocolFetcher, registerLocalePack, type PlainObject } from '@maxid-open/vamis-core'
import runtimeLocales from '../../vamis-pro/test-fixtures/order-runtime-locales.json'
import { embed } from '../src/embed'
import { OverlayHost, ToastHost } from '@maxid-open/vamis'
import '@maxid-open/vamis'

registerLocalePack(runtimeLocales)

/**
 * Pro-01 阶段出口（plan §8）纯运行端验收：
 * 运行端只加载落盘的静态 Schema JSON 文本与宿主自带的内存数据 fetcher，
 * 不加载任何生成期包或模型服务配置（测试文件自检禁止出现生成包依赖）。
 */

const READONLY_FIXTURE_JSON: unknown = readonlyExportJson
const WRITE_FIXTURE_JSON: unknown = writeExportJson

type Mounted = {
  host: HTMLElement
  notify: ReturnType<typeof vi.fn>
  transport: ReturnType<typeof vi.fn>
  rows: Array<Record<string, unknown>>
  postCalls: () => Array<[string, RequestInit]>
  unmount: () => void
}

const mounts: Mounted[] = []
const sleep = (ms = 40) => new Promise((r) => setTimeout(r, ms))

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  window.history.replaceState({}, '', window.location.pathname)
})

function loadSerializedJson(staticJson: unknown): unknown {
  // 强制经过一次纯 JSON 序列化往返，确保运行端只依赖静态 JSON 数据而非共享内存对象/函数
  return JSON.parse(JSON.stringify(staticJson)) as unknown
}

function createIndependentHostBackend(role: 'admin' | 'viewer') {
  // 宿主自己维护的业务数据（独立于任何生成包 Mock 模块）
  const rows = [
    { id: 1, orderNo: 'V-001', amount: 1200, status: 'approved', customer: '云杉贸易', version: 1 },
    { id: 2, orderNo: 'V-002', amount: 2350, status: 'pending', customer: '青禾科技', version: 1 },
    { id: 3, orderNo: 'V-003', amount: 890, status: 'pending', customer: '远山制造', version: 1 },
    { id: 4, orderNo: 'V-004', amount: 5600, status: 'pending', customer: '星河商贸', version: 1 },
    { id: 5, orderNo: 'V-005', amount: 1780, status: 'approved', customer: '青禾科技', version: 1 },
    { id: 6, orderNo: 'V-006', amount: 3100, status: 'pending', customer: '长风物流', version: 1 },
  ]
  const roleRef = { current: role }

  const transport = vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = String(init.method || 'get').toUpperCase()
    const u = new URL(url, 'http://localhost')
    const path = u.pathname

    if (method === 'GET' && path === '/api/orders') {
      const q = u.searchParams
      const keyword = q.get('orderNo') || ''
      const status = q.get('status') || ''
      const perPage = Math.max(1, Number(q.get('perPage') || 2) || 2)
      const page = Math.max(1, Number(q.get('page') || 1) || 1)
      const filtered = rows.filter((r) =>
        (!keyword || r.orderNo.includes(keyword)) && (!status || r.status === status))
      const start = (page - 1) * perPage
      const items = filtered.slice(start, start + perPage).map((r) => ({ ...r }))
      return new Response(JSON.stringify({ status: 0, msg: '', data: { items, total: filtered.length } }), {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      })
    }

    const approveMatch = /^\/api\/orders\/(\d+)\/approve$/.exec(path)
    if (method === 'POST' && approveMatch) {
      // 宿主后端独立鉴权：不采信前端按钮可见性
      if (roleRef.current !== 'admin') {
        return new Response(JSON.stringify({ status: 403, msg: '宿主后端拒绝：缺少权限' }), {
          status: 403,
          headers: { 'content-type': 'application/json; charset=utf-8' },
        })
      }
      const id = Number(approveMatch[1])
      const row = rows.find((r) => r.id === id)
      const body = JSON.parse(String(init.body || '{}')) as Record<string, unknown>
      if (!row || row.status !== 'pending' || Number(body.version) !== row.version) {
        return new Response(JSON.stringify({ status: 409, msg: '宿主后端状态冲突，请重新加载' }), {
          status: 200,
          headers: { 'content-type': 'application/json; charset=utf-8' },
        })
      }
      row.status = 'approved'
      row.version += 1
      return new Response(JSON.stringify({ status: 0, msg: '宿主后端审核通过', data: { id: row.id, status: row.status, version: row.version } }), {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      })
    }

    return new Response(JSON.stringify({ status: 404, msg: '宿主未绑定该接口' }), {
      status: 404,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    })
  })

  const fetcher = createProtocolFetcher({
    defaultService: {
      format: 'vamis',
      isList: (api) => String(api.url || '').split('?')[0] === '/api/orders',
    },
    timeoutMs: 5000,
    transport,
  })

  return { rows, roleRef, transport, fetcher }
}

function mountWithRuntime(
  entry: 'sdk' | 'vue',
  opts: {
    json: unknown
    role: 'admin' | 'viewer'
    data?: PlainObject
    initialPath?: string
  },
): Mounted {
  const backend = createIndependentHostBackend(opts.role)
  const locale = 'zh-CN'
  const schema = JSON.parse(JSON.stringify(opts.json))
  const initialData: PlainObject = {
    canViewAdminReport: opts.role === 'admin',
    canApproveOrder: opts.role === 'admin',
    ...(opts.data || {}),
  }
  const notify = vi.fn()
  const host = document.createElement('div')
  document.body.appendChild(host)
  window.history.replaceState({}, '', opts.initialPath || '/index.html#/dashboard')

  const finish = (unmountRaw: () => void, updateData?: (next: PlainObject) => void): Mounted => {
    let done = false
    const m: Mounted = {
      host,
      notify,
      transport: backend.transport,
      rows: backend.rows,
      postCalls: () => backend.transport.mock.calls
        .filter((c) => String((c[1] as RequestInit | undefined)?.method || '').toUpperCase() === 'POST')
        .map((c) => [String(c[0]), c[1] as RequestInit]),
      unmount: () => {
        if (done) return
        done = true
        unmountRaw()
        host.remove()
      },
    }
    void updateData
    mounts.push(m)
    return m
  }

  if (entry === 'sdk') {
    const handle = embed(host, schema, { data: initialData, locale }, { fetcher: backend.fetcher, notify, locale })
    return finish(() => handle.unmount(), (next) => handle.updateProps({ data: next }))
  }

  const state = reactive({ data: { ...initialData } })
  const app: App = createApp(
    defineComponent({
      setup() {
        return () => h(
          VamisRoot,
          { schema, data: state.data, locale, env: { fetcher: backend.fetcher, notify, locale } },
          { default: () => [h(OverlayHost), h(ToastHost)] },
        )
      },
    }),
  )
  app.use(createPinia())
  app.mount(host)
  return finish(() => app.unmount(), (next) => { state.data = { ...next } })
}

function navBtn(host: ParentNode, label: string): HTMLButtonElement | undefined {
  return [...host.querySelectorAll<HTMLButtonElement>('.vamis-app__nav')].find((b) => b.textContent?.trim() === label)
}

function rowEl(host: ParentNode, orderNo: string): HTMLElement | undefined {
  return [...host.querySelectorAll<HTMLElement>('tr')].find((tr) => tr.textContent?.includes(orderNo))
}

function topDialog(): HTMLElement | undefined {
  const all = document.querySelectorAll<HTMLElement>('[data-vamis-overlay="dialog"]')
  return all.length ? all[all.length - 1] : undefined
}

const flowSnapshots: Record<string, unknown> = {}

describe('Pro-01 exit (plan §8) runtime-only replay without generation package or model service', () => {
  it('test source itself contains zero dependency on the Pro generation package', () => {
    const src = selfSourceText
    const forbiddenPkg = ['@maxid-open', 'vamis-pro'].join('/')
    const forbiddenMock = ['createOrderCenter', 'Mock'].join('')
    const forbiddenAppFactory = ['createOrderCenter', 'App'].join('')
    expect(src.includes(forbiddenPkg)).toBe(false)
    expect(src.includes(forbiddenMock)).toBe(false)
    expect(src.includes(forbiddenAppFactory)).toBe(false)
  })

  it.each(['sdk', 'vue'] as const)('only %s entry runs serialized read-only JSON dashboard -> filter/page 2 -> 2nd row drawer detail -> close restore', async (entry) => {
    const json = loadSerializedJson(READONLY_FIXTURE_JSON)
    const m = mountWithRuntime(entry, { json, role: 'admin', initialPath: '/index.html#/dashboard' })
    await vi.waitFor(() => expect(m.host.textContent).toContain('工作台'), { timeout: 5000 })
    await vi.waitFor(() => expect(navBtn(m.host, '订单查询')).toBeTruthy())

    navBtn(m.host, '订单查询')!.click()
    await vi.waitFor(() => {
      expect(m.host.textContent).toContain('V-001')
      expect(m.host.textContent).toContain('V-002')
    }, { timeout: 5000 })

    // 只读模板不生成审核按钮
    expect([...m.host.querySelectorAll('button')].some((b) => b.textContent?.trim() === '审核')).toBe(false)

    const input = m.host.querySelector<HTMLInputElement>('.vamis-crud-filter input[name="orderNo"]')!
    input.value = 'V-00'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()
    const searchBtn = [...m.host.querySelectorAll<HTMLButtonElement>('.vamis-crud-filter button')].find((b) => b.textContent?.trim() === '查询')!
    searchBtn.click()
    await vi.waitFor(() => expect(m.transport.mock.calls.some((c) => String(c[0]).includes('orderNo=V-00'))).toBe(true))
    await sleep(60)
    await vi.waitFor(() => expect(rowEl(m.host, 'V-002')).toBeTruthy())

    const page2 = [...m.host.querySelectorAll<HTMLElement>('li[data-pager="page"]')].find((li) => li.textContent?.trim() === '2')!
    page2.click()
    await vi.waitFor(() => {
      expect(window.location.hash).toContain('page=2')
      expect(rowEl(m.host, 'V-003')).toBeTruthy()
      expect(rowEl(m.host, 'V-004')).toBeTruthy()
    })
    expect(rowEl(m.host, 'V-001')).toBeUndefined()

    // 第 2 行详情（V-004 而非首行 V-003）
    const details = [...m.host.querySelectorAll<HTMLButtonElement>('button')].filter((b) => b.textContent?.trim() === '详情')
    details[1].click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="drawer"]')?.textContent || '').toContain('V-004'))
    const drawerText = document.querySelector('[data-vamis-overlay="drawer"]')?.textContent || ''
    expect(drawerText).not.toContain('V-003')

    const closeBtn = [...(document.querySelector('[data-vamis-overlay="drawer"]')?.querySelectorAll<HTMLButtonElement>('button') || [])]
      .find((b) => b.textContent?.trim() === '关闭')!
    closeBtn.click()
    await sleep(80)
    expect(m.host.textContent).toContain('V-004')
    expect(m.host.querySelector<HTMLInputElement>('.vamis-crud-filter input[name="orderNo"]')?.value).toBe('V-00')
    expect(window.location.hash).toContain('page=2')
    expect(m.postCalls()).toHaveLength(0)

    flowSnapshots[entry] = m.transport.mock.calls.map((c) => {
      const u = new URL(String(c[0]), 'http://localhost')
      return { method: String((c[1] as RequestInit)?.method || 'GET').toUpperCase(), path: u.pathname, search: u.searchParams.toString() }
    })
    if (entry === 'vue') {
      expect(flowSnapshots['vue']).toEqual(flowSnapshots['sdk'])
    }
  })

  it.each(['sdk', 'vue'] as const)('only %s entry runs serialized write JSON approve flow with host fetcher and enforces backend permission', async (entry) => {
    const json = loadSerializedJson(WRITE_FIXTURE_JSON)

    // 1) admin 审核成功：主键取行、body 白名单、宿主后端数据真实变更、列表刷新
    const admin = mountWithRuntime(entry, {
      json,
      role: 'admin',
      data: { id: 555555 },
      initialPath: '/index.html#/orders',
    })
    await vi.waitFor(() => expect(rowEl(admin.host, 'V-002')).toBeTruthy(), { timeout: 5000 })
    const approveBtns = [...rowEl(admin.host, 'V-002')!.querySelectorAll<HTMLButtonElement>('button')]
      .filter((b) => b.textContent?.trim() === '审核')
    expect(approveBtns).toHaveLength(1)
    // 已 approved 的 V-001 不出现审核按钮
    expect([...rowEl(admin.host, 'V-001')!.querySelectorAll('button')].some((b) => b.textContent?.trim() === '审核')).toBe(false)

    approveBtns[0].click()
    await vi.waitFor(() => expect(topDialog()).toBeTruthy())
    const input = topDialog()!.querySelector<HTMLInputElement>('input[name="reason"]')!
    input.value = '纯运行端审核通过'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()
    const confirmBtn = [...topDialog()!.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === '确认审核')!
    confirmBtn.click()

    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 5000 })
    await vi.waitFor(() => expect(rowEl(admin.host, 'V-002')?.textContent || '').toContain('approved'), { timeout: 5000 })
    expect(admin.postCalls()).toHaveLength(1)
    const [postUrl, postInit] = admin.postCalls()[0]
    expect(postUrl).toContain('/api/orders/2/approve')
    const body = JSON.parse(String(postInit.body || '{}'))
    expect(Object.keys(body).sort()).toEqual(['reason', 'version'])
    expect(body.reason).toBe('纯运行端审核通过')
    expect(body).not.toHaveProperty('id')
    expect(body).not.toHaveProperty('status')
    expect(admin.rows.find((r) => r.id === 2)?.status).toBe('approved')
    expect(admin.notify.mock.calls.filter((c) => c[0] === 'success')).toHaveLength(1)
    expect(admin.notify.mock.calls.filter((c) => c[0] === 'error')).toHaveLength(0)
    admin.unmount()

    // 2) 同一份静态 JSON：viewer 未给权限投影时 0 审核按钮
    const viewer = mountWithRuntime(entry, {
      json,
      role: 'viewer',
      data: { canApproveOrder: false },
      initialPath: '/index.html#/orders',
    })
    await vi.waitFor(() => expect(rowEl(viewer.host, 'V-002')).toBeTruthy(), { timeout: 5000 })
    expect([...viewer.host.querySelectorAll('button')].some((b) => b.textContent?.trim() === '审核')).toBe(false)
    viewer.unmount()

    // 3) 同一份静态 JSON：viewer 伪造 canApproveOrder 投影后按钮虽出现，但宿主后端仍 403 拒绝且不改变数据
    const spoof = mountWithRuntime(entry, {
      json,
      role: 'viewer',
      data: { canApproveOrder: true },
      initialPath: '/index.html#/orders',
    })
    await vi.waitFor(() => expect(rowEl(spoof.host, 'V-002')).toBeTruthy(), { timeout: 5000 })
    const spoofBtn = [...rowEl(spoof.host, 'V-002')!.querySelectorAll<HTMLButtonElement>('button')]
      .find((b) => b.textContent?.trim() === '审核')!
    spoofBtn.click()
    await vi.waitFor(() => expect(topDialog()).toBeTruthy())
    const cBtn = [...topDialog()!.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === '确认审核')!
    cBtn.click()
    await vi.waitFor(() => expect(spoof.notify.mock.calls.filter((c) => c[0] === 'error').length).toBe(1), { timeout: 5000 })
    expect(spoof.notify.mock.calls.filter((c) => c[0] === 'success')).toHaveLength(0)
    expect(spoof.rows.find((r) => r.id === 2)?.status).toBe('pending')
    expect(topDialog()).toBeTruthy()
  })
})
