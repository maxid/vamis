import { afterEach, describe, expect, it, vi } from 'vitest'
import { actionCountDown } from '../src/utils/action'
import {
  DEBUG_REDACTED,
  isSensitiveDebugKey,
  registerSensitiveDebugKeys,
  sanitizeDebugText,
  sanitizeDebugValue,
} from '../src/debug-sanitize'
import { reportDiagnostic, type VamisDiagnostic } from '../src/diagnostic'
import { makeTranslator } from '../src/locale'
import type { RendererEnv } from '../src/types'

function makeEnv(partial: Partial<RendererEnv> = {}): RendererEnv {
  return {
    fetcher: vi.fn(async () => ({ status: 0, msg: 'ok', data: {} })),
    notify: vi.fn(),
    jumpTo: vi.fn(),
    alert: vi.fn(),
    confirm: vi.fn(async () => true),
    translate: makeTranslator(),
    ...partial,
  }
}

const disposers: Array<() => void> = []
afterEach(() => {
  while (disposers.length) disposers.pop()?.()
  vi.restoreAllMocks()
})

describe('actionCountDown 支持数据域模板插值（设计 §7.1）', () => {
  it('纯数字与数字字符串行为不变，非有限正数回 0，小数向下取整不变', () => {
    expect(actionCountDown({})).toBe(0)
    expect(actionCountDown({ countDown: 60 })).toBe(60)
    expect(actionCountDown({ countDown: '30' })).toBe(30)
    expect(actionCountDown({ countDown: 45.9 })).toBe(45)
    expect(actionCountDown({ countDown: 0 })).toBe(0)
    expect(actionCountDown({ countDown: -10 })).toBe(0)
    expect(actionCountDown({ countDown: 'abc' })).toBe(0)
    expect(actionCountDown({ countDown: NaN })).toBe(0)
    expect(actionCountDown({ countDown: Infinity })).toBe(0)
    expect(actionCountDown({ countDown: '' })).toBe(0)
  })

  it('字符串 countDown 先经 filterTpl 插值再转有限正数，支持嵌套点路径', () => {
    expect(actionCountDown({ countDown: '${seconds}' }, { seconds: 42 })).toBe(42)
    expect(actionCountDown({ countDown: '${flow.cooldown}' }, { flow: { cooldown: 15 } })).toBe(15)
    expect(actionCountDown({ countDown: '${seconds}' }, { seconds: 12.8 })).toBe(12)
    expect(actionCountDown({ countDown: '${seconds}' }, { seconds: 0 })).toBe(0)
    expect(actionCountDown({ countDown: '${seconds}' }, { seconds: -5 })).toBe(0)
    expect(actionCountDown({ countDown: '${seconds}' }, { seconds: 'not-number' })).toBe(0)
    expect(actionCountDown({ countDown: '${missing.key}' }, {})).toBe(0)
  })
})

describe('debug-sanitize 动态注册键与内置通用 PII 键（设计 §7.2）', () => {
  it('内置手机号/证件号/银行卡等通用 PII 键默认命中，普通业务键不误伤', () => {
    for (const k of [
      'mobile',
      'phone',
      'phoneNumber',
      'phone_number',
      'phone-number',
      'idCard',
      'idNumber',
      'bankCard',
      'IDCard',
      '手机号',
      '身份证号',
      '银行卡号',
    ]) {
      expect(isSensitiveDebugKey(k)).toBe(true)
    }
    for (const k of ['username', 'orderId', 'itemCount', 'city', 'mobileAppName', 'phonebookEntry']) {
      expect(isSensitiveDebugKey(k)).toBe(false)
    }
    expect(sanitizeDebugValue({ mobile: '13800001234', userName: '张三', idCard: '110101199001011234' })).toEqual({
      mobile: DEBUG_REDACTED,
      userName: '张三',
      idCard: DEBUG_REDACTED,
    })
  })

  it('registerSensitiveDebugKeys 注册/注销精确键并返回幂等注销函数，重名注册引用计数互不误删', () => {
    expect(isSensitiveDebugKey('tenantPrivateTag')).toBe(false)
    const disposeA = registerSensitiveDebugKeys(['tenantPrivateTag', 'customFlagX'])
    disposers.push(disposeA)
    expect(isSensitiveDebugKey('tenantPrivateTag')).toBe(true)
    expect(isSensitiveDebugKey('tenant_private_tag')).toBe(true)
    expect(isSensitiveDebugKey('customFlagX')).toBe(true)
    expect(isSensitiveDebugKey('otherFlag')).toBe(false)

    // URL query 中的动态注册键也走脱敏
    const text = sanitizeDebugText('https://example.test/api?tenantPrivateTag=ABC123&keep=1')
    expect(text).not.toContain('ABC123')
    expect(text).toContain('tenantPrivateTag=***')
    expect(text).toContain('keep=1')

    const disposeB = registerSensitiveDebugKeys(['tenantPrivateTag'])
    disposeA()
    disposeA() // 幂等：重复调用注销函数不重复扣减其它注册
    expect(isSensitiveDebugKey('customFlagX')).toBe(false)
    expect(isSensitiveDebugKey('tenantPrivateTag')).toBe(true)

    disposeB()
    expect(isSensitiveDebugKey('tenantPrivateTag')).toBe(false)
  })
})

