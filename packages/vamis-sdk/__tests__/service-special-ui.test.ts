import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function mount(
  schema: unknown,
  props?: Parameters<typeof embed>[2],
  env?: Parameters<typeof embed>[3],
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, props, env)
  mounts.push(scoped)
  return { host, scoped }
}

describe('Service special schemaApi', () => {
  it('runs js: schemaApi and refreshes it on reload / rebuild', async () => {
    let calls = 0
    const fetcher = vi.fn(async (_api: unknown, data?: Record<string, unknown>) => {
      calls += 1
      const mode = String(data?.schemaType || 'init')
      return `return { type: 'tpl', tpl: 'JS ${mode} #${calls}' }`
    })
    const notify = vi.fn()
    const { host, scoped } = mount(
      {
        type: 'service',
        id: 'svc-js',
        data: { schemaType: 'init' },
        schemaApi: 'js:/api/mock2/service/jsschema',
      },
      undefined,
      { fetcher, notify, trusted: true },
    )

    await vi.waitFor(() => expect(host.textContent).toContain('JS init #1'))
    expect(fetcher.mock.calls[0][0]).toMatchObject({ method: 'get' })
    expect(String((fetcher.mock.calls[0][0] as { url: string }).url)).toContain(
      '/api/mock2/service/jsschema',
    )

    await scoped.doAction({ actionType: 'reload', componentId: 'svc-js' })
    await vi.waitFor(() => expect(host.textContent).toContain('JS init #2'))

    const callsBeforeRebuild = calls
    await scoped.doAction({
      actionType: 'rebuild',
      componentId: 'svc-js',
      args: { schemaType: 'form' },
    })
    await vi.waitFor(() => expect(host.textContent).toMatch(/JS form #\d+/))
    expect(calls).toBeGreaterThan(callsBeforeRebuild)
    expect(notify).not.toHaveBeenCalledWith('error', expect.anything())
  })

  it('shows js: schemaApi failures and recovers on reload', async () => {
    let call = 0
    const fetcher = vi.fn(async () => {
      call += 1
      if (call === 1) return { unexpected: true }
      return `return { type: 'tpl', tpl: 'recovered' }`
    })
    const notify = vi.fn()
    const { host, scoped } = mount(
      {
        type: 'service',
        id: 'svc-js-fail',
        schemaApi: 'js:/api/mock2/service/jsschema',
        messages: { fetchFailed: 'JS 加载失败' },
      },
      undefined,
      { fetcher, notify, trusted: true },
    )

    await vi.waitFor(() => expect(host.textContent).toContain('JS 加载失败'))
    expect(notify).toHaveBeenCalledWith('error', 'JS 加载失败')

    await scoped.doAction({ actionType: 'reload', componentId: 'svc-js-fail' })
    await vi.waitFor(() => expect(host.textContent).toContain('recovered'))
    expect(host.textContent).not.toContain('JS 加载失败')
  })

  it('does not fetch or execute js: schemaApi without env.trusted', async () => {
    const fetcher = vi.fn(async () => `return { type: 'tpl', tpl: 'should not run' }`)
    const { host } = mount(
      { type: 'service', schemaApi: 'js:/api/mock2/service/jsschema' },
      undefined,
      { fetcher, trusted: false },
    )
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(fetcher).not.toHaveBeenCalled()
    expect(host.textContent).not.toContain('should not run')
  })

  it('runs jsonp schemaApi through script callback and refreshes on reload / rebuild', async () => {
    const originalAppend = document.head.appendChild.bind(document.head)
    const requests: URL[] = []
    const counts: Record<string, number> = {}
    vi.spyOn(document.head, 'appendChild').mockImplementation((node: Node) => {
      if (node instanceof HTMLScriptElement) {
        const src = node.getAttribute('src') || node.src || ''
        const url = new URL(src, window.location.href)
        if (url.pathname.startsWith('/api/')) {
          requests.push(url)
          queueMicrotask(() => {
            const type = url.searchParams.get('type') || 'none'
            counts[type] = (counts[type] || 0) + 1
            const callback = url.searchParams.get('_callback') || ''
            ;(window as unknown as Record<string, (data: unknown) => void>)[callback]?.({
              status: 0,
              msg: '',
              data: { type: 'tpl', tpl: `JSONP ${type} #${counts[type]}` },
            })
          })
          return node
        }
      }
      return originalAppend(node)
    })
    const fetcher = vi.fn(async () => ({ status: 0, data: { never: true } }))
    const { host, scoped } = mount(
      {
        type: 'service',
        id: 'svc-jsonp',
        data: { schemaType: 'tabs' },
        schemaApi: 'jsonp:/api/mock2/service/jsonp?type=${schemaType}',
      },
      undefined,
      { fetcher, trusted: true },
    )

    await vi.waitFor(() => expect(host.textContent).toContain('JSONP tabs #1'))
    expect(requests[0].searchParams.get('_callback')).toMatch(/^axiosJsonpCallback/)
    expect(fetcher).not.toHaveBeenCalled()

    await scoped.doAction({ actionType: 'reload', componentId: 'svc-jsonp' })
    await vi.waitFor(() => expect(host.textContent).toContain('JSONP tabs #2'))

    await scoped.doAction({
      actionType: 'rebuild',
      componentId: 'svc-jsonp',
      args: { schemaType: 'form' },
    })
    await vi.waitFor(() => expect(host.textContent).toMatch(/JSONP form #\d+/))
    expect(requests.length).toBeGreaterThanOrEqual(3)
    expect(requests.at(-1)?.searchParams.get('type')).toBe('form')
  })

  it('shows jsonp schemaApi errors and recovers on reload', async () => {
    const originalAppend = document.head.appendChild.bind(document.head)
    let fail = true
    vi.spyOn(document.head, 'appendChild').mockImplementation((node: Node) => {
      if (node instanceof HTMLScriptElement) {
        const src = node.getAttribute('src') || node.src || ''
        const url = new URL(src, window.location.href)
        if (url.pathname.startsWith('/api/')) {
          queueMicrotask(() => {
            if (fail) {
              node.onerror?.(new Event('error'))
              return
            }
            const callback = url.searchParams.get('_callback') || ''
            ;(window as unknown as Record<string, (data: unknown) => void>)[callback]?.({
              status: 0,
              msg: '',
              data: { type: 'tpl', tpl: 'jsonp recovered' },
            })
          })
          return node
        }
      }
      return originalAppend(node)
    })
    const notify = vi.fn()
    const { host, scoped } = mount(
      {
        type: 'service',
        id: 'svc-jsonp-fail',
        schemaApi: 'jsonp:/api/mock2/service/jsonp',
        messages: { fetchFailed: 'JSONP 加载失败' },
      },
      undefined,
      { notify, trusted: true },
    )

    await vi.waitFor(() => expect(host.textContent).toContain('JSONP 加载失败'))
    expect(notify).toHaveBeenCalledWith('error', 'JSONP 加载失败')

    fail = false
    await scoped.doAction({ actionType: 'reload', componentId: 'svc-jsonp-fail' })
    await vi.waitFor(() => expect(host.textContent).toContain('jsonp recovered'))
    expect(host.textContent).not.toContain('JSONP 加载失败')
  })
})

describe('Service ws', () => {
  it('connects with mapped ws url / data, updates data and fires onWsFetched', async () => {
    const notify = vi.fn()
    let handler: {
      ws: Record<string, any>
      onMessage: (data: unknown) => void
      onError: (error: unknown) => void
    } | null = null
    const close = vi.fn()
    const wsFetcher = vi.fn((ws: Record<string, any>, onMessage: (data: unknown) => void, onError: (error: unknown) => void) => {
      handler = { ws, onMessage, onError }
      return { close }
    })
    const { host } = mount(
      {
        type: 'service',
        id: 'svc-ws',
        data: { name: 'Vamis', wsHit: false },
        ws: {
          url: 'ws://localhost:8777?name=${name}',
          data: { name: '${name}' },
          responseKey: 'name',
          messages: { failed: 'WS 推送失败' },
        },
        dataProvider: { onWsFetched: 'setData({ wsHit: true })' },
        body: { type: 'tpl', tpl: 'random:${random}, wsHit:${wsHit}' },
      },
      undefined,
      { wsFetcher, notify, trusted: true },
    )

    await vi.waitFor(() => expect(wsFetcher).toHaveBeenCalledTimes(1))
    expect(handler!.ws.url).toBe('ws://localhost:8777?name=Vamis')
    expect(handler!.ws.body).toEqual({ name: 'Vamis' })
    expect(handler!.ws.responseKey).toBe('name')

    handler!.onMessage({ status: 0, msg: '', data: { random: 7 } })
    await vi.waitFor(() => expect(host.textContent).toContain('random:7, wsHit:true'))
    expect(notify).not.toHaveBeenCalledWith('error', expect.anything())

    // 业务 status 非 0：按 messages.failed 报错，不写入数据
    handler!.onMessage({ status: 500, msg: 'server failed', data: { random: 99 } })
    await vi.waitFor(() => expect(host.textContent).toContain('WS 推送失败'))
    expect(notify).toHaveBeenCalledWith('error', 'WS 推送失败')
    expect(host.textContent).toContain('random:7')
    expect(host.textContent).not.toContain('random:99')

    handler!.onError(new Error('网络断开'))
    await vi.waitFor(() => expect(host.textContent).toContain('网络断开'))
    expect(notify).toHaveBeenCalledWith('error', '网络断开')
  })

  it('closes the socket on ws change, ws removal and unmount', async () => {
    const closes: Array<ReturnType<typeof vi.fn>> = []
    const handlers: Array<(data: unknown) => void> = []
    const wsFetcher = vi.fn((ws: Record<string, any>, onMessage: (data: unknown) => void) => {
      const close = vi.fn()
      closes.push(close)
      handlers.push(onMessage)
      return { close }
    })
    const { host, scoped } = mount(
      {
        type: 'service',
        id: 'svc-ws-switch',
        ws: 'ws://localhost:8777/a',
        body: { type: 'tpl', tpl: 'v:${value|default:"-"}' },
      },
      undefined,
      { wsFetcher, trusted: true },
    )
    await vi.waitFor(() => expect(wsFetcher).toHaveBeenCalledTimes(1))
    expect(wsFetcher.mock.calls[0][0].url).toBe('ws://localhost:8777/a')

    await scoped.updateSchema({
      type: 'service',
      id: 'svc-ws-switch',
      ws: 'ws://localhost:8777/b',
      body: { type: 'tpl', tpl: 'v:${value|default:"-"}' },
    })
    await vi.waitFor(() => expect(wsFetcher).toHaveBeenCalledTimes(2))
    expect(closes[0]).toHaveBeenCalledTimes(1)
    expect(wsFetcher.mock.calls[1][0].url).toBe('ws://localhost:8777/b')

    await scoped.updateSchema({
      type: 'service',
      id: 'svc-ws-switch',
      body: { type: 'tpl', tpl: 'closed' },
    })
    await vi.waitFor(() => expect(closes[1]).toHaveBeenCalledTimes(1))

    // stale handler no longer writes after close
    handlers[1]({ status: 0, data: { value: 'stale' } })
    await nextTick()
    expect(host.textContent).toContain('closed')
    expect(host.textContent).not.toContain('stale')
  })

  it('closes the socket on unmount', async () => {
    const close = vi.fn()
    const wsFetcher = vi.fn(() => ({ close }))
    const { scoped } = mount(
      {
        type: 'service',
        ws: 'ws://localhost:8777/live',
        body: 'live',
      },
      undefined,
      { wsFetcher, trusted: true },
    )
    await vi.waitFor(() => expect(wsFetcher).toHaveBeenCalledTimes(1))
    scoped.unmount()
    mounts.pop()
    expect(close).toHaveBeenCalledTimes(1)
  })
})
