import { afterEach, describe, expect, it } from 'vitest'
import { createAppHistoryBridge, createAppSession } from '@maxid-open/vamis-core'

afterEach(() => {
  window.history.replaceState({}, '', '/')
  sessionStorage.clear()
})

describe('createAppHistoryBridge', () => {
  it('同步 env.location 快照、转发桥内跳转与浏览器前进后退通知，并在最后订阅注销后解绑 popstate', () => {
    window.history.replaceState({}, '', '/dashboard?tab=a')
    const bridge = createAppHistoryBridge()
    expect(bridge.location).toEqual({ pathname: '/dashboard', search: '?tab=a', hash: '' })
    expect(bridge.current()).toBe('/dashboard?tab=a')

    let calls = 0
    const stop = bridge.watchRouteChange(() => { calls++ })
    bridge.updateLocation('/orders?page=2')
    expect(window.location.pathname + window.location.search).toBe('/orders?page=2')
    expect(bridge.location.pathname).toBe('/orders')
    expect(bridge.location.search).toBe('?page=2')
    expect(calls).toBe(1)

    bridge.replace('/login?redirect=%2Forders')
    expect(bridge.current()).toBe('/login?redirect=%2Forders')
    expect(calls).toBe(2)

    window.history.pushState({}, '', '/settings')
    window.dispatchEvent(new PopStateEvent('popstate'))
    expect(bridge.location.pathname).toBe('/settings')
    expect(calls).toBe(3)

    stop()
    bridge.updateLocation('/after-stop')
    expect(calls).toBe(3)

    window.dispatchEvent(new PopStateEvent('popstate'))
    expect(calls).toBe(3)
  })

  it('与 createAppSession 对接时 guard 跳转立即反映到桥接位置与地址栏', () => {
    window.history.replaceState({}, '', '/dashboard')
    const bridge = createAppHistoryBridge()
    const session = createAppSession({
      home: '/dashboard',
      loginRoutes: ['/login'],
      loginEndpoints: ['/api/auth/login'],
      location: bridge.current,
      replace: bridge.replace,
      storage: sessionStorage,
    })
    expect(session.guard()).toBe(false)
    expect(window.location.pathname).toBe('/login')
    expect(bridge.location.pathname).toBe('/login')
    expect(bridge.location.search).toBe('?redirect=%2Fdashboard')
    expect(bridge.current()).toBe('/login?redirect=%2Fdashboard')
  })
})
