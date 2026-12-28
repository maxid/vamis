import type { LocaleConfig } from '@maxid-open/vamis-core'
import {
  MARKDOWN_GROUPS,
  MARKDOWN_PROPERTY_SPECS,
  createDisplayLocalePair,
} from '../text-display-properties'

export const MARKDOWN_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Markdown.runtime.loadFailed': 'Markdown 加载失败',
  },
  'en-US': {
    'Markdown.runtime.loadFailed': 'Failed to load Markdown',
  },
}

const base = createDisplayLocalePair('Markdown', MARKDOWN_PROPERTY_SPECS, MARKDOWN_GROUPS)

export const MARKDOWN_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': { ...base['zh-CN'], ...MARKDOWN_RUNTIME_LOCALES['zh-CN'] },
  'en-US': { ...base['en-US'], ...MARKDOWN_RUNTIME_LOCALES['en-US'] },
}
