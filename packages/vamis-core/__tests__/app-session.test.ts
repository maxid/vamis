import { describe, expect, it, vi } from 'vitest'
import { createAppSession } from '../src/utils/app-session'
import { getCacheScopeEpoch } from '../src/utils/cache-scope'

function fixture() {
  let path = '/console/orders?status=pending'
  const replace = vi.fn((next: string) => { path = next })
  const logout = vi.fn(async () => { throw new Error('offline') })
  const cacheScope = {}
  const session = createAppSession({
    basePath: '/console', home: '/console/dashboard',
    loginRoutes: ['/console/login', '/console/login/sms'],
    loginEndpoints: ['/api/auth/login', 'auth.sms'], cacheScope,
    location: () => path, replace, logout,
    protocol: { transport: async () => new Response('', { status: 401 }) },
  })
  return { replace, session, cacheScope, logout }
}

describe('应用会话与站内回跳', () => {
  it('未登录只允许公开页，切换入口保留目标，退出失败仍清身份、回对应登录页', async () => {
    const { session, replace, logout, cacheScope } = fixture()
    session.guard()
    expect(replace).toHaveBeenCalledWith('/console/login?redirect=%2Fconsole%2Forders%3Fstatus%3Dpending')
    replace(session.loginTarget('/console/login/sms'))
    session.capture({ token: 'test', password: 'unwanted' }, {}, { url: '', operation: 'auth.sms' }, {})
    expect(replace).toHaveBeenLastCalledWith('/console/orders?status=pending')
    expect(session.identity.value).not.toHaveProperty('password')
    const before = getCacheScopeEpoch(cacheScope)
    await session.logout()
    expect(logout).toHaveBeenCalledOnce()
    expect(session.identity.value).toBeNull()
    expect(getCacheScopeEpoch(cacheScope)).toBeGreaterThan(before)
    expect(replace).toHaveBeenLastCalledWith('/console/login/sms')
  })

  it('拒绝越界回跳、非登录接口及过期后重复跳转', async () => {
    const { session, replace } = fixture()
    replace('/console/login?redirect=/console/../elsewhere')
    session.capture({ token: 'ignored' }, {}, { url: '/api/auth/login-extra' }, {})
    expect(session.identity.value).toBeNull()
    session.capture({ token: 'ok' }, {}, { url: '/api/auth/login?lang=zh' }, {})
    expect(replace).toHaveBeenLastCalledWith('/console/dashboard')
    replace.mockClear()
    await Promise.all([session.fetcher({ url: '/api/a' }), session.fetcher({ url: '/api/b' })])
    expect(replace).toHaveBeenCalledTimes(1)
    expect(session.identity.value).toBeNull()
  })
})
