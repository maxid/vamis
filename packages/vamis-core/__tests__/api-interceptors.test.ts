import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addApiRequestAdaptor,
  addApiResponseAdaptor,
  removeApiRequestAdaptor,
  removeApiResponseAdaptor,
  requestApi,
} from '../src/utils/api'
import { createDefaultEnv } from '../src/env'
import { invalidateEnvCache } from '../src/utils/cache-scope'
import { runActionWithOutcome } from '../src/actions/run'
import { createVamisEvent } from '../src/actions/event'
import { makeTranslator } from '../src/locale'
import type { ApiObject, RendererEnv, RequestAdaptor, ResponseAdaptor } from '../src/types'

const globalCleanup: Array<() => void> = []

function trackGlobal(dispose: () => void): () => void {
  globalCleanup.push(dispose)
  return dispose
}

function makeEnv(partial: Partial<RendererEnv> = {}): RendererEnv {
  return createDefaultEnv({
    fetcher: vi.fn(async () => ({ status: 0, msg: 'ok', data: { value: 1 } })),
    notify: vi.fn(),
    translate: makeTranslator(),
    ...partial,
  })
}

afterEach(() => {
  while (globalCleanup.length) globalCleanup.pop()?.()
  vi.restoreAllMocks()
})

describe('全局 Amis 同名拦截器 API 与实例级拦截器（设计 §6.2 / §6.3 / §6.4）', () => {
  it('addApiRequestAdaptor/removeApiRequestAdaptor 与返回注销函数符合 Amis 语义：新对象替换、未返回沿用原对象', async () => {
    const fnNew: RequestAdaptor = (api) => ({ ...api, url: `${api.url}&from=newObj` })
    const fnMutateVoid: RequestAdaptor = (api) => {
      api.headers = { ...(api.headers || {}), 'X-Test-Flag': 'mutated' }
      return undefined as unknown as ApiObject
    }
    const fnNoop: RequestAdaptor = () => undefined as unknown as ApiObject

    const d1 = trackGlobal(addApiRequestAdaptor(fnNew))
    expect(typeof d1).toBe('function')
    trackGlobal(addApiRequestAdaptor(fnMutateVoid))
    trackGlobal(addApiRequestAdaptor(fnNoop))

    const fetcher = vi.fn(async (_api: ApiObject) => ({ status: 0, data: {} }))
    const env = makeEnv({ fetcher })
    await requestApi({ url: '/api/a?x=1', method: 'post' }, { env, data: { k: 'v' } })
    expect(fetcher).toHaveBeenCalledTimes(1)
    const calledApi = fetcher.mock.calls[0]![0]!
    expect(calledApi.url).toBe('/api/a?x=1&from=newObj')
    expect(calledApi.headers?.['X-Test-Flag']).toBe('mutated')

    // removeApiRequestAdaptor 精确移除，注销函数也可移除
    removeApiRequestAdaptor(fnMutateVoid)
    d1()
    fetcher.mockClear()
    await requestApi({ url: '/api/b?x=1', method: 'post' }, { env, data: { k: 'v' } })
    const secondApi = fetcher.mock.calls[0]![0]!
    expect(secondApi.url).toBe('/api/b?x=1')
    expect(secondApi.headers?.['X-Test-Flag']).toBeUndefined()
  })

  it('addApiResponseAdaptor/removeApiResponseAdaptor 符合 Amis 签名与 ?? 回退语义（undefined/null 回退、0 保留）', async () => {
    const fnTransform = vi.fn((payload: any, response: any, api: ApiObject) => {
      expect(response).toBeDefined()
      expect(api.url).toContain('/api/resp')
      return { ...payload, tag: 'global-touched' }
    })
    const fnUndefined = () => undefined
    const fnNull = () => null

    trackGlobal(addApiResponseAdaptor(fnTransform))
    trackGlobal(addApiResponseAdaptor(fnUndefined))
    trackGlobal(addApiResponseAdaptor(fnNull))

    const env = makeEnv({
      fetcher: vi.fn(async () => ({ status: 0, msg: 'ok', data: { inner: 'A' } })),
    })
    const r1 = await requestApi('/api/resp1', { env, data: {} })
    expect(r1.data).toMatchObject({ inner: 'A', tag: 'global-touched' })
    expect(r1.payload.data).toEqual(r1.data)

    // ?? 回退测试：返回 0 时应保留 0 而不是回退到旧 payload
    trackGlobal(addApiResponseAdaptor(() => 0))
    const r2 = await requestApi('/api/resp2', { env, data: {} })
    expect(r2.data).toBe(0)

    removeApiResponseAdaptor(fnTransform)
  })

  it('实例级 apiRequestInterceptors / addRequestInterceptor / addResponseInterceptor 数组顺序执行、可注销且多实例隔离', async () => {
    const calls: string[] = []
    const fetcherA = vi.fn(async () => ({ status: 0, data: { tag: 'A' } }))
    const fetcherB = vi.fn(async () => ({ status: 0, data: { tag: 'B' } }))
    const envA = makeEnv({ fetcher: fetcherA })
    const envB = makeEnv({ fetcher: fetcherB })

    const dReq1 = envA.addRequestInterceptor!((api) => {
      calls.push('instReq1')
      return { ...api, headers: { ...(api.headers || {}), 'X-Inst': '1' } }
    })
    expect(typeof dReq1).toBe('function')
    envA.apiRequestInterceptors!.push((api) => {
      calls.push('instReq2')
      return api
    })
    envA.addResponseInterceptor!((payload: any) => {
      calls.push('instResp')
      return { ...payload, fromInst: true }
    })

    await requestApi('/api/a', { env: envA, data: {} })
    expect(calls).toEqual(['instReq1', 'instReq2', 'instResp'])

    // 另一实例互不串扰
    calls.length = 0
    await requestApi('/api/b', { env: envB, data: {} })
    expect(calls).toEqual([])
    expect(fetcherB).toHaveBeenCalledTimes(1)

    // 注销方法精确移除且不重复删除其它项
    dReq1()
    dReq1() // 幂等
    await requestApi('/api/a2', { env: envA, data: {} })
    expect(calls).toEqual(['instReq2', 'instResp'])
  })

  it('锁定请求/响应执行顺序：requestAdaptor → 实例请求 → 全局请求 → fetcher → raw 全局/实例 → api.adaptor → normalized 全局/实例', async () => {
    const trace: string[] = []
    trackGlobal(addApiRequestAdaptor((api) => {
      trace.push('globalReq')
      return api
    }))
    trackGlobal(addApiResponseAdaptor((payload: any) => {
      trace.push('globalRawResp')
      return payload
    }, { stage: 'raw' }))
    trackGlobal(addApiResponseAdaptor((payload: any) => {
      trace.push('globalNormResp')
      return payload
    }))

    const env = makeEnv({
      fetcher: vi.fn(async () => {
        trace.push('fetcher')
        return { status: 0, data: { rawCode: 'R1' } }
      }),
      apiRequestInterceptors: [
        (api) => { trace.push('instReq1'); return api },
        (api) => { trace.push('instReq2'); return api },
      ],
      apiResponseInterceptors: [
        { fn: (payload: any) => { trace.push('instRawResp'); return payload }, stage: 'raw' },
        (payload: any) => { trace.push('instNormResp'); return payload },
      ],
    })

    await requestApi({
      url: '/api/order',
      requestAdaptor: (api) => { trace.push('apiRequestAdaptor'); return api },
      adaptor: (payload) => { trace.push('apiAdaptor'); return payload },
    }, { env, data: {} })

    expect(trace).toEqual([
      'apiRequestAdaptor',
      'instReq1',
      'instReq2',
      'globalReq',
      'fetcher',
      'globalRawResp',
      'instRawResp',
      'apiAdaptor',
      'globalNormResp',
      'instNormResp',
    ])
  })
})

