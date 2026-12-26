import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createVamisEvent,
  registerAction,
  runAction,
  runActionWithOutcome,
  runActions,
  unregisterAction,
  type ActionContext,
} from '../src/actions/run'
import { makeTranslator } from '../src/locale'
import type { PlainObject } from '../src/types'

function makeCtx(partial: Partial<ActionContext> = {}, fetcherImpl?: (...args: any[]) => Promise<unknown>): ActionContext {
  const fetcher = vi.fn(fetcherImpl || (async (api: { url: string }) => ({ status: 0, msg: 'ok', data: { url: api.url } })))
  const notify = vi.fn()
  const base: ActionContext = {
    env: {
      fetcher,
      notify,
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

function deferred<T = unknown>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const errorNotifies = (c: ActionContext) =>
  (c.env.notify as unknown as ReturnType<typeof vi.fn>).mock.calls.filter((call) => call[0] === 'error')

afterEach(() => {
  unregisterAction('testSeqDelay')
  unregisterAction('testSeqRecord')
  unregisterAction('testSeqThrow')
  unregisterAction('testSeqGate')
  vi.restoreAllMocks()
})

describe('actionType: sequence 串行容器基础契约', () => {
  it('空 children / actions 别名为成功空操作，children 优先于 actions，支持 expression 与 outputVar', async () => {
    const cEmpty = makeCtx()
    const rEmpty = await runActionWithOutcome({ actionType: 'sequence', children: [] }, cEmpty)
    expect(rEmpty).toEqual({ ok: true, outcome: 'ok' })
    expect(Object.keys(cEmpty.event?.data || {})).toEqual([])

    const cOut = makeCtx()
    await runAction({ actionType: 'sequence', children: [], outputVar: 'seqOut' }, cOut)
    expect(cOut.event?.data.seqOut).toEqual({ ok: true, outcome: 'ok' })

    const order: string[] = []
    registerAction('testSeqRecord', async (action) => {
      order.push(String(action.data?.tag || action.args?.tag || ''))
      return { tag: action.data?.tag || action.args?.tag }
    })
    const cAlias = makeCtx({ data: { runSecond: true } })
    await runAction({
      actionType: 'sequence',
      children: [
        { actionType: 'testSeqRecord', args: { tag: 'child-1' } },
        { actionType: 'testSeqRecord', args: { tag: 'skipped-child' }, expression: '1 > 2' },
        { actionType: 'testSeqRecord', args: { tag: 'child-3' }, expression: 'runSecond === true' },
      ],
      actions: [{ actionType: 'testSeqRecord', args: { tag: 'from-actions-alias' } }],
    }, cAlias)
    expect(order).toEqual(['child-1', 'child-3'])
    order.length = 0

    await runAction({
      actionType: 'sequence',
      actions: [{ actionType: 'testSeqRecord', args: { tag: 'alias-only' } }],
    }, cAlias)
    expect(order).toEqual(['alias-only'])
  })

  it('按顺序 await 每个子动作（前一个异步完成前不启动下一个），ok/skipped 均继续', async () => {
    const events: string[] = []
    registerAction('testSeqDelay', async (action) => {
      const tag = String(action.data?.tag)
      events.push(`start:${tag}`)
      await new Promise((r) => setTimeout(r, Number(action.data?.ms || 5)))
      events.push(`end:${tag}`)
    })
    const c = makeCtx()
    const r = await runActionWithOutcome({
      actionType: 'sequence',
      children: [
        { actionType: 'testSeqDelay', data: { tag: 'A', ms: 20 } },
        { actionType: 'toast', msg: 'skip-me', expression: 'false' },
        { actionType: 'testSeqDelay', data: { tag: 'B', ms: 5 } },
      ],
    }, c)
    expect(events).toEqual(['start:A', 'end:A', 'start:B', 'end:B'])
    expect(r).toEqual({ ok: true, outcome: 'ok' })
  })

  it('不支持的非对象子节点安全忽略，outputVar 写入序列结果摘要', async () => {
    const c = makeCtx()
    await runAction({
      actionType: 'sequence',
      children: [null, 'bad', 123],
      outputVar: 'summary',
    }, c)
    expect(c.event?.data.summary).toEqual({ ok: true, outcome: 'ok' })
  })
})

describe('sequence 失败短路、静默 ajax 识别、单次通知与 errorInfo', () => {
  it('非静默 ajax 失败默认立即短路后续 API，只通知一次、不打印 console.error，并写标准 errorInfo', async () => {
    const spyConsoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const urls: string[] = []
    const c = makeCtx({}, async (api) => {
      urls.push(String(api.url))
      if (api.url === '/api/step2') {
        return {
          status: 409,
          msg: '状态冲突',
          data: { remaining: 2, httpStatus: 409, businessCode: 409, errorCategory: 'business_error' },
        }
      }
      return { status: 0, msg: 'ok', data: { okStep: true } }
    })

    const outerTail = vi.fn()
    registerAction('testSeqGate', outerTail)
    await runActions([
      {
        actionType: 'sequence',
        children: [
          { actionType: 'ajax', api: { url: '/api/step1', method: 'post', data: { secretField: 'SHOULD_NOT_LEAK' } } },
          { actionType: 'ajax', api: { url: '/api/step2', method: 'post', data: { secretField: 'SHOULD_NOT_LEAK' } } },
          { actionType: 'ajax', api: '/api/step3' },
        ],
      },
      { actionType: 'testSeqGate' },
    ], c)

    expect(urls).toEqual(['/api/step1', '/api/step2'])
    expect(errorNotifies(c)).toHaveLength(1)
    expect(errorNotifies(c)[0]).toEqual(['error', '状态冲突'])
    expect(spyConsoleError).not.toHaveBeenCalled()
    expect(outerTail).not.toHaveBeenCalled()
    expect(c.event?.stopped).toBe(true)
    expect(c.event?.data.errorInfo).toEqual({
      message: '状态冲突',
      status: 409,
      httpStatus: 409,
      businessCode: 409,
      errorCategory: 'business_error',
      data: { remaining: 2, httpStatus: 409, businessCode: 409, errorCategory: 'business_error' },
    })
    expect(JSON.stringify(c.event?.data.errorInfo)).not.toContain('SHOULD_NOT_LEAK')
  })

  it('非 sequence 场景下 ajax silent 失败保持历史行为（返回 true、不通知、不停后续、不写 errorInfo）', async () => {
    const c = makeCtx({ event: createVamisEvent('click', {}) }, async (api) =>
      api.url === '/api/fail' ? { status: 500, msg: '静默失败', data: {} } : { status: 0, msg: 'ok', data: {} },
    )
    await runActions([
      { actionType: 'ajax', api: '/api/fail', options: { silent: true } },
      { actionType: 'ajax', api: '/api/next' },
    ], c)
    expect(errorNotifies(c)).toHaveLength(0)
    expect(c.event?.stopped).toBe(false)
    expect(c.event?.data.errorInfo).toBeUndefined()
    expect(c.env.fetcher).toHaveBeenCalledTimes(2)
  })

  it('sequence 内 ajax silent（options.silent 或 api.silent）失败被判为 failed 并短路，可用 notifyOnError:false 完全静默', async () => {
    const spyConsoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const silentApi of [
      { api: '/api/fail', options: { silent: true } },
      { api: { url: '/api/fail', silent: true } },
    ]) {
      const urls: string[] = []
      const c = makeCtx({}, async (api) => {
        urls.push(String(api.url))
        if (api.url === '/api/fail') return { status: 4001, msg: '静默业务失败', data: { reasonCode: 'NEED_MORE' } }
        return { status: 0, msg: 'ok', data: {} }
      })
      const r = await runActionWithOutcome({
        actionType: 'sequence',
        children: [
          { actionType: 'ajax', ...silentApi },
          { actionType: 'ajax', api: '/api/after-fail' },
        ],
      }, c)
      expect(r.outcome).toBe('failed')
      expect(r.ok).toBe(false)
      expect(urls).toEqual(['/api/fail'])
      // 序列默认 notifyOnError:true：统一通知一次而非零通知或多通知
      expect(errorNotifies(c)).toHaveLength(1)
      expect(c.event?.data.errorInfo).toMatchObject({ message: '静默业务失败', status: 4001 })
      expect(spyConsoleError).not.toHaveBeenCalled()

      const cSilent = makeCtx({}, async (api) => {
        if (api.url === '/api/fail') return { status: 4001, msg: '静默业务失败', data: { reasonCode: 'NEED_MORE' } }
        return { status: 0, msg: 'ok', data: {} }
      })
      await runAction({
        actionType: 'sequence',
        notifyOnError: false,
        children: [
          { actionType: 'ajax', ...silentApi },
          { actionType: 'ajax', api: '/api/after-fail' },
        ],
      }, cSilent)
      expect(errorNotifies(cSilent)).toHaveLength(0)
      expect(cSilent.env.fetcher).toHaveBeenCalledTimes(1)
      expect(cSilent.event?.data.errorInfo).toMatchObject({ message: '静默业务失败', status: 4001 })
      expect(spyConsoleError).not.toHaveBeenCalled()
    }
  })

  it('序列级 errorInfo 支持字符串 businessCode 与网络/传输异常，errorInfo.data 为响应副本而非引用', async () => {
    const cBiz = makeCtx({}, async () => ({
      status: 6004,
      msg: '凭证校验未通过',
      data: { businessCode: 'CODE_X9', httpStatus: 200, errorCategory: 'business_error', attemptsLeft: 1 },
    }))
    await runAction({
      actionType: 'sequence',
      notifyOnError: false,
      children: [{ actionType: 'ajax', api: '/api/check' }],
    }, cBiz)
    const info = cBiz.event?.data.errorInfo
    expect(info).toMatchObject({
      message: '凭证校验未通过',
      status: 6004,
      businessCode: 'CODE_X9',
      httpStatus: 200,
      errorCategory: 'business_error',
    })
    expect(info.data).not.toBe(cBiz.event?.data.responseResult)

    const cNet = makeCtx({}, async () => {
      throw new Error('network unreachable')
    })
    const spyConsoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const rNet = await runActionWithOutcome({
      actionType: 'sequence',
      children: [{ actionType: 'ajax', api: '/api/net' }],
    }, cNet)
    expect(rNet.outcome).toBe('failed')
    expect(cNet.event?.data.errorInfo).toMatchObject({ message: 'network unreachable' })
    expect(errorNotifies(cNet)).toHaveLength(1)
    expect(spyConsoleError).not.toHaveBeenCalled()

    // 非 sequence 网络异常历史行为不变：console.error 与 event.stopped 保留
    const cNetLegacy = makeCtx({}, async () => {
      throw new Error('network legacy')
    })
    await runAction({ actionType: 'ajax', api: '/api/net' }, cNetLegacy)
    expect(cNetLegacy.event?.stopped).toBe(true)
    expect(spyConsoleError).toHaveBeenCalledTimes(1)
  })

  it('stopOnError:false 时记录失败并继续后续节点，后续节点可用 errorInfo 与失败节点 outputVar 分支', async () => {
    const calls: string[] = []
    const c = makeCtx({ data: {} }, async (api) => {
      calls.push(String(api.url))
      if (api.url === '/api/first') {
        return { status: 4002, msg: '需要补充参数', data: { reasonCode: 'MISSING_FIELD' } }
      }
      return { status: 0, msg: 'ok', data: { done: true } }
    })
    const r = await runActionWithOutcome({
      actionType: 'sequence',
      stopOnError: false,
      notifyOnError: false,
      children: [
        { actionType: 'ajax', api: '/api/first', outputVar: 'firstOut' },
        {
          actionType: 'ajax',
          expression: 'errorInfo.businessCode === 4002',
          api: { url: '/api/recover', method: 'post', data: { reason: '${errorInfo.data.reasonCode}', fromFirst: '${firstOut.responseStatus}' } },
        },
        { actionType: 'ajax', api: '/api/last' },
      ],
    }, c)
    expect(calls).toEqual(['/api/first', '/api/recover', '/api/last'])
    expect(errorNotifies(c)).toHaveLength(0)
    const fetchMock = c.env.fetcher as unknown as ReturnType<typeof vi.fn>
    const recoverCall = fetchMock.mock.calls.find((call) => call[0].url === '/api/recover')
    expect(recoverCall?.[1]).toMatchObject({ reason: 'MISSING_FIELD', fromFirst: 4002 })
    expect(r.outcome).toBe('failed')
    expect(c.event?.data.errorInfo).toMatchObject({ businessCode: 4002, message: '需要补充参数' })
  })

  it('声明 onError 时执行 onError 子链替代默认错误提示，errorInfo 在 onError 内可读且 stop 可中止 onError', async () => {
    const onErrorTags: string[] = []
    registerAction('testSeqRecord', async (action) => {
      onErrorTags.push(String(action.data?.tag || action.args?.tag || ''))
    })
    const c = makeCtx({}, async () => ({ status: 403, msg: '禁止访问', data: { httpStatus: 403, businessCode: 403 } }))
    const r = await runActionWithOutcome({
      actionType: 'sequence',
      children: [{ actionType: 'ajax', api: '/api/denied' }],
      onError: [
        { actionType: 'testSeqRecord', args: { tag: 'err-1' } },
        {
          actionType: 'testSeqRecord',
          expression: 'errorInfo.businessCode === 403',
          args: { tag: 'err-branch-403' },
        },
        { actionType: 'stop' },
        { actionType: 'testSeqRecord', args: { tag: 'err-after-stop' } },
      ],
    }, c)
    expect(r.outcome).toBe('failed')
    expect(onErrorTags).toEqual(['err-1', 'err-branch-403'])
    expect(errorNotifies(c)).toHaveLength(0)
    // onError 显式 stop 传播 event.stopped
    expect(c.event?.stopped).toBe(true)
  })

  it('子节点 ignoreError:true 的失败不中断序列、不额外弹错误提示、不打印 console.error', async () => {
    const spyConsoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    registerAction('testSeqThrow', async () => {
      throw new Error('ignored-boom')
    })
    const c = makeCtx({}, async (api) =>
      api.url === '/api/ignored-ajax'
        ? { status: 500, msg: 'ignored-ajax', data: {} }
        : { status: 0, msg: 'ok', data: {} },
    )
    const r = await runActionWithOutcome({
      actionType: 'sequence',
      children: [
        { actionType: 'testSeqThrow', ignoreError: true },
        { actionType: 'ajax', api: '/api/ignored-ajax', ignoreError: true },
        { actionType: 'ajax', api: '/api/ok-tail' },
      ],
    }, c)
    expect(r.outcome).toBe('ok')
    expect(c.env.fetcher).toHaveBeenCalledTimes(2)
    expect(errorNotifies(c)).toHaveLength(0)
    expect(spyConsoleError).not.toHaveBeenCalled()
  })

  it('子动作确认取消（cancelled）或显式 stop 终止序列但不误报为业务失败，required/validate 失败在序列内只通知一次', async () => {
    const urls: string[] = []
    const fetcher = async (api: { url: string }) => {
      urls.push(api.url)
      return { status: 0, msg: 'ok', data: {} }
    }
    const cCancel = makeCtx({
      env: {
        ...makeCtx().env,
        fetcher: vi.fn(fetcher),
        confirm: vi.fn(async () => false),
      } as ActionContext['env'],
    }, fetcher)
    const rCancel = await runActionWithOutcome({
      actionType: 'sequence',
      children: [
        { actionType: 'toast', msg: '确认后执行', confirmText: '要继续吗？' },
        { actionType: 'ajax', api: '/api/should-not-run' },
      ],
    }, cCancel)
    expect(rCancel.cancelled).toBe(true)
    expect(rCancel.outcome).toBe('skipped')
    expect(urls).toEqual([])
    expect(errorNotifies(cCancel)).toHaveLength(0)

    const cStop = makeCtx({}, fetcher)
    const rStop = await runActionWithOutcome({
      actionType: 'sequence',
      children: [
        { actionType: 'stop' },
        { actionType: 'ajax', api: '/api/should-not-run' },
      ],
    }, cStop)
    expect(rStop.outcome).not.toBe('failed')
    expect(urls).toEqual([])
    expect(errorNotifies(cStop)).toHaveLength(0)

    const cReq = makeCtx({ form: { validate: () => false } as unknown as ActionContext['form'] }, fetcher)
    const rReq = await runActionWithOutcome({
      actionType: 'sequence',
      children: [
        { actionType: 'toast', msg: 'pre', required: ['fieldA'] },
        { actionType: 'ajax', api: '/api/should-not-run' },
      ],
    }, cReq)
    expect(rReq.outcome).toBe('failed')
    expect(errorNotifies(cReq)).toHaveLength(1)
    expect(urls).toEqual([])

    const cVal = makeCtx({
      form: {
        validateAsync: async () => false,
        getData: () => ({ a: 1 }),
        getErrors: () => ({ a: ['必填'] }),
      } as unknown as ActionContext['form'],
    }, fetcher)
    const rVal = await runActionWithOutcome({
      actionType: 'sequence',
      children: [
        { actionType: 'validate' },
        { actionType: 'ajax', api: '/api/should-not-run' },
      ],
    }, cVal)
    expect(rVal.outcome).toBe('failed')
    expect(errorNotifies(cVal)).toHaveLength(1)
    expect(urls).toEqual([])
  })

  it('嵌套 sequence 失败只产生一次默认错误通知，errorInfo 透传到外层事件数据', async () => {
    const spyConsoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const urls: string[] = []
    const c = makeCtx({}, async (api) => {
      urls.push(String(api.url))
      if (api.url === '/api/inner-bad') return { status: 422, msg: '内层校验失败', data: { field: 'x' } }
      return { status: 0, msg: 'ok', data: {} }
    })
    const r = await runActionWithOutcome({
      actionType: 'sequence',
      children: [
        {
          actionType: 'sequence',
          children: [
            { actionType: 'ajax', api: '/api/inner-ok' },
            { actionType: 'ajax', api: '/api/inner-bad' },
            { actionType: 'ajax', api: '/api/inner-unreached' },
          ],
        },
        { actionType: 'ajax', api: '/api/outer-unreached' },
      ],
    }, c)
    expect(r.outcome).toBe('failed')
    expect(urls).toEqual(['/api/inner-ok', '/api/inner-bad'])
    expect(errorNotifies(c)).toHaveLength(1)
    expect(errorNotifies(c)[0]).toEqual(['error', '内层校验失败'])
    expect(spyConsoleError).not.toHaveBeenCalled()
    expect(c.event?.data.errorInfo).toMatchObject({ message: '内层校验失败', status: 422 })
  })
})

describe('switch + sequence 与 sequence 内嵌 parallel 组合（switch 0 修改）', () => {
  it('switch 包 sequence：未命中 expression 的分支跳过不误 break，只执行首个命中分支的多步链', async () => {
    const steps: string[] = []
    registerAction('testSeqRecord', async (action) => {
      steps.push(String(action.args?.tag || ''))
    })
    const c = makeCtx({}, async (api) => {
      if (api.url === '/api/pre') return { status: 0, msg: 'ok', data: { enable: true } }
      return { status: 0, msg: 'ok', data: {} }
    })
    await runAction({
      actionType: 'sequence',
      children: [
        { actionType: 'ajax', api: '/api/pre', outputVar: 'pre' },
        {
          actionType: 'switch',
          children: [
            {
              actionType: 'sequence',
              expression: 'pre.enable === "string-mode"',
              children: [{ actionType: 'testSeqRecord', args: { tag: 'wrong-1' } }],
            },
            {
              actionType: 'sequence',
              expression: 'pre.enable === false',
              children: [{ actionType: 'testSeqRecord', args: { tag: 'wrong-2' } }],
            },
            {
              actionType: 'sequence',
              expression: 'pre.enable === true',
              children: [
                { actionType: 'testSeqRecord', args: { tag: 'hit-2-a' } },
                { actionType: 'ajax', api: '/api/hit2-step' },
                { actionType: 'testSeqRecord', args: { tag: 'hit-2-b' } },
              ],
            },
            {
              actionType: 'sequence',
              expression: 'pre.enable !== true',
              children: [{ actionType: 'testSeqRecord', args: { tag: 'wrong-4' } }],
            },
          ],
        },
      ],
    }, c)
    expect(steps).toEqual(['hit-2-a', 'hit-2-b'])
    const fetchMock = c.env.fetcher as unknown as ReturnType<typeof vi.fn>
    const urls = fetchMock.mock.calls.map((call) => call[0].url)
    expect(urls).toEqual(['/api/pre', '/api/hit2-step'])
  })

  it('switch 中首个命中分支的 sequence 内部失败时短路该分支且不落入后续分支', async () => {
    const steps: string[] = []
    registerAction('testSeqRecord', async (action) => {
      steps.push(String(action.args?.tag || ''))
    })
    const c = makeCtx({}, async (api) => {
      if (api.url === '/api/bad') return { status: 500, msg: '分支失败', data: {} }
      return { status: 0, msg: 'ok', data: {} }
    })
    await runAction({
      actionType: 'switch',
      children: [
        {
          actionType: 'sequence',
          expression: 'kind === "A"',
          children: [
            { actionType: 'ajax', api: '/api/bad' },
            { actionType: 'testSeqRecord', args: { tag: 'after-fail-in-branch1' } },
          ],
        },
        {
          actionType: 'sequence',
          expression: 'kind === "A" || true',
          children: [{ actionType: 'testSeqRecord', args: { tag: 'branch2-should-not-run' } }],
        },
      ],
    }, { ...c, data: { kind: 'A' } })
    expect(steps).toEqual([])
    expect(errorNotifies(c)).toHaveLength(1)
  })

  it('sequence 内嵌 parallel：并发组所有子任务完成后才继续后续串行步骤', async () => {
    const order: string[] = []
    const d1 = deferred()
    const d2 = deferred()
    const started: string[] = []
    registerAction('testSeqGate', async (action) => {
      const tag = String(action.data?.tag || action.args?.tag || '')
      started.push(tag)
      order.push(`start:${tag}`)
      await (tag === 'p1' ? d1.promise : d2.promise)
      order.push(`end:${tag}`)
    })
    registerAction('testSeqRecord', async (action) => {
      order.push(String(action.data?.tag || action.args?.tag || ''))
    })

    const running = runActionWithOutcome({
      actionType: 'sequence',
      children: [
        { actionType: 'testSeqRecord', args: { tag: 'before-parallel' } },
        {
          actionType: 'parallel',
          children: [
            { actionType: 'testSeqGate', args: { tag: 'p1' } },
            { actionType: 'testSeqGate', args: { tag: 'p2' } },
          ],
        },
        { actionType: 'testSeqRecord', args: { tag: 'after-parallel' } },
      ],
    }, makeCtx())

    await new Promise((r) => setTimeout(r, 20))
    expect(started.sort()).toEqual(['p1', 'p2'])
    expect(order).not.toContain('after-parallel')

    d2.resolve('b')
    await new Promise((r) => setTimeout(r, 5))
    expect(order).not.toContain('after-parallel')

    d1.resolve('a')
    const res = await running
    expect(res.outcome).toBe('ok')
    expect(order.indexOf('after-parallel')).toBeGreaterThan(order.indexOf('end:p1'))
    expect(order.indexOf('after-parallel')).toBeGreaterThan(order.indexOf('end:p2'))
  })

  it('外层 sequence → switch → 分支 sequence 失败时，外层 switch 之后的后续步骤也被短路且不重复弹提示', async () => {
    const c = makeCtx({}, async (api) => {
      if (api.url === '/api/branch-bad') return { status: 500, msg: '分支内接口失败', data: {} }
      return { status: 0, msg: 'ok', data: {} }
    })
    const afterSwitch = vi.fn()
    registerAction('testSeqRecord', async () => {
      afterSwitch()
    })
    const r = await runActionWithOutcome({
      actionType: 'sequence',
      children: [
        {
          actionType: 'switch',
          children: [
            {
              actionType: 'sequence',
              expression: 'go === true',
              children: [{ actionType: 'ajax', api: '/api/branch-bad' }],
            },
          ],
        },
        { actionType: 'testSeqRecord' },
      ],
    }, { ...c, data: { go: true } })
    expect(r.outcome).toBe('failed')
    expect(afterSwitch).not.toHaveBeenCalled()
    expect(errorNotifies(c)).toHaveLength(1)
    expect(c.event?.stopped).toBe(true)
  })

  it('sequence 内嵌 parallel 中子任务非静默失败保持 parallel 既有语义（自身提示一次并置 stopped，外层不叠加 toast）', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const c = makeCtx({}, async (api) => {
      if (api.url === '/api/p-bad') return { status: 500, msg: '并行子任务失败', data: {} }
      return { status: 0, msg: 'ok', data: {} }
    })
    const afterParallel = vi.fn()
    registerAction('testSeqRecord', async () => {
      afterParallel()
    })
    const r = await runActionWithOutcome({
      actionType: 'sequence',
      children: [
        {
          actionType: 'parallel',
          children: [
            { actionType: 'ajax', api: '/api/p-bad' },
            { actionType: 'ajax', api: '/api/p-ok' },
          ],
        },
        { actionType: 'testSeqRecord' },
      ],
    }, c)
    expect(errorNotifies(c)).toHaveLength(1)
    expect(c.event?.stopped).toBe(true)
    expect(afterParallel).not.toHaveBeenCalled()
    expect(r.outcome).not.toBe('failed')
  })
})
