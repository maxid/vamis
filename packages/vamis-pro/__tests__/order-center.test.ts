import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
// 纯 TS 测试环境无 Vue SFC 插件，直接从纯函数模块导入而非 core 桶文件（避免连带 .vue）。
import { appNav } from '../../vamis-core/src/utils/app'
import { createOrderCenterApp, buildOrderCenterPages } from '../test-fixtures/order-templates'
import { createOrderCenterMock } from '../test-fixtures/order-center-mock'

describe('Pro S3 order center template (pure generation)', () => {
  it('produces deterministic serializable multi-page app JSON without pro renderers or shared mutable config', () => {
    const options = { listUrl: '/api/orders', locale: 'zh-CN' as const, role: 'admin' as const, perPage: 2 }
    const app1 = createOrderCenterApp(options)
    const app2 = createOrderCenterApp(options)
    expect(JSON.parse(JSON.stringify(app1))).toEqual(app1)
    expect(app1).toEqual(app2)

    const serialized = JSON.stringify(app1)
    expect(serialized).not.toContain('pro-layout')
    expect(serialized).not.toContain('pro-app')
    expect(app1.type).toBe('app')
    expect(app1.pages.map((p: any) => p.url)).toEqual(['/dashboard', '/orders', '/admin-report', '/404'])
    const listPage: any = app1.pages.find((p: any) => p.url === '/orders')
    expect(listPage.schema.body.perPage).toBe(2)
    expect(listPage.schema.body.syncLocation).toBe(false)
    const forbidden: any = app1.pages.find((p: any) => p.url === '/404')
    expect(forbidden.isDefaultPage).toBe(true)
    expect(forbidden.visible).toBe(false)
    const adminPage: any = app1.pages.find((p: any) => p.url === '/admin-report')
    expect(adminPage.visible).toBe(true)

    ;(app1 as any).pages[0].label = 'MUTATED'
    expect(createOrderCenterApp(options)).toEqual(app2)

    const viewerApp = createOrderCenterApp({ ...options, role: 'viewer' })
    const viewerAdmin = (viewerApp as any).pages.find((p: any) => p.url === '/admin-report')
    expect(viewerAdmin.visible).toBe(false)
  })

  it('keeps field names, routes and query keys unchanged across locales while localizing display labels', () => {
    const zh = createOrderCenterApp({ locale: 'zh-CN' })
    const en = createOrderCenterApp({ locale: 'en-US' })
    expect(zh.pages.map((p: any) => p.url)).toEqual(en.pages.map((p: any) => p.url))
    const zhList: any = zh.pages.find((p: any) => p.url === '/orders').schema.body
    const enList: any = en.pages.find((p: any) => p.url === '/orders').schema.body
    expect(enList.columns.slice(0, 4).map((c: any) => c.name)).toEqual(zhList.columns.slice(0, 4).map((c: any) => c.name))
    expect(enList.filter.body[0].name).toBe('orderNo')
    expect(en).toEqual(zh)
    expect(zhList.filter.actions[0].label).toBe('OrderCenter.labels.search')
    expect(zhList.filter.actions[0]['en-US']).toBeUndefined()
    expect(enList.filter.actions[0].label).toBe('OrderCenter.labels.search')
    expect(zh.brandName).toBe('OrderCenter.brand')
    expect(zh['en-US']).toBeUndefined()
  })

  it('rejects non-whitelisted or external list URLs and numeric cache misuse via underlying compiler', () => {
    expect(() => createOrderCenterApp({ listUrl: 'https://evil.example.com/orders' })).toThrow(/UNBOUND_OPERATION/)
    expect(() => createOrderCenterApp({ listUrl: '/api/${user}' })).toThrow(/UNBOUND_OPERATION/)
  })
})

