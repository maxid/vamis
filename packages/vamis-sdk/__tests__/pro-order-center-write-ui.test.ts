import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, createProtocolFetcher, type PlainObject } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import {
  createOrderCenterApp,
  type OrderCenterLocale,
  type OrderCenterRole,
} from '../../vamis-pro/test-fixtures/order-templates'
import {
  createOrderCenterMock,
  type OrderCenterScenario,
} from '../../vamis-pro/test-fixtures/order-center-mock'
import { OverlayHost, ToastHost } from '@maxid-open/vamis'
import '@maxid-open/vamis'

type Mounted = {
  host: HTMLElement
  notify: ReturnType<typeof vi.fn>
  mock: ReturnType<typeof createOrderCenterMock>
  transport: ReturnType<typeof vi.fn>
  unmount: () => void
  updateData: (next: PlainObject) => void
}

const mounts: Mounted[] = []
const sleep = (ms = 30) => new Promise((r) => setTimeout(r, ms))

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  window.history.replaceState({}, '', window.location.pathname)
})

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

function mountCenter(
  entry: 'sdk' | 'vue',
  opts: {
    role?: OrderCenterRole
    canApproveOrder?: boolean
    locale?: OrderCenterLocale
    perPage?: number
    menuUrl?: string
    initialPath?: string
    timeoutMs?: number
    mock?: ReturnType<typeof createOrderCenterMock>
    schema?: unknown
    data?: PlainObject
    refreshSession?: () => Promise<boolean>
  } = {},
): Mounted {
  const role: OrderCenterRole = opts.role || 'admin'
  const roleRef = { current: role }
  const locale: OrderCenterLocale = opts.locale || 'zh-CN'
  const canApprove = opts.canApproveOrder ?? role === 'admin'
  const mock = opts.mock || createOrderCenterMock({ locale, enableApprove: true })
  window.history.replaceState({}, '', opts.initialPath || '/index.html#/orders')

  const schema = opts.schema || createOrderCenterApp({
    role,
    locale,
    enableApprove: true,
    perPage: opts.perPage ?? 2,
    listUrl: '/api/orders',
    ...(opts.menuUrl ? { menuUrl: opts.menuUrl } : {}),
  })
  const jsonSchema = JSON.parse(JSON.stringify(schema))
  const initialData: PlainObject = {
    canViewAdminReport: role === 'admin',
    canApproveOrder: canApprove,
    ...(opts.data || {}),
  }

  const transport = vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = String(init.method || 'get').toLowerCase()
    const delay = mock.delayFor(url)
    // 传输延时先于服务端受理完成，若客户端超时中止则不进入 Mock 业务处理（模拟请求未到达/未完成）
    if (delay > 0) await sleepAbortable(delay, init.signal)
    const reply = mock.handle({
      method,
      url,
      role: roleRef.current,
      body: init.body,
    })
    if (reply.httpStatus === 0) {
      // 服务端已处理但响应网络中断（结果未知）
      throw new TypeError('Mock network connection reset')
    }
    return new Response(reply.bodyText, {
      status: reply.httpStatus,
      headers: { 'content-type': reply.contentType },
    })
  })

  const fetcher = createProtocolFetcher({
    defaultService: {
      format: 'vamis',
      // 精确匹配列表端点：/api/orders/{id}/approve 不是列表接口
      isList: (api) => {
        const p = String(api.url || '').split('?')[0]
        return p === '/api/orders' || p === '/api/admin-report'
      },
    },
    timeoutMs: opts.timeoutMs ?? 2000,
    ...(opts.refreshSession ? { refreshSession: opts.refreshSession } : {}),
    transport,
  })
  const notify = vi.fn()
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scope: Record<string, unknown> = { userId: role, permissionRevision: 'r1' }

  if (entry === 'sdk') {
    const app = embed(host, jsonSchema, { data: initialData, locale }, { fetcher, notify, locale, cacheScope: scope })
    let unmounted = false
    const m: Mounted = {
      host,
      notify,
      mock,
      transport,
      unmount: () => { if (unmounted) return; unmounted = true; app.unmount(); host.remove() },
      updateData: (next) => app.updateProps({ data: next }),
    }
    mounts.push(m)
    return m
  }

  const state = reactive({ data: { ...initialData } })
  const app: App = createApp(
    defineComponent({
      setup() {
        return () => h(
          VamisRoot,
          { schema: jsonSchema, data: state.data, locale, env: { fetcher, notify, locale, cacheScope: scope } },
          { default: () => [h(OverlayHost), h(ToastHost)] },
        )
      },
    }),
  )
  app.use(createPinia())
  app.mount(host)
  let unmounted = false
  const m: Mounted = {
    host,
    notify,
    mock,
    transport,
    unmount: () => { if (unmounted) return; unmounted = true; app.unmount(); host.remove() },
    updateData: (next) => { state.data = { ...next } },
  }
  mounts.push(m)
  return m
}

