import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { createDefaultEnv } from '../src/env'
import type { ApiObject, OperationApi, OperationHandler, SchemaApi } from '../src/types'
import { apiTrackKey, isApiOutdated, isEffectiveApi, normalizeApi, requestApi } from '../src/utils/api'
import { invalidateEnvCache } from '../src/utils/cache-scope'

describe('SDK operation（Pro §8.3）', () => {
  it('Schema 严格二选一，归一化保留静态操作名并遵守请求开关', async () => {
    expectTypeOf<ApiObject['url']>().toEqualTypeOf<string>()
    expectTypeOf<{ operation: string; url: string }>().not.toMatchTypeOf<SchemaApi>()
    const api: OperationApi = { operation: 'orders.list', sendOn: '${enabled}' }
    const ctx = { enabled: true }
    expect(isEffectiveApi(api, ctx)).toBe(true)
    expect(isEffectiveApi(api, ctx, false)).toBe(false)
    expect(isEffectiveApi(api, ctx, true, '${disabled}')).toBe(false)
    expect(isEffectiveApi(api, { enabled: false })).toBe(false)
    expect(normalizeApi(api)).toEqual({ ...api, method: 'get' })
    expect(normalizeApi(api, {}, 'post')).toEqual({ ...api, method: 'post' })
    const result = await requestApi(api, { env: createDefaultEnv(), data: { enabled: false } })
    expect(result.skipped).toBe(true)
  })

  it('CRUD GET 保留分页、排序、复合筛选的原类型，不走 URL 编码或 fetcher', async () => {
    const list = vi.fn<OperationHandler>(async () => ({
      status: 0, msg: 'ok', data: { items: [{ id: 8 }], total: 21 },
    }))
    const env = createDefaultEnv({ fetcher: vi.fn(), operations: { 'orders.list': list } })
    const query = { page: 2, perPage: 10, orderBy: 'id', orderDir: 'asc', enabled: false, states: [1, 3] }
    const res = await requestApi(
      { operation: 'orders.list', method: 'get' },
      { env, data: { ...query, __super: { hidden: 1 } }, reason: 'reload' },
      { autoAppend: true },
    )
    expect(list).toHaveBeenCalledWith(query, { signal: expect.any(AbortSignal) })
    expect(res).toMatchObject({
      skipped: false, ok: true, data: { items: [{ id: 8 }], total: 21 }, payload: { status: 0, msg: 'ok' },
    })
    expect(env.fetcher).not.toHaveBeenCalled()
  })

  it('Form POST 按 data 映射提交，未声明 data 时只传公开字段；ajax 的显式空载荷仍为空', async () => {
    const login = vi.fn<OperationHandler>(async () => ({ status: 0, data: { id: 8 } }))
    const env = createDefaultEnv({ operations: { 'auth.login': login } })
    const ctx = { env, data: { account: 'vamis', keep: false, __scoped: {} }, reason: 'submit' as const }
    const opts = { defaultMethod: 'post' as const, autoAppend: true }
    await requestApi({ operation: 'auth.login', data: { user: '${account}' } }, ctx, opts)
    await requestApi({ operation: 'auth.login', method: 'post' }, ctx, opts)
    await requestApi({ operation: 'auth.login' }, ctx, { ...opts, emptyDataIfUnset: true })
    expect(login.mock.calls.map(([data]) => data)).toEqual([{ user: 'vamis' }, { account: 'vamis', keep: false }, {}])
  })

  it('复用请求、raw、adaptor、responseData 和 normalized 链路，GET 不丢拦截器改动', async () => {
    const trace: string[] = []
    const env = createDefaultEnv({
      operations: {
        'orders.list': async (data) => {
          trace.push('handler')
          expect(data).toEqual({ query: 'vamis', page: 2, selected: [1, 2] })
          return { status: 0, data: { list: [8] } }
        },
      },
      apiRequestInterceptors: [(api) => {
        trace.push(`request:${api.operation}`)
        expect(api.method).toBe('get')
        return { ...api, data: { ...(typeof api.data === 'object' ? api.data : {}), selected: [1, 2] } }
      }],
      apiResponseInterceptors: [
        { stage: 'raw', fn: (payload, _response, api) => {
          trace.push(`raw:${api.operation}`)
          return payload
        } },
        (data) => {
          trace.push('normalized')
          expect(data).toEqual({ items: [8] })
          return { ...data, total: 1 }
        },
      ],
    })
    const res = await requestApi({
      operation: 'orders.list',
      data: { query: '${keyword}' },
      requestAdaptor(api) {
        trace.push('requestAdaptor')
        return { ...api, data: { ...(typeof api.data === 'object' ? api.data : {}), page: 2 } }
      },
      adaptor(payload) {
        trace.push('adaptor')
        return payload
      },
      responseData: { items: '${list}' },
    }, { env, data: { keyword: 'vamis', extra: 'omit' } }, { autoAppend: true })
    expect(trace).toEqual(['requestAdaptor', 'request:orders.list', 'handler', 'raw:orders.list', 'adaptor', 'normalized'])
    expect(res.payload.data).toEqual({ items: [8], total: 1 })
  })

  it('操作按实例和完整名称精确绑定，拒绝原型链、路径查找、模板插值以及缺失处理器', async () => {
    const handler = vi.fn<OperationHandler>(async () => ({ status: 0, data: {} }))
    const operations = Object.assign(Object.create({ inherited: handler }), { orders: { list: handler }, explicit: handler })
    const env = createDefaultEnv({ fetcher: vi.fn(), operations })
    for (const operation of ['constructor', 'toString', 'inherited', 'orders.list', '${op}']) {
      await expect(requestApi({ operation }, { env, data: { op: 'explicit' } })).rejects.toThrow(/operation/i)
    }
    await expect(requestApi({ operation: 'orders.list' }, {
      env: createDefaultEnv({ fetcher: env.fetcher }), data: {},
    })).rejects.toThrow(/operation/i)
    expect(handler).not.toHaveBeenCalled()
    expect(env.fetcher).not.toHaveBeenCalled()
  })

  it('混合 URL、非法操作名、JS/JSONP 及拦截器注入 URL 均明确失败，不触发任一传输', async () => {
    const list = vi.fn<OperationHandler>(async () => ({ status: 0, data: {} }))
    const env = createDefaultEnv({ fetcher: vi.fn(), operations: { 'orders.list': list } })
    const ctx = { env, data: {} }
    for (const invalid of [
      { operation: 'orders.list', url: '/api/orders' },
      { operation: 'orders.list', url: '' },
      { operation: '', url: '/api/orders' },
      { operation: '  ' },
      { operation: 'orders.list', method: 'js' },
      { operation: 'orders.list', method: 'jsonp' },
    ]) {
      const api: SchemaApi = JSON.parse(JSON.stringify(invalid))
      expect(isEffectiveApi(api)).toBe(false)
      await expect(requestApi(api, ctx)).rejects.toThrow(/operation/i)
    }
    env.addRequestInterceptor?.((api) => ({ ...api, url: '/api/injected' }))
    await expect(requestApi({ operation: 'orders.list' }, ctx)).rejects.toThrow(/operation/i)
    expect(list).not.toHaveBeenCalled()
    expect(env.fetcher).not.toHaveBeenCalled()
  })

  it('失败信封不当成功、不走 normalized；宿主返回非信封不能被 HTTP 宽松兼容逻辑吞掉', async () => {
    const normalized = vi.fn()
    const env = createDefaultEnv({
      apiResponseInterceptors: [normalized],
      operations: {
        'orders.list': async () => ({ status: 403, msg: '拒绝', data: null, errorCode: 0 }),
        invalid: async () => JSON.parse('{"items":[]}'),
      },
    })
    const result = await requestApi({ operation: 'orders.list' }, { env, data: {} })
    expect(result).toMatchObject({ ok: false, skipped: false, payload: { status: 403, msg: '拒绝' } })
    await expect(requestApi({ operation: 'invalid' }, { env, data: {} })).rejects.toThrow(/operation/i)
    expect(normalized).not.toHaveBeenCalled()
  })

  it('等待异步拦截器期间身份失效，不以新身份发出旧请求', async () => {
    const handler = vi.fn<OperationHandler>(async () => ({ status: 0, data: {} }))
    const env = createDefaultEnv({ operations: { 'orders.submit': handler } })
    env.addRequestInterceptor?.(async (api) => {
      invalidateEnvCache(env)
      return api
    })
    const result = await requestApi({ operation: 'orders.submit', method: 'post' }, { env, data: { id: 1 } })
    expect(result.skipped).toBe(true)
    expect(handler).not.toHaveBeenCalled()
  })

  it('身份失效中止 SDK 信号，丢弃迟到结果并跳过所有响应拦截器', async () => {
    const response = vi.fn()
    const env = createDefaultEnv({ apiResponseInterceptors: [{ stage: 'raw', fn: response }, response] })
    let signal: AbortSignal | undefined
    env.operations = {
      'orders.list': async (_data, options) => {
        signal = options.signal
        invalidateEnvCache(env)
        return { status: 0, data: { stale: true } }
      },
    }
    const result = await requestApi({ operation: 'orders.list' }, { env, data: {} })
    expect(signal?.aborted).toBe(true)
    expect(result.skipped).toBe(true)
    expect(result.data).toBeUndefined()
    expect(response).not.toHaveBeenCalled()
  })

  it('数字缓存隔离操作名、实例、数据和 HTTP；未注册时不复用历史缓存', async () => {
    const list = vi.fn<OperationHandler>(async (data) => ({ status: 0, data: data.page }))
    const env = createDefaultEnv({
      fetcher: vi.fn(async () => ({ status: 0, data: 'http' })),
      operations: { 'orders.list': list, 'orders.other': async () => ({ status: 0, data: 'other' }) },
    })
    const api = { operation: 'orders.list', cache: 60000 }
    const ctx = { env, data: { page: 1 } }
    const opts = { autoAppend: true }
    expect((await requestApi(api, ctx, opts)).data).toBe(1)
    expect((await requestApi(api, ctx, opts)).data).toBe(1)
    expect((await requestApi(api, { env, data: { page: 2 } }, opts)).data).toBe(2)
    expect(list).toHaveBeenCalledTimes(2)
    expect((await requestApi({ ...api, operation: 'orders.other' }, ctx, opts)).data).toBe('other')
    const envB = createDefaultEnv({ operations: { 'orders.list': async () => ({ status: 0, data: 'B' }) } })
    expect((await requestApi(api, { ...ctx, env: envB }, opts)).data).toBe('B')
    expect((await requestApi({ url: 'orders.list', cache: api.cache }, ctx, opts)).data).toBe('http')
    delete env.operations!['orders.list']
    await expect(requestApi(api, ctx, opts)).rejects.toThrow(/operation/i)
    expect(env.fetcher).toHaveBeenCalledTimes(1)
  })

  it('联动区分 HTTP 和 SDK、不同操作名与显式跟踪表达式', () => {
    const a = { operation: 'orders.list' }
    const b = { operation: 'orders.other' }
    expect(apiTrackKey(a)).not.toBe(apiTrackKey(b))
    expect(isApiOutdated(a, b)).toBe(true)
    expect(isApiOutdated(a, a)).toBe(false)
    expect(isApiOutdated('orders.list', a)).toBe(true)
    expect(isApiOutdated(a, 'orders.list')).toBe(true)
    const tracked = { ...a, trackExpression: '${page}' }
    expect(isApiOutdated(tracked, tracked, { page: 1 }, { page: 2 })).toBe(true)
    expect(isApiOutdated(a, { ...b, autoRefresh: false })).toBe(false)
  })
})
