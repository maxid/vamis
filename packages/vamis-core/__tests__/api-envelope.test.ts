import { describe, expect, it } from 'vitest'
import { createDefaultEnv } from '../src/env'
import { normalizePayload, requestApi } from '../src/utils/api'
import type { ApiEnvelopeConfig, PlainObject } from '../src/types'

describe('requestApi 通用响应信封映射（ApiEnvelopeConfig，业务无关）', () => {
  it('未配置 envelope：保持原有 status:0 / 未知字段整体作为 data 的行为不变', async () => {
    const env = createDefaultEnv({
      fetcher: async () => ({ code: 2000000, message: '成功', data: [{ id: 1 }], success: true }),
    })
    const res = await requestApi({ url: '/api/list' }, { env, data: {} })
    expect(res.ok).toBe(true)
    expect((res.data as PlainObject).code).toBe(2000000)
    expect(Array.isArray(res.data)).toBe(false)

    expect(normalizePayload({ status: 0, msg: 'ok', data: [1] })).toMatchObject({ status: 0, ok: true, data: [1] })
  })

  it('env.apiEnvelope：code + successCode + msgField + dataField 归一成功与失败，提取内层 data', async () => {
    const envelope: ApiEnvelopeConfig = {
      codeField: 'code',
      successCode: 2000000,
      msgField: 'message',
      dataField: 'data',
    }
    let body: unknown = { code: 2000000, message: '成功', data: [{ id: 1, title: '默认项目' }], success: true }
    const env = createDefaultEnv({
      apiEnvelope: envelope,
      fetcher: async () => body,
    })

    const okRes = await requestApi({ url: '/api/tree', method: 'post' }, { env, data: {} })
    expect(okRes.ok).toBe(true)
    expect(okRes.payload.status).toBe(0)
    expect(Array.isArray(okRes.data)).toBe(true)
    expect((okRes.data as Array<{ title: string }>)[0]?.title).toBe('默认项目')
    expect(okRes.payload.data).toBe(okRes.data)

    body = { code: 40101, message: '无权限访问', data: null, success: false }
    const failRes = await requestApi({ url: '/api/tree', method: 'post' }, { env, data: {} })
    expect(failRes.ok).toBe(false)
    expect(failRes.payload.status).toBe(40101)
    expect(failRes.payload.msg).toBe('无权限访问')
  })

  it('successField + successValue（无 codeField）与多成功码数组、数字字符串业务码兼容', async () => {
    const envFlag = createDefaultEnv({
      apiEnvelope: { successField: 'success', dataField: 'payload', msgField: 'message' },
      fetcher: async () => ({ success: true, payload: { hello: 'world' }, message: 'ok' }),
    })
    const r1 = await requestApi({ url: '/a' }, { env: envFlag, data: {} })
    expect(r1.ok).toBe(true)
    expect(r1.data).toEqual({ hello: 'world' })

    const envMulti = createDefaultEnv({
      apiEnvelope: { codeField: 'code', successCode: ['0', 2000000], msgField: 'msg' },
      fetcher: async (api) =>
        api.url.includes('str') ? { code: '0', msg: 's', data: 7 } : { code: 2000000, msg: 'n', data: 8 },
    })
    expect((await requestApi({ url: '/api/str' }, { env: envMulti, data: {} })).data).toBe(7)
    expect((await requestApi({ url: '/api/num' }, { env: envMulti, data: {} })).data).toBe(8)
  })

  it('api.envelope 优先于 env.apiEnvelope；点路径字段读取与 dataField:\'\' 支持', async () => {
    const env = createDefaultEnv({
      apiEnvelope: { codeField: 'code', successCode: 2000000, msgField: 'message' },
      fetcher: async (api) =>
        api.url.includes('custom')
          ? { meta: { status: 'OK' }, body: { rows: [{ x: 1 }], note: 'custom-ok' } }
          : { code: 2000000, message: 'env-ok', data: 42 },
    })

    const envHit = await requestApi({ url: '/env' }, { env, data: {} })
    expect(envHit.ok).toBe(true)
    expect(envHit.data).toBe(42)

    const customHit = await requestApi(
      {
        url: '/custom',
        envelope: {
          codeField: 'meta.status',
          successCode: 'OK',
          successField: 'meta.status',
          successValue: 'OK',
          msgField: 'body.note',
          dataField: 'body.rows',
        },
      },
      { env, data: {} },
    )
    expect(customHit.ok).toBe(true)
    expect(customHit.data).toEqual([{ x: 1 }])
    expect(customHit.payload.msg).toBe('custom-ok')

    const whole = normalizePayload({ code: 2000000, value: 1 }, { codeField: 'code', dataField: '' })
    expect(whole.data).toEqual({ code: 2000000, value: 1 })
  })

  it('业务码成功但 success 标记失败（或反向）时 AND 判失败，且不会被 status===200 误判为 ok', async () => {
    const env = createDefaultEnv({
      apiEnvelope: { codeField: 'code', successCode: 200, successField: 'success', msgField: 'message' },
      fetcher: async () => ({ code: 200, success: false, message: '业务拒绝', data: null }),
    })
    const res = await requestApi({ url: '/x' }, { env, data: {} })
    expect(res.ok).toBe(false)
    expect(res.payload.status).toBe(1)
    expect(res.payload.msg).toBe('业务拒绝')
  })
})