describe('请求拦截器拷贝隔离、GET URL 键级去重与密文覆盖（设计 §6.3）', () => {
  it('在 requestAdaptor 之后、reportDiagnostic 之前执行，作用于数据拷贝绝不回写 ctx.data，重试重新用原文执行', async () => {
    const onDiagnostic = vi.fn()
    let seq = 0
    const storeData = { secretText: 'PLAIN_ORIGIN', nested: { keep: 1 } }
    const originalSnapshot = JSON.parse(JSON.stringify(storeData))

    const fetcher = vi.fn(async (api: ApiObject) => ({ status: 0, data: { echoed: api.data } }))
    const env = makeEnv({
      fetcher,
      onDiagnostic,
      apiRequestInterceptors: [
        (api) => {
          // 能读到 requestAdaptor 已改过的 header 与字段
          expect(api.headers?.['X-From-Adaptor']).toBe('yes')
          expect((api.data as Record<string, unknown> | undefined)?.fromAdaptor).toBe('added-by-adaptor')
          const body = (api.data || {}) as Record<string, any>
          const cur = String(body.secretText || '')
          body.secretText = `ENC_${++seq}_(${cur})`
          body.fromInterceptor = true
          ;(body.nested as Record<string, any>).keep = 999 // 原地改嵌套值也不能污染 storeData
          return api
        },
      ],
    })

    const targetApi = {
      url: '/api/encrypt-target',
      method: 'post' as const,
      headers: { 'X-From-Adaptor': 'yes' },
      data: { secretText: '${secretText}', nested: { keep: '${nested.keep}' } },
      requestAdaptor: (api: ApiObject) => ({
        ...api,
        data: { ...((api.data || {}) as Record<string, unknown>), fromAdaptor: 'added-by-adaptor' },
      }),
    }
    await requestApi(targetApi, { env, data: storeData })

    expect(storeData).toEqual(originalSnapshot)
    const firstBody = (fetcher.mock.calls[0]![0]!).data as Record<string, unknown>
    expect(firstBody.secretText).toBe('ENC_1_(PLAIN_ORIGIN)')
    expect(firstBody.fromAdaptor).toBe('added-by-adaptor')

    // 第二次全新 requestApi 视为新的重试：重新用 storeData 最新原文执行，得到新密文
    storeData.secretText = 'PLAIN_UPDATED'
    await requestApi(targetApi, { env, data: storeData })
    expect(storeData.secretText).toBe('PLAIN_UPDATED')
    const secondBody = (fetcher.mock.calls[1]![0]!).data as Record<string, unknown>
    expect(String(secondBody.secretText)).toContain('(PLAIN_UPDATED)')
    expect(secondBody.secretText).not.toBe(firstBody.secretText)

    // reportDiagnostic 拿到的是拦截器后的最终请求信息
    const reqDiag = onDiagnostic.mock.calls.map((c) => c[0]).find((d) => d.message.startsWith('request '))
    expect(reqDiag).toBeTruthy()
  })

  it('GET 场景拦截器改 query 不重复拼接同名参数、密文值覆盖到最终 api.url；直接改 URL 查询串也不被旧 query 覆盖', async () => {
    const fetcher = vi.fn(async (_api: ApiObject) => ({ status: 0, data: {} }))
    const env = makeEnv({
      fetcher,
      apiRequestInterceptors: [
        (api) => {
          const q = { ...(api.query || {}) }
          if (q.token) q.token = 'CIPHER_OVERRIDE'
          return { ...api, query: q }
        },
      ],
    })
    await requestApi(
      { method: 'get', url: '/api/items?token=OLD_URL_TOKEN&page=1', query: { token: 'OLD_Q_TOKEN' } },
      { env, data: {} },
    )
    const finalUrl1 = (fetcher.mock.calls[0]![0]!).url
    expect((finalUrl1.match(/token=/g) || []).length).toBe(1)
    expect(finalUrl1).toContain('token=CIPHER_OVERRIDE')
    expect(finalUrl1).not.toContain('OLD_URL_TOKEN')
    expect(finalUrl1).not.toContain('OLD_Q_TOKEN')
    expect(finalUrl1).toContain('page=1')
    expect(finalUrl1.startsWith('/api/items?')).toBe(true)

    // 场景 B：拦截器直接改 url 字符串查询参数、不改 api.query
    const envB = makeEnv({
      fetcher,
      apiRequestInterceptors: [
        (api) => ({ ...api, url: api.url.replace('token=URL_PLAIN', 'token=URL_CIPHER') }),
      ],
    })
    await requestApi({ method: 'get', url: '/api/items?token=URL_PLAIN' }, { env: envB, data: {} })
    const finalUrl2 = (fetcher.mock.calls[1]![0]!).url
    expect((finalUrl2.match(/token=/g) || []).length).toBe(1)
    expect(finalUrl2).toContain('token=URL_CIPHER')
    expect(finalUrl2).not.toContain('token=URL_PLAIN')

    // 场景 C：拦截器往 GET 的 api.data 写新字段也规范化进 URL
    const envC = makeEnv({
      fetcher,
      apiRequestInterceptors: [(api) => ({ ...api, data: { ...((api.data || {}) as Record<string, unknown>), extraCipher: 'EC1' } })],
    })
    await requestApi({ method: 'get', url: '/api/items?a=1' }, { env: envC, data: {} })
    const finalUrl3 = (fetcher.mock.calls[2]![0]!).url
    expect(finalUrl3).toContain('a=1')
    expect(finalUrl3).toContain('extraCipher=EC1')
    expect((finalUrl3.match(/extraCipher=/g) || []).length).toBe(1)

    // 无拦截器的普通 GET 请求保持原行为（不触发重建）
    const envPlain = makeEnv({ fetcher })
    await requestApi({ method: 'get', url: '/api/items?a=1', data: { b: 2 } }, { env: envPlain, data: {} })
    const plainUrl = (fetcher.mock.calls[3]![0]!).url
    expect(plainUrl).toBe('/api/items?a=1&b=2')
  })
})