describe('reportDiagnostic 默认脱敏与 rawDiagnosticDetail 显式开关（设计 §7.2 / §11.4）', () => {
  it('默认 env.onDiagnostic 收到 message 文本与 detail/error 的脱敏副本，且不修改传入原对象', () => {
    const onDiagnostic = vi.fn()
    const input: VamisDiagnostic = {
      type: 'api',
      message: 'request GET https://api.example.test/v1?access_token=RAW_TOKEN_1&page=2',
      detail: {
        password: 'PLAIN_PWD',
        mobile: '13811112222',
        keep: 'public-value',
        count: 3,
        __super: { hidden: true },
      },
      error: new Error('token=ERR_TOKEN_2'),
    }
    reportDiagnostic(makeEnv({ onDiagnostic }), input)

    expect(onDiagnostic).toHaveBeenCalledTimes(1)
    const got = onDiagnostic.mock.calls[0][0] as VamisDiagnostic
    expect(got.type).toBe('api')
    expect(got.message).not.toContain('RAW_TOKEN_1')
    expect(got.message).toContain('access_token=***')
    expect(got.message).toContain('page=2')
    const detail = got.detail as Record<string, unknown>
    expect(detail.password).toBe(DEBUG_REDACTED)
    expect(detail.mobile).toBe(DEBUG_REDACTED)
    expect(detail.keep).toBe('public-value')
    expect(detail.count).toBe(3)
    expect('__super' in detail).toBe(false)
    expect(got.error).toEqual({ name: 'Error', message: expect.not.stringContaining('ERR_TOKEN_2') })

    // 原对象未被修改
    expect(input.message).toContain('RAW_TOKEN_1')
    expect((input.detail as Record<string, unknown>).password).toBe('PLAIN_PWD')
  })

  it('debug 模式下 console.debug 与 groupCollapsed 标签默认也输出脱敏副本', () => {
    const groupSpy = vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {})
    const debugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {})
    vi.spyOn(console, 'groupEnd').mockImplementation(() => {})

    reportDiagnostic(makeEnv({ debug: true }), {
      type: 'api',
      message: 'request GET /api/x?token=TOP_SECRET_Q',
      detail: { apiKey: 'RAW_API_KEY', normal: 1 },
    })
    expect(groupSpy).toHaveBeenCalledTimes(1)
    expect(String(groupSpy.mock.calls[0][0])).not.toContain('TOP_SECRET_Q')
    expect(debugSpy).toHaveBeenCalledWith('detail', expect.objectContaining({ apiKey: DEBUG_REDACTED, normal: 1 }))
    const rawPrinted = JSON.stringify(debugSpy.mock.calls)
    expect(rawPrinted).not.toContain('RAW_API_KEY')
  })

  it('env.rawDiagnosticDetail === true 时恢复原始 message 与未脱敏 detail/error 原文', () => {
    const onDiagnostic = vi.fn()
    const debugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {})
    vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {})
    vi.spyOn(console, 'groupEnd').mockImplementation(() => {})

    const detailObj = { password: 'KEEP_RAW_PWD' }
    const diag: VamisDiagnostic = {
      type: 'api',
      message: 'request GET /api/x?token=RAW_URL_TOKEN',
      detail: detailObj,
    }
    reportDiagnostic(makeEnv({ onDiagnostic, debug: true, rawDiagnosticDetail: true }), diag)

    expect(onDiagnostic).toHaveBeenCalledWith(expect.objectContaining({ message: diag.message, detail: detailObj }))
    const received = onDiagnostic.mock.calls[0][0] as VamisDiagnostic
    expect(received.detail).toBe(detailObj)
    expect(debugSpy).toHaveBeenCalledWith('detail', detailObj)
  })

  it('普通无敏感诊断对象结构与非敏感字段完全不变（默认脱敏不破坏常规结构断言）', () => {
    const onDiagnostic = vi.fn()
    reportDiagnostic(makeEnv({ onDiagnostic }), { type: 'action', message: 'test', detail: { id: 1 } })
    expect(onDiagnostic).toHaveBeenCalledWith({ type: 'action', message: 'test', detail: { id: 1 } })
  })
})
