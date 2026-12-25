import type { ComputedRef, InjectionKey } from 'vue'
import { extendLocale, type LocaleConfig, type TranslateFn } from '@maxid-open/vamis-core'
import { getComponentContractLocales } from '@maxid-open/vamis/contracts'

export const EditorEventTranslateKey: InjectionKey<ComputedRef<TranslateFn>> = Symbol('vamis-editor-event-translate')

const registeredLocalePacks = new WeakMap<LocaleConfig, Set<string>>()

function normalizedLocaleKey(name: string): string {
  const dashed = name.replace('_', '-')
  return dashed === 'en' ? 'en-US' : dashed
}

// 编辑器事件面板或 eventsForType 解析契约时显式调用；cover=false 保留宿主已注册翻译，按资源包身份与 locale 去重。
export function registerComponentContractLocales(type: string): void {
  const lookup = getComponentContractLocales(type)
  if (lookup.status !== 'found') return
  for (const [name, pack] of Object.entries(lookup.locales)) {
    const localeKey = normalizedLocaleKey(name)
    let names = registeredLocalePacks.get(pack)
    if (!names) {
      names = new Set<string>()
      registeredLocalePacks.set(pack, names)
    }
    if (names.has(localeKey)) continue
    extendLocale(name, pack, false)
    names.add(localeKey)
  }
}

export function registerActionEventLocales(): void {
  registerComponentContractLocales('action')
}
