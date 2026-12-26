import { describe, expect, it, vi } from 'vitest'
import { notifyToasts } from '../src/utils/toast'

describe('notifyToasts fallback localization options', () => {
  it('keeps legacy default 提示 and body/title/allowEmpty semantics while honoring fallback or translate option', () => {
    const legacy = vi.fn()
    notifyToasts(legacy, { actionType: 'toast' }, {})
    expect(legacy).toHaveBeenCalledWith('info', '提示', expect.objectContaining({ position: expect.anything() }))

    const withFallback = vi.fn()
    notifyToasts(withFallback, { actionType: 'toast' }, {}, { fallback: 'Notice' })
    expect(withFallback.mock.calls[0]?.[1]).toBe('Notice')

    const withTranslate = vi.fn()
    notifyToasts(withTranslate, { actionType: 'toast' }, {}, { translate: (key) => (key === 'Toast.fallback' ? 'Notice-T' : key) })
    expect(withTranslate.mock.calls[0]?.[1]).toBe('Notice-T')

    const allowEmpty = vi.fn()
    notifyToasts(allowEmpty, { actionType: 'toast', msg: '' }, {}, { fallback: 'Notice' })
    expect(allowEmpty.mock.calls[0]?.[1]).toBe('')

    const titled = vi.fn()
    notifyToasts(titled, { actionType: 'toast', toast: { title: '自定义标题' } }, {}, { fallback: 'Notice' })
    expect(titled.mock.calls[0]?.[1]).toBe('自定义标题')
  })
})

describe('runAction toast fallback locale', () => {
  it('passes env.translate(Toast.fallback) into notifyToasts and preserves allowEmpty msg', async () => {
    const { createDefaultEnv } = await import('../src/env')
    const { runAction } = await import('../src/actions/run')
    const enNotify = vi.fn()
    const enEnv = createDefaultEnv({ locale: 'en-US', parseLocation: false, notify: enNotify })
    await runAction({ actionType: 'toast' }, { env: enEnv, data: {} })
    expect(enNotify).toHaveBeenCalledWith('info', 'Notice', expect.anything())

    const zhNotify = vi.fn()
    const zhEnv = createDefaultEnv({ locale: 'zh-CN', parseLocation: false, notify: zhNotify })
    await runAction({ actionType: 'toast' }, { env: zhEnv, data: {} })
    expect(zhNotify).toHaveBeenCalledWith('info', '提示', expect.anything())

    const emptyNotify = vi.fn()
    const emptyEnv = createDefaultEnv({ locale: 'en-US', parseLocation: false, notify: emptyNotify })
    await runAction({ actionType: 'toast', msg: '' }, { env: emptyEnv, data: {} })
    expect(emptyNotify).toHaveBeenCalledWith('info', '', expect.anything())
  })
})
