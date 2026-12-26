import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createVamisEvent,
  registerAction,
  runAction,
  runActionWithOutcome,
  unregisterAction,
  type ActionContext,
} from '../src/actions/run'
import { registerActionHandler, unregisterActionHandler } from '../src/actions/invoke'
import { makeTranslator } from '../src/locale'

const here = dirname(fileURLToPath(import.meta.url))

function makeCtx(partial: Partial<ActionContext> = {}): ActionContext {
  const base: ActionContext = {
    env: {
      fetcher: vi.fn(async () => ({ status: 0, msg: 'ok', data: {} })),
      notify: vi.fn(),
      jumpTo: vi.fn(),
      alert: vi.fn(),
      confirm: vi.fn(async () => true),
      translate: makeTranslator(),
    },
    data: {},
    ...partial,
  }
  if (!base.event) base.event = createVamisEvent('click', {})
  return base
}

afterEach(() => {
  unregisterActionHandler('globalCalc')
  unregisterActionHandler('ns.calc')
  unregisterActionHandler('envOnlyGlobalFallback')
  unregisterAction('testInvokeTail')
})

describe('actionType: invoke 与命名 handler 注册契约（§5 / §11.5 / §11.6）', () => {
  it('支持全局 registerActionHandler/unregisterActionHandler 调用，input 经 dataMapping 解析且默认 {}', async () => {
    const seen: any[] = []
    registerActionHandler('globalCalc', (input, hctx) => {
      seen.push({ input, hasEnv: !!hctx.env, data: hctx.data })
      return Number(input.a || 0) + Number(input.b || 0)
    })
    const c = makeCtx({
      data: { base: 5, __internalSecret: 'should-hide', plain: 'ok' },
      event: createVamisEvent('click', { stepOut: 7 }),
    })

    const r = await runActionWithOutcome({
      actionType: 'invoke',
      handler: 'globalCalc',
      input: { a: '${base}', b: '${stepOut}', fixed: 2 },
      outputVar: 'sumOut',
    }, c)
    expect(r.outcome).toBe('ok')
    expect(c.event?.data.sumOut).toEqual({ ok: true, value: 12, msg: '' })
    expect(seen).toHaveLength(1)
    expect(seen[0].input).toEqual({ a: 5, b: 7, fixed: 2 })
    expect(seen[0].hasEnv).toBe(true)
    expect(seen[0].data.__internalSecret).toBeUndefined()
    expect(seen[0].data.plain).toBe('ok')
    // 默认 {} input
    await runAction({ actionType: 'invoke', handler: 'globalCalc', outputVar: 'emptyIn' }, c)
    expect(seen[1].input).toEqual({})

    unregisterActionHandler('globalCalc')
    const c2 = makeCtx()
    const rAfter = await runActionWithOutcome({ actionType: 'invoke', handler: 'globalCalc' }, c2)
    expect(rAfter.outcome).toBe('failed')
  })

  it('实例级 env.actionHandlers 优先于全局注册表（同时支持 Record 与 Map），不污染其它实例', async () => {
    const globalFn = vi.fn(() => 'from-global')
    const instRecFn = vi.fn(() => 'from-instance-record')
    const instMapFn = vi.fn(() => 'from-instance-map')
    registerActionHandler('globalCalc', globalFn)

    const cGlobal = makeCtx()
    await runAction({ actionType: 'invoke', handler: 'globalCalc', outputVar: 'out' }, cGlobal)
    expect(cGlobal.event?.data.out).toEqual({ ok: true, value: 'from-global', msg: '' })

    const cRec = makeCtx({ env: { ...makeCtx().env, actionHandlers: { globalCalc: instRecFn } } })
    await runAction({ actionType: 'invoke', handler: 'globalCalc', outputVar: 'out' }, cRec)
    expect(cRec.event?.data.out).toEqual({ ok: true, value: 'from-instance-record', msg: '' })
    expect(globalFn).toHaveBeenCalledTimes(1)

    const cMap = makeCtx({
      env: { ...makeCtx().env, actionHandlers: new Map([['globalCalc', instMapFn]]) },
    })
    await runAction({ actionType: 'invoke', handler: 'globalCalc', outputVar: 'out' }, cMap)
    expect(cMap.event?.data.out).toEqual({ ok: true, value: 'from-instance-map', msg: '' })
    expect(globalFn).toHaveBeenCalledTimes(1)

    // 实例未配置该 handler 时回退全局表
    const cFallback = makeCtx({ env: { ...makeCtx().env, actionHandlers: { otherHandler: () => 1 } } })
    await runAction({ actionType: 'invoke', handler: 'globalCalc', outputVar: 'out' }, cFallback)
    expect(cFallback.event?.data.out).toEqual({ ok: true, value: 'from-global', msg: '' })
    expect(globalFn).toHaveBeenCalledTimes(2)
  })

  it('handler 名称支持模板解析，但仅作查表键（非字符串 handler 或空名直接失败）', async () => {
    registerActionHandler('ns.calc', (input) => ({ doubled: Number(input.v) * 2 }))
    const c = makeCtx({ data: { fnName: 'calc', v: 21 } })
    const r = await runActionWithOutcome({
      actionType: 'invoke',
      handler: 'ns.${fnName}',
      input: { v: '${v}' },
      outputVar: 'res',
    }, c)
    expect(r.outcome).toBe('ok')
    expect(c.event?.data.res).toEqual({ ok: true, value: { doubled: 42 }, msg: '' })

    const cBad = makeCtx({ data: { fnName: 123 } })
    const rBad = await runActionWithOutcome({ actionType: 'invoke', handler: '', outputVar: 'badOut' }, cBad)
    expect(rBad.outcome).toBe('failed')
    expect(cBad.event?.data.badOut).toMatchObject({ ok: false, value: undefined })

    const rNum = await runActionWithOutcome({ actionType: 'invoke', handler: 123, outputVar: 'numOut' }, cBad)
    expect(rNum.outcome).toBe('failed')
  })

  it('普通返回值与 { ok:true } 信封统一写 §11.6 成功结构 { ok:true, value, msg }，不写 outputVar 时不污染事件数据', async () => {
    // 普通对象（ok 非布尔值）不当作标准信封，按普通返回值原样包装
    registerActionHandler('globalCalc', (input) => {
      if (input.mode === 'envelope') return { ok: true, data: { id: 9 }, msg: '已计算' }
      if (input.mode === 'envelopeVal') return { ok: true, value: 'v-val' }
      if (input.mode === 'undef') return undefined
      if (input.mode === 'primitive') return 'hello'
      if (input.mode === 'objOkStr') return { ok: 'not-boolean', value: 1 }
      return 123
    })

    const modes = [
      ['default', { ok: true, value: 123, msg: '' }],
      ['primitive', { ok: true, value: 'hello', msg: '' }],
      ['undef', { ok: true, value: undefined, msg: '' }],
      ['envelope', { ok: true, value: { id: 9 }, msg: '已计算' }],
      ['envelopeVal', { ok: true, value: 'v-val', msg: '' }],
      ['objOkStr', { ok: true, value: { ok: 'not-boolean', value: 1 }, msg: '' }],
    ] as const

    for (const [mode, expected] of modes) {
      const c = makeCtx()
      const r = await runActionWithOutcome({
        actionType: 'invoke',
        handler: 'globalCalc',
        input: { mode },
        outputVar: 'computed',
      }, c)
      expect(r.outcome).toBe('ok')
      expect(c.event?.data.computed).toEqual(expected)
    }

    const cNoOut = makeCtx()
    await runAction({ actionType: 'invoke', handler: 'globalCalc', input: { mode: 'default' } }, cNoOut)
    expect(Object.keys(cNoOut.event?.data || {})).toEqual([])
  })

  it('未注册 handler 记 failed，写失败 outputVar 与 errorInfo，错误消息含 handler 名但绝不泄露 input 原文', async () => {
    const spyConsoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const c = makeCtx()
    const r = await runActionWithOutcome({
      actionType: 'invoke',
      handler: 'missingHandlerName',
      input: { secretToken: 'TOP_SECRET_INPUT_999' },
      outputVar: 'invokeRes',
    }, c)
    expect(r.outcome).toBe('failed')
    expect(r.ok).toBe(false)
    const out = c.event?.data.invokeRes
    expect(out).toMatchObject({ ok: false, value: undefined })
    expect(typeof out.msg).toBe('string')
    expect(out.msg).toContain('missingHandlerName')
    expect(out.errorInfo).toBeDefined()
    expect(JSON.stringify(out) + JSON.stringify(r.errorInfo)).not.toContain('TOP_SECRET_INPUT_999')
    expect(c.event?.stopped).toBe(true)
    expect(spyConsoleError).not.toHaveBeenCalled()
  })

  it('handler 抛异常或返回 { ok:false } 信封时写失败 outputVar（含 errorInfo）并判 failed，不向外抛未捕获异常', async () => {
    registerActionHandler('globalCalc', (input) => {
      if (input.mode === 'throw') {
        const err = new Error('计算内部异常') as Error & { businessCode?: string }
        err.businessCode = 'CALC_FAIL'
        throw err
      }
      return { ok: false, msg: '业务拒绝执行', errorInfo: { businessCode: 'DENIED', data: { left: 0 } } }
    })
    const spyConsoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    const cThrow = makeCtx()
    const rThrow = await runActionWithOutcome({
      actionType: 'invoke',
      handler: 'globalCalc',
      input: { mode: 'throw', passwordInput: 'NEVER_LEAK_PWD' },
      outputVar: 'tOut',
    }, cThrow)
    expect(rThrow.outcome).toBe('failed')
    expect(cThrow.event?.data.tOut).toMatchObject({ ok: false, value: undefined, msg: '计算内部异常' })
    expect(cThrow.event?.data.tOut.errorInfo).toMatchObject({ message: '计算内部异常', businessCode: 'CALC_FAIL' })
    expect(JSON.stringify(cThrow.event?.data.tOut)).not.toContain('NEVER_LEAK_PWD')
    expect(spyConsoleError).not.toHaveBeenCalled()

    const cEnv = makeCtx()
    const rEnv = await runActionWithOutcome({
      actionType: 'invoke',
      handler: 'globalCalc',
      input: { mode: 'fail' },
      outputVar: 'fOut',
    }, cEnv)
    expect(rEnv.outcome).toBe('failed')
    expect(cEnv.event?.data.fOut).toEqual({
      ok: false,
      value: undefined,
      msg: '业务拒绝执行',
      errorInfo: { businessCode: 'DENIED', data: { left: 0 }, message: '业务拒绝执行' },
    })
  })

  it('在 sequence 内失败接入统一收口：errorInfo 供 onError 分支读取、不叠 toast、不置多余 stopped，后续失败步 0 调用', async () => {
    const fetchSpy = vi.fn(async () => ({ status: 0, msg: 'ok', data: {} }))
    registerAction('testInvokeTail', async () => ({ ran: true }))
    registerActionHandler('globalCalc', () => ({ ok: false, msg: '签名校验未通过', errorInfo: { businessCode: 4101 } }))

    const c = makeCtx({
      env: { ...makeCtx().env, fetcher: fetchSpy } as ActionContext['env'],
    })
    const r = await runActionWithOutcome({
      actionType: 'sequence',
      children: [
        { actionType: 'invoke', handler: 'globalCalc', input: { secret: 'INPUT_SECRET_X' }, outputVar: 'signOut' },
        { actionType: 'ajax', api: '/api/must-not-call' },
      ],
      onError: [
        {
          actionType: 'toast',
          expression: 'errorInfo.businessCode === 4101',
          msg: '分支命中',
          outputVar: 'branchHit',
        },
      ],
    }, c)
    expect(r.outcome).toBe('failed')
    expect(fetchSpy).not.toHaveBeenCalled()
    const errorNotifyCalls = ((c.env.notify as any).mock.calls as any[]).filter((call) => call[0] === 'error')
    expect(errorNotifyCalls).toHaveLength(0)
    expect(c.event?.data.branchHit).toBe(true)
    expect(c.event?.data.errorInfo).toMatchObject({ businessCode: 4101, message: '签名校验未通过' })
    expect(c.event?.data.signOut).toMatchObject({ ok: false, value: undefined, msg: '签名校验未通过' })
    expect(c.event?.stopped).toBe(false)
  })

  it('源码静态守护：invoke 动作与注册表实现不含 eval/new Function，不含业务案例专属词', () => {
    const invokeTs = readFileSync(resolve(here, '../src/actions/invoke.ts'), 'utf8')
    const runTs = readFileSync(resolve(here, '../src/actions/run.ts'), 'utf8')
    expect(invokeTs).not.toContain('new Function')
    expect(invokeTs).not.toContain('eval(')
    const invokeStart = runTs.indexOf("registerAction('invoke'")
    const invokeEnd = runTs.indexOf("registerAction('parallel'", invokeStart)
    const invokeBlock = invokeStart >= 0 && invokeEnd > invokeStart ? runTs.slice(invokeStart, invokeEnd) : ''
    expect(invokeBlock.length).toBeGreaterThan(20)
    expect(invokeBlock).not.toContain('new Function')
    expect(invokeBlock).not.toContain('eval(')
    for (const text of [invokeTs, invokeBlock]) {
      for (const word of ['passport', 'simpleLogin', 'ckey', 'firstFlag', 'existOtherToken', 'mfaToken']) {
        expect(text).not.toContain(word)
      }
    }
  })
})
