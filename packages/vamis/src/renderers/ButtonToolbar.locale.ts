import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from './FormItem.locale'
import { hostMouseEventLocalePair } from './host-mouse-events'

const hostPair = hostMouseEventLocalePair('ButtonToolbar')

export const BUTTON_TOOLBAR_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    'ButtonToolbar.property.buttons': '按钮列表',
    'ButtonToolbar.property.body': '按钮内容别名',
    'ButtonToolbar.group.basic': '按钮与标题',
    'ButtonToolbar.group.validation': '校验',
    'ButtonToolbar.group.appearanceFormItem': '表单项外观',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    'ButtonToolbar.property.buttons': 'Buttons',
    'ButtonToolbar.property.body': 'Body alias for buttons',
    'ButtonToolbar.group.basic': 'Buttons & label',
    'ButtonToolbar.group.validation': 'Validation',
    'ButtonToolbar.group.appearanceFormItem': 'Form item appearance',
  },
}
