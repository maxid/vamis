import { registerLocalePack } from '@maxid-open/vamis-core'
import { getComponentContractLocales } from '@maxid-open/vamis/contracts'
import { EditorEventTranslateKey } from './editor-i18n'

export { EditorEventTranslateKey }

export function registerComponentContractLocales(type: string): void {
  const lookup = getComponentContractLocales(type)
  if (lookup.status !== 'found') return
  registerLocalePack(lookup.locales)
}

export function registerActionEventLocales(): void {
  registerComponentContractLocales('action')
}
