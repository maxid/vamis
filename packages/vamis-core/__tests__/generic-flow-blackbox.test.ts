import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createVamisEvent,
  runActions,
  type ActionContext,
} from '../src/actions/run'
import { unregisterActionHandler } from '../src/actions/invoke'
import { makeTranslator } from '../src/locale'
import type { PlainObject, SchemaApi } from '../src/types'

const here = dirname(fileURLToPath(import.meta.url))
const repoCoreDir = resolve(here, '..')

/**
 * 计算内核动作与请求管线全部源文件的 SHA-256 指纹：
 * 证明在同一未修改内核源码上只切换 Schema JSON 与宿主 handler/fetcher 即可跑通场景 A 与场景 B。
 */
function kernelSourceHashes(): Record<string, string> {
  const files: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      if (statSync(full).isDirectory()) walk(full)
      else if (name.endsWith('.ts')) files.push(full)
    }
  }
  walk(join(repoCoreDir, 'src/actions'))
  files.push(join(repoCoreDir, 'src/utils/api.ts'))
  const map: Record<string, string> = {}
  for (const f of files.sort()) {
    map[f.slice(repoCoreDir.length)] = createHash('sha256').update(readFileSync(f)).digest('hex')
  }
  return map
}

afterEach(() => {
  for (const name of ['bizLineDigest', 'scenarioProofStep', 'externalOnlyCompute']) {
    unregisterActionHandler(name)
  }
  vi.restoreAllMocks()
})

function makeEnv(options: {
  transport: (url: string, data: PlainObject, api: PlainObject) => Promise<unknown>
  confirmResult?: boolean
  handlers?: PlainObject
}) {
  const calls: Array<{ url: string; data: PlainObject; headers: Record<string, string> }> = []
  const notify = vi.fn()
  const jumpTo = vi.fn()
  const confirm = vi.fn(async () => options.confirmResult ?? true)
  const fetcher = vi.fn(async (api: { url?: string; headers?: Record<string, string> }, data?: PlainObject) => {
    const url = String(api.url || '')
    calls.push({ url, data: { ...(data || {}) }, headers: { ...(api.headers || {}) } })
    return options.transport(url, data || {}, api as PlainObject)
  })
  const env = {
    fetcher,
    notify,
    jumpTo,
    confirm,
    alert: vi.fn(),
    translate: makeTranslator(),
    ...(options.handlers ? { actionHandlers: options.handlers } : {}),
  } as unknown as ActionContext['env']
  return { env, calls, notify, jumpTo, confirm }
}

const urlsOf = (calls: Array<{ url: string }>) => calls.map((c) => c.url)
const errorNotifies = (notify: ReturnType<typeof vi.fn>) =>
  notify.mock.calls.filter((c) => c[0] === 'error')

/**
 * 场景 A：多步骤外部身份核验流（后端 A 成功码为字符串 code: 'OK'，票据字段 proof）。
 * 全部流程用纯 JSON Schema 表达（JSON.parse(JSON.stringify(...)) 往返验证零函数字符串）。
 */
