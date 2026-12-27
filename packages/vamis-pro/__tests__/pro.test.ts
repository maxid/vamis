import { describe, expect, it } from 'vitest'
import { compileResourcePage, createAdminApp, type ResourcePattern } from '../src'
import { createOrderApp } from '../test-fixtures/order-templates'

const pattern: ResourcePattern = {
  pattern: 'resource-management',
  version: 1,
  resource: 'Device',
  list: { columns: ['serial', 'model'], filters: ['model'] },
}
const binding = {
  resource: 'Device',
  title: '设备',
  fields: { serial: '序列号', model: '型号' },
  labels: { operation: '操作', detail: '详情', close: '关闭', search: '查询' },
  operations: { list: { method: 'get', url: '/api/devices' } },
} as const

describe('Pro read-only scaffold', () => {
  it('expands a different resource without order-specific fields or implicit actions', () => {
    const page = compileResourcePage(pattern, binding)
    expect(page.type).toBe('page')
    expect(page.body).toMatchObject({
      type: 'crud', api: binding.operations.list,
      filter: {
        body: [{ type: 'input-text', name: 'model', label: '型号' }],
        actions: [{ type: 'submit', label: '查询' }],
      },
      columns: [{ name: 'serial', label: '序列号' }, { name: 'model', label: '型号' }],
    })
  })

  it('rejects undeclared fields and pinpoints the invalid reference', () => {
    expect(() => compileResourcePage({ ...pattern, list: { columns: ['serial', 'toString'] } }, binding))
      .toThrow(expect.objectContaining({ code: 'UNKNOWN_FIELD', path: 'list.columns[1]' }))
    expect(() => compileResourcePage({ ...pattern, list: { columns: ['serial'], filters: ['missing'] } }, binding))
      .toThrow(expect.objectContaining({ code: 'UNKNOWN_FIELD', path: 'list.filters[0]' }))
  })

  it('never silently drops an unsupported write operation or version', () => {
    const write = { ...pattern, actions: [{ operation: 'approve' }] }
    expect(() => compileResourcePage(write, binding)).toThrow(/UNBOUND_OPERATION/)
    const override = { ...pattern, list: { ...pattern.list, api: '/other' } }
    expect(() => compileResourcePage(override, binding)).toThrow(/UNSUPPORTED_PATTERN: list\.api/)
    expect(() => compileResourcePage({ ...pattern, version: 2 } as unknown as ResourcePattern, binding))
      .toThrow(/UNSUPPORTED_PATTERN/)
  })

  it('requires a matching resource and a host-bound GET path', () => {
    expect(() => compileResourcePage(pattern, { ...binding, resource: 'Order' })).toThrow(/UNBOUND_RESOURCE/)
    for (const listUrl of ['', '//other.test/orders', 'https://other.test/orders', '/api/${user}']) {
      expect(() => createOrderApp({ listUrl })).toThrow(/UNBOUND_OPERATION/)
    }
  })

  it('requires static, distinct routes, with the first page as home', () => {
    const page = { label: '设备', url: '/devices', schema: compileResourcePage(pattern, binding) }
    expect(() => createAdminApp('管理', [])).toThrow(/EMPTY_APP/)
    expect(() => createAdminApp('管理', [page, page])).toThrow(/DUPLICATE_ROUTE/)
    expect(() => createAdminApp('管理', [{ ...page, url: '/devices/:id' }])).toThrow(/INVALID_ROUTE/)
    expect(createAdminApp('管理', [page]).pages[0]).toEqual(page)
  })

  it('emits deterministic, independent JSON with localized labels and unchanged field names', () => {
    const options = { listUrl: '/orders' }
    const app = createOrderApp(options)
    const copy = JSON.parse(JSON.stringify(app))
    expect(copy).toEqual(app)
    app.pages[0].label = '自定义'
    expect(createOrderApp(options)).toEqual(copy)
    const en = createOrderApp({ ...options, locale: 'en-US' })
    expect(en).toEqual(createOrderApp(options))
    expect(en.pages[0].label).toBe('Order.pages.orders')
    expect(en.pages[0]['en-US']).toBeUndefined()
    expect(en.pages[0].schema.body.columns[0]).toMatchObject({ name: 'orderNo', label: 'Order.fields.orderNo' })
    expect(en.pages[0].schema.body.filter.actions[0]).toMatchObject({ type: 'submit', label: 'Order.labels.search' })
    expect(copy.pages[0].schema.body.columns[0]).toMatchObject({ name: 'orderNo', label: 'Order.fields.orderNo' })
  })
})
