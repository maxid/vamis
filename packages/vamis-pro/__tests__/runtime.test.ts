import { afterEach, describe, expect, it, vi } from 'vitest'
import type { InterceptorApi } from '@maxid-open/vamis-core/runtime'
import { createAdminRuntime } from '../src/runtime'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
  vi.restoreAllMocks()
})

function stubFetch(body: unknown, status = 200) {
  const mock = vi.fn(async (_input?: unknown, _init?: RequestInit) => new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  }))
  globalThis.fetch = mock as unknown as typeof fetch
  return mock
}

const minimalSchema = {
  type: 'app',
  brandName: '测试',
  pages: [{ label: '首页', url: '/dashboard', schema: { type: 'page', body: 'hi' } }],
}

describe('createAdminRuntime.loadSchema 契约与解包', () => {
  it('内联 schema（对象或 JSON 字符串）返回深拷贝纯 JSON，不修改原引用', async () => {
    const rt = createAdminRuntime({ schema: minimalSchema })
    const loaded = await rt.loadSchema()
    expect(loaded).toEqual(minimalSchema)
    expect(loaded).not.toBe(minimalSchema)
    loaded.brandName = '改过'
    expect(minimalSchema.brandName).toBe('测试')

    const rtStr = createAdminRuntime({ schema: JSON.stringify(minimalSchema) })
    expect(await rtStr.loadSchema()).toEqual(minimalSchema)
  })

  it('schemaUrl 默认自动识别 data.schema 信封、data 直接为 Schema、裸 Schema 三种响应', async () => {
    const m1 = stubFetch({ status: 0, msg: '', data: { schema: minimalSchema } })
    const rt1 = createAdminRuntime({ schemaUrl: '/api/bootstrap/schema' })
    expect(await rt1.loadSchema()).toEqual(minimalSchema)
    expect(m1).toHaveBeenCalledTimes(1)
    expect(String(m1.mock.calls[0][0])).toContain('/api/bootstrap/schema')

    stubFetch({ status: 0, data: minimalSchema })
    expect(await createAdminRuntime({ schemaUrl: '/api/s' }).loadSchema()).toEqual(minimalSchema)

    stubFetch(minimalSchema)
    expect(await createAdminRuntime({ schemaUrl: '/api/s' }).loadSchema()).toEqual(minimalSchema)
  })

  it('pickSchema 可自定义解包路径，且登录后请求 schema 自动携带 Bearer token', async () => {
    const memoryStorage = new Map<string, string>()
    const storage = {
      getItem: (k: string) => memoryStorage.get(k) ?? null,
      setItem: (k: string, v: string) => { memoryStorage.set(k, v) },
      removeItem: (k: string) => { memoryStorage.delete(k) },
    }
    const rt = createAdminRuntime({ schemaUrl: '/api/custom-schema', storage, pickSchema: (body) => (body as { payload: { s: unknown } }).payload.s })
    rt.session.update({ token: 'tok-123', role: 'admin', name: 'A' })

    const mock = stubFetch({ payload: { s: minimalSchema } })
    expect(await rt.loadSchema()).toEqual(minimalSchema)
    const init = mock.mock.calls[0]?.[1] as RequestInit | undefined
    expect(((init?.headers || {}) as Record<string, string>).Authorization).toBe('Bearer tok-123')
  })

  it('非法响应、HTTP 失败与缺来源均抛出明确错误，不把垃圾当 Schema 挂载', async () => {
    await expect(createAdminRuntime().loadSchema()).rejects.toThrow('SCHEMA_SOURCE_REQUIRED')

    stubFetch({ status: 0, data: { schema: 'not-an-object' } })
    await expect(createAdminRuntime({ schemaUrl: '/api/s' }).loadSchema()).rejects.toThrow('SCHEMA_INVALID_PAYLOAD')

    stubFetch({ hello: 1 })
    await expect(createAdminRuntime({ schemaUrl: '/api/s' }).loadSchema()).rejects.toThrow('SCHEMA_INVALID_PAYLOAD')

    stubFetch([], 200)
    await expect(createAdminRuntime({ schemaUrl: '/api/s' }).loadSchema()).rejects.toThrow('SCHEMA_INVALID_PAYLOAD')

    stubFetch({ msg: 'boom' }, 500)
    await expect(createAdminRuntime({ schemaUrl: '/api/s' }).loadSchema()).rejects.toThrow('SCHEMA_FETCH_FAILED: HTTP 500')
  })
})

describe('createAdminRuntime 扩展点：wrapFetcher、拦截器与外部路由桥', () => {
  it('wrapFetcher 包裹 session.fetcher 且不破坏自动 Bearer 与协议解析', async () => {
    const order: string[] = []
    const mock = vi.fn(async (_input?: unknown, _init?: RequestInit) => new Response(JSON.stringify({ status: 0, msg: '', data: { ok: 1 } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }))
    globalThis.fetch = mock as unknown as typeof fetch

    const rt = createAdminRuntime({
      wrapFetcher: (next) => {
        return (api, data) => {
          order.push('wrap')
          return next(api, data)
        }
      },
    })
    rt.session.update({ token: 'tok-pro-1', role: 'admin', name: 'Admin' })
    const res = await rt.env.fetcher!({ method: 'get', url: '/api/ping' }, undefined)
    expect(order).toEqual(['wrap'])
    expect(mock).toHaveBeenCalledTimes(1)
    const headers = (mock.mock.calls[0]?.[1] as RequestInit | undefined)?.headers as Record<string, string>
    expect(headers.Authorization).toBe('Bearer tok-pro-1')
    expect(res && typeof res === 'object' && 'data' in res).toBe(true)
  })

  it('合并用户请求/响应拦截器（session.capture 在首位），并支持外部 routeBridge 接管跳转', () => {
    const req = vi.fn((api: InterceptorApi) => api)
    const res = vi.fn((payload: unknown) => payload)
    const replaced: string[] = []
    const fakeLocation = { pathname: '/custom/orders', search: '', hash: '' }
    const fakeWatch = vi.fn(() => () => {})
    const fakeUpdate = vi.fn()
    const rt = createAdminRuntime({
      loginRoutes: ['/custom/login'],
      routeBridge: {
        location: fakeLocation as never,
        watchRouteChange: fakeWatch,
        updateLocation: fakeUpdate,
        replace: (to) => { replaced.push(to) },
      },
      env: { apiRequestInterceptors: [req], apiResponseInterceptors: [res] },
    })
    expect(rt.env.location).toBe(fakeLocation)
    expect(rt.env.watchRouteChange).toBe(fakeWatch)
    expect(rt.env.apiRequestInterceptors).toContain(req)
    expect(rt.env.apiResponseInterceptors?.[0]).toBe(rt.session.capture)
    expect(rt.env.apiResponseInterceptors).toContain(res)

    // 未登录时 guard 走外部 routeBridge.replace 跳到 /custom/login
    expect(rt.guard()).toBe(false)
    expect(replaced[0]?.startsWith('/custom/login')).toBe(true)
    expect(fakeUpdate).not.toHaveBeenCalled()
  })
})