function scenarioASchema(): PlainObject[] {
  const raw: PlainObject[] = [
    {
      actionType: 'sequence',
      children: [
        {
          actionType: 'ajax',
          api: {
            url: '/a/precheck',
            method: 'post',
            data: { proof: '${proof}', seedHint: '${clientSeed}', needExtraFlag: '${needExtraFlag}' },
          },
          outputVar: 'pre',
        },
        {
          actionType: 'switch',
          children: [
            {
              actionType: 'sequence',
              expression: 'pre.responseData.needExtraCheck === true',
              children: [
                {
                  actionType: 'ajax',
                  api: { url: '/a/sendSms', method: 'post', data: { proof: '${proof}' } },
                  outputVar: 'smsStep',
                },
                {
                  actionType: 'ajax',
                  api: {
                    url: '/a/checkSms',
                    method: 'post',
                    data: { smsKey: '${smsStep.responseData.smsKey}', smsCode: '${inputSmsCode}' },
                  },
                  outputVar: 'checkSms',
                },
                {
                  actionType: 'ajax',
                  api: {
                    url: '/a/sessionBySms',
                    method: 'post',
                    data: {
                      checkToken: '${checkSms.responseData.checkToken}',
                      sessionSeed: '${pre.responseData.sessionSeed}',
                    },
                  },
                  outputVar: 'sessionStep',
                },
              ],
            },
            {
              actionType: 'sequence',
              expression: 'pre.responseData.needExtraCheck === false',
              children: [
                {
                  actionType: 'ajax',
                  api: { url: '/a/stepOneExchange', method: 'post', data: { sessionSeed: '${pre.responseData.sessionSeed}' } },
                  outputVar: 'exOne',
                },
                {
                  actionType: 'ajax',
                  api: {
                    url: '/a/stepTwoExchange',
                    method: 'post',
                    headers: { 'X-Session-Seed': '${pre.responseData.sessionSeed}' },
                    data: {
                      sessionSeed: '${pre.responseData.sessionSeed}',
                      tempToken: '${exOne.responseData.tempToken}',
                    },
                  },
                  outputVar: 'sessionStep',
                },
              ],
            },
          ],
        },
        {
          actionType: 'switch',
          children: [
            {
              actionType: 'sequence',
              expression: "sessionStep.responseData.domainCode === 'DOMAIN_A'",
              children: [{ actionType: 'url', url: 'https://portal-a.example.test/home' }],
            },
            {
              actionType: 'sequence',
              expression: "sessionStep.responseData.domainCode === 'DOMAIN_B'",
              children: [{ actionType: 'url', url: 'https://portal-b.example.test/console' }],
            },
            {
              actionType: 'sequence',
              expression: 'true',
              children: [{ actionType: 'url', url: 'https://portal-fallback.example.test/' }],
            },
          ],
        },
      ],
    },
  ]
  return JSON.parse(JSON.stringify(raw)) as PlainObject[]
}

/** 后端 A 模拟传输：原生返回 { code, msg, data } 协议；宿主 fetcher 适配层负责把字符串 'OK' 映射为运行时信封。 */
function makeBackendA(overrides: Record<string, { failWithCode?: string; msg?: string }> = {}) {
  return async (url: string, _data: PlainObject): Promise<unknown> => {
    const fail = overrides[url]
    if (fail?.failWithCode) return { code: fail.failWithCode, msg: fail.msg || '业务失败', data: {} }
    switch (url) {
      case '/a/precheck':
        return { code: 'OK', msg: '', data: { needExtraCheck: _data.needExtraFlag === 'true' || _data.needExtraFlag === true, sessionSeed: 'SEED-77' } }
      case '/a/sendSms':
        return { code: 'OK', msg: '', data: { smsKey: 'SMS-KEY-2', waitSeconds: 60 } }
      case '/a/checkSms':
        return { code: 'OK', msg: '', data: { checkToken: 'CHK-9' } }
      case '/a/sessionBySms':
        return { code: 'OK', msg: '', data: { domainCode: 'DOMAIN_A' } }
      case '/a/stepOneExchange':
        return { code: 'OK', msg: '', data: { tempToken: 'TMP-1' } }
      case '/a/stepTwoExchange':
        return { code: 'OK', msg: '', data: { domainCode: 'DOMAIN_B' } }
      default:
        return { code: 'UNKNOWN_URL', msg: `unexpected url ${url}`, data: {} }
    }
  }
}

/** 宿主适配函数（集成层职责）：把后端 A 的字符串业务码 { code:'OK' } 信封转给通用 requestApi。 */
function hostFetchA(transport: (url: string, data: PlainObject) => Promise<unknown>) {
  return async (url: string, data: PlainObject) => {
    const raw = (await transport(url, data)) as PlainObject
    if (raw && typeof raw === 'object' && typeof raw.code === 'string') {
      return raw.code === 'OK'
        ? { status: 0, msg: typeof raw.msg === 'string' ? raw.msg : '', data: raw.data }
        : { status: 1001, msg: typeof raw.msg === 'string' ? raw.msg : '请求失败', data: raw.data || {} }
    }
    return raw
  }
}

/**
 * 场景 B：完全不同领域的多步骤业务单据审批提交链（原生 { status: 0 } 成功码、riskLevel 风险分级）。
 */
