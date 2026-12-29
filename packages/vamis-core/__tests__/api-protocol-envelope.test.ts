import { describe, expect, it } from 'vitest'
import { createProtocolFetcher } from '../src/utils/api-protocol'

function fetcherReturning(body: unknown, defaultService: Record<string, unknown> = {}) {
  return createProtocolFetcher({
    defaultService: defaultService as never,
    transport: async () =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  })
}

describe('createProtocolFetcher 通用 successField 信封支持', () => {
  it('默认 format:vamis 行为不变；code-msg-data 原生支持 xdmp 风格 code:2000000 + msgField:message', async () => {
    const f = createProtocolFetcher({
      defaultService: { format: 'code-msg-data', successCode: 2000000, msgField: 'message' },
      transport: async () =>
        new Response(JSON.stringify({ code: 2000000, message: '成功', data: [{ id: 1 }], success: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    })
    const res = await f({ method: 'post', url: '/api/menu' }, {})
    expect(res).toEqual({ status: 0, msg: '成功', data: [{ id: 1 }] })

    const failF = createProtocolFetcher({
      defaultService: { format: 'code-msg-data', successCode: 2000000, msgField: 'message' },
      transport: async () =>
        new Response(JSON.stringify({ code: 40101, message: '无权限', data: null }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    })
    const failRes = await failF({ method: 'post', url: '/api/menu' }, {})
    expect(failRes.status).toBe(40101)
    expect(failRes.msg).toBe('无权限')
  })

  it('单独 successField（无 code 字段的纯 success 信封）直接判成功并解出 data', async () => {
    const f = fetcherReturning({ success: true, data: { okList: [1, 2] }, message: '完成' }, { successField: 'success' })
    const res = await f({ method: 'get', url: '/a' }, {})
    expect(res.status).toBe(0)
    expect(res.data).toEqual({ okList: [1, 2] })
  })
})
