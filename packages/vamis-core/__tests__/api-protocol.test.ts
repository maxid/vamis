import { describe, expect, it, vi } from 'vitest'
import { createProtocolFetcher } from '../src/utils/api-protocol'
import { requestApi } from '../src/utils/api'
import type { ApiObject, PlainObject, RendererEnv } from '../src/types'
import { makeTranslator } from '../src/locale'

function makeEnv(fetcher: RendererEnv['fetcher'], extra: Partial<RendererEnv> = {}): RendererEnv {
  return {
    fetcher,
    notify: vi.fn(),
    jumpTo: vi.fn(),
    alert: vi.fn(),
    confirm: vi.fn(async () => true),
    translate: makeTranslator(),
    ...extra,
  }
}

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

async function callApi(fetcher: RendererEnv['fetcher'], api: string | ApiObject, data?: PlainObject) {
  return requestApi(api, { env: makeEnv(fetcher), data: data || {} }, { defaultMethod: 'get', autoAppend: true })
}

describe('createProtocolFetcher config guard', () => {
  it('requires explicit successCode for code-msg-data protocol (no implicit code 200)', () => {
    expect(() =>
      createProtocolFetcher({
        defaultService: { format: 'code-msg-data' } as never,
      }),
    ).toThrow()
  })
})

describe('API-01 protocol replay via requestApi', () => {
  const listFetcher = (body: unknown, status = 200, headers?: Record<string, string>) =>
    createProtocolFetcher({
      defaultService: { format: 'vamis', isList: true },
      transport: vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), {
        status,
        headers: headers || { 'content-type': 'application/json' },
      })),
    })

  it('accepts a normal list and a legal empty list (items [] + non-negative integer total)', async () => {
    const normal = await callApi(listFetcher({ status: 0, data: { items: [{ id: 1 }], total: 1 } }), '/api/orders')
    expect(normal.ok).toBe(true)
    expect(normal.data.items).toEqual([{ id: 1 }])
    expect(normal.data.total).toBe(1)

    const empty = await callApi(listFetcher({ status: 0, data: { items: [], total: 0 } }), '/api/orders')
    expect(empty.ok).toBe(true)
    expect(empty.data.items).toEqual([])
    expect(empty.data.total).toBe(0)
  })

  it('rejects unmapped business codes and never auto-accepts {code:200} or string status "0"', async () => {
    for (const body of [
      { code: 200, data: { items: [], total: 0 } },
      { code: 500, msg: 'fail', data: { items: [], total: 0 } },
      { status: '0', data: { items: [], total: 0 } },
      { status: 7, msg: '业务拒绝' },
    ]) {
      const res = await callApi(listFetcher(body), '/api/orders')
      expect(res.ok).toBe(false)
      expect(res.payload.status).not.toBe(0)
      expect(res.payload.status).not.toBe(200)
    }
    const named = await callApi(listFetcher({ status: 7, msg: '业务拒绝' }), '/api/orders')
    expect(named.payload.msg).toBe('业务拒绝')
    expect(named.data?.businessCode).toBe(7)
    expect(named.data?.errorCategory).toBeTruthy()
    expect(named.data?.requestId).toBeTruthy()
  })

  it('rejects invalid total (-1, float, string) and non-array items instead of treating as empty list', async () => {
    for (const total of [-1, 1.5, '10', Number.NaN]) {
      const res = await callApi(listFetcher({ status: 0, data: { items: [], total } }), '/api/orders')
      expect(res.ok).toBe(false)
      expect(res.data?.errorCategory).toBe('invalid_list')
    }
    const badItems = await callApi(listFetcher({ status: 0, data: { items: 'oops', total: 1 } }), '/api/orders')
    expect(badItems.ok).toBe(false)
    expect(badItems.data?.errorCategory).toBe('invalid_list')
  })

  it('checks HTTP status before parsing and never leaks HTML body into msg', async () => {
    const html500 = await callApi(listFetcher('<html><body>INTERNAL_SECRET_STACK</body></html>', 500, { 'content-type': 'text/html' }), '/api/orders')
    expect(html500.ok).toBe(false)
    expect(html500.data?.httpStatus).toBe(500)
    expect(html500.payload.msg).not.toContain('INTERNAL_SECRET_STACK')
    expect(html500.payload.msg).not.toContain('<html')

    const html200 = await callApi(listFetcher('<html>login page</html>', 200, { 'content-type': 'text/html; charset=utf-8' }), '/api/orders')
    expect(html200.ok).toBe(false)
    expect(html200.data?.errorCategory).toBe('unexpected_html')
    expect(html200.payload.msg).not.toContain('login page')
  })

  it('rejects empty body and invalid JSON on 200 instead of turning into {}', async () => {
    const empty = await callApi(listFetcher('', 200), '/api/orders')
    expect(empty.ok).toBe(false)
    expect(empty.data?.errorCategory).toBe('empty_body')
    const broken = await callApi(listFetcher('{broken', 200), '/api/orders')
    expect(broken.ok).toBe(false)
    expect(broken.data?.errorCategory).toBe('invalid_json')
  })

  it('accepts 204 only when explicitly allowed and never for lists', async () => {
    const transport = vi.fn(async () => new Response(null, { status: 204 }))
    const strict = createProtocolFetcher({ defaultService: { format: 'vamis' }, transport })
    const denied = await callApi(strict, { url: '/api/do', method: 'post' }, {})
    expect(denied.ok).toBe(false)

    const allowed = createProtocolFetcher({
      defaultService: { format: 'vamis', allowNoContent: true },
      transport,
    })
    const okEmpty = await callApi(allowed, { url: '/api/do', method: 'post' }, {})
    expect(okEmpty.ok).toBe(true)

    const listAllowedNoContent = createProtocolFetcher({
      defaultService: { format: 'vamis', allowNoContent: true, isList: true },
      transport,
    })
    const list204 = await callApi(listAllowedNoContent, '/api/orders')
    expect(list204.ok).toBe(false)
  })
})

