import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MAX_DEBUG_LOGS,
  clearDebugLogs,
  debugState,
  getDebugNode,
  pushDebugLog,
  registerDebugNode,
  resetDebugState,
  unregisterDebugNode,
} from '../src/debug'
import {
  DEBUG_REDACTED,
  isSensitiveDebugKey,
  sanitizeDebugText,
  sanitizeDebugValue,
} from '../src/debug-sanitize'
import { reportDiagnostic } from '../src/diagnostic'
import type { RendererEnv } from '../src/types'
import { makeTranslator } from '../src/locale'

function env(partial: Partial<RendererEnv> = {}): RendererEnv {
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

function quietConsole() {
  vi.spyOn(console, 'groupCollapsed').mockImplementation(() => undefined)
  vi.spyOn(console, 'debug').mockImplementation(() => undefined)
  vi.spyOn(console, 'groupEnd').mockImplementation(() => undefined)
}

afterEach(() => {
  debugState.active = false
  resetDebugState()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('debug sanitization', () => {
  it('masks sensitive keys and drops internal __ fields before display', () => {
    const safe = sanitizeDebugValue({
      __env: { fetcher: () => 'secret' },
      __scoped: { hidden: true },
      password: 'p@ssw0rd',
      nested: {
        accessToken: 'token-123',
        tokenizer: 'not-sensitive',
        authorizationHeader: 'Bearer abc.def',
        safe: 'Vamis',
      },
      headers: {
        Authorization: 'Bearer header-secret',
        'X-Api-Key': 'api-key-secret',
        'Content-Type': 'application/json',
      },
      account: { user: 'alice', sessionId: 'session-secret' },
      list: [{ '密码': 'cjk-secret', value: 1 }],
    }) as Record<string, unknown>

    expect(safe.__env).toBeUndefined()
    expect(safe.__scoped).toBeUndefined()
    expect(safe.password).toBe(DEBUG_REDACTED)
    expect(safe.nested).toEqual({
      accessToken: DEBUG_REDACTED,
      tokenizer: 'not-sensitive',
      authorizationHeader: DEBUG_REDACTED,
      safe: 'Vamis',
    })
    expect(safe.headers).toEqual({
      Authorization: DEBUG_REDACTED,
      'X-Api-Key': DEBUG_REDACTED,
      'Content-Type': 'application/json',
    })
    expect(safe.account).toEqual({ user: 'alice', sessionId: DEBUG_REDACTED })
    expect(safe.list).toEqual([{ '密码': DEBUG_REDACTED, value: 1 }])
    const text = JSON.stringify(safe)
    for (const leaked of [
      'p@ssw0rd',
      'token-123',
      'abc.def',
      'header-secret',
      'api-key-secret',
      'session-secret',
      'cjk-secret',
    ]) {
      expect(text).not.toContain(leaked)
    }
  })

  it('matches camelCase / header boundaries without masking ordinary words', () => {
    for (const key of [
      'password',
      'password_confirm',
      'newPassword',
      'accessToken',
      'refreshToken',
      'Authorization',
      'X-Api-Key',
      'apiKey',
      'cookie',
      'sessionId',
      'secretKey',
      'privateKey',
      '密码',
      '新令牌',
    ]) {
      expect(isSensitiveDebugKey(key), key).toBe(true)
    }
    for (const key of ['tokenizer', 'author', 'reasonCountNote', 'secretary', 'name']) {
      expect(isSensitiveDebugKey(key), key).toBe(false)
    }
  })

  it('redacts URLs, headers, query params and bearer tokens in text', () => {
    const text = sanitizeDebugText(
      'GET /api/profile?token=abc123&page=2\nAuthorization: Bearer header-secret\npassword=hunter2 https://user:pw@example.com/x',
    )
    expect(text).toContain('page=2')
    expect(text).toContain('token=***')
    expect(text).toContain('Authorization: ***')
    expect(text).toContain('password=***')
    expect(text).toContain('https://user:***@example.com/x')
    for (const leaked of ['abc123', 'header-secret', 'hunter2', 'user:pw']) {
      expect(text).not.toContain(leaked)
    }
  })

  it('handles cycles, functions, errors and non-plain objects safely', () => {
    const cyclic: Record<string, unknown> = { name: 'loop', fn: () => 1, error: new Error('boom token=abc') }
    cyclic.self = cyclic
    const safe = sanitizeDebugValue(cyclic) as Record<string, any>
    expect(safe.name).toBe('loop')
    expect(safe.fn).toBe('[Function]')
    expect(safe.self).toBe('[循环引用]')
    expect(safe.error).toEqual({ name: 'Error', message: 'boom token=***' })
    expect(sanitizeDebugValue(new Map([['password', 'x']]))).toEqual([['password', DEBUG_REDACTED]])
    expect(sanitizeDebugValue(new Set(['a', 'b']))).toEqual(['a', 'b'])
    expect(sanitizeDebugValue(new Date(0))).toBe('1970-01-01T00:00:00.000Z')
    const long = sanitizeDebugValue('x'.repeat(700)) as string
    expect(long.length).toBeLessThan(700)
    expect(long.endsWith('…')).toBe(true)
  })
})

describe('debug store and diagnostics', () => {
  it('collects nothing while the panel is inactive', () => {
    const onDiagnostic = vi.fn()
    quietConsole()
    pushDebugLog('api', 'request', { password: 'p@ss' })
    expect(debugState.logs).toEqual([])
    reportDiagnostic(env({ enableVamisDebug: true, onDiagnostic }), {
      type: 'api',
      message: 'request GET /api?token=abc',
      detail: { password: 'p@ss' },
    })
    expect(onDiagnostic).toHaveBeenCalledOnce()
    expect(debugState.logs).toEqual([])
  })

  it('stores sanitized diagnostic logs only when debug is enabled and panel is active', () => {
    debugState.active = true
    quietConsole()
    const onDiagnostic = vi.fn()
    reportDiagnostic(env({ enableVamisDebug: true, onDiagnostic }), {
      type: 'api',
      message: 'request GET /api/profile?token=abc123',
      path: 'profile',
      detail: {
        api: {
          url: '/api/profile?token=abc123',
          headers: { Authorization: 'Bearer header-secret' },
          data: { password: 'p@ssw0rd', safe: 'Vamis' },
        },
      },
    })
    expect(onDiagnostic).toHaveBeenCalledOnce()
    expect(debugState.logs).toHaveLength(1)
    const log = debugState.logs[0]
    expect(log.category).toBe('api')
    expect(log.message).toBe('request GET /api/profile?token=***')
    const serialized = JSON.stringify(log)
    for (const leaked of ['abc123', 'header-secret', 'p@ssw0rd']) {
      expect(serialized).not.toContain(leaked)
    }
    expect(log.data).toMatchObject({
      path: 'profile',
      detail: {
        api: {
          headers: { Authorization: DEBUG_REDACTED },
          data: { password: DEBUG_REDACTED, safe: 'Vamis' },
        },
      },
    })
  })

  it('keeps at most 200 logs and supports clear', () => {
    debugState.active = true
    for (let i = 0; i < MAX_DEBUG_LOGS + 5; i += 1) pushDebugLog('action', `log-${i}`)
    expect(debugState.logs).toHaveLength(MAX_DEBUG_LOGS)
    expect(debugState.logs[0].message).toBe('log-5')
    clearDebugLogs()
    expect(debugState.logs).toEqual([])
  })

  it('registers inspectable nodes and clears active selection on unregister', () => {
    debugState.active = true
    const source = {
      getName: () => 'input-text',
      getDataChain: () => [{ data: { name: 'Vamis' } }],
    }
    registerDebugNode('node-1', source)
    expect(getDebugNode('node-1')?.getName()).toBe('input-text')
    debugState.activeId = 'node-1'
    debugState.hoverId = 'node-1'
    unregisterDebugNode('node-1')
    expect(getDebugNode('node-1')).toBeUndefined()
    expect(debugState.activeId).toBe('')
    expect(debugState.hoverId).toBe('')
  })
})