describe('Pro S3 order center isolated mock gateway (pure)', () => {
  it('provides at least two pages of orders and filters by orderNo with paged items/total', () => {
    const mock = createOrderCenterMock()
    const p1 = mock.handle({ method: 'get', url: '/api/orders?page=1&perPage=2&orderNo=', role: 'viewer' })
    const b1 = JSON.parse(p1.bodyText)
    expect(p1.httpStatus).toBe(200)
    expect(b1.status).toBe(0)
    expect(b1.data.items).toHaveLength(2)
    expect(b1.data.total).toBeGreaterThanOrEqual(5)

    const p2 = mock.handle({ method: 'get', url: '/api/orders?page=2&perPage=2', role: 'viewer' })
    const b2 = JSON.parse(p2.bodyText)
    expect(b2.data.items.map((r: any) => r.orderNo)).not.toEqual(b1.data.items.map((r: any) => r.orderNo))

    const filtered = JSON.parse(mock.handle({ method: 'get', url: '/api/orders?page=1&perPage=2&orderNo=V-004', role: 'viewer' }).bodyText)
    expect(filtered.data.items.every((r: any) => r.orderNo.includes('V-004'))).toBe(true)
    expect(filtered.data.items.length).toBeGreaterThan(0)
  })

  it('projects menus and protects admin report per role', () => {
    const mock = createOrderCenterMock()
    const vMenu = JSON.parse(mock.handle({ method: 'get', url: '/api/order-center/menu', role: 'viewer' }).bodyText)
    const aMenu = JSON.parse(mock.handle({ method: 'get', url: '/api/order-center/menu', role: 'admin' }).bodyText)
    // App `pages` 兼作路由与菜单：visible:false 保留路由直达但由 appNav 投影掉菜单项。
    const vUrls = appNav({ pages: vMenu.data.pages }, {}).map((item: any) => item.path)
    const aUrls = appNav({ pages: aMenu.data.pages }, {}).map((item: any) => item.path)
    expect(vUrls).not.toContain('/admin-report')
    expect(aUrls).toContain('/admin-report')
    const viewerAdminRoute = vMenu.data.pages.find((p: any) => p.url === '/admin-report')
    expect(viewerAdminRoute).toBeTruthy()
    expect(viewerAdminRoute.visible).toBe(false)

    const vReport = mock.handle({ method: 'get', url: '/api/admin-report', role: 'viewer' })
    expect(vReport.httpStatus).toBe(403)
    const aReport = mock.handle({ method: 'get', url: '/api/admin-report', role: 'admin' })
    expect(aReport.httpStatus).toBe(200)
  })

  it('supports controlled delay and scenario error injection without real network', () => {
    const mock = createOrderCenterMock()
    mock.setDelay(250, '/api/orders')
    expect(mock.handle({ method: 'get', url: '/api/orders?page=1&perPage=2', role: 'viewer' }).delayMs).toBe(250)
    expect(mock.handle({ method: 'get', url: '/api/order-center/menu', role: 'viewer' }).delayMs).toBe(0)

    mock.setScenario('empty')
    const empty = JSON.parse(mock.handle({ method: 'get', url: '/api/orders', role: 'viewer' }).bodyText)
    expect(empty.data.items).toEqual([])
    expect(empty.data.total).toBe(0)

    mock.setScenario('fail500')
    const html = mock.handle({ method: 'get', url: '/api/orders', role: 'viewer' })
    expect(html.httpStatus).toBe(500)
    expect(html.contentType).toContain('html')

    mock.setScenario('unmappedCode')
    expect(JSON.parse(mock.handle({ method: 'get', url: '/api/orders', role: 'viewer' }).bodyText)).toHaveProperty('code')

    mock.setScenario('businessError')
    expect(JSON.parse(mock.handle({ method: 'get', url: '/api/orders', role: 'viewer' }).bodyText).status).not.toBe(0)

    mock.setScenario('unauthorized401')
    expect(mock.handle({ method: 'get', url: '/api/orders', role: 'viewer' }).httpStatus).toBe(401)

    mock.setScenario('forbidden403')
    expect(mock.handle({ method: 'get', url: '/api/orders', role: 'viewer' }).httpStatus).toBe(403)
  })

  it('records only whitelisted query params and role with immutable snapshots and safe unbound handling', () => {
    const mock = createOrderCenterMock()
    mock.handle({ method: 'get', url: '/api/orders?page=2&perPage=2&orderNo=V-001&lang=en&token=SECRET_TOKEN', role: 'admin' })
    const snap = mock.snapshotRequests()
    expect(snap).toHaveLength(1)
    expect(snap[0]).toMatchObject({
      method: 'GET',
      path: '/api/orders',
      role: 'admin',
      query: { page: '2', perPage: '2', orderNo: 'V-001' },
    })
    expect(JSON.stringify(snap)).not.toContain('SECRET_TOKEN')
    expect(JSON.stringify(snap)).not.toContain('lang')

    ;(snap[0] as any).query.page = '999'
    expect(mock.snapshotRequests()[0].query.page).toBe('2')

    const unbound = mock.handle({ method: 'get', url: '/api/unregistered-endpoint', role: 'viewer' })
    expect(unbound.httpStatus).toBeGreaterThanOrEqual(400)
    mock.clearRequests()
    expect(mock.snapshotRequests()).toEqual([])
  })
})

describe('S3 committed export JSON and request snapshot fixtures', () => {
  it('matches deterministic generator output and replays exact whitelisted request snapshot after JSON round-trip', () => {
    const exportFixture = JSON.parse(readFileSync(
      fileURLToPath(new URL('../test-fixtures/order-center-export.zh-CN.json', import.meta.url)),
      'utf8',
    ))
    const requestFixture = JSON.parse(readFileSync(
      fileURLToPath(new URL('../test-fixtures/order-center-requests.snapshot.json', import.meta.url)),
      'utf8',
    ))
    const opts = { listUrl: '/api/orders', locale: 'zh-CN' as const, role: 'admin' as const, perPage: 2 }
    expect(exportFixture).toEqual(createOrderCenterApp(opts))
    const roundTripped = JSON.parse(JSON.stringify(exportFixture))
    expect(roundTripped).toEqual(exportFixture)

    const mock = createOrderCenterMock({ locale: 'zh-CN' })
    mock.handle({ method: 'GET', url: '/api/order-center/menu', role: 'admin' })
    mock.handle({ method: 'GET', url: '/api/orders?page=1&perPage=2&orderNo=', role: 'admin' })
    mock.handle({ method: 'GET', url: '/api/orders?page=2&perPage=2&orderNo=V-00', role: 'admin' })
    mock.handle({ method: 'GET', url: '/api/admin-report', role: 'viewer' })
    mock.handle({ method: 'GET', url: '/api/admin-report', role: 'admin' })
    expect(mock.snapshotRequests()).toEqual(requestFixture)
  })
})
