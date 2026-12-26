import { expect, it, vi } from 'vitest'
import '@maxid-open/vamis'
import { createOrderApp } from '../../vamis-pro/test-fixtures/order-templates'
import { embed } from '../src/embed'

it.each([
  { locale: 'zh-CN', label: '查询' },
  { locale: 'en-US', label: 'Search' },
] as const)('binds the $locale search form to the same orderNo query field', async ({ locale, label }) => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const fetcher = vi.fn(async () => ({ status: 0, data: { items: [], total: 0 } }))
  const schema = createOrderApp({ listUrl: '/api/orders', locale })
  const app = embed(host, schema, undefined, { fetcher, locale })
  try {
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1))
    const filter = host.querySelector('.vamis-crud-filter')!
    const input = filter.querySelector<HTMLInputElement>('input.vamis-text-control__native')!
    input.value = 'V-002'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    const search = [...filter.querySelectorAll('button')].find(button => button.textContent?.trim() === label)
    expect(search).toBeTruthy()
    search!.click()
    await vi.waitFor(() => expect(fetcher).toHaveBeenLastCalledWith(
      expect.objectContaining({ method: 'get' }), expect.objectContaining({ orderNo: 'V-002', page: 1 }),
    ))
  } finally {
    app.unmount()
    host.remove()
  }
})

it('mounts serialized Pro output and opens the selected order without another request', async () => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const items = [
    { id: 1, orderNo: 'V-001', amount: 100, status: '待审核' },
    { id: 2, orderNo: 'V-002', amount: 200, status: '已通过' },
  ]
  const fetcher = vi.fn(async () => ({ status: 0, data: { items, total: items.length } }))
  const schema = JSON.parse(JSON.stringify(createOrderApp({ listUrl: '/api/orders' })))
  const app = embed(host, schema, undefined, { fetcher })
  try {
    await vi.waitFor(() => expect(host.textContent).toContain('V-002'))
    expect(host.querySelector('.vamis-app__nav')?.textContent).toContain('订单管理')
    expect(fetcher).toHaveBeenCalledWith(
      expect.objectContaining({ url: expect.stringContaining('/api/orders'), method: 'get' }),
      expect.objectContaining({ page: 1, perPage: 10 }),
    )
    const details = [...host.querySelectorAll('button')].filter(button => button.textContent?.trim() === '详情')
    expect(details).toHaveLength(2)
    details[1].click()
    const drawer = () => document.querySelector('[data-vamis-overlay="drawer"]')
    await vi.waitFor(() => expect(drawer()?.textContent).toContain('V-002'))
    expect(drawer()?.textContent).not.toContain('V-001')
    expect(fetcher).toHaveBeenCalledTimes(1)
  } finally {
    app.unmount()
    host.remove()
  }
})
