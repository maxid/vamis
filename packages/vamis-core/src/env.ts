import type {
  ApiRequestInterceptor,
  ApiResponseInterceptor,
  ApiResponseInterceptorInput,
  ApiResponseInterceptorStage,
  NotifyConf,
  RendererEnv,
} from './types'
import { defaultFetcher, invalidateApiCache } from './utils/api'
import { hasConfirmHost, openConfirm, type ConfirmOptions } from './confirm-store'
import { pushToast } from './toast-store'
import { createEventBus } from './event-bus'
import { getDefaultLocale, makeTranslator } from './locale'
import { DEFAULT_REPLACE_TEXT_IGNORE_KEYS } from './utils/schema-locale'
import {
  confirmEnvRouteGuard,
  hasRouteConfirmPending,
  isRouteGuardBypassed,
  registerEnvRouteBlocker,
  routeBlockMessage,
  runWithRouteGuardBypass,
} from './route-guard'

export function createDefaultEnv(overrides: Partial<RendererEnv> = {}): RendererEnv {
  const env: RendererEnv = {
    session: 'global',
    theme: 'vamis',
    locale: getDefaultLocale(),
    replaceTextIgnoreKeys: DEFAULT_REPLACE_TEXT_IGNORE_KEYS,
    translate: (str, data) => makeTranslator(env.locale)(str, data),
    bus: createEventBus(),
    fetcher: defaultFetcher,
    /** 对齐 Amis `defaultOptions.wsFetcher`：标准 WebSocket，`body` 建连后发送，非 JSON 文本按 `responseKey` 包装。 */
    wsFetcher(ws, onMessage, onError) {
      if (!ws) return { close() {} }
      if (typeof WebSocket === 'undefined') {
        onError?.(new Error('WebSocket 不可用'))
        return { close() {} }
      }
      const socket = new WebSocket(ws.url)
      socket.onopen = () => {
        if (ws.body) socket.send(JSON.stringify(ws.body))
      }
      socket.onmessage = (event) => {
        if (event.data == null || event.data === '') return
        let data: any
        try {
          data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
        } catch {
          /* 非 JSON 文本按 responseKey 回落 */
        }
        if (!data || typeof data !== 'object') {
          const key = ws.responseKey || 'data'
          data = { [key]: event.data }
        }
        onMessage(data)
      }
      socket.onerror = (event) => onError?.(event)
      return { close: () => socket.close() }
    },
    notify(type, msg, conf?: NotifyConf) {
      pushToast(type, msg, conf)
    },
    jumpTo(to, opts) {
      if (to === 'goBack') {
        window.history.back()
        return
      }
      if (opts?.blank && typeof window !== 'undefined' && window.open) {
        window.open(to, '_blank', 'noopener,noreferrer')
        return
      }
      window.location.assign(to)
    },
    updateLocation(to, replace) {
      if (typeof window === 'undefined') return
      if (to === 'goBack') {
        window.history.back()
        return
      }
      if (to.startsWith('#')) {
        const hash = to === '#' ? '' : to.replace(/^#/, '')
        const url = new URL(window.location.href)
        const href = `${url.pathname}${url.search}${hash ? `#${hash}` : ''}`
        const current = `${url.pathname}${url.search}${url.hash}`
        if (current === href) return
        if (replace && window.history.replaceState) {
          window.history.replaceState(window.history.state, '', href)
          window.dispatchEvent(new HashChangeEvent('hashchange'))
          return
        }
        if (window.history.pushState) {
          window.history.pushState(window.history.state, '', href)
          window.dispatchEvent(new HashChangeEvent('hashchange'))
          return
        }
        window.location.hash = hash
        return
      }
      if (replace && window.history.replaceState) {
        window.history.replaceState(window.history.state, '', to)
        return
      }
      window.location.assign(to)
    },
    alert(this: RendererEnv, msg, title?: string, className?: string) {
      if (hasConfirmHost()) {
        void openConfirm(msg, title ?? this.translate('Alert.info'), {
          showCancel: false,
          confirmBtnLevel: 'primary',
          className,
        }, this.translate)
        return
      }
      const text = title ? `${title}\n\n${msg}` : msg
      if (typeof window !== 'undefined' && typeof window.alert === 'function') {
        window.alert(text)
      }
    },
    async confirm(this: RendererEnv, msg, title, options?: ConfirmOptions) {
      if (hasConfirmHost()) return openConfirm(msg, title, options, this.translate)
      // 无 ConfirmHost（单测 / 裸 VamisRoot）才回落原生，避免 Promise 挂死。
      const text = title ? `${title}\n\n${msg}` : msg
      if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
        return window.confirm(text)
      }
      return true
    },
    getModalContainer() {
      return typeof document !== 'undefined' ? document.body : undefined
    },
    ...overrides,
  }
  if (!Array.isArray(env.apiRequestInterceptors)) env.apiRequestInterceptors = []
  if (!Array.isArray(env.apiResponseInterceptors)) env.apiResponseInterceptors = []
  if (typeof env.addRequestInterceptor !== 'function') {
    env.addRequestInterceptor = (fn: ApiRequestInterceptor) => {
      const list = (env.apiRequestInterceptors || (env.apiRequestInterceptors = [])) as ApiRequestInterceptor[]
      if (typeof fn !== 'function') return () => {}
      list.push(fn)
      let active = true
      return () => {
        if (!active) return
        active = false
        const idx = list.indexOf(fn)
        if (idx >= 0) list.splice(idx, 1)
      }
    }
  }
  if (typeof env.addResponseInterceptor !== 'function') {
    env.addResponseInterceptor = (fn: ApiResponseInterceptor, options?: { stage?: ApiResponseInterceptorStage }) => {
      const list = (env.apiResponseInterceptors || (env.apiResponseInterceptors = [])) as ApiResponseInterceptorInput[]
      if (typeof fn !== 'function') return () => {}
      const entry: ApiResponseInterceptorInput =
        options?.stage === 'raw' ? { fn, stage: 'raw' } : fn
      list.push(entry)
      let active = true
      return () => {
        if (!active) return
        active = false
        const idx = list.indexOf(entry)
        if (idx >= 0) list.splice(idx, 1)
      }
    }
  }
  if (typeof overrides.blockRouting !== 'function') {
    env.blockRouting = (fn) => registerEnvRouteBlocker(env, fn)
    const jumpToImpl = env.jumpTo
    env.jumpTo = (to, opts) => {
      if (opts?.blank || isRouteGuardBypassed(env)) {
        jumpToImpl(to, opts)
        return
      }
      if (!routeBlockMessage(env, to) && !hasRouteConfirmPending(env)) {
        jumpToImpl(to, opts)
        return
      }
      void confirmEnvRouteGuard(env, to).then((ok) => {
        if (ok) runWithRouteGuardBypass(env, () => jumpToImpl(to, opts))
      })
    }
    const updateLocationImpl = env.updateLocation
    if (typeof updateLocationImpl === 'function') {
      env.updateLocation = (to, replace) => {
        if (isRouteGuardBypassed(env)) {
          updateLocationImpl(to, replace)
          return
        }
        if (!routeBlockMessage(env, to) && !hasRouteConfirmPending(env)) {
          updateLocationImpl(to, replace)
          return
        }
        void confirmEnvRouteGuard(env, to).then((ok) => {
          if (ok) runWithRouteGuardBypass(env, () => updateLocationImpl(to, replace))
        })
      }
    }
  }
  if (!env.invalidateApiCache) {
    env.invalidateApiCache = (matcher) => invalidateApiCache(env, matcher)
  }
  return env
}