function statusSelectRoot(host: ParentNode): HTMLElement {
  return host.querySelector<HTMLElement>('.vamis-crud-filter .vamis-select')!
}

async function selectStatusOption(host: ParentNode, label: string) {
  const root = statusSelectRoot(host)
  expect(root).toBeTruthy()
  root.querySelector<HTMLElement>('.vamis-select__input')!.click()
  await vi.waitFor(() => {
    const items = [...document.querySelectorAll<HTMLElement>('[role="option"].vamis-select__item')]
    expect(items.some((el) => el.textContent?.trim() === label)).toBe(true)
  })
  const item = [...document.querySelectorAll<HTMLElement>('[role="option"].vamis-select__item')]
    .find((el) => el.textContent?.trim() === label)!
  item.click()
  await nextTick()
  await sleep(25)
}

async function typeOrderNoFilter(host: ParentNode, value: string) {
  const input = host.querySelector<HTMLInputElement>('.vamis-crud-filter input[name="orderNo"]')!
  expect(input).toBeTruthy()
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
}

async function clickSearch(host: ParentNode, label: string) {
  const btn = [...host.querySelectorAll<HTMLButtonElement>('.vamis-crud-filter button')]
    .find((b) => b.textContent?.trim() === label)
  expect(btn).toBeTruthy()
  btn!.click()
  await sleep(50)
}

function rowEl(host: ParentNode, orderNo: string): HTMLElement | undefined {
  return [...host.querySelectorAll<HTMLElement>('tr')].find((tr) => tr.textContent?.includes(orderNo))
}

function rowApproveBtn(host: ParentNode, orderNo: string, label = '审核'): HTMLButtonElement | undefined {
  const tr = rowEl(host, orderNo)
  if (!tr) return undefined
  return [...tr.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === label)
}

function topDialog(): HTMLElement | undefined {
  const all = document.querySelectorAll<HTMLElement>('[data-vamis-overlay="dialog"]')
  return all.length ? all[all.length - 1] : undefined
}

function dialogBtn(label: string): HTMLButtonElement | undefined {
  const dlg = topDialog()
  if (!dlg) return undefined
  return [...dlg.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === label)
}

function reasonInput(): HTMLInputElement | undefined {
  return topDialog()?.querySelector<HTMLInputElement>('input[name="reason"]') ?? undefined
}

async function typeReason(value: string) {
  await vi.waitFor(() => expect(reasonInput()).toBeTruthy())
  const input = reasonInput()!
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
}

function postRequests(transport: ReturnType<typeof vi.fn>) {
  return transport.mock.calls.filter((c) => String((c[1] as RequestInit | undefined)?.method || '').toUpperCase() === 'POST')
}

function listGetRecords(mock: ReturnType<typeof createOrderCenterMock>) {
  return mock.snapshotRequests().filter((r) => r.method === 'GET' && r.path === '/api/orders')
}

function menuGetRecords(mock: ReturnType<typeof createOrderCenterMock>) {
  return mock.snapshotRequests().filter((r) => r.method === 'GET' && r.path === '/api/order-center/menu')
}

function errCalls(notify: ReturnType<typeof vi.fn>) {
  return notify.mock.calls.filter((c) => c[0] === 'error')
}

function succCalls(notify: ReturnType<typeof vi.fn>) {
  return notify.mock.calls.filter((c) => c[0] === 'success')
}

