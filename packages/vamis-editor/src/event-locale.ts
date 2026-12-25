import type { ComputedRef, InjectionKey } from 'vue'
import { extendLocale, type TranslateFn } from '@maxid-open/vamis-core'
import { ACTION_EVENT_LOCALES } from '@maxid-open/vamis/contracts'

export const EditorEventTranslateKey: InjectionKey<ComputedRef<TranslateFn>> = Symbol('vamis-editor-event-translate')

let actionLocalesRegistered = false

// 编辑器事件面板首次解析时显式调用；cover=false 保留宿主已注册翻译，宿主后续 registerLocale/extendLocale 仍可覆盖。
export function registerActionEventLocales(): void {
  if (actionLocalesRegistered) return
  actionLocalesRegistered = true
  for (const [name, pack] of Object.entries(ACTION_EVENT_LOCALES)) {
    extendLocale(name, pack, false)
  }
}
