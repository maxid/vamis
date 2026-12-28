import { describe, expect, it, vi } from 'vitest'
import { createDefaultEnv } from '../src/env'
import {
  invalidateApiCache,
  matchCacheUrlPrefix,
  normalizeCacheUrlPrefix,
  normalizePayload,
  requestApi,
} from '../src/utils/api'
import { makeTranslator } from '../src/locale'
import type { PlainObject, RendererEnv } from '../src/types'

function makeEnv(fetcher: RendererEnv['fetcher'], extra: Partial<RendererEnv> = {}): RendererEnv {
  return {
    fetcher,
    notify: vi.fn(),
    onDiagnostic: vi.fn(),
    jumpTo: vi.fn(),
    alert: vi.fn(),
    confirm: vi.fn(async () => true),
    translate: makeTranslator('zh-CN'),
    ...extra,
  }
}

describe('[vamis-extension] M3.1 operation 分流与拒绝不回落网络', () => {
  it('未注册 operation 拒绝请求且不调用 env.fetcher、不回落 HTTP', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: { url: true } }))
    const env = makeEnv(fetcher, { operations: {} })
    await expect(requestApi({ operation: 'not.registered' }, { env, data: {} })).rejects.toThrow('Unregistered SDK operation: not.registered')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('空 operation、operation+url 混用、非法 method 一律拒绝且不触发 fetcher', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: {} }))
    const env = makeEnv(fetcher)
    for (const api of [
      { operation: '' },
      { operation: '   ' },
      { operation: 'demo.list', url: '/api/should-not-hit' },
      { operation: 'demo.list', method: 'script' as never },
    ]) {
      await expect(requestApi(api as never, { env, data: {} })).rejects.toThrow()
    }
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('先缓存后移除 operation 绑定也不能命中旧缓存返回，必须拒绝', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: { via: 'http' } }))
    const handler = vi.fn(async () => ({ status: 0, data: { via: 'operation', call: 1 } }))
    const env = makeEnv(fetcher, { operations: { 'demo.cached': handler } })
    const api = { operation: 'demo.cached', cache: 60_000 }

    const r1 = await requestApi(api, { env, data: {} })
    expect(r1.ok).toBe(true)
    expect(handler).toHaveBeenCalledTimes(1)

    delete env.operations!['demo.cached']
    await expect(requestApi(api, { env, data: {} })).rejects.toThrow('Unregistered SDK operation: demo.cached')
    expect(handler).toHaveBeenCalledTimes(1)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('已注册 operation 正常走 SDK handler 且绝不经过 HTTP fetcher', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: {} }))
    const handler = vi.fn(async (input: PlainObject) => ({ status: 0, data: { echo: input.q } }))
    const env = makeEnv(fetcher, { operations: { 'demo.echo': handler } })
    const res = await requestApi({ operation: 'demo.echo', data: { q: 'abc' } }, { env, data: {} })
    expect(res.ok).toBe(true)
    expect((res.data as PlainObject).echo).toBe('abc')
    expect(handler).toHaveBeenCalledTimes(1)
    expect(fetcher).not.toHaveBeenCalled()
  })
})

