import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'

export const HIDDEN_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    'Hidden.property.value': '默认值',
    'Hidden.group.basic': '基本',
    'Hidden.group.state': '状态',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    'Hidden.property.value': 'Default value',
    'Hidden.group.basic': 'Basic',
    'Hidden.group.state': 'State & visibility',
  },
}
