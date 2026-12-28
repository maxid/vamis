import type { LocaleConfig } from '@maxid-open/vamis-core'
import { LINK_GROUPS, LINK_PROPERTY_SPECS, createDisplayLocalePair } from './text-display-properties'

export const LINK_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Link.runtime.label': '链接',
  },
  'en-US': {
    'Link.runtime.label': 'Link',
  },
}

const base = createDisplayLocalePair('Link', LINK_PROPERTY_SPECS, LINK_GROUPS)

export const LINK_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': { ...base['zh-CN'], ...LINK_RUNTIME_LOCALES['zh-CN'] },
  'en-US': { ...base['en-US'], ...LINK_RUNTIME_LOCALES['en-US'] },
}
