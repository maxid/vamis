import { describe, expect, it, vi } from 'vitest'
import { defaultFetcher, isEffectiveApi, normalizeApi, normalizePayload, requestApi, apiTrackKey, isApiOutdated } from '../src/utils/api'
import type { RendererEnv } from '../src/types'
import { makeTranslator } from '../src/locale'

function env(fetcher: RendererEnv['fetcher'], extra: Partial<RendererEnv> = {}): RendererEnv {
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

describe('isEffectiveApi', () => {
  it('rejects missing or empty api', () => {
    expect(isEffectiveApi(undefined, {})).toBe(false)
    expect(isEffectiveApi('', {})).toBe(false)
    expect(isEffectiveApi(false, {})).toBe(false)
  })

  it('honors initFetch false and initFetchOn', () => {
    expect(isEffectiveApi('/api/x', {}, false)).toBe(false)
    expect(isEffectiveApi('/api/x', { go: false }, true, '${go}')).toBe(false)
    expect(isEffectiveApi('/api/x', { go: true }, true, '${go}')).toBe(true)
    expect(isEffectiveApi('/api/x', {}, undefined)).toBe(true)
  })

  it('honors sendOn on api objects', () => {
    expect(isEffectiveApi({ url: '/api/x', sendOn: '${ok}' }, { ok: false })).toBe(false)
    expect(isEffectiveApi({ url: '/api/x', sendOn: '${ok}' }, { ok: true })).toBe(true)
    expect(isEffectiveApi({ url: '/api/x' }, {})).toBe(true)
    expect(isEffectiveApi({ method: 'get', url: '' }, {})).toBe(false)
  })
})

describe('normalizeApi', () => {
  it('parses method prefix on strings', () => {
    expect(normalizeApi('post:/api/x', {})).toEqual({ method: 'post', url: '/api/x' })
  })

  it('templates url from data', () => {
    expect(normalizeApi('/api/${id}', { id: 7 }).url).toBe('/api/7')
  })
})

describe('normalizePayload', () => {
  it('keeps status/msg/data', () => {
    expect(normalizePayload({ status: 0, msg: 'ok', data: { a: 1 } })).toEqual({
      status: 0,
      msg: 'ok',
      data: { a: 1 },
      ok: true,
    })
  })

  it('keeps defaultMsg separate from an empty response msg', () => {
    expect(normalizePayload({ status: 0, msg: '', defaultMsg: 'fallback' })).toMatchObject({
      status: 0,
      defaultMsg: 'fallback',
      ok: true,
    })
  })

  it('maps errorCode / errno / error variants', () => {
    expect(normalizePayload({ errorCode: 2, errorMessage: 'boom' })).toMatchObject({
      status: 2,
      msg: 'boom',
      ok: false,
    })
    expect(normalizePayload({ errno: 1, errmsg: 'nope' })).toMatchObject({ status: 1, msg: 'nope', ok: false })
    expect(normalizePayload({ error: { code: 9, message: 'x' } })).toMatchObject({ status: 9, msg: 'x', ok: false })
  })

  it('treats a bare object as successful data', () => {
    expect(normalizePayload({ username: 'amis' })).toMatchObject({
      status: 0,
      ok: true,
      data: { username: 'amis' },
    })
  })
})

describe('requestApi', () => {
  it('skips when sendOn is false', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: {} }))
    const result = await requestApi(
      { url: '/api/x', sendOn: '${ok}' },
      { env: env(fetcher), data: { ok: false } },
    )
    expect(result.skipped).toBe(true)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('maps api.data and appends GET fields to the query', async () => {
    const fetcher = vi.fn(async (api) => ({ status: 0, data: { url: api.url, body: api.data } }))
    const result = await requestApi(
      { method: 'get', url: '/api/x', data: { q: '${word}' } },
      { env: env(fetcher), data: { word: 'hi' } },
    )
    expect(result.ok).toBe(true)
    expect(fetcher.mock.calls[0][0].url).toContain('q=hi')
  })

  it('PUT & $$$$ copies public fields and does not walk a cyclic data chain', async () => {
    const fetcher = vi.fn(async (api) => ({ status: 0, data: { name: 'Ada' } }))
    const parent: Record<string, unknown> = { word: 'page' }
    const from: Record<string, unknown> = { email: 'a@x', __super: parent }
    parent.__super = from
    await requestApi(
      { method: 'put', url: '/api/mock2/page/initData', data: { '&': '$$$$', _from: 'browser' } },
      { env: env(fetcher), data: from },
    )
    expect(fetcher.mock.calls[0][0].data).toEqual({ email: 'a@x', _from: 'browser' })
  })

  it('does not append the data domain to GET initApi when autoAppend is off', async () => {
    const fetcher = vi.fn(async (api) => ({ status: 0, data: { url: api.url } }))
    await requestApi('/api/mock2/page/initData', {
      env: env(fetcher),
      data: {
        date: 'now',
        __super: { word: 'myquery' },
        __prev: { date: 'old' },
        __changeReason: { type: 'api' },
      },
    })
    expect(fetcher.mock.calls[0][0].url).toBe('/api/mock2/page/initData')
  })

  it('autoAppend GET only when the url has no $ and strips __ keys', async () => {
    const fetcher = vi.fn(async (api) => ({ status: 0, data: { url: api.url } }))
    await requestApi(
      '/api/x',
      { env: env(fetcher), data: { q: '1', __super: { a: 1 } } },
      { autoAppend: true },
    )
    expect(fetcher.mock.calls[0][0].url).toBe('/api/x?q=1')

    fetcher.mockClear()
    await requestApi(
      '/api/x?tpl=${tpl}',
      { env: env(fetcher), data: { tpl: 'a', extra: 'nope' } },
      { autoAppend: true },
    )
    expect(fetcher.mock.calls[0][0].url).toBe('/api/x?tpl=a')
    expect(fetcher.mock.calls[0][0].url).not.toContain('extra=')
  })

  it('POST without api.data does not send scoped internals', async () => {
    const scoped: Record<string, unknown> = { name: 'ScopedContext' }
    scoped.parent = scoped
    const fetcher = vi.fn(async (_api, data) => {
      expect(() => JSON.stringify(data)).not.toThrow()
      return { status: 0, data: { type: 'tpl' } }
    })
    await requestApi(
      { method: 'post', url: '/api/mock2/service/schema?type=crud' },
      {
        env: env(fetcher),
        data: { schemaType: 'crud', __scoped: scoped, __env: { x: 1 } },
      },
    )
    expect(fetcher.mock.calls[0]?.[1]).toEqual({ schemaType: 'crud' })
    expect(fetcher.mock.calls[0]?.[1]).not.toHaveProperty('__scoped')
  })

  it('emptyDataIfUnset keeps ajax POST from sending the data domain', async () => {
    const fetcher = vi.fn<RendererEnv['fetcher']>(async () => ({ status: 0, msg: 'ok', data: {} }))
    await requestApi(
      { method: 'post', url: '/api/mock2/form/saveForm' },
      { env: env(fetcher), data: { name: 'Ada' } },
      { autoAppend: true, emptyDataIfUnset: true },
    )
    expect(fetcher.mock.calls[0]?.[0].data).toEqual({})
  })

  it('maps responseData with & flatten', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: { items: [{ a: 1 }, { a: 2 }] } }))
    const result = await requestApi(
      {
        url: '/api/x',
        responseData: { '&': '$$', first: '${items|first}' },
      },
      { env: env(fetcher), data: {} },
    )
    expect(result.data).toEqual({ items: [{ a: 1 }, { a: 2 }], first: { a: 1 } })
  })

  it('returns replaceData for the caller', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: { a: 1 } }))
    const result = await requestApi(
      { url: '/api/x', replaceData: true },
      { env: env(fetcher), data: {} },
    )
    expect(result.replaceData).toBe(true)
    expect(result.data).toEqual({ a: 1 })
  })

  it('reuses cache within the ttl', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: { n: 1 } }))
    const api = { url: '/api/cached-once', cache: 5000 }
    const context = { env: env(fetcher), data: {} }
    const first = await requestApi(api, context)
    const second = await requestApi(api, context)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(second.data).toEqual(first.data)
  })

  it('runs a function adaptor and skips string adaptor unless trusted', async () => {
    const fetcher = vi.fn(async () => ({ code: 200, data: { ok: true } }))
    const adapted = await requestApi(
      {
        url: '/api/x',
        adaptor: (payload: any) => ({ ...payload, status: payload.code === 200 ? 0 : payload.code }),
      },
      { env: env(fetcher), data: {} },
    )
    expect(adapted.ok).toBe(true)

    const untrusted = await requestApi(
      { url: '/api/x', adaptor: 'return { status: 0, data: { hack: 1 } }' },
      { env: env(fetcher), data: {} },
    )
    expect(untrusted.data).not.toEqual({ hack: 1 })

    const trusted = await requestApi(
      { url: '/api/y', adaptor: 'return { status: 0, data: { hack: 1 } }' },
      { env: env(fetcher, { trusted: true }), data: {} },
    )
    expect(trusted.data).toEqual({ hack: 1 })
  })

  it('honors mockResponse on the api object', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: { real: true } }))
    const result = await requestApi(
      {
        url: '/api/mock2/page/initData',
        mockResponse: {
          status: 200,
          data: { status: 0, msg: 'ok', data: { id: 2, finished: true } },
        },
      },
      { env: env(fetcher), data: {} },
    )
    expect(fetcher).not.toHaveBeenCalled()
    expect(result.ok).toBe(true)
    expect(result.data).toEqual({ id: 2, finished: true })
  })

  it('honors Amis docs mockResponse with HTTP-style status and direct data payload', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: { real: true } }))
    const result = await requestApi(
      {
        url: '/whatever/api',
        mockResponse: { status: 200, data: [{ date: '2023-10-27 15:00:00' }] },
      },
      { env: env(fetcher), data: {} },
    )
    expect(fetcher).not.toHaveBeenCalled()
    expect(result.ok).toBe(true)
    expect(result.data).toEqual([{ date: '2023-10-27 15:00:00' }])
  })

  it('keeps mockResponse data with its own status field as payload data', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: { real: true } }))
    const result = await requestApi(
      {
        method: 'post',
        url: '/api/mock2/task/submit',
        mockResponse: {
          status: 0,
          data: { key: 'hive', label: 'Hive 运算', status: 4, remark: '上线成功' },
        },
      },
      { env: env(fetcher), data: {} },
    )
    expect(fetcher).not.toHaveBeenCalled()
    expect(result.ok).toBe(true)
    expect(result.payload.status).toBe(0)
    expect(result.data).toEqual({ key: 'hive', label: 'Hive 运算', status: 4, remark: '上线成功' })
  })

  it('honors mockResponse from requestAdaptor', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: { real: true } }))
    const result = await requestApi(
      {
        url: '/api/x',
        requestAdaptor: (api) => ({
          ...api,
          mockResponse: { status: 200, data: { status: 0, data: { name: 'mock' } } },
        }),
      },
      { env: env(fetcher), data: {} },
    )
    expect(fetcher).not.toHaveBeenCalled()
    expect(result.data).toEqual({ name: 'mock' })
  })

  it('wraps graphql + data as query/variables', async () => {
    const fetcher = vi.fn(async (api) => ({ status: 0, data: api.data }))
    await requestApi(
      {
        method: 'post',
        url: '/api/gql',
        graphql: '{ user { id } }',
        data: { id: '${uid}' },
      },
      { env: env(fetcher), data: { uid: 3 } },
    )
    expect(fetcher.mock.calls[0][0].data).toEqual({
      query: '{ user { id } }',
      variables: { id: 3 },
    })
  })
})