describe('[vamis-extension] M3.2 normalizePayload 识别范围与分页契约锁定', () => {
  it('数字 status、errorCode、errno、error 对象/数字优先级与 msg 字段回退', () => {
    expect(normalizePayload({ status: 0, msg: 'ok', data: { a: 1 } })).toMatchObject({ status: 0, ok: true, msg: 'ok', data: { a: 1 } })
    const s200 = normalizePayload({ status: 200, data: [1] })
    expect(s200.status).toBe(200)
    expect(s200.data).toEqual([1])

    expect(normalizePayload({ status: 0, errno: 9, errmsg: 'e' })).toMatchObject({ status: 9, msg: 'e', ok: false })
    expect(normalizePayload({ status: 0, errorCode: 7, errorMessage: 'ec', errno: 9 })).toMatchObject({ status: 7, msg: 'ec' })
    expect(normalizePayload({ error: { code: 3, message: 'em' } })).toMatchObject({ status: 3, msg: 'em' })
    expect(normalizePayload({ error: 11, errmsg: 'scalar' })).toMatchObject({ status: 11, msg: 'scalar' })
    expect(normalizePayload({ status: 2, message: 'fromMessage' })).toMatchObject({ status: 2, msg: 'fromMessage' })
    expect(normalizePayload({ status: 2, msg: '', errors: { name: 'bad' }, defaultMsg: 'd', msgTimeout: 5000 })).toMatchObject({
      status: 2,
      errors: { name: 'bad' },
      defaultMsg: 'd',
      msgTimeout: 5000,
    })
  })

  it('裸 items/rows/list 与普通对象、原始值及裸数组现状边界', () => {
    for (const key of ['items', 'rows', 'list'] as const) {
      const body = { [key]: [{ id: 1 }], total: 1 }
      const p = normalizePayload(body)
      expect(p).toMatchObject({ status: 0, ok: true })
      expect(p.data).toEqual(body)
    }
    expect(normalizePayload({ userName: 'vamis' })).toMatchObject({ status: 0, ok: true, data: { userName: 'vamis' } })
    expect(normalizePayload(null)).toEqual({ status: 0, ok: true, data: null })
    expect(normalizePayload('raw-text')).toEqual({ status: 0, ok: true, data: 'raw-text' })
    // 现状如实锁定：normalizePayload 不直接接裸 JS 数组（会被对象展开）；宿主应在 fetcher 出口包 { status: 0, data: list }
    expect(Array.isArray(normalizePayload([1, 2] as unknown).data)).toBe(false)
  })

  it('requestApi 最终结果 ok 判定（status=0 与 status=200 均为成功）与裸 items 数组在选项/CRUD 链路的归一', async () => {
    const fetcher = vi.fn(async () => ({ items: [{ label: '甲', value: 'a' }], count: 1 }))
    const env = makeEnv(fetcher)
    const r = await requestApi({ url: '/api/options-list' }, { env, data: {} })
    expect(r.ok).toBe(true)
    expect(r.data).toEqual({ items: [{ label: '甲', value: 'a' }], count: 1 })

    const f200 = vi.fn(async () => ({ status: 200, data: { list: [1, 2] } }))
    const r200 = await requestApi({ url: '/api/ok-200' }, { env: makeEnv(f200), data: {} })
    expect(r200.ok).toBe(true)
    expect(r200.data).toEqual({ list: [1, 2] })

    const fWrappedArr = vi.fn(async () => ({ status: 0, data: ['a', 'b'] }))
    const rArr = await requestApi({ url: '/api/array' }, { env: makeEnv(fWrappedArr), data: {} })
    expect(Array.isArray(rArr.data)).toBe(true)
  })
})

