import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('InputRichText')

export const INPUT_RICH_TEXT_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'InputRichText.runtime.placeholder': '输入 HTML / 纯文本（精简富文本，未引入 TinyMCE）',
    'InputRichText.runtime.hint': '精简实现：多行文本，不加载 TinyMCE / Froala。',
  },
  'en-US': {
    'InputRichText.runtime.placeholder': 'Enter HTML / plain text (lightweight rich text, no TinyMCE)',
    'InputRichText.runtime.hint': 'Lightweight implementation: multi-line text without TinyMCE / Froala.',
  },
}

export const INPUT_RICH_TEXT_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    'InputRichText.group.basic': '基本',
    'InputRichText.group.content': '内容',
    'InputRichText.group.state': '状态',
    'InputRichText.group.validation': '校验',
    'InputRichText.property.value': '富文本内容',
    ...INPUT_RICH_TEXT_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    'InputRichText.group.basic': 'Basic',
    'InputRichText.group.content': 'Content',
    'InputRichText.group.state': 'State',
    'InputRichText.group.validation': 'Validation',
    'InputRichText.property.value': 'Rich text content',
    ...INPUT_RICH_TEXT_RUNTIME_LOCALES['en-US'],
  },
}
