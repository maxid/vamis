/**
 * App 的 History 路由桥：把浏览器 pathname + search 位置同步给 `App`（env.location / watchRouteChange / updateLocation），
 * 同时给 `createAppSession` 提供同源的 `location` 读取与 `replace` 跳转，避免 session 改地址栏而 App 停留在原页面。
 */

export interface AppHistoryBridgeLocation {
  pathname: string
  search: string
  hash: string
}

export interface AppHistoryBridge {
  /** 直接传给 `env.location` 的位置对象（引用不变，原地同步 pathname/search/hash）。 */
  location: AppHistoryBridgeLocation
  /** 直接传给 `env.watchRouteChange`：浏览器前进/后退或桥内跳转时通知订阅方，返回注销函数。 */
  watchRouteChange: (fn: () => void) => () => void
  /** 直接传给 `env.updateLocation`：写入 History 并同步通知已提交位置。 */
  updateLocation: (to: string, replace?: boolean) => void
  /** 传给 `createAppSession` 的 `location()`（返回当前 pathname + search）。 */
  current: () => string
  /** 传给 `createAppSession` 的 `replace`：replaceState 跳转并同步通知 App。 */
  replace: (to: string) => void
}

function readWindowLocation(): AppHistoryBridgeLocation {
  if (typeof window === 'undefined' || !window.location) {
    return { pathname: '/', search: '', hash: '' }
  }
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
    hash: window.location.hash || '',
  }
}

/** 创建基于浏览器 History API 的 App 路由桥（pathname 模式，不依赖 vue-router）。 */
export function createAppHistoryBridge(): AppHistoryBridge {
  const location = readWindowLocation()
  const listeners = new Set<() => void>()

  function syncFromWindow() {
    const next = readWindowLocation()
    location.pathname = next.pathname
    location.search = next.search
    location.hash = next.hash
  }

  function notify() {
    for (const fn of [...listeners]) fn()
  }

  function onPopState() {
    syncFromWindow()
    notify()
  }

  function navigate(to: string, replace = false) {
    if (typeof window !== 'undefined' && window.history) {
      const url = new URL(String(to || '/'), window.location.href)
      const target = `${url.pathname}${url.search}${url.hash}`
      if (replace) window.history.replaceState(window.history.state, '', target)
      else window.history.pushState(window.history.state, '', target)
    }
    syncFromWindow()
    notify()
  }

  return {
    location,
    watchRouteChange(fn: () => void) {
      const hadListeners = listeners.size > 0
      listeners.add(fn)
      if (!hadListeners && typeof window !== 'undefined') {
        window.addEventListener('popstate', onPopState)
      }
      let active = true
      return () => {
        if (!active) return
        active = false
        listeners.delete(fn)
        if (listeners.size === 0 && typeof window !== 'undefined') {
          window.removeEventListener('popstate', onPopState)
        }
      }
    },
    updateLocation(to: string, replace = false) {
      navigate(to, replace === true)
    },
    current() {
      if (typeof window === 'undefined' || !window.location) return `${location.pathname}${location.search}`
      return `${window.location.pathname}${window.location.search}`
    },
    replace(to: string) {
      navigate(to, true)
    },
  }
}
