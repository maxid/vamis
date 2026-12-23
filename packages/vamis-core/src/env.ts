import type { NotifyConf, RendererEnv } from './types'
import { defaultFetcher } from './utils/api'
import { hasConfirmHost, openConfirm, type ConfirmOptions } from './confirm-store'
import { pushToast } from './toast-store'
import { createEventBus } from './event-bus'
import { getDefaultLocale, makeTranslator } from './locale'
import { DEFAULT_REPLACE_TEXT_IGNORE_KEYS } from './utils/schema-locale'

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
  if (typeof overrides.blockRouting !== 'function') {
    const blockers = new Set<(targetLocation?: unknown) => void | string>()
    env.blockRouting = (fn) => {
      blockers.add(fn)
      return () => {
        blockers.delete(fn)
      }
    }
    const jumpToImpl = env.jumpTo
    env.jumpTo = (to, opts) => {
      if (opts?.blank) {
        jumpToImpl(to, opts)
        return
      }
      let msg: string | undefined
      for (const fn of blockers) {
        const next = fn(to)
        if (typeof next === 'string' && next) {
          msg = next
          break
        }
      }
      if (!msg) {
        jumpToImpl(to, opts)
        return
      }
      void Promise.resolve(env.confirm(msg)).then((ok) => {
        if (ok) jumpToImpl(to, opts)
      })
    }
  }
  return env
}