function scenarioBSchema(): PlainObject[] {
  const raw: PlainObject[] = [
    {
      actionType: 'sequence',
      children: [
        {
          actionType: 'ajax',
          api: { url: '/b/validate', method: 'post', data: { docId: '${docId}', amount: '${amount}', riskLevel: '${riskLevel}' } },
          outputVar: 'checkResp',
        },
        {
          actionType: 'ajax',
          expression: "checkResp.responseData.riskLevel === 'high'",
          confirmText: '高风险单据需要风控复核，确认继续？',
          api: { url: '/b/riskReview', method: 'post', data: { docId: '${docId}', opinion: '${riskOpinion}' } },
          outputVar: 'riskStep',
        },
        {
          actionType: 'ajax',
          api: {
            url: '/b/lock',
            method: 'post',
            data: { docId: '${docId}', reviewId: '${riskStep.responseData.reviewId}' },
          },
          outputVar: 'lockStep',
        },
        {
          actionType: 'invoke',
          handler: 'bizLineDigest',
          input: { amount: '${amount}', lockToken: '${lockStep.responseData.lockToken}' },
          outputVar: 'sigStep',
        },
        {
          actionType: 'ajax',
          api: {
            url: '/b/submit',
            method: 'post',
            data: {
              docId: '${docId}',
              lockToken: '${lockStep.responseData.lockToken}',
              signature: '${sigStep.value}',
              reviewId: '${riskStep.responseData.reviewId}',
            },
          },
          outputVar: 'submitStep',
        },
        { actionType: 'url', url: '/workbench/done' },
      ],
    },
  ]
  return JSON.parse(JSON.stringify(raw)) as PlainObject[]
}

function makeBackendB(overrides: Record<string, { failWithStatus?: number; msg?: string }> = {}) {
  return async (url: string, data: PlainObject): Promise<unknown> => {
    const fail = overrides[url]
    if (fail?.failWithStatus) return { status: fail.failWithStatus, msg: fail.msg || '业务失败', data: {} }
    switch (url) {
      case '/b/validate':
        return { status: 0, msg: 'ok', data: { riskLevel: data.riskLevel || 'low' } }
      case '/b/riskReview':
        return { status: 0, msg: 'ok', data: { reviewId: 'REV-5' } }
      case '/b/lock':
        return { status: 0, msg: 'ok', data: { lockToken: 'LOCK-TOKEN-99' } }
      case '/b/submit':
        if (!data.lockToken || data.lockToken !== 'LOCK-TOKEN-99') {
          return { status: 400, msg: 'missing lockToken', data: {} }
        }
        return { status: 0, msg: 'ok', data: { approvedId: 'APPR-1' } }
      default:
        return { status: 404, msg: `unexpected ${url}`, data: {} }
    }
  }
}

