import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'

export const UUID_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    'Uuid.property.length': '生成长度',
    'Uuid.group.basic': '基本',
    'Uuid.group.state': '状态',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    'Uuid.property.length': 'Generated length',
    'Uuid.group.basic': 'Basic',
    'Uuid.group.state': 'State',
  },
}
