import { afterEach, describe, expect, it, vi } from 'vitest'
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