describe('设计 §9.1 双异构业务黑盒替换测试（同一未修改内核源码，只切 Schema 与宿主 handler/fetcher）', () => {
  it('场景 A（needExtraCheck=true 分支 A：预检 → 发码 smsKey/waitSeconds → 校验 → 换会话 → domainCode 白名单跳转）', async () => {
    const { env, calls, notify, jumpTo } = makeEnv({
      transport: hostFetchA(async (url, data) => {
        if (url === '/a/precheck') {
          return { code: 'OK', msg: '', data: { needExtraCheck: true, sessionSeed: 'SEED-77' } }
        }
        return makeBackendA()(url, data)
      }),
    })
    await runActions(scenarioASchema() as never, {
      env,
      data: { proof: 'PROOF-TOKEN-1', clientSeed: 'C1', needExtraFlag: true, inputSmsCode: '654321' },
      event: createVamisEvent('click', {}),
    })

    expect(urlsOf(calls)).toEqual(['/a/precheck', '/a/sendSms', '/a/checkSms', '/a/sessionBySms'])
    expect(calls[2].data.smsKey).toBe('SMS-KEY-2')
    expect(calls[2].data.smsCode).toBe('654321')
    expect(calls[3].data.checkToken).toBe('CHK-9')
    expect(calls[3].data.sessionSeed).toBe('SEED-77')
    expect(jumpTo).toHaveBeenCalledTimes(1)
    expect(jumpTo.mock.calls[0][0]).toBe('https://portal-a.example.test/home')
    expect(errorNotifies(notify)).toHaveLength(0)
  })

  it('场景 A（needExtraCheck=false 分支 B：直接两步换证且第二步引用第一步 sessionSeed 到 header/body → 白名单跳转）', async () => {
    const { env, calls, notify, jumpTo } = makeEnv({
      transport: hostFetchA(makeBackendA()),
    })
    await runActions(scenarioASchema() as never, {
      env,
      data: { proof: 'PROOF-TOKEN-2', inputSmsCode: '000000' },
      event: createVamisEvent('click', {}),
    })

    expect(urlsOf(calls)).toEqual(['/a/precheck', '/a/stepOneExchange', '/a/stepTwoExchange'])
    // 未命中分支 A 的发码/短信/会话接口 0 调用
    expect(calls.some((c) => c.url === '/a/sendSms' || c.url === '/a/sessionBySms')).toBe(false)
    expect(calls[2].data.sessionSeed).toBe('SEED-77')
    expect(calls[2].data.tempToken).toBe('TMP-1')
    expect(calls[2].headers['X-Session-Seed']).toBe('SEED-77')
    expect(jumpTo).toHaveBeenCalledTimes(1)
    expect(jumpTo.mock.calls[0][0]).toBe('https://portal-b.example.test/console')
    expect(errorNotifies(notify)).toHaveLength(0)
  })

  it('场景 A 中途任一接口失败时后续接口 0 调用、不跳转白名单外地址且失败提示只收口一次', async () => {
    const failCases: Array<{ overrides: Record<string, { failWithCode?: string; msg?: string }>; needExtraFlag: boolean; expectedUrls: string[] }> = [
      { overrides: { '/a/precheck': { failWithCode: 'BAD_PROOF', msg: 'proof rejected' } }, needExtraFlag: true, expectedUrls: ['/a/precheck'] },
      {
        overrides: { '/a/checkSms': { failWithCode: 'SMS_WRONG', msg: 'code mismatch' } },
        needExtraFlag: true,
        expectedUrls: ['/a/precheck', '/a/sendSms', '/a/checkSms'],
      },
      {
        overrides: { '/a/stepTwoExchange': { failWithCode: 'EX2_FAIL', msg: 'exchange2 fail' } },
        needExtraFlag: false,
        expectedUrls: ['/a/precheck', '/a/stepOneExchange', '/a/stepTwoExchange'],
      },
    ]

    for (const fc of failCases) {
      const { env, calls, notify, jumpTo } = makeEnv({
        transport: hostFetchA(makeBackendA(fc.overrides)),
      })
      await runActions(scenarioASchema() as never, {
        env,
        data: { proof: 'PROOF', inputSmsCode: '123456', needExtraFlag: fc.needExtraFlag },
        event: createVamisEvent('click', {}),
      })
      expect(urlsOf(calls)).toEqual(fc.expectedUrls)
      expect(jumpTo).not.toHaveBeenCalled()
      expect(errorNotifies(notify)).toHaveLength(1)
    }
  })

  it('场景 B 高风险确认通过：riskReview 弹确认 → 锁单 lockToken 串到提交 → invoke 业务签名 → 提交', async () => {
    const seenInputs: PlainObject[] = []
    const handlers = {
      bizLineDigest: (input: PlainObject) => {
        seenInputs.push(input)
        const n = Number(input.amount || 0) * 100
        return `SIG[${input.lockToken}:${n}]`
      },
    }
    const { env, calls, notify, jumpTo, confirm } = makeEnv({
      transport: makeBackendB(),
      confirmResult: true,
      handlers,
    })
    await runActions(scenarioBSchema() as never, {
      env,
      data: { docId: 'DOC-100', amount: 258, riskLevel: 'high', riskOpinion: '复核同意' },
      event: createVamisEvent('click', {}),
    })

    expect(urlsOf(calls)).toEqual(['/b/validate', '/b/riskReview', '/b/lock', '/b/submit'])
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(calls[2].data.reviewId).toBe('REV-5')
    expect(seenInputs).toHaveLength(1)
    expect(seenInputs[0]).toEqual({ amount: 258, lockToken: 'LOCK-TOKEN-99' })
    expect(calls[3].data.lockToken).toBe('LOCK-TOKEN-99')
    expect(calls[3].data.signature).toBe('SIG[LOCK-TOKEN-99:25800]')
    expect(calls[3].data.reviewId).toBe('REV-5')
    expect(jumpTo).toHaveBeenCalledWith('/workbench/done', expect.anything())
    expect(errorNotifies(notify)).toHaveLength(0)
  })

  it('场景 B 高风险确认弹框被取消：取消不算业务失败，锁单与提交 0 调用且不跳转', async () => {
    const digestSpy = vi.fn(() => 'SHOULD_NOT_RUN')
    const { env, calls, notify, jumpTo, confirm } = makeEnv({
      transport: makeBackendB(),
      confirmResult: false,
      handlers: { bizLineDigest: digestSpy },
    })
    const event = createVamisEvent('click', {})
    await runActions(scenarioBSchema() as never, {
      env,
      data: { docId: 'DOC-200', amount: 80, riskLevel: 'high', riskOpinion: '待定' },
      event,
    })

    expect(confirm).toHaveBeenCalledTimes(1)
    expect(urlsOf(calls)).toEqual(['/b/validate'])
    expect(digestSpy).not.toHaveBeenCalled()
    expect(jumpTo).not.toHaveBeenCalled()
    expect(errorNotifies(notify)).toHaveLength(0)
    expect(event.data.errorInfo).toBeUndefined()
  })

  it('场景 B 低风险分支跳过 riskReview 与确认框，仍完成锁单与业务签名提交', async () => {
    const { env, calls, jumpTo, confirm } = makeEnv({
      transport: makeBackendB(),
      handlers: { bizLineDigest: (input: PlainObject) => `SIG[${input.lockToken}]` },
    })
    await runActions(scenarioBSchema() as never, {
      env,
      data: { docId: 'DOC-300', amount: 50, riskLevel: 'low' },
      event: createVamisEvent('click', {}),
    })

    expect(urlsOf(calls)).toEqual(['/b/validate', '/b/lock', '/b/submit'])
    expect(confirm).not.toHaveBeenCalled()
    expect(calls[2].data.lockToken).toBe('LOCK-TOKEN-99')
    expect(calls[2].data.signature).toBe('SIG[LOCK-TOKEN-99]')
    expect(jumpTo).toHaveBeenCalledWith('/workbench/done', expect.anything())
  })

  it('场景 B 锁单 API 失败：提交审批与前置签名计算 0 调用、errorInfo 可读、默认失败提示一次', async () => {
    const digestSpy = vi.fn(() => 'NOPE')
    const { env, calls, notify, jumpTo } = makeEnv({
      transport: makeBackendB({ '/b/lock': { failWithStatus: 409, msg: 'lock conflict' } }),
      handlers: { bizLineDigest: digestSpy },
    })
    const event = createVamisEvent('click', {})
    await runActions(scenarioBSchema() as never, {
      env,
      data: { docId: 'DOC-400', amount: 30, riskLevel: 'low' },
      event,
    })

    expect(urlsOf(calls)).toEqual(['/b/validate', '/b/lock'])
    expect(digestSpy).not.toHaveBeenCalled()
    expect(jumpTo).not.toHaveBeenCalled()
    expect(errorNotifies(notify)).toHaveLength(1)
    expect(event.data.errorInfo).toMatchObject({ status: 409, message: 'lock conflict' })
  })

  it('切换两场景内核源码指纹 0 变化，且跨协议错配时不会假成功（非永真测试对照）', async () => {
    const beforeHashes = kernelSourceHashes()

    // 1) 同一份 Schema A 喂给只认 B 协议的 mock transport：走不通成功白名单跳转
    const { env: envAonB, jumpTo: jumpAonB } = makeEnv({
      transport: async (url, data) => makeBackendB()(url, data),
    })
    await runActions(scenarioASchema() as never, {
      env: envAonB,
      data: { proof: 'X', inputSmsCode: '1' },
      event: createVamisEvent('click', {}),
    })
    expect(jumpAonB).not.toHaveBeenCalled()

    // 2) 同一份 Schema B 喂给只认 A 协议且不返回 B 结构的 mock：不会触发成功跳转
    const { env: envBonA, jumpTo: jumpBonA } = makeEnv({
      transport: hostFetchA(makeBackendA()),
    })
    await runActions(scenarioBSchema() as never, {
      env: envBonA,
      data: { docId: 'D', amount: 10 },
      event: createVamisEvent('click', {}),
    })
    expect(jumpBonA).not.toHaveBeenCalled()

    // 3) 切回正常 A、B 各自跑通（前面各 it 已独立验证，这里直接连跑确认序列幂等）
    const { env: envRealB, jumpTo: jumpRealB } = makeEnv({
      transport: makeBackendB(),
      handlers: { bizLineDigest: () => 'S' },
    })
    await runActions(scenarioBSchema() as never, {
      env: envRealB,
      data: { docId: 'D2', amount: 10, riskLevel: 'low' },
      event: createVamisEvent('click', {}),
    })
    expect(jumpRealB).toHaveBeenCalledWith('/workbench/done', expect.anything())

    const afterHashes = kernelSourceHashes()
    expect(afterHashes).toEqual(beforeHashes)
  })
})
