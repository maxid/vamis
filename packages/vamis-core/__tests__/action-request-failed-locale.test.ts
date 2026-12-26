import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDefaultEnv } from '../src/env'
import { makeTranslator } from '../src/locale'
import { runAction } from '../src/actions/run'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('runAction ajax/download failed fallback locale', () => {
  it('registers core Action.requestFailed in zh-CN and en-US', () => {
    expect(makeTranslator('zh-CN')('Action.requestFailed')).toBe('请求失败')
    expect(makeTranslator('en-US')('Action.requestFailed')).toBe('Request failed')
  })

  it('localizes ajax failure fallback via ctx.env.translate while keeping messages.failed and payload.msg priority and Error message', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const enNotify = vi.fn()
    const enEnv = createDefaultEnv({ locale: 'en-US', parseLocation: false, notify: enNotify, fetcher: vi.fn(async () => ({ status: 500 })) })
    const r1 = await runAction({ actionType: 'ajax', api: '/api/fail' }, { env: enEnv, data: {} })
    expect(r1).toBe(false)
    expect(enNotify).toHaveBeenCalledWith('error', 'Request failed')
    expect(errorSpy.mock.calls.some((c) => String(c[0]).includes('Request failed'))).toBe(true)

    enNotify.mockClear()
    errorSpy.mockClear()
    const zhEnv = createDefaultEnv({ locale: 'zh-CN', parseLocation: false, notify: enNotify, fetcher: vi.fn(async () => ({ status: 500 })) })
    await runAction({ actionType: 'ajax', api: '/api/fail' }, { env: zhEnv, data: {} })
    expect(enNotify).toHaveBeenCalledWith('error', '请求失败')
    expect(errorSpy.mock.calls.some((c) => String(c[0]).includes('请求失败'))).toBe(true)

    enNotify.mockClear()
    const customEnv = createDefaultEnv({ locale: 'en-US', parseLocation: false, notify: enNotify, fetcher: vi.fn(async () => ({ status: 500, msg: 'payload-msg-raw' })) })
    await runAction({ actionType: 'ajax', api: '/api/fail' }, { env: customEnv, data: {} })
    expect(enNotify).toHaveBeenCalledWith('error', 'payload-msg-raw')

    enNotify.mockClear()
    const msgEnv = createDefaultEnv({ locale: 'en-US', parseLocation: false, notify: enNotify, fetcher: vi.fn(async () => ({ status: 500, msg: 'payload-msg-raw' })) })
    await runAction({ actionType: 'ajax', api: '/api/fail', messages: { failed: '自定义失败提示' } }, { env: msgEnv, data: {} })
    expect(enNotify).toHaveBeenCalledWith('error', '自定义失败提示')

    enNotify.mockClear()
    errorSpy.mockClear()
    const throwEnv = createDefaultEnv({
      locale: 'en-US',
      parseLocation: false,
      notify: enNotify,
      fetcher: vi.fn(async () => { throw new Error('network-exact-boom') }),
    })
    await runAction({ actionType: 'ajax', api: '/api/fail' }, { env: throwEnv, data: {} })
    expect(enNotify).not.toHaveBeenCalledWith('error', 'Request failed')
    expect(errorSpy.mock.calls.some((c) => String(c[0]).includes('network-exact-boom'))).toBe(true)
  })

  it('localizes download failure fallback via ctx.env.translate on real failed request paths', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const notify = vi.fn()
    const enEnv = createDefaultEnv({ locale: 'en-US', parseLocation: false, notify, fetcher: vi.fn(async () => ({ status: 500 })) })
    const ok = await runAction({ actionType: 'download', api: '/api/file', downloadFileName: 'x.zip' }, { env: enEnv, data: {} })
    expect(ok).toBe(false)
    expect(notify).toHaveBeenCalledWith('error', 'Request failed')
    expect(errorSpy.mock.calls.some((c) => String(c[0]).includes('Request failed'))).toBe(true)

    notify.mockClear()
    const zhEnv = createDefaultEnv({ locale: 'zh-CN', parseLocation: false, notify, fetcher: vi.fn(async () => ({ status: 500 })) })
    await runAction({ actionType: 'download', api: '/api/file' }, { env: zhEnv, data: {} })
    expect(notify).toHaveBeenCalledWith('error', '请求失败')

    notify.mockClear()
    const msgEnv = createDefaultEnv({ locale: 'en-US', parseLocation: false, notify, fetcher: vi.fn(async () => ({ status: 500 })) })
    await runAction({ actionType: 'download', api: '/api/file', messages: { failed: '自定义下载失败' } }, { env: msgEnv, data: {} })
    expect(notify).toHaveBeenCalledWith('error', '自定义下载失败')

    notify.mockClear()
    const payloadMsgEnv = createDefaultEnv({ locale: 'en-US', parseLocation: false, notify, fetcher: vi.fn(async () => ({ status: 500, msg: 'download-payload-msg' })) })
    await runAction({ actionType: 'download', api: '/api/file' }, { env: payloadMsgEnv, data: {} })
    expect(notify).toHaveBeenCalledWith('error', 'download-payload-msg')
  })
})
