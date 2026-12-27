import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('InputGroup')

export const INPUT_GROUP_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    'InputGroup.group.basic': '基本',
    'InputGroup.group.children': '组合子项与校验提示',
    'InputGroup.property.body': '子控件 Schema 列表（优先于 controls）',
    'InputGroup.property.controls': '子控件 Schema 列表（body 未设置时回退）',
    'InputGroup.property.validationConfig': '校验提示配置（errorMode / delimiter）',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    'InputGroup.group.basic': 'Basic',
    'InputGroup.group.children': 'Child controls & validation errors',
    'InputGroup.property.body': 'Child Schema list (takes precedence over controls)',
    'InputGroup.property.controls': 'Child Schema list (fallback when body unset)',
    'InputGroup.property.validationConfig': 'Validation display config (errorMode / delimiter)',
  },
}
