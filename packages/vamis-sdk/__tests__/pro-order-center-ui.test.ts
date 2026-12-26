import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, type App } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot, createProtocolFetcher, setEnvCacheIdentity, type PlainObject, type RendererEnv } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { createOrderCenterApp, type OrderCenterRole } from '../../vamis-pro/test-fixtures/order-templates'
import { createOrderCenterMock } from '../../vamis-pro/test-fixtures/order-center-mock'
import { OverlayHost, ToastHost } from '@maxid-open/vamis'
import '@maxid-open/vamis'

type Mounted = { host: HTMLElement; unmount: () => void; updateData?: (next: PlainObject) => void }
const mounts: Mounted[] = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  document.body.classList.remove('dark')
  document.documentElement.classList.remove('dark')
  window.history.replaceState({}, '', window.location.pathname)
})

const sleep = (ms = 30) => new Promise((r) => setTimeout(r, ms))

function createHostRuntime(mock: ReturnType<typeof createOrderCenterMock>, getRole: () => OrderCenterRole, locale: 'zh-CN' | 'en-US') {
  const transport = vi.fn(async (url: string, init: RequestInit) => {
    const reply = mock.handle({
      method: String(init.method || 'get').toLowerCase(),
      url,
      role: getRole(),
    })
    if (reply.delayMs > 0) await sleep(Math.min(reply.delayMs, 200))
    return new Response(reply.bodyText, {
      status: reply.httpStatus,
      headers: { 'content-type': reply.contentType },
    })
  })
  const fetcher = createProtocolFetcher({
    defaultService: {
      format: 'vamis',
      isList: (api) => {
        const u = String(api.url || '')
        return u.includes('/api/orders') || u.includes('/api/admin-report')
      },
    },
    transport,
  })
  return { fetcher, transport }
}

function mountOrderCenter(
  entry: 'sdk' | 'vue',
  opts: {
    role?: OrderCenterRole
    locale?: 'zh-CN' | 'en-US'
    mock?: ReturnType<typeof createOrderCenterMock>
    schema?: unknown
    scope?: Record<string, unknown>
    roleBox?: { current: OrderCenterRole }
    data?: PlainObject
  } = {},
): Mounted & { notify: ReturnType<typeof vi.fn>; mock: ReturnType<typeof createOrderCenterMock> } {
  const roleRef = opts.roleBox || { current: opts.role || 'viewer' }
  const mock = opts.mock || createOrderCenterMock()
  const locale = opts.locale || 'zh-CN'
  const schema = opts.schema || createOrderCenterApp({ role: opts.role || 'viewer', locale, menuUrl: '/api/order-center/menu' })
  const jsonSchema = JSON.parse(JSON.stringify(schema))
  const { fetcher } = createHostRuntime(mock, () => roleRef.current, locale)
  const notify = vi.fn()
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scope = opts.scope || { userId: opts.role || 'viewer', permissionRevision: 'r1' }
  const initialData = opts.data || { canViewAdminReport: (opts.role || 'viewer') === 'admin' }

  if (entry === 'sdk') {
    const app = embed(host, jsonSchema, { data: initialData, locale }, { fetcher, notify, locale, cacheScope: scope })
    const m: Mounted & { notify: ReturnType<typeof vi.fn>; mock: ReturnType<typeof createOrderCenterMock> } = {
      host,
      notify,
      mock,
      unmount: () => {
        app.unmount()
        host.remove()
      },
      updateData: (next) => app.updateProps({ data: next }),
    }
    mounts.push(m)
    return m
  }

  const state = reactive({ data: { ...initialData } })
  const app: App = createApp(
    defineComponent({
      setup() {
        return () =>
          h(
            VamisRoot,
            {
              schema: jsonSchema,
              data: state.data,
              locale,
              env: { fetcher, notify, locale, cacheScope: scope },
            },
            { default: () => [h(OverlayHost), h(ToastHost)] },
          )
      },
    }),
  )
  app.use(createPinia())
  app.mount(host)
  const m: Mounted & { notify: ReturnType<typeof vi.fn>; mock: ReturnType<typeof createOrderCenterMock> } = {
    host,
    notify,
    mock,
    unmount: () => {
      app.unmount()
      host.remove()
    },
    updateData: (next) => {
      state.data = { ...next }
    },
  }
  mounts.push(m)
  return m
}

function navBtn(host: ParentNode, label: string) {
  return [...host.querySelectorAll<HTMLButtonElement>('.vamis-app__nav')].find((b) => b.textContent?.trim() === label)
}

