import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createVamisEvent,
  registerAction,
  runAction,
  runActionWithOutcome,
  unregisterAction,
  type ActionContext,
  type ActionOutcome,
} from '../src/actions/run'
import { makeTranslator } from '../src/locale'

function ctx(partial: Partial<ActionContext> = {}): ActionContext {
  const base: ActionContext = {
    env: {
      fetcher: vi.fn(async () => ({ status: 0, msg: 'ok', data: { id: 7, name: 'Alice' } })),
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
  unregisterAction('testReturnObject')
  unregisterAction('testAsyncOutput')
  unregisterAction('testThrow')
})

describe('unified outputVar support across action nodes', () => {
  it('runAction still returns a plain boolean promise (signature unchanged)', async () => {
    const r1 = await runAction({ actionType: 'toast', msg: 'hi' }, ctx())
    const r2 = await runAction({ actionType: 'toast', expression: 'false' }, ctx())
    expect(typeof r1).toBe('boolean')
    expect(r1).toBe(true)
    expect(r2).toBe(false)
  })

  it('supports outputVar on custom actions returning values, and writes nothing when omitted', async () => {
    registerAction('testReturnObject', async () => ({ answer: 42, label: 'ok' }))
    const c1 = ctx()
    await runAction({ actionType: 'testReturnObject', outputVar: 'customOut' }, c1)
    expect(c1.event?.data.customOut).toEqual({ answer: 42, label: 'ok' })
    expect(c1.event?.data.actionResult).toBeUndefined()

    const c2 = ctx()
    await runAction({ actionType: 'testReturnObject' }, c2)
    expect(c2.event?.data.customOut).toBeUndefined()
    expect(Object.keys(c2.event?.data || {})).toEqual([])
  })

  it('supports outputVar on built-in actions that previously ignored it (e.g. toast)', async () => {
    const c = ctx()
    await runAction({ actionType: 'toast', msg: 'hello', outputVar: 'toastDone' }, c)
    expect('toastDone' in (c.event?.data || {})).toBe(true)

    const c2 = ctx()
    await runAction({ actionType: 'toast', msg: 'hello' }, c2)
    expect(Object.keys(c2.event?.data || {})).toEqual([])
  })

  it('keeps existing ajax/validate/validateFormItem/dialog/drawer/submit default and custom output shapes identical', async () => {
    // ajax: both default responseResult and custom key keep exact shape and top-level spread
    const cAjax = ctx()
    await runAction({ actionType: 'ajax', api: '/api/a', outputVar: 'first' }, cAjax)
    expect(cAjax.event?.data.first).toEqual({
      id: 7,
      name: 'Alice',
      responseData: { id: 7, name: 'Alice' },
      responseStatus: 0,
      responseMsg: 'ok',
    })
    expect(cAjax.event?.data.responseData).toEqual({ id: 7, name: 'Alice' })

    const cAjaxDef = ctx()
    await runAction({ actionType: 'ajax', api: '/api/a' }, cAjaxDef)
    expect(cAjaxDef.event?.data.responseResult).toEqual(cAjax.event?.data.first)

    // validate via mocked form api
    const formLike = {
      validate: vi.fn(() => true),
      validateAsync: vi.fn(async () => true),
      getData: vi.fn(() => ({ x: 1 })),
      getErrors: vi.fn(() => ({})),
      submit: vi.fn(async () => true),
    } as unknown as NonNullable<ActionContext['form']>

    const cVal = ctx({ form: formLike })
    await runAction({ actionType: 'validate', outputVar: 'valOut' }, cVal)
    expect(cVal.event?.data.valOut).toEqual({ error: '', payload: { x: 1 } })

    const cValScoped = ctx({
      scoped: {
        getComponentById: () => ({ schema: { type: 'form' }, validateAsync: async () => false, getData: () => ({ x: 2 }), getErrors: () => ({}) }),
        getComponentByName: () => undefined,
      } as unknown as ActionContext['scoped'],
    })
    await runAction({ actionType: 'validate', componentId: 'f1', outputVar: 'valScopedOut' }, cValScoped)
    expect(cValScoped.event?.data.valScopedOut).toEqual({ error: '依赖的部分字段没有通过验证', errors: {}, payload: { x: 2 } })

    const cValDef = ctx({ form: formLike })
    await runAction({ actionType: 'validate' }, cValDef)
    expect(cValDef.event?.data.validateResult).toEqual({ error: '', payload: { x: 1 } })

    const cSubDef = ctx({ form: formLike })
    await runAction({ actionType: 'submit' }, cSubDef)
    expect(cSubDef.event?.data.submitResult).toEqual({ error: '', payload: { x: 1 } })

    const cItem = ctx({
      scoped: {
        getComponentByName: () => ({
          schema: { type: 'input-text', name: 'user' },
          validateFormItem: async () => ({ error: '', value: 'Bob' }),
        }),
        getComponentById: undefined,
      } as unknown as ActionContext['scoped'],
    })
    await runAction({ actionType: 'validateFormItem', target: 'user', outputVar: 'itemOut' }, cItem)
    expect(cItem.event?.data.itemOut).toEqual({ error: '', value: 'Bob' })

    // dialog / drawer waitForAction 结果不得被通用兜底覆盖
    const overlay = {
      state: { dialog: null, drawer: null },
      openDialog: vi.fn(() => Promise.resolve({ ok: true })),
      openDrawer: vi.fn(() => Promise.resolve(false)),
    } as unknown as ActionContext['overlay']
    const cDlg = ctx({ overlay })
    await runAction({ actionType: 'dialog', dialog: { type: 'dialog' }, waitForAction: true, outputVar: 'dlgOut' }, cDlg)
    expect(cDlg.event?.data.dlgOut).toEqual({ confirmed: true, value: { ok: true } })

    const cDlgDef = ctx({ overlay })
    await runAction({ actionType: 'dialog', dialog: { type: 'dialog' }, waitForAction: true }, cDlgDef)
    expect(cDlgDef.event?.data.dialogResponse).toEqual({ confirmed: true, value: { ok: true } })

    const cDrw = ctx({ overlay })
    await runAction({ actionType: 'drawer', drawer: { type: 'drawer' }, waitForAction: true }, cDrw)
    expect(cDrw.event?.data.drawerResponse).toEqual({ confirmed: false, value: undefined })
  })

  it('isolates concurrent outputVar writes under parallel', async () => {
    registerAction('testAsyncOutput', async (action) => {
      const ms = Number(action.data?.ms || 0)
      const tag = String(action.data?.tag || '')
      await new Promise((r) => setTimeout(r, ms))
      return { tag }
    })
    const c = ctx()
    await runAction({
      actionType: 'parallel',
      children: [
        { actionType: 'testAsyncOutput', outputVar: 'firstOut', data: { ms: 30, tag: 'A' } },
        { actionType: 'testAsyncOutput', outputVar: 'secondOut', data: { ms: 5, tag: 'B' } },
      ],
    }, c)
    expect(c.event?.data.firstOut).toEqual({ tag: 'A' })
    expect(c.event?.data.secondOut).toEqual({ tag: 'B' })
  })
})

describe('per-invocation internal ActionOutcome mechanism', () => {
  it('distinguishes expression/visibility skip from failure while runAction keeps boolean contract', async () => {
    const cExpr = ctx({ data: { score: 3 } })
    const rExpr = await runActionWithOutcome({ actionType: 'toast', expression: 'this.score > 10' }, cExpr)
    expect(rExpr.ok).toBe(false)
    expect(rExpr.outcome).toBe('skipped')

    const cVis = ctx()
    const rVis = await runActionWithOutcome({ actionType: 'toast', visible: false }, cVis)
    expect(rVis.ok).toBe(false)
    expect(rVis.outcome).toBe('skipped')

    const cBool = ctx({ data: { score: 3 } })
    const boolRet = await runAction({ actionType: 'toast', expression: 'this.score > 10' }, cBool)
    expect(boolRet).toBe(false)
  })

  it('marks handler throw as failed for both ignoreError true and false without changing stopped semantics', async () => {
    registerAction('testThrow', async () => {
      throw new Error('boom')
    })
    const spyErr = vi.spyOn(console, 'error').mockImplementation(() => {})

    const cIgnore = ctx()
    const rIgnore = await runActionWithOutcome({ actionType: 'testThrow', ignoreError: true }, cIgnore)
    expect(rIgnore).toMatchObject({ ok: false, outcome: 'failed' })
    expect(cIgnore.event?.stopped).toBe(false)

    const cStop = ctx()
    const rStop = await runActionWithOutcome({ actionType: 'testThrow', ignoreError: false }, cStop)
    expect(rStop).toMatchObject({ ok: false, outcome: 'failed' })
    expect(cStop.event?.stopped).toBe(true)

    spyErr.mockRestore()
  })

  it('classifies required precondition failure as failed and user confirm cancellation as non-failed cancel', async () => {
    const cReq = ctx({ form: { validate: () => false } as unknown as ActionContext['form'] })
    const rReq = await runActionWithOutcome({ actionType: 'toast', required: ['password'] }, cReq)
    expect(rReq.ok).toBe(false)
    expect(rReq.outcome).toBe('failed')

    const cCancel = ctx({
      env: { ...ctx().env, confirm: vi.fn(async () => false) } as ActionContext['env'],
    })
    const rCancel = await runActionWithOutcome({ actionType: 'toast', confirmText: 'Sure?' }, cCancel)
    expect(rCancel.ok).toBe(false)
    expect(rCancel.outcome).not.toBe('failed')
    expect(rCancel.cancelled).toBe(true)
  })

  it('returns ok outcome on normal execution and isolates concurrent runActionWithOutcome calls', async () => {
    registerAction('testThrow', async () => {
      throw new Error('async-boom')
    })
    const cOk = ctx()
    const rOk = await runActionWithOutcome({ actionType: 'toast' }, cOk)
    expect(rOk).toEqual({ ok: true, outcome: 'ok' })

    const outcomes: ActionOutcome[] = []
    const results = await Promise.all([
      runActionWithOutcome({ actionType: 'toast', expression: 'false' }, ctx()),
      runActionWithOutcome({ actionType: 'testThrow', ignoreError: true }, ctx()),
      runActionWithOutcome({ actionType: 'toast' }, ctx()),
      runActionWithOutcome({ actionType: 'toast', visible: false }, ctx()),
    ])
    for (const r of results) outcomes.push(r.outcome)
    expect(outcomes).toEqual(['skipped', 'failed', 'ok', 'skipped'])
  })
})