describe('API-01 401 session refresh, replay and 403 rules', () => {
  it('dedupes concurrent 401 into one refresh and replays each replayable GET at most once', async () => {
    let resolveRefresh: ((ok: boolean) => void) | undefined
    const refreshSession = vi.fn(() => new Promise<boolean>((resolve) => { resolveRefresh = resolve }))
    const attempts = new Map<string, number>()
    const transport = vi.fn(async (url: string) => {
      const count = (attempts.get(url) || 0) + 1
      attempts.set(url, count)
      if (count === 1) return new Response('', { status: 401 })
      return jsonRes({ status: 0, data: { url, okTag: `retried-${url}` } })
    })
    const fetcher = createProtocolFetcher({
      defaultService: { format: 'vamis' },
      refreshSession,
      transport,
    })

    const p1 = callApi(fetcher, '/api/a')
    const p2 = callApi(fetcher, '/api/b')
    await vi.waitFor(() => expect(refreshSession).toHaveBeenCalledTimes(1))
    resolveRefresh?.(true)
    const [r1, r2] = await Promise.all([p1, p2])

    expect(r1.ok).toBe(true)
    expect(r2.ok).toBe(true)
    expect(refreshSession).toHaveBeenCalledTimes(1)
    expect(attempts.get('/api/a')).toBe(2)
    expect(attempts.get('/api/b')).toBe(2)
  })

  it('never replays non-GET write requests after refresh', async () => {
    const refreshSession = vi.fn(async () => true)
    let postCalls = 0
    const transport = vi.fn(async (_url: string, init: RequestInit) => {
      if (String(init.method).toUpperCase() !== 'GET') {
        postCalls++
        return new Response('', { status: 401 })
      }
      return jsonRes({ status: 0, data: {} })
    })
    const fetcher = createProtocolFetcher({
      defaultService: { format: 'vamis', canReplayAfterRefresh: () => true },
      refreshSession,
      transport,
    })
    const res = await callApi(fetcher, { url: '/api/save', method: 'post' }, { x: 1 })
    expect(refreshSession).toHaveBeenCalledTimes(1)
    expect(postCalls).toBe(1)
    expect(res.ok).toBe(false)
    expect(res.data?.httpStatus).toBe(401)
  })

  it('clears session and redirects to login only once when concurrent refresh fails, and does not replay', async () => {
    const refreshSession = vi.fn(async () => false)
    const onClearSession = vi.fn()
    const onRedirectLogin = vi.fn()
    const transport = vi.fn(async () => new Response('', { status: 401 }))
    const fetcher = createProtocolFetcher({
      defaultService: { format: 'vamis' },
      refreshSession,
      onClearSession,
      onRedirectLogin,
      transport,
    })
    const [r1, r2] = await Promise.all([callApi(fetcher, '/api/a'), callApi(fetcher, '/api/b')])
    expect(r1.ok).toBe(false)
    expect(r2.ok).toBe(false)
    expect(refreshSession).toHaveBeenCalledTimes(1)
    expect(onClearSession).toHaveBeenCalledTimes(1)
    expect(onRedirectLogin).toHaveBeenCalledTimes(1)
    expect(transport).toHaveBeenCalledTimes(2)
  })

  it('never refreshes on 403 and reports forbidden once to host', async () => {
    const refreshSession = vi.fn(async () => true)
    const onForbidden = vi.fn()
    const fetcher = createProtocolFetcher({
      defaultService: { format: 'vamis' },
      refreshSession,
      onForbidden,
      transport: vi.fn(async () => new Response('', { status: 403 })),
    })
    const res = await callApi(fetcher, '/api/secret')
    expect(res.ok).toBe(false)
    expect(res.payload.status).toBe(403)
    expect(res.data?.errorCategory).toBe('forbidden')
    expect(refreshSession).not.toHaveBeenCalled()
    expect(onForbidden).toHaveBeenCalledTimes(1)
  })

  it('never auto-retries writes on network failure and classifies timeout separately', async () => {
    let postCalls = 0
    const netFail = createProtocolFetcher({
      transport: vi.fn(async () => {
        postCalls++
        throw new Error('socket reset')
      }),
    })
    const netRes = await callApi(netFail, { url: '/api/write', method: 'post' }, { v: 1 })
    expect(netRes.ok).toBe(false)
    expect(netRes.data?.errorCategory).toBe('network')
    expect(postCalls).toBe(1)

    const timeoutFetcher = createProtocolFetcher({
      timeoutMs: 30,
      transport: (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
        }),
    })
    const tRes = await callApi(timeoutFetcher, { url: '/api/slow', method: 'post' }, { v: 1 })
    expect(tRes.ok).toBe(false)
    expect(tRes.data?.errorCategory).toBe('timeout')

    // messages 覆盖内置文案（供宿主按语言注入），默认中文保持不变
    const enFetcher = createProtocolFetcher({
      timeoutMs: 30,
      messages: { timeout: 'Request timed out' },
      transport: (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
        }),
    })
    const enRes = await callApi(enFetcher, { url: '/api/slow-en', method: 'post' }, { v: 1 })
    expect(enRes.ok).toBe(false)
    expect(enRes.payload.msg).toBe('Request timed out')
  })
})