function filterInput(host: ParentNode) {
  return host.querySelector<HTMLInputElement>('.vamis-crud-filter input')
}

async function typeAndSearch(host: ParentNode, value: string, label: string) {
  const input = filterInput(host)!
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
  const btn = [...host.querySelectorAll<HTMLButtonElement>('.vamis-crud-filter button')].find(
    (b) => b.textContent?.trim() === label,
  )
  btn!.click()
  await sleep(40)
}

const flowSnapshots: Record<string, unknown> = {}

describe('S3 order center dual-entry flow, five states, permissions and shell', () => {
  it.each(['sdk', 'vue'] as const)('runs dashboard -> list filter/pagination -> 2nd row drawer detail -> back/close via %s entry', async (entry) => {
    window.history.replaceState({}, '', '/index.html#/dashboard')
    const m = mountOrderCenter(entry, { role: 'admin' })
    await vi.waitFor(() => expect(m.host.textContent).toContain('工作台'), { timeout: 5000 })
    await vi.waitFor(() => expect(navBtn(m.host, '订单查询')).toBeTruthy())

    // Dashboard -> list via sidebar
    navBtn(m.host, '订单查询')!.click()
    await vi.waitFor(() => expect(m.host.textContent).toContain('V-001'), { timeout: 5000 })
    await vi.waitFor(() => expect(m.host.textContent).toContain('V-002'), { timeout: 5000 })

    // Filter then pagination page 2
    await typeAndSearch(m.host, 'V-00', '查询')
    await vi.waitFor(() => expect(m.host.querySelector('li[data-pager="page"]')).toBeTruthy())
    const page2 = [...m.host.querySelectorAll<HTMLElement>('li[data-pager="page"]')].find((li) => li.textContent?.trim() === '2')!
    page2.click()
    await vi.waitFor(() => {
      expect(m.host.textContent).toContain('V-003')
      expect(m.host.textContent).toContain('V-004')
    })
    expect(m.host.textContent).not.toContain('V-001')

    // Click 2nd row detail (must show 2nd row V-004, not 1st row V-003)
    const details = [...m.host.querySelectorAll<HTMLButtonElement>('button')].filter((b) => b.textContent?.trim() === '详情')
    expect(details.length).toBeGreaterThanOrEqual(2)
    details[1].click()
    await vi.waitFor(() => {
      const drawer = document.querySelector('[data-vamis-overlay="drawer"]')
      expect(drawer?.textContent || '').toContain('V-004')
    })
    const drawerText = document.querySelector('[data-vamis-overlay="drawer"]')?.textContent || ''
    expect(drawerText).not.toContain('V-003')

    // Close drawer -> still page 2 and filter kept
    const closeBtn = [...(document.querySelector('[data-vamis-overlay="drawer"]')?.querySelectorAll<HTMLButtonElement>('button') || [])].find(
      (b) => b.textContent?.trim() === '关闭',
    )
    closeBtn?.click()
    await sleep(50)
    expect(m.host.textContent).toContain('V-004')
    expect(filterInput(m.host)?.value).toBe('V-00')
    expect(window.location.hash).toContain('page=2')
    flowSnapshots[entry] = m.mock.snapshotRequests()
    if (entry === 'vue') {
      expect(flowSnapshots['vue']).toEqual(flowSnapshots['sdk'])
    }
  })

  it('keeps five states distinct (normal, legal empty, fail500, unmapped business error, 403, 404) and shows loading', async () => {
    window.history.replaceState({}, '', '/index.html#/orders')
    const mock = createOrderCenterMock()
    const m = mountOrderCenter('sdk', { role: 'viewer', mock })
    await vi.waitFor(() => expect(m.host.textContent).toContain('V-001'), { timeout: 5000 })

    // Normal state
    expect(m.host.querySelector('[data-crud-load-error]')).toBeNull()

    // Legal empty only
    mock.setScenario('empty')
    await typeAndSearch(m.host, '', '查询')
    await vi.waitFor(() => expect(m.host.textContent).toContain('暂无数据'))
    expect(m.host.querySelector('[data-crud-load-error]')).toBeNull()

    // 500 HTML -> error state, never 暂无数据
    mock.setScenario('fail500')
    await typeAndSearch(m.host, '', '查询')
    await vi.waitFor(() => expect(m.host.querySelector('[data-crud-load-error]')).toBeTruthy())
    expect(m.host.textContent).not.toContain('暂无数据')
    expect(m.host.querySelector('[data-crud-load-error]')?.textContent).not.toContain('<html')

    // Unmapped code -> error state once
    mock.setScenario('unmappedCode')
    const errBefore = m.notify.mock.calls.filter((c) => c[0] === 'error').length
    await typeAndSearch(m.host, '', '查询')
    await vi.waitFor(() => expect(m.host.querySelector('[data-crud-load-error]')).toBeTruthy())
    expect(m.notify.mock.calls.filter((c) => c[0] === 'error').length - errBefore).toBe(1)

    mock.setScenario('normal')
    mock.setDelay(120, '/api/orders')
    const searchBtn = [...m.host.querySelectorAll<HTMLButtonElement>('.vamis-crud-filter button')].find((b) => b.textContent?.trim() === '查询')!
    searchBtn.click()
    await sleep(20)
    expect(m.host.querySelector('.vamis-crud.is-loading')).toBeTruthy()
    mock.setDelay(0, '/api/orders')
    await sleep(200)

    // Direct privileged route as viewer -> 403 distinct, zero admin report requests
    window.location.hash = '#/admin-report'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await vi.waitFor(() => expect(m.host.textContent).toContain('403 无权访问管理报表'), { timeout: 5000 })
    expect(m.host.textContent).not.toContain('GROSS_REVENUE')
    expect(m.host.textContent).not.toContain('404 页面不存在')
    expect(mock.snapshotRequests().filter((r) => r.path === '/api/admin-report')).toHaveLength(0)

    // Unknown route -> 404 distinct
    window.location.hash = '#/missing-route-xyz'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await vi.waitFor(() => expect(m.host.textContent).toContain('404 页面不存在'), { timeout: 5000 })
    expect(m.host.textContent).not.toContain('403 无权访问管理报表')
  })

  it('projects menu by role and switches identity without leaking previous user data or late requests', async () => {
    window.history.replaceState({}, '', '/index.html#/dashboard')
    const mock = createOrderCenterMock()
    const roleBox: { current: OrderCenterRole } = { current: 'viewer' }
    const scope: Record<string, unknown> = { userId: 'viewer-1', permissionRevision: 'r1' }
    const m = mountOrderCenter('sdk', { role: 'viewer', roleBox, mock, scope })
    await vi.waitFor(() => expect(navBtn(m.host, '订单查询')).toBeTruthy(), { timeout: 5000 })
    expect(navBtn(m.host, '管理报表')).toBeFalsy()

    // viewer directly opens restricted route -> 403 shown, zero admin API requests.
    window.location.hash = '#/admin-report'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await vi.waitFor(() => expect(m.host.textContent).toContain('403 无权访问管理报表'), { timeout: 5000 })
    expect(m.host.textContent).not.toContain('GROSS_REVENUE')
    expect(mock.snapshotRequests().filter((r) => r.path === '/api/admin-report')).toHaveLength(0)

    // Switch to admin -> menu refetch includes 管理报表 and page reload shows admin metric.
    roleBox.current = 'admin'
    m.updateData?.({ canViewAdminReport: true })
    setEnvCacheIdentity(scope, { userId: 'admin-1', permissionRevision: 'r2' })
    await vi.waitFor(() => expect(navBtn(m.host, '管理报表')).toBeTruthy(), { timeout: 5000 })
    await vi.waitFor(() => expect(m.host.textContent).toContain('GROSS_REVENUE'), { timeout: 5000 })
    expect(m.host.textContent).toContain('886600')

    // Switch back to viewer while admin request slow -> 403, no admin data, late response discarded, menu hides item.
    mock.setDelay(100, '/api/admin-report')
    roleBox.current = 'viewer'
    m.updateData?.({ canViewAdminReport: false })
    setEnvCacheIdentity(scope, { userId: 'viewer-2', permissionRevision: 'r3' })
    await vi.waitFor(() => expect(m.host.textContent).toContain('403 无权访问管理报表'), { timeout: 5000 })
    await sleep(180)
    expect(m.host.textContent).not.toContain('GROSS_REVENUE')
    expect(navBtn(m.host, '管理报表')).toBeFalsy()
  })

  it('supports desktop sidebar fold toggle and mobile drawer open/Escape close/focus return/menu-select close', async () => {
    // 默认未声明 collapsibleSidebar：保持原 App DOM/布局，不出现折叠栏/移动抽屉条，也不给无图标菜单强加假图标
    window.history.replaceState({}, '', '/index.html#/a')
    const defaultHost = document.createElement('div')
    document.body.appendChild(defaultHost)
    const defaultApp = embed(defaultHost, {
      type: 'app',
      brandName: 'Vamis 默认后台',
      pages: [{ label: '页面A', url: '/a', schema: { type: 'page', body: 'DEFAULT_A' } }],
    }, undefined, { notify: () => {} })
    await vi.waitFor(() => expect(defaultHost.textContent).toContain('DEFAULT_A'))
    expect(defaultHost.querySelector('.vamis-app__desktop-fold')).toBeNull()
    expect(defaultHost.querySelector('.vamis-app__mobile-bar')).toBeNull()
    expect(defaultHost.querySelector('.vamis-app__aside-head')).toBeNull()
    expect(defaultHost.querySelector('.vamis-app__layout')).toBeNull()
    expect(defaultHost.querySelectorAll('.vamis-app__nav .vamis-app__nav-icon')).toHaveLength(0)
    defaultApp.unmount()
    defaultHost.remove()

    window.history.replaceState({}, '', '/index.html#/a')
    const schema = {
      type: 'app',
      brandName: 'Vamis 后台',
      collapsibleSidebar: true,
      pages: [
        { label: '页面A', url: '/a', icon: 'fa fa-folder', schema: { type: 'page', body: 'PAGE_A_BODY' } },
        { label: '页面B', url: '/b', icon: 'fa fa-folder', schema: { type: 'page', body: 'PAGE_B_BODY' } },
      ],
    }
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = embed(host, schema, undefined, { notify: () => {} })
    mounts.push({ host, unmount: () => { app.unmount(); host.remove() } })
    await vi.waitFor(() => expect(host.textContent).toContain('PAGE_A_BODY'))

    // Desktop fold
    const foldBtn = host.querySelector<HTMLButtonElement>('.vamis-app__desktop-fold')!
    expect(foldBtn).toBeTruthy()
    foldBtn.click()
    await nextTick()
    expect(host.querySelector('.vamis-app__layout')?.classList.contains('is-folded')).toBe(true)
    expect(foldBtn.getAttribute('aria-expanded')).toBe('false')
    const activeNav = host.querySelector('.vamis-app__nav.is-active')
    expect(activeNav).toBeTruthy()
    expect(activeNav?.getAttribute('title')).toBe('页面A')
    foldBtn.click()
    await nextTick()
    expect(host.querySelector('.vamis-app__layout')?.classList.contains('is-folded')).toBe(false)

    // Mobile drawer open -> focus into drawer -> Esc close -> focus returns to trigger
    const mobileBtn = host.querySelector<HTMLButtonElement>('.vamis-app__mobile-trigger')!
    expect(mobileBtn).toBeTruthy()
    expect(mobileBtn.tagName).toBe('BUTTON')
    mobileBtn.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__aside')?.classList.contains('is-open')).toBe(true))
    await nextTick()
    const aside = host.querySelector<HTMLElement>('.vamis-app__aside')!
    expect(aside.contains(document.activeElement)).toBe(true)
    expect(host.querySelector('.vamis-app__backdrop')).toBeTruthy()

    const insideTarget = (document.activeElement as HTMLElement) || aside
    insideTarget.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__aside')?.classList.contains('is-open')).toBe(false))
    await nextTick()
    expect(host.querySelector('.vamis-app__backdrop')).toBeNull()
    expect(document.activeElement).toBe(mobileBtn)

    // Reopen -> select menu B closes drawer and returns focus to trigger
    mobileBtn.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-app__aside')?.classList.contains('is-open')).toBe(true))
    navBtn(host, '页面B')!.click()
    await vi.waitFor(() => expect(host.textContent).toContain('PAGE_B_BODY'))
    await nextTick()
    expect(host.querySelector('.vamis-app__aside')?.classList.contains('is-open')).toBe(false)
    expect(document.activeElement).toBe(mobileBtn)
  })

  it('renders en-US labels while keeping field names, routes and request keys unchanged', async () => {
    window.history.replaceState({}, '', '/index.html#/orders')
    const mock = createOrderCenterMock({ locale: 'en-US' })
    const m = mountOrderCenter('vue', { role: 'admin', locale: 'en-US', mock })
    await vi.waitFor(() => expect(m.host.textContent).toContain('Orders'), { timeout: 5000 })
    await vi.waitFor(() => expect(m.host.textContent).toContain('Order number'), { timeout: 5000 })
    await vi.waitFor(() => expect(m.host.textContent).toContain('V-001'), { timeout: 5000 })
    expect(window.location.hash).toContain('/orders')
    await typeAndSearch(m.host, 'V-002', 'Search')
    expect(mock.snapshotRequests().some((r) => r.query.orderNo === 'V-002')).toBe(true)
  })
})