describe('apiTrackKey', () => {
  it('tracks url templates unless data is an object map', () => {
    expect(apiTrackKey('/api/x?tpl=${tpl}', { tpl: 'a' })).toBe('/api/x?tpl=a')
    expect(apiTrackKey({ url: '/api/x?tpl=${tpl}' }, { tpl: 'b' })).toBe('/api/x?tpl=b')
    expect(apiTrackKey({ url: '/api/x', data: { tpl: '${tpl}' } }, { tpl: 'c' })).toBe('')
    expect(apiTrackKey({ url: '/api/x?tpl=${tpl}', autoRefresh: false }, { tpl: 'd' })).toBe('')
    expect(apiTrackKey({ url: '/api/x', trackExpression: '${a}' }, { a: 2 })).toBe('2')
  })
})

describe('isApiOutdated', () => {
  it('does not refetch initApi when the url has no $ even if data changed', () => {
    expect(isApiOutdated('/api/mock2/page/initData', '/api/mock2/page/initData', {}, { date: 'now' })).toBe(false)
    expect(
      isApiOutdated(
        { url: '/api/mock2/page/initData' },
        { url: '/api/mock2/page/initData' },
        { date: 'a' },
        { date: 'b' },
      ),
    ).toBe(false)
  })

  it('refetches when a url template or trackExpression actually changed', () => {
    expect(isApiOutdated('/api/x?tpl=${tpl}', '/api/x?tpl=${tpl}', { tpl: 'a' }, { tpl: 'b' })).toBe(true)
    expect(isApiOutdated('/api/x?tpl=${tpl}', '/api/x?tpl=${tpl}', { tpl: 'a' }, { tpl: 'a' })).toBe(false)
    expect(isApiOutdated({ url: '/api/x', trackExpression: '${a}' }, { url: '/api/x', trackExpression: '${a}' }, { a: 1 }, { a: 2 })).toBe(true)
  })

  it('refetches when the api first appears or the url itself changes', () => {
    expect(isApiOutdated(undefined, '/api/x', {}, {})).toBe(true)
    expect(isApiOutdated('/api/a', '/api/b', {}, {})).toBe(true)
    expect(isApiOutdated('/api/x?tpl=${tpl}', '/api/x?tpl=${tpl}', { tpl: 'a' }, { tpl: 'b' })).toBe(true)
  })

  it('honors autoRefresh false', () => {
    expect(
      isApiOutdated(
        { url: '/api/x?tpl=${tpl}', autoRefresh: false },
        { url: '/api/x?tpl=${tpl}', autoRefresh: false },
        { tpl: 'a' },
        { tpl: 'b' },
      ),
    ).toBe(false)
  })
})


