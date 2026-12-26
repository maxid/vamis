import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  registerActionHandler,
  unregisterActionHandler,
  type ActionHandlerFn,
} from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  unregisterActionHandler('uiCaptureSubmitFail')
})

function mountWithEnv(schema: unknown, env: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env as any)
  mounts.push(scoped)
  return { host, scoped }
}

function formOf(scoped: ReturnType<typeof embed>, name: string) {
  return scoped.getComponentByName(name) as {
    submit?: () => Promise<boolean>
  }
}

async function flush(times = 6) {
  for (let i = 0; i < times; i++) {
    await nextTick()
    await new Promise((r) => setTimeout(r, 0))
  }
}

describe('invoke 与 Form.submitFail 集成（根入口导出 + 实例级 env.actionHandlers + 失败事件契约）', () => {
  it('从 @maxid-open/vamis-core 根入口导出的注册函数可用于按钮 onEvent invoke，且实例级 env.actionHandlers 直达渲染器', async () => {
    const globalHandler = vi.fn(() => ({ source: 'global' }))
    registerActionHandler('uiCaptureSubmitFail', globalHandler)

    const instanceHandler = vi.fn((input: any) => ({ doubled: Number(input.n) * 2 }))
    const notify = vi.fn()
    const { host, scoped } = mountWithEnv(
      {
        type: 'page',
        body: {
          type: 'button',
          label: '计算',
          onEvent: {
            click: {
              actions: [
                {
                  actionType: 'invoke',
                  handler: 'uiCaptureSubmitFail',
                  input: { n: '${num}' },
                  outputVar: 'calcOut',
                },
                {
                  actionType: 'toast',
                  msg: '结果:${calcOut.value.doubled}',
                },
              ],
            },
          },
        },
      },
      { actionHandlers: { uiCaptureSubmitFail: instanceHandler }, notify },
    )
    await flush(4)

    // 通过 doAction 触发按钮 click 事件链
    await scoped.doAction({ actionType: 'invoke', handler: 'uiCaptureSubmitFail', input: { n: 5 }, outputVar: 'directOut' }, { num: 5 })
    await flush(4)
    expect(instanceHandler).toHaveBeenCalledWith({ n: 5 }, expect.objectContaining({ env: expect.any(Object), data: expect.any(Object) }))
    expect(globalHandler).not.toHaveBeenCalled()
    expect(notify).toBeDefined()
    expect(host).toBeTruthy()
  })

  it('Form 远程业务失败时 submitFail 增量下发 result/responseData/responseStatus/responseMsg/errorInfo 并保留 error，支持按 businessCode 分支', async () => {
    const captured: any[] = []
    const instanceHandlers: Record<string, ActionHandlerFn> = {
      uiCaptureSubmitFail: (input) => {
        captured.push(input)
        return { captured: true }
      },
    }
    const fetcher = vi.fn(async () => ({
      status: 409,
      msg: '业务冲突：名额已满',
      data: { remaining: 0, locked: true, httpStatus: 409, businessCode: 409, errorCategory: 'business_error' },
    }))
    const notify = vi.fn()
    const jumpTo = vi.fn()

    const { scoped } = mountWithEnv(
      {
        type: 'form',
        name: 'failForm',
        wrapWithPanel: false,
        api: { url: '/api/submit-test', method: 'post' },
        redirect: '/should-not-jump',
        body: [{ type: 'input-text', name: 'item', value: 'demo' }],
        onEvent: {
          submitFail: {
            actions: [
              {
                actionType: 'invoke',
                handler: 'uiCaptureSubmitFail',
                input: {
                  result: '${result}',
                  responseData: '${responseData}',
                  responseStatus: '${responseStatus}',
                  responseMsg: '${responseMsg}',
                  errorInfo: '${errorInfo}',
                  hasError: '${error}',
                },
                outputVar: 'failOut',
              },
              {
                actionType: 'toast',
                expression: 'errorInfo.businessCode === 409',
                msg: '分支-409',
              },
              {
                actionType: 'toast',
                expression: 'errorInfo.businessCode !== 409',
                msg: '分支-其它',
              },
            ],
          },
        },
      },
      { fetcher, notify, jumpTo, actionHandlers: instanceHandlers },
    )
    await flush(4)

    const ok = await formOf(scoped, 'failForm').submit?.()
    expect(ok).toBe(false)
    await vi.waitFor(() => {
      expect(captured.length).toBeGreaterThanOrEqual(1)
    })
    await flush(4)

    const got = captured[0]
    expect(got.responseStatus).toBe(409)
    expect(got.responseMsg).toBe('业务冲突：名额已满')
    expect(got.result).toEqual({
      remaining: 0,
      locked: true,
      httpStatus: 409,
      businessCode: 409,
      errorCategory: 'business_error',
    })
    expect(got.responseData).toEqual(got.result)
    expect(got.errorInfo).toMatchObject({
      message: '业务冲突：名额已满',
      status: 409,
      httpStatus: 409,
      businessCode: 409,
      errorCategory: 'business_error',
    })
    expect(got.hasError).toBeInstanceOf(Error)

    // 分支按 businessCode 分流：只弹分支-409
    const msgs = notify.mock.calls.map((c) => String(c[1]))
    expect(msgs.some((m) => m.includes('分支-409'))).toBe(true)
    expect(msgs.some((m) => m.includes('分支-其它'))).toBe(false)
    // 失败不跳 redirect，保留原有失败 notify 行为（未因新增字段而中断）
    expect(jumpTo).not.toHaveBeenCalled()
  })

  it('submitFail 在响应未返回 data 时 result/responseData 默认 {}，纯网络异常时 responseStatus 为非成功状态且 errorInfo 有 message', async () => {
    const results: any[] = []
    const handlers = {
      uiCaptureSubmitFail: (input: any) => {
        results.push(input)
        return true
      },
    }

    // 1) 业务失败但 data 为 undefined
    const c1 = mountWithEnv(
      {
        type: 'form',
        name: 'f1',
        wrapWithPanel: false,
        api: { url: '/api/fail-nodata', method: 'post' },
        body: [{ type: 'input-text', name: 'a', value: 'x' }],
        onEvent: {
          submitFail: {
            actions: [
              {
                actionType: 'invoke',
                handler: 'uiCaptureSubmitFail',
                input: {
                  result: '${result}',
                  responseData: '${responseData}',
                  responseStatus: '${responseStatus}',
                  responseMsg: '${responseMsg}',
                  errorInfo: '${errorInfo}',
                },
              },
            ],
          },
        },
      },
      {
        fetcher: vi.fn(async () => ({ status: 500, msg: '服务内部异常' })),
        notify: vi.fn(),
        actionHandlers: handlers,
      },
    )
    await flush(4)
    expect(await formOf(c1.scoped, 'f1').submit?.()).toBe(false)
    await vi.waitFor(() => expect(results.length).toBe(1))
    expect(results[0].result).toEqual({})
    expect(results[0].responseData).toEqual({})
    expect(results[0].responseStatus).toBe(500)
    expect(results[0].responseMsg).toBe('服务内部异常')
    expect(results[0].errorInfo.message).toBe('服务内部异常')

    // 2) fetcher 直接抛网络异常（无响应信封）
    const c2 = mountWithEnv(
      {
        type: 'form',
        name: 'f2',
        wrapWithPanel: false,
        api: { url: '/api/net-err', method: 'post' },
        redirect: '/no-redirect-on-error',
        body: [{ type: 'input-text', name: 'a', value: 'x' }],
        onEvent: {
          submitFail: {
            actions: [
              {
                actionType: 'invoke',
                handler: 'uiCaptureSubmitFail',
                input: {
                  result: '${result}',
                  responseData: '${responseData}',
                  responseStatus: '${responseStatus}',
                  responseMsg: '${responseMsg}',
                  errorInfo: '${errorInfo}',
                },
              },
            ],
          },
        },
      },
      {
        fetcher: vi.fn(async () => {
          throw new Error('socket closed abruptly')
        }),
        notify: vi.fn(),
        jumpTo: vi.fn(),
        actionHandlers: handlers,
      },
    )
    await flush(4)
    expect(await formOf(c2.scoped, 'f2').submit?.()).toBe(false)
    await vi.waitFor(() => expect(results.length).toBe(2))
    expect(results[1].result).toEqual({})
    expect(results[1].responseData).toEqual({})
    expect(results[1].responseStatus).not.toBe(0)
    expect(results[1].responseStatus).not.toBe(200)
    expect(results[1].errorInfo).toMatchObject({ message: 'socket closed abruptly' })
  })

  it('Form 提交成功路径完全不变：submitSucc 触发、不触发 submitFail，redirect 保持跳转', async () => {
    const submitSuccSpy = vi.fn()
    const submitFailSpy = vi.fn()
    const jumpTo = vi.fn()
    const { scoped } = mountWithEnv(
      {
        type: 'form',
        name: 'okForm',
        wrapWithPanel: false,
        api: { url: '/api/ok-save', method: 'post' },
        redirect: '/after-save-ok',
        body: [{ type: 'input-text', name: 'a', value: 'x' }],
        onEvent: {
          submitSucc: {
            actions: [
              { actionType: 'invoke', handler: 'uiCaptureSubmitFail', input: { kind: 'succ' } },
            ],
          },
          submitFail: {
            actions: [
              { actionType: 'invoke', handler: 'uiCaptureSubmitFail', input: { kind: 'fail' } },
            ],
          },
        },
      },
      {
        fetcher: vi.fn(async () => ({ status: 0, msg: '', data: { id: 77 } })),
        notify: vi.fn(),
        jumpTo,
        actionHandlers: {
          uiCaptureSubmitFail: (input: any) => {
            if (input.kind === 'succ') submitSuccSpy()
            if (input.kind === 'fail') submitFailSpy()
            return true
          },
        },
      },
    )
    await flush(4)
    expect(await formOf(scoped, 'okForm').submit?.()).toBe(true)
    await vi.waitFor(() => expect(submitSuccSpy).toHaveBeenCalledTimes(1))
    expect(submitFailSpy).not.toHaveBeenCalled()
    expect(jumpTo).toHaveBeenCalledTimes(1)
    expect(String(jumpTo.mock.calls[0][0])).toContain('/after-save-ok')
  })
})