describe('S4 Order.approve WRITE-01 dual-entry (SDK vamis.embed & Vue VamisRoot)', () => {
  it.each(['sdk', 'vue'] as const)('status select uses enum raw values, word-pack labels, unknown raw display and no auto-first (%s)', async (entry) => {
    const enMock = createOrderCenterMock({ locale: 'zh-CN', enableApprove: true })
    const m = mountCenter(entry, { locale: 'zh-CN', mock: enMock, initialPath: '/index.html#/orders' })
    await vi.waitFor(() => expect(rowEl(m.host, 'V-001')).toBeTruthy(), { timeout: 5000 })
    await vi.waitFor(() => expect(statusSelectRoot(m.host)).toBeTruthy())

    // 初始不自动选中首项（占位符而非「待审核」）
    expect(statusSelectRoot(m.host).querySelector('.vamis-select__single')).toBeNull()
    expect(statusSelectRoot(m.host).querySelector('.vamis-select__placeholder')).toBeTruthy()

    // 打开下拉：label 为词包文案（待审核/已通过），不是原值 pending
    statusSelectRoot(m.host).querySelector<HTMLElement>('.vamis-select__input')!.click()
    await vi.waitFor(() => {
      const labels = [...document.querySelectorAll('[role="option"].vamis-select__item')].map((el) => el.textContent?.trim())
      expect(labels).toContain('待审核')
      expect(labels).toContain('已通过')
      expect(labels).not.toContain('pending')
    })
    const opt = [...document.querySelectorAll<HTMLElement>('[role="option"].vamis-select__item')].find((el) => el.textContent?.trim() === '待审核')!
    opt.click()
    await sleep(30)
    expect(statusSelectRoot(m.host).querySelector('.vamis-select__single')?.textContent?.trim()).toBe('待审核')

    await clickSearch(m.host, '查询')
    await vi.waitFor(() => {
      const last = listGetRecords(m.mock).at(-1)!
      expect(last.query.status).toBe('pending')
      expect(last.query.page).toBe('1')
    })
    expect(m.host.textContent).toContain('pending')
    expect(m.host.textContent).toContain('V-002')
    expect(rowEl(m.host, 'V-001')).toBeUndefined() // V-001 是 approved，被筛选排除

    // en-US 词包标签与提交原值一致
    m.unmount()
    const enM = mountCenter(entry, { locale: 'en-US', mock: createOrderCenterMock({ locale: 'en-US', enableApprove: true }), initialPath: '/index.html#/orders' })
    await vi.waitFor(() => expect(rowEl(enM.host, 'V-001')).toBeTruthy(), { timeout: 5000 })
    await selectStatusOption(enM.host, 'Pending review')
    await clickSearch(enM.host, 'Search')
    await vi.waitFor(() => expect(listGetRecords(enM.mock).at(-1)?.query.status).toBe('pending'))

    // 未知枚举值：URL query 直达时 select 显示原值、不自动选首项，列表请求携带原值且不当作非法空成功
    enM.unmount()
    const uMock = createOrderCenterMock({ locale: 'zh-CN', enableApprove: true })
    const um = mountCenter(entry, { mock: uMock, initialPath: '/index.html#/orders?status=legacy_unknown' })
    await vi.waitFor(() => expect(listGetRecords(uMock).length).toBeGreaterThanOrEqual(1), { timeout: 5000 })
    await vi.waitFor(() => expect(statusSelectRoot(um.host).querySelector('.vamis-select__single')?.textContent?.trim()).toBe('legacy_unknown'), { timeout: 5000 })
    expect(statusSelectRoot(um.host).querySelector('.vamis-select__single')?.textContent?.trim()).not.toBe('待审核')
    expect(listGetRecords(uMock).some((r) => r.query.status === 'legacy_unknown')).toBe(true)
  })

  it.each(['sdk', 'vue'] as const)('projects approve entry only for pending rows and canApproveOrder, never enables quickEdit on status (%s)', async (entry) => {
    const adminM = mountCenter(entry, { role: 'admin', canApproveOrder: true })
    await vi.waitFor(() => expect(rowEl(adminM.host, 'V-001')).toBeTruthy(), { timeout: 5000 })
    // V-001 已审核（approved）-> 无审核入口；V-002 pending -> 有审核入口
    expect(rowApproveBtn(adminM.host, 'V-001')).toBeUndefined()
    expect(rowApproveBtn(adminM.host, 'V-002')).toBeTruthy()
    expect(rowApproveBtn(adminM.host, 'V-002')?.textContent?.trim()).toBe('审核')
    // quickEdit 不出现：无快速编辑触发按钮，status 单元格无输入框
    expect(adminM.host.querySelectorAll('.vamis-field-quick-edit-btn').length).toBe(0)
    expect(adminM.host.querySelectorAll('.vamis-field--quick-editable').length).toBe(0)
    expect(rowEl(adminM.host, 'V-002')!.querySelector('input, textarea')).toBeNull()

    adminM.unmount()
    // viewer 无 order.approve 权限：0 个审核按钮
    const viewerM = mountCenter(entry, { role: 'viewer', canApproveOrder: false })
    await vi.waitFor(() => expect(rowEl(viewerM.host, 'V-002')).toBeTruthy(), { timeout: 5000 })
    expect(rowApproveBtn(viewerM.host, 'V-002')).toBeUndefined()
    expect([...viewerM.host.querySelectorAll('button')].some((b) => b.textContent?.trim() === '审核')).toBe(false)

    // admin 身份但宿主权限投影为 false（如权限被撤）：也不显示审核入口
    viewerM.unmount()
    const revokedM = mountCenter(entry, { role: 'admin', canApproveOrder: false })
    await vi.waitFor(() => expect(rowEl(revokedM.host, 'V-002')).toBeTruthy(), { timeout: 5000 })
    expect(rowApproveBtn(revokedM.host, 'V-002')).toBeUndefined()
  })

  it.each(['sdk', 'vue'] as const)('cancel sends zero write requests and keeps filter, page and row state (%s)', async (entry) => {
    const m = mountCenter(entry, { role: 'admin', perPage: 2, data: { id: 999999 } })
    await vi.waitFor(() => expect(rowEl(m.host, 'V-001')).toBeTruthy(), { timeout: 5000 })

    // 筛选 status=pending 并进入第 2 页（pending 共 4 条：第 1 页 V-002/V-003，第 2 页 V-004/V-006）
    await selectStatusOption(m.host, '待审核')
    await clickSearch(m.host, '查询')
    await vi.waitFor(() => expect(rowEl(m.host, 'V-002')).toBeTruthy())
    const p2 = [...m.host.querySelectorAll<HTMLElement>('li[data-pager="page"]')].find((li) => li.textContent?.trim() === '2')!
    p2.click()
    await vi.waitFor(() => expect(rowEl(m.host, 'V-006')).toBeTruthy())
    await vi.waitFor(() => expect(window.location.hash).toContain('page=2'))

    const writesBefore = postRequests(m.transport).length
    const getsBefore = listGetRecords(m.mock).length
    rowApproveBtn(m.host, 'V-006')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeTruthy())
    expect(topDialog()!.textContent).toContain('订单审核')
    // 确认弹层文案明确后端重新鉴权
    expect(topDialog()!.textContent).toContain('后端')
    expect(topDialog()!.textContent).toContain('重新')
    await typeReason('取消时不应提交')

    dialogBtn('取消')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeUndefined())

    expect(postRequests(m.transport).length).toBe(writesBefore)
    expect(listGetRecords(m.mock).length).toBe(getsBefore)
    expect(window.location.hash).toContain('page=2')
    expect(window.location.hash).toContain('status=pending')
    expect(rowEl(m.host, 'V-006')!.textContent).toContain('pending')
  })

  it.each(['sdk', 'vue'] as const)('approves only target row by row primary key (not page id), disables button in flight, dedupes rapid clicks, keeps filter and falls back one page when empty, without refetching menu (%s)', async (entry) => {
    // perPage=3 + status=pending：第 1 页 V-002/V-003/V-004，第 2 页仅 V-006 一条；审核后第 2 页变空 -> 自动回退第 1 页
    const m = mountCenter(entry, {
      role: 'admin',
      perPage: 3,
      data: { id: 888888, orderNo: 'PAGE_ID_TRAP' },
    })
    await vi.waitFor(() => expect(rowEl(m.host, 'V-001')).toBeTruthy(), { timeout: 5000 })

    await selectStatusOption(m.host, '待审核')
    await typeOrderNoFilter(m.host, 'V-0')
    await clickSearch(m.host, '查询')
    await vi.waitFor(() => expect(rowEl(m.host, 'V-002')).toBeTruthy())
    await vi.waitFor(() => expect(m.host.querySelector('li[data-pager="page"]')).toBeTruthy())

    const p2 = [...m.host.querySelectorAll<HTMLElement>('li[data-pager="page"]')].find((li) => li.textContent?.trim() === '2')!
    p2.click()
    await vi.waitFor(() => expect(rowEl(m.host, 'V-006')).toBeTruthy())
    await vi.waitFor(() => expect(window.location.hash).toContain('page=2'))
    // 第 2 页只有 V-006
    expect(rowEl(m.host, 'V-002')).toBeUndefined()

    const navBefore = m.host.querySelectorAll('.vamis-app__nav').length
    const listGetsBeforeWrite = listGetRecords(m.mock).length
    m.mock.setDelay(300, '/api/orders/6/approve')

    rowApproveBtn(m.host, 'V-006')!.click()
    await vi.waitFor(() => expect(reasonInput()).toBeTruthy())
    await typeReason('优先复核通过')

    const confirm = dialogBtn('确认审核')!
    confirm.click()
    confirm.click() // 同步快速连点第二次：必须被防重拦截

    // 提交在途：按钮禁用防重、弹层未提前关闭
    await nextTick()
    await vi.waitFor(() => {
      const b = dialogBtn('确认审核')
      expect(b && (b.disabled || b.getAttribute('aria-disabled') === 'true' || b.classList.contains('is-disabled'))).toBe(true)
    })
    expect(postRequests(m.transport).length).toBe(1)

    // 等待成功关闭弹层 + 列表回退到第 1 页并保留筛选
    await vi.waitFor(() => expect(topDialog()).toBeUndefined(), { timeout: 5000 })
    await vi.waitFor(() => {
      expect(rowEl(m.host, 'V-002')).toBeTruthy()
      expect(rowEl(m.host, 'V-003')).toBeTruthy()
      expect(rowEl(m.host, 'V-004')).toBeTruthy()
      expect(rowEl(m.host, 'V-006')).toBeUndefined()
      const hp = new URLSearchParams(window.location.hash.split('?')[1] || '').get('page') ?? '1'
      expect(hp).toBe('1')
    }, { timeout: 5000 })

    expect(postRequests(m.transport).length).toBe(1)
    const postInit = postRequests(m.transport)[0][1] as RequestInit
    expect(String(postRequests(m.transport)[0][0])).toContain('/api/orders/6/approve')
    const body = JSON.parse(String(postInit.body || '{}'))
    expect(Object.keys(body).sort()).toEqual(['reason', 'version'])
    expect(body.reason).toBe('优先复核通过')
    expect(body).not.toHaveProperty('id')
    expect(body).not.toHaveProperty('orderNo')
    expect(body).not.toHaveProperty('status')
    expect(body).not.toHaveProperty('amount')
    expect(body).not.toHaveProperty('customer')

    // Mock 请求快照：只发了一条 POST 到目标主键 6
    const writeRecords = m.mock.snapshotRequests().filter((r) => r.method === 'POST')
    expect(writeRecords).toHaveLength(1)
    expect(writeRecords[0].path).toBe('/api/orders/6/approve')

    // 成功后的列表重拉全部保留筛选（status=pending 与 orderNo=V-0），最后一次 page=1
    const afterGets = listGetRecords(m.mock).slice(listGetsBeforeWrite)
    expect(afterGets.length).toBeGreaterThanOrEqual(1)
    expect(afterGets.every((r) => r.query.status === 'pending' && r.query.orderNo === 'V-0')).toBe(true)
    expect(afterGets.at(-1)!.query.page).toBe('1')
    expect(window.location.hash).toContain('status=pending')

    // 只刷新所属列表：菜单未重拉且侧栏菜单项原样保留、其他行状态不变、成功提示一次且无错误提示
    expect(menuGetRecords(m.mock).length).toBe(0)
    expect(m.host.querySelectorAll('.vamis-app__nav').length).toBe(navBefore)
    expect(navBefore).toBeGreaterThanOrEqual(3)
    const fixtures = m.mock.getOrderFixtures() as any[]
    expect(fixtures.find((r) => r.id === 6)!.status).toBe('approved')
    expect(fixtures.find((r) => r.id === 2)!.status).toBe('pending')
    expect(succCalls(m.notify).length).toBe(1)
    expect(errCalls(m.notify).length).toBe(0)
  })

  it.each(['sdk', 'vue'] as const)('operates only the clicked second pending row (other primary key untouched, remote menu not refetched) (%s)', async (entry) => {
    const m = mountCenter(entry, { role: 'admin', perPage: 2, menuUrl: '/api/order-center/menu' })
    await vi.waitFor(() => expect(rowEl(m.host, 'V-001')).toBeTruthy(), { timeout: 5000 })
    await vi.waitFor(() => expect(menuGetRecords(m.mock).length).toBeGreaterThanOrEqual(1))
    await selectStatusOption(m.host, '待审核')
    await clickSearch(m.host, '查询')
    await vi.waitFor(() => {
      expect(rowEl(m.host, 'V-002')).toBeTruthy()
      expect(rowEl(m.host, 'V-003')).toBeTruthy()
    })
    const menuBefore = menuGetRecords(m.mock).length
    const navCountBefore = m.host.querySelectorAll('.vamis-app__nav').length

    // 当前页两条不同主键 pending 订单：V-002(id=2) 与 V-003(id=3)，只点第 2 行 V-003
    rowApproveBtn(m.host, 'V-003')!.click()
    await vi.waitFor(() => expect(reasonInput()).toBeTruthy())
    dialogBtn('确认审核')!.click()

    await vi.waitFor(() => expect(rowEl(m.host, 'V-003')).toBeUndefined(), { timeout: 5000 })
    expect(rowEl(m.host, 'V-002')).toBeTruthy()
    const fixtures = m.mock.getOrderFixtures() as any[]
    expect(fixtures.find((r) => r.id === 3)!.status).toBe('approved')
    expect(fixtures.find((r) => r.id === 2)!.status).toBe('pending')
    const writes = m.mock.snapshotRequests().filter((r) => r.method === 'POST')
    expect(writes.map((r) => r.path)).toEqual(['/api/orders/3/approve'])
    expect(menuGetRecords(m.mock).length).toBe(menuBefore)
    expect(m.host.querySelectorAll('.vamis-app__nav').length).toBe(navCountBefore)
  })

  it.each(['sdk', 'vue'] as const)('failure paths keep row state and reason input, show error once, never reload list or show fake success (%s)', async (entry) => {
    for (const scenario of ['writeBusinessError', 'writeFail500', 'forbidden403'] as OrderCenterScenario[]) {
      const mock = createOrderCenterMock({ locale: 'zh-CN', enableApprove: true })
      const refreshSpy = vi.fn(async () => true)
      const m = mountCenter(entry, { role: 'admin', mock, refreshSession: refreshSpy })
      await vi.waitFor(() => expect(rowEl(m.host, 'V-002')).toBeTruthy(), { timeout: 5000 })
      mock.setScenario(scenario)

      rowApproveBtn(m.host, 'V-002')!.click()
      await vi.waitFor(() => expect(reasonInput()).toBeTruthy())
      await typeReason(`保留输入-${scenario}`)

      const getsBefore = listGetRecords(mock).length
      const errsBefore = errCalls(m.notify).length
      const succBefore = succCalls(m.notify).length
      dialogBtn('确认审核')!.click()

      await vi.waitFor(() => expect(errCalls(m.notify).length - errsBefore).toBe(1), { timeout: 5000 })
      await sleep(180) // 多等一段时间确认没有迟到二次通知、没有后台列表刷新

      expect(errCalls(m.notify).length - errsBefore).toBe(1)
      expect(succCalls(m.notify).length).toBe(succBefore)
      expect(postRequests(m.transport).length).toBe(1)
      expect(listGetRecords(mock).length).toBe(getsBefore)
      expect(topDialog()).toBeTruthy()
      expect(reasonInput()?.value).toBe(`保留输入-${scenario}`)
      expect(String(errCalls(m.notify).at(-1)![1])).not.toContain('<html')
      expect((m.mock.getOrderFixtures() as any[]).find((r) => r.id === 2)!.status).toBe('pending')
      expect(refreshSpy).not.toHaveBeenCalled() // 403/业务错/500 绝不触发会话续期

      m.unmount()
    }
  })

  it.each(['sdk', 'vue'] as const)('timeout and network loss after server commit never auto-replay write requests (%s)', async (entry) => {
    // 1) 超时：800ms 写延时 vs 120ms fetcher 超时；不自动重放，服务端未重复处理，输入保留
    const mock1 = createOrderCenterMock({ enableApprove: true })
    const m1 = mountCenter(entry, { mock: mock1, timeoutMs: 120 })
    await vi.waitFor(() => expect(rowEl(m1.host, 'V-002')).toBeTruthy(), { timeout: 5000 })
    mock1.setDelay(800, '/api/orders/2/approve')

    rowApproveBtn(m1.host, 'V-002')!.click()
    await vi.waitFor(() => expect(reasonInput()).toBeTruthy())
    await typeReason('超时输入保留')
    const getsBeforeTimeout = listGetRecords(mock1).length
    dialogBtn('确认审核')!.click()

    await vi.waitFor(() => expect(errCalls(m1.notify).length).toBe(1), { timeout: 5000 })
    await sleep(300)
    expect(postRequests(m1.transport).length).toBe(1)
    expect(mock1.snapshotRequests().filter((r) => r.method === 'POST')).toHaveLength(0)
    expect(succCalls(m1.notify)).toHaveLength(0)
    expect(String(errCalls(m1.notify)[0][1])).toContain('超时')
    expect(reasonInput()?.value).toBe('超时输入保留')
    expect(listGetRecords(mock1).length).toBe(getsBeforeTimeout)
    expect((mock1.getOrderFixtures() as any[]).find((r) => r.id === 2)!.status).toBe('pending')
    m1.unmount()

    // 2) 网络中断且服务端已提交（结果未知）：不自动重放写请求（传输 1 次、服务端仅受理 1 次），先查状态再人工查询看到真相
    const mock2 = createOrderCenterMock({ enableApprove: true })
    const m2 = mountCenter(entry, { mock: mock2 })
    await vi.waitFor(() => expect(rowEl(m2.host, 'V-002')).toBeTruthy(), { timeout: 5000 })
    mock2.setScenario('writeNetworkError')

    rowApproveBtn(m2.host, 'V-002')!.click()
    await vi.waitFor(() => expect(reasonInput()).toBeTruthy())
    await typeReason('网络中断输入保留')
    dialogBtn('确认审核')!.click()

    await vi.waitFor(() => expect(errCalls(m2.notify).length).toBe(1), { timeout: 5000 })
    await sleep(200)
    expect(postRequests(m2.transport).length).toBe(1)
    expect(mock2.snapshotRequests().filter((r) => r.method === 'POST')).toHaveLength(1)
    expect(succCalls(m2.notify)).toHaveLength(0)
    expect(reasonInput()?.value).toBe('网络中断输入保留')
    expect(String(errCalls(m2.notify)[0][1])).toContain('网络')
    // 服务端已改为 approved，但客户端未收到成功响应，未把本地行伪改为成功也不刷新列表
    expect((mock2.getOrderFixtures() as any[]).find((r) => r.id === 2)!.status).toBe('approved')
    expect(rowEl(m2.host, 'V-002')!.textContent).toContain('pending')

    // 人工关闭弹层后点击「查询」查状态：拉到服务端最新 approved 状态
    dialogBtn('取消')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeUndefined())
    mock2.setScenario('normal')
    await clickSearch(m2.host, '查询')
    await vi.waitFor(() => expect(rowEl(m2.host, 'V-002')?.textContent || '').toContain('approved'))
    expect(rowEl(m2.host, 'V-002')?.textContent || '').not.toContain('pending')
    expect(m2.notify.mock.calls.some((c) => c[0] === 'success')).toBe(false) // 查询本身不弹审核成功
  })

  it.each(['sdk', 'vue'] as const)('concurrency version conflict keeps local reason input, prompts reload and preserves external changes (%s)', async (entry) => {
    const m = mountCenter(entry, { role: 'admin', locale: 'zh-CN' })
    await vi.waitFor(() => expect(rowEl(m.host, 'V-002')).toBeTruthy(), { timeout: 5000 })

    rowApproveBtn(m.host, 'V-002')!.click()
    await vi.waitFor(() => expect(reasonInput()).toBeTruthy())
    await typeReason('本地并发原因保留')

    // 打开弹层后他人修改了服务端订单（版本 1 -> 2，金额被改）
    m.mock.mutateOrderExternally(2, { amount: 654321 })
    const getsBefore = listGetRecords(m.mock).length
    dialogBtn('确认审核')!.click()

    await vi.waitFor(() => expect(errCalls(m.notify).length).toBe(1), { timeout: 5000 })
    await sleep(150)
    expect(postRequests(m.transport).length).toBe(1)
    expect(String(errCalls(m.notify)[0][1])).toContain('重新加载')
    expect(topDialog()).toBeTruthy()
    expect(reasonInput()?.value).toBe('本地并发原因保留')
    expect(listGetRecords(m.mock).length).toBe(getsBefore)
    expect(succCalls(m.notify)).toHaveLength(0)

    const row = (m.mock.getOrderFixtures() as any[]).find((r) => r.id === 2)!
    expect(row.amount).toBe(654321)
    expect(row.status).toBe('pending')
    expect(row.version).toBe(2)

    // 关闭弹层、人工刷新列表后再打开：行 version 已刷新为 2，再次审核携带新版本并可通过
    dialogBtn('取消')!.click()
    await vi.waitFor(() => expect(topDialog()).toBeUndefined())
    await clickSearch(m.host, '查询')
    await vi.waitFor(() => expect(rowApproveBtn(m.host, 'V-002')).toBeTruthy())
    rowApproveBtn(m.host, 'V-002')!.click()
    await vi.waitFor(() => expect(reasonInput()).toBeTruthy())
    dialogBtn('确认审核')!.click()
    await vi.waitFor(() => expect(rowEl(m.host, 'V-002')?.textContent || '').toContain('approved'), { timeout: 5000 })
    expect(rowEl(m.host, 'V-002')?.textContent || '').not.toContain('pending')
    // 第二次 POST 的 version 应为 2（第一个失败 + 第二次成功共 2 次写请求）
    expect(postRequests(m.transport).length).toBe(2)
    const secondPostBody = JSON.parse(String((postRequests(m.transport)[1][1] as RequestInit).body || '{}'))
    expect(secondPostBody.version).toBe(2)
  })

  it.each(['sdk', 'vue'] as const)('backend re-authorizes even when viewer forges canApproveOrder visibility flag (%s)', async (entry) => {
    const m = mountCenter(entry, { role: 'viewer', canApproveOrder: true })
    // 伪造前端布尔投影后按钮虽显示（证明 visibleOn 仅是投影），后端 Mock 仍按 role=viewer 判 403
    await vi.waitFor(() => expect(rowApproveBtn(m.host, 'V-002')).toBeTruthy(), { timeout: 5000 })
    rowApproveBtn(m.host, 'V-002')!.click()
    await vi.waitFor(() => expect(reasonInput()).toBeTruthy())
    await typeReason('viewer越权尝试')
    dialogBtn('确认审核')!.click()

    await vi.waitFor(() => expect(errCalls(m.notify).length).toBe(1), { timeout: 5000 })
    await sleep(120)
    expect(postRequests(m.transport).length).toBe(1)
    expect(succCalls(m.notify)).toHaveLength(0)
    expect((m.mock.getOrderFixtures() as any[]).find((r) => r.id === 2)!.status).toBe('pending')
    expect(topDialog()).toBeTruthy()
  })
})