describe('qsOptions', () => {
  it('serializes form arrays and nested objects with the selected array format', async () => {
    const fetch = vi.fn(async (_url: string, _options?: { body?: string }) => ({ json: async () => ({ status: 0, data: {} }) }))
    vi.stubGlobal('fetch', fetch)
    try {
      await defaultFetcher({
        url: '/api/form', method: 'post', dataType: 'form',
        data: { tags: ['a', 'b'], nested: { value: '中文' } }, qsOptions: { arrayFormat: 'repeat' },
      })
      expect(fetch.mock.calls[0]?.[1]?.body).toBe('tags=a&tags=b&nested%5Bvalue%5D=%E4%B8%AD%E6%96%87')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('supports indices, brackets, comma and encodeValuesOnly false', async () => {
    const seen: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (_url, options) => {
      seen.push(options.body)
      return { json: async () => ({ status: 0, data: {} }) }
    }))
    try {
      for (const arrayFormat of ['indices', 'brackets', 'comma'] as const) {
        await defaultFetcher({ url: '/api/form', method: 'post', dataType: 'form', data: { tags: ['a', 'b'] }, qsOptions: { arrayFormat } })
      }
      await defaultFetcher({
        url: '/api/form', method: 'post', dataType: 'form', data: { tags: ['a'] },
        qsOptions: { arrayFormat: 'brackets', encodeValuesOnly: false },
      })
      expect(seen).toEqual(['tags%5B0%5D=a&tags%5B1%5D=b', 'tags%5B%5D=a&tags%5B%5D=b', 'tags=a%2Cb', 'tags[]=a'])
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('reads binary arraybuffer responses for pdf-viewer and keeps ok/status', async () => {
    const bytes = new Uint8Array([37, 80, 68, 70, 45]).buffer
    const fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      arrayBuffer: async () => bytes,
      headers: { get: () => '' },
    }))
    vi.stubGlobal('fetch', fetch)
    try {
      const result = await defaultFetcher({ url: '/demo.pdf', responseType: 'arraybuffer' })
      expect(result).toMatchObject({ ok: true, status: 0 })
      expect((result as { data: ArrayBuffer }).data).toBe(bytes)
    } finally {
      vi.unstubAllGlobals()
    }
    const failed = vi.fn(async () => ({
      ok: false,
      status: 404,
      arrayBuffer: async () => new ArrayBuffer(0),
      headers: { get: () => '' },
    }))
    vi.stubGlobal('fetch', failed)
    try {
      await expect(defaultFetcher({ url: '/missing.pdf', responseType: 'arraybuffer' })).resolves.toMatchObject({
        ok: false,
        status: 404,
      })
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('JSON body strips __scoped so circular scoped graphs do not throw', async () => {
    const scoped: Record<string, unknown> = {}
    scoped.parent = scoped
    const fetch = vi.fn(async (_url: string, _options?: { body?: string }) => ({ json: async () => ({ status: 0, data: {} }) }))
    vi.stubGlobal('fetch', fetch)
    try {
      await expect(
        defaultFetcher(
          { url: '/api/x', method: 'post' },
          { schemaType: 'crud', __scoped: scoped },
        ),
      ).resolves.toMatchObject({ ok: true })
      expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toEqual({ schemaType: 'crud' })
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