describe('[vamis-extension] M3.3 按 operation 名与规范化 URL 前缀精确缓存失效', () => {
  it('URL 规范化与段边界匹配：忽略查询串/hash、去尾斜杠、补前导斜杠、不误伤相邻前缀', () => {
    expect(normalizeCacheUrlPrefix('/api/base/items/')).toBe('/api/base/items')
    expect(normalizeCacheUrlPrefix('api/base/items?page=2')).toBe('/api/base/items')
    expect(normalizeCacheUrlPrefix('https://example.test/api/base#hash')).toBe('/api/base')
    expect(normalizeCacheUrlPrefix('  ')).toBe('')

    expect(matchCacheUrlPrefix('/api/base/items?x=1', '/api/base/items')).toBe(true)
    expect(matchCacheUrlPrefix('/api/base/items/1', '/api/base/items')).toBe(true)
    expect(matchCacheUrlPrefix('/api/base/items', '/api/base/items')).toBe(true)
    expect(matchCacheUrlPrefix('/api/base/items-extra', '/api/base/items')).toBe(false)
    expect(matchCacheUrlPrefix('/api/base/items', '')).toBe(false)
    expect(matchCacheUrlPrefix('/api/anything?a=1', '/')).toBe(true)
  })

  it('按 urlPrefix 只清当前分区匹配缓存（含 query 变体）并返回清除条数，邻近前缀不受影响', async () => {
    let seq = 0
    const fetcher = vi.fn(async () => ({ status: 0, data: { call: ++seq } }))
    const env = makeEnv(fetcher)
    const q = (id: string) => ({ url: `/api/m3-items/${id}`, method: 'get' as const, cache: 60_000 })

    await requestApi(q('tree?node=0'), { env, data: {} })
    await requestApi({ url: '/api/m3-items/tree?node=2', cache: 60_000 }, { env, data: {} })
    await requestApi({ url: '/api/m3-items/tree?node=1', cache: 60_000 }, { env, data: {} })
    await requestApi({ url: '/api/m3-items/tree-extra', cache: 60_000 }, { env, data: {} })
    await requestApi({ url: '/api/m3-other', cache: 60_000 }, { env, data: {} })
    expect(fetcher).toHaveBeenCalledTimes(5)

    // 全部命中缓存时 fetcher 不增加
    await requestApi({ url: '/api/m3-items/tree?node=1', cache: 60_000 }, { env, data: {} })
    expect(fetcher).toHaveBeenCalledTimes(5)

    const cleared = invalidateApiCache(env, { urlPrefix: '/api/m3-items/tree/' })
    expect(cleared).toBe(3)

    await requestApi({ url: '/api/m3-items/tree-extra', cache: 60_000 }, { env, data: {} })
    await requestApi({ url: '/api/m3-other', cache: 60_000 }, { env, data: {} })
    expect(fetcher).toHaveBeenCalledTimes(5)

    await requestApi({ url: '/api/m3-items/tree?node=1', cache: 60_000 }, { env, data: {} })
    expect(fetcher).toHaveBeenCalledTimes(6)
  })

  it('按 operation 名（单个/数组、跨参数变体）失效，且与 urlPrefix 组合为 OR 语义', async () => {
    let seq = 0
    const h1 = vi.fn(async () => ({ status: 0, data: { n: ++seq } }))
    const h2 = vi.fn(async () => ({ status: 0, data: { n: ++seq } }))
    const fetcher = vi.fn(async () => ({ status: 0, data: { n: ++seq } }))
    const env = makeEnv(fetcher, { operations: { 'm3.op1': h1, 'm3.op2': h2 } })

    await requestApi({ operation: 'm3.op1', data: { page: 1 }, cache: 60_000 }, { env, data: {} })
    await requestApi({ operation: 'm3.op1', data: { page: 2 }, cache: 60_000 }, { env, data: {} })
    await requestApi({ operation: 'm3.op2', data: {}, cache: 60_000 }, { env, data: {} })
    await requestApi({ url: '/api/m3-url/item', cache: 60_000 }, { env, data: {} })
    expect(h1).toHaveBeenCalledTimes(2)
    expect(h2).toHaveBeenCalledTimes(1)
    expect(fetcher).toHaveBeenCalledTimes(1)

    expect(invalidateApiCache(env, { operation: 'm3.op1' })).toBe(2)
    await requestApi({ operation: 'm3.op2', data: {}, cache: 60_000 }, { env, data: {} })
    expect(h2).toHaveBeenCalledTimes(1)
    await requestApi({ operation: 'm3.op1', data: { page: 1 }, cache: 60_000 }, { env, data: {} })
    expect(h1).toHaveBeenCalledTimes(3)

    const combo = invalidateApiCache(env, { operation: ['m3.op1', 'm3.op2'], urlPrefix: '/api/m3-url' })
    expect(combo).toBe(3)
  })

  it('实例分区隔离：envA 失效不影响 envB 同 URL 缓存；无参仅清当前分区；空数组/空串条件不清任何缓存', async () => {
    let seq = 0
    const fetcher = vi.fn(async () => ({ status: 0, data: { n: ++seq } }))
    const envA = makeEnv(fetcher)
    const envB = makeEnv(fetcher)
    const api = { url: '/api/m3-shared-instance', cache: 60_000 }

    await requestApi(api, { env: envA, data: {} })
    await requestApi(api, { env: envB, data: {} })
    expect(fetcher).toHaveBeenCalledTimes(2)

    expect(invalidateApiCache(envA, { operation: [] })).toBe(0)
    expect(invalidateApiCache(envA, { urlPrefix: '' })).toBe(0)
    await requestApi(api, { env: envA, data: {} })
    expect(fetcher).toHaveBeenCalledTimes(2)

    expect(invalidateApiCache(envA, { urlPrefix: '/api/m3-shared-instance' })).toBe(1)
    await requestApi(api, { env: envB, data: {} })
    expect(fetcher).toHaveBeenCalledTimes(2)
    await requestApi(api, { env: envA, data: {} })
    expect(fetcher).toHaveBeenCalledTimes(3)

    // 无参仅清 envB 自身分区
    await requestApi({ operation: 'noop' as never, cache: 0 }, { env: envB, data: {} }).catch(() => undefined)
    expect(invalidateApiCache(envB)).toBeGreaterThanOrEqual(1)
    await requestApi(api, { env: envB, data: {} })
    expect(fetcher).toHaveBeenCalledTimes(4)
  })

  it('urlPrefix 为 "/" 只清 URL 类缓存不误清 operation 缓存，createDefaultEnv 暴露 env.invalidateApiCache 且尊重宿主覆盖', async () => {
    let seq = 0
    const h = vi.fn(async () => ({ status: 0, data: { n: ++seq } }))
    const fetcher = vi.fn(async () => ({ status: 0, data: { n: ++seq } }))
    const env = createDefaultEnv({ fetcher, operations: { 'm3.keep-op': h } })
    expect(typeof env.invalidateApiCache).toBe('function')

    await requestApi({ operation: 'm3.keep-op', cache: 60_000 }, { env, data: {} })
    await requestApi({ url: '/api/m3-path', cache: 60_000 }, { env, data: {} })
    expect(h).toHaveBeenCalledTimes(1)
    expect(fetcher).toHaveBeenCalledTimes(1)

    expect(env.invalidateApiCache!({ urlPrefix: '/' })).toBe(1)
    await requestApi({ operation: 'm3.keep-op', cache: 60_000 }, { env, data: {} })
    expect(h).toHaveBeenCalledTimes(1)
    await requestApi({ url: '/api/m3-path', cache: 60_000 }, { env, data: {} })
    expect(fetcher).toHaveBeenCalledTimes(2)

    const custom = vi.fn(() => 99)
    const envOverride = createDefaultEnv({ invalidateApiCache: custom })
    expect(envOverride.invalidateApiCache!({ operation: 'x' })).toBe(99)
    expect(custom).toHaveBeenCalledWith({ operation: 'x' })
  })
})