describe('code-msg-data protocol mapping per service', () => {
  function setup() {
    const transport = vi.fn(async (url: string) => {
      if (url.includes('/num-str-code')) return jsonRes({ code: '200', msg: 'ok', data: { items: [{ id: 1 }], total: 1 } })
      if (url.includes('/str-num-code')) return jsonRes({ code: 200, message: 'fine', payload: {} })
      if (url.includes('/num')) return jsonRes({ code: 200, msg: 'ok', data: { items: [{ id: 1 }], total: 1 } })
      if (url.includes('/str')) return jsonRes({ code: '200', message: 'fine', payload: { rowsData: [1, 2], totalCount: 2 } })
      return jsonRes({ code: 500, msg: '内部业务错误' })
    })
    const fetcher = createProtocolFetcher({
      services: {
        num: {
          format: 'code-msg-data',
          successCode: 200,
          isList: true,
        },
        str: {
          format: 'code-msg-data',
          successCode: '200',
          msgField: 'message',
          dataField: 'payload',
          itemsPath: 'rowsData',
          totalPath: 'totalCount',
          isList: true,
        },
      },
      resolveService: (api) => (api.url.includes('/str') ? 'str' : 'num'),
      transport,
    })
    return { fetcher, transport }
  }

  it('distinguishes numeric 200 and string "200" success codes strictly and honors field mappings', async () => {
    const { fetcher } = setup()
    const n = await callApi(fetcher, '/api/num')
    expect(n.ok).toBe(true)
    expect(n.data.items).toEqual([{ id: 1 }])

    const wrongN = await callApi(fetcher, '/api/num-str-code')
    expect(wrongN.ok).toBe(false)

    const s = await callApi(fetcher, '/api/str')
    expect(s.ok).toBe(true)
    expect(s.data.items).toEqual([1, 2])
    expect(s.data.total).toBe(2)

    const wrongS = await callApi(fetcher, '/api/str-num-code')
    expect(wrongS.ok).toBe(false)
  })

  it('treats {code:500} as failure with displayable msg, businessCode and requestId', async () => {
    const { fetcher } = setup()
    const res = await callApi(fetcher, '/api/other')
    expect(res.ok).toBe(false)
    expect(res.payload.msg).toBe('内部业务错误')
    expect(res.data?.businessCode).toBe(500)
    expect(res.data?.errorCategory).toBeTruthy()
    expect(res.data?.requestId).toBeTruthy()
    expect(normalizeStatusForFailure(res.payload.status)).toBe(true)
  })
})

function normalizeStatusForFailure(status: number): boolean {
  return typeof status === 'number' && status !== 0 && status !== 200
}