describe('响应拦截器 stage、skipped/失败不改写与抛错统一失败处理（设计 §6.4）', () => {
  it('raw stage 在 finalize/normalizePayload 前解密信封，normalized 默认在 responseData 映射后处理业务 data', async () => {
    const rawPayloads: unknown[] = []
    const normPayloads: unknown[] = []
    const env = makeEnv({
      fetcher: vi.fn(async () => ({ cipherBox: 'ENCODED_PAYLOAD' })), // 非标准信封的加密报文
      apiResponseInterceptors: [
        {
          stage: 'raw',
          fn: (raw: any) => {
            rawPayloads.push(raw)
            // 解密还原标准后端信封
            return { status: 0, msg: '', data: { innerTicket: 'PLAIN_TICKET' } }
          },
        },
        (businessData: any) => {
          normPayloads.push(businessData)
          return { ...businessData, ticket: `${businessData.ticket}_DECORATED` }
        },
      ],
    })

    const res = await requestApi(
      {
        url: '/api/raw-stage',
        responseData: { ticket: '${innerTicket}' },
      },
      { env, data: {} },
    )
    expect(rawPayloads).toEqual([{ cipherBox: 'ENCODED_PAYLOAD' }])
    expect(normPayloads).toEqual([{ ticket: 'PLAIN_TICKET' }])
    expect(res.ok).toBe(true)
    expect(res.data).toEqual({ ticket: 'PLAIN_TICKET_DECORATED' })
    expect(res.payload.data).toEqual(res.data)
  })

  it('业务失败 result.ok=false 与迟到 stale skipped 均不被 normalized/响应拦截器改写', async () => {
    const normSpy = vi.fn((p: unknown) => p)
    const rawSpy = vi.fn((p: unknown) => p)
    const envFail = makeEnv({
      fetcher: vi.fn(async () => ({ status: 422, msg: '业务校验失败', data: { field: 'a' } })),
      apiResponseInterceptors: [normSpy, { fn: rawSpy, stage: 'raw' }],
    })
    const rFail = await requestApi('/api/fail-envelope', { env: envFail, data: {} })
    expect(rFail.ok).toBe(false)
    expect(rFail.data).toEqual({ field: 'a' })
    // raw 在 finalize 前已执行但只处理信封结构不破坏失败（或者仅 normalized 跳过失败——此处验证 normalized 未跑且失败未被误改）
    expect(normSpy).not.toHaveBeenCalled()
    expect(rFail.data).not.toHaveProperty('touched')

    // 迟到 stale skipped：fetch 期间发生缓存代次失效，raw/normalized 响应拦截器都不应执行
    const normLate = vi.fn((p: unknown) => ({ ...(p as object), changed: true }))
    const rawLate = vi.fn((p: unknown) => p)
    const envLate = makeEnv({
      fetcher: vi.fn(async () => {
        invalidateEnvCache(envLate)
        return { status: 0, data: { late: true } }
      }),
      apiResponseInterceptors: [normLate, { fn: rawLate, stage: 'raw' }],
    })
    const rLate = await requestApi('/api/late-skip', { env: envLate, data: {} })
    expect(rLate.skipped).toBe(true)
    expect(normLate).not.toHaveBeenCalled()
    expect(rawLate).not.toHaveBeenCalled()
  })

  it('拦截器抛错走统一请求失败处理且不重复弹提示：requestApi 抛错并记失败诊断、Form/ajax/sequence 各自单次收口', async () => {
    const onDiagnostic = vi.fn()
    const notify = vi.fn()
    const env = makeEnv({
      onDiagnostic,
      notify,
      fetcher: vi.fn(async () => ({ status: 0, data: { v: 1 } })),
      apiResponseInterceptors: [
        () => {
          throw new Error('response-interceptor-boom')
        },
      ],
    })

    await expect(requestApi('/api/throw-in-resp', { env, data: {} })).rejects.toThrow('response-interceptor-boom')
    expect(notify).not.toHaveBeenCalled()
    const failedDiags = onDiagnostic.mock.calls.map((c) => c[0]).filter((d) => String(d.message).startsWith('request failed '))
    expect(failedDiags).toHaveLength(1)
    const normalRespDiags = onDiagnostic.mock.calls.map((c) => c[0]).filter((d) => String(d.message).startsWith('response '))
    expect(normalRespDiags).toHaveLength(0)

    // 在 sequence 的 ajax 中：sequence 统一通知一次 error，不重复 console.error/不叠 toast
    const spyConsoleErr = vi.spyOn(console, 'error').mockImplementation(() => {})
    notify.mockClear()
    onDiagnostic.mockClear()
    const fetcherBefore = (env.fetcher as any).mock.calls.length
    const seqResult = await runActionWithOutcome(
      {
        actionType: 'sequence',
        children: [{ actionType: 'ajax', api: '/api/throw-in-resp', outputVar: 'res' }],
      },
      { env, data: {}, event: createVamisEvent('click', {}) },
    )
    expect(seqResult.outcome).toBe('failed')
    const errNotifies = notify.mock.calls.filter((c) => c[0] === 'error')
    expect(errNotifies).toHaveLength(1)
    expect(String(errNotifies[0][1])).toContain('response-interceptor-boom')
    expect(spyConsoleErr).not.toHaveBeenCalled()
    expect((env.fetcher as any).mock.calls.length).toBe(fetcherBefore + 1)
  })
})
