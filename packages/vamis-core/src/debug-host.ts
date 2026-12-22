import { createApp, type App } from 'vue'
import DebugPanel from './DebugPanel.vue'
import { debugState, resetDebugState } from './debug'

let panelRefs = 0
let app: App | null = null
let host: HTMLDivElement | null = null

/**
 * 整个 document 只挂一个 Debug 面板（对齐 Amis `enableDebug()` 单例）。
 * 每个启用调试的 VamisRoot 持有一个引用计数；最后一个根卸载才收掉面板。
 * 未启用调试的根不会调用这里，生产页面没有 DOM / 事件监听 / 样式之外的开销。
 */
export function acquireDebugPanel(): () => void {
  if (typeof document === 'undefined' || !document.body) return () => {}
  panelRefs += 1
  if (panelRefs === 1) {
    resetDebugState(true)
    debugState.active = true
    host = document.createElement('div')
    host.setAttribute('data-vamis-debug-host', '')
    document.body.appendChild(host)
    app = createApp(DebugPanel)
    app.mount(host)
  }
  let released = false
  return () => {
    if (released) return
    released = true
    panelRefs = Math.max(0, panelRefs - 1)
    if (panelRefs > 0) return
    app?.unmount()
    app = null
    host?.remove()
    host = null
    debugState.active = false
    resetDebugState()
  }
}
