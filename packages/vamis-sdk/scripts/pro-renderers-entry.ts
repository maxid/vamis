import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'

export { registerProRenderers }

/**
 * 独立浏览器渲染器包入口（编译为 dist/pro-renderers.js）。
 * 由 wrapper 在 sdk.js 就绪后调用：使用 sdk 同源 Vue 与 proCore 自动注册全部内置 pro-* 类型，
 * 并把 registerProRenderers 挂到 window.vamis 上供纯 HTML 页面注入扩展（hooks / override / wrap / types）。
 */
export function installVamisProRenderers(api: Record<string, unknown>): void {
  registerProRenderers()
  api.registerProRenderers = registerProRenderers
  if (typeof window !== 'undefined' && window.vamis) {
    ;(window.vamis as unknown as Record<string, unknown>).registerProRenderers = registerProRenderers
  }
}
