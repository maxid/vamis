import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import { createProtocolFetcher } from '@maxid-open/vamis-core'
import '@maxid-open/vamis'

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
  document.body.innerHTML = ''
})

function crudSchema() {
  return {
    type: 'crud',
    api: '/api/orders',
    columns: [{ name: 'orderNo', label: '订单号' }],
  }
}

function makeResponse(body: string, status: number, contentType = 'application/json') {
  return new Response(body, { status, headers: { 'content-type': contentType } })
}

async function mountWithTransport(transport: (url: string) => Promise<Response>, extraFetcherOpts: Record<string, unknown> = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const notify = vi.fn()
  const innerFetcher = createProtocolFetcher({
    defaultService: { format: 'vamis', isList: true },
    transport,
    ...extraFetcherOpts,
  })
  let fetchDone = false
  const fetcher: typeof innerFetcher = async (api, data) => {
    const out = await innerFetcher(api, data)
    fetchDone = true
    return out
  }
  const app = embed(host, crudSchema(), undefined, { fetcher, notify })
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  await vi.waitFor(() => expect(fetchDone).toBe(true), { timeout: 8000 })
  // 等 requestApi finalize 与 Vue DOM 刷新落盘，避免读到首帧 loading 前的空态。
  await new Promise((r) => setTimeout(r, 30))
  return { host, notify }
}

describe('API-01 CRUD empty vs error state and single notification', () => {
  it('renders rows for valid list and 暂无数据 only for legal empty array', async () => {
    const ok = await mountWithTransport(async () =>
      makeResponse(JSON.stringify({ status: 0, data: { items: [{ orderNo: 'ROW_OK' }], total: 1 } }), 200),
    )
    expect(ok.host.textContent).toContain('ROW_OK')
    expect(ok.host.querySelector('[data-crud-load-error]')).toBeNull()
    expect(ok.notify.mock.calls.filter((c) => c[0] === 'error')).toHaveLength(0)

    const empty = await mountWithTransport(async () =>
      makeResponse(JSON.stringify({ status: 0, data: { items: [], total: 0 } }), 200),
    )
    expect(empty.host.textContent).toContain('暂无数据')
    expect(empty.host.querySelector('[data-crud-load-error]')).toBeNull()
    expect(empty.notify.mock.calls.filter((c) => c[0] === 'error')).toHaveLength(0)
  })

  const failureCases: Array<{ name: string; body: string; status: number; ct?: string; expectMsg?: string }> = [
    { name: 'unmapped business code {code:200}', body: JSON.stringify({ code: 200, data: { items: [], total: 0 } }), status: 200 },
    { name: 'negative total', body: JSON.stringify({ status: 0, data: { items: [], total: -1 } }), status: 200 },
    { name: 'float total', body: JSON.stringify({ status: 0, data: { items: [], total: 1.5 } }), status: 200 },
    { name: 'string total', body: JSON.stringify({ status: 0, data: { items: [], total: '5' } }), status: 200 },
    { name: '500 HTML', body: '<html><body>STACK_TRACE_SECRET</body></html>', status: 500, ct: 'text/html' },
    { name: '401 empty body without refresh', body: '', status: 401, ct: 'application/json' },
    { name: '403 forbidden', body: '', status: 403 },
  ]

  it.each(failureCases)('shows error instead of empty list and notifies once: $name', async ({ body, status, ct, expectMsg }) => {
    const { host, notify } = await mountWithTransport(async () => makeResponse(body, status, ct || 'application/json'))
    const alert = host.querySelector('[data-crud-load-error]')
    expect(alert, 'error alert rendered').toBeTruthy()
    expect(host.textContent).not.toContain('暂无数据')
    if (expectMsg) expect(alert?.textContent).toContain(expectMsg)
    expect(alert?.textContent).not.toContain('STACK_TRACE_SECRET')
    expect(alert?.textContent).not.toContain('<html')
    expect(notify.mock.calls.filter((c) => c[0] === 'error')).toHaveLength(1)
  })
})
