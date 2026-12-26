import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from './FormItem.locale'

const CONTROL_OWN_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Control.property.body': '包裹内容（body）',
    'Control.group.body': '包裹内容',
    'Control.property.control': '包裹内容别名（control）',
    'Control.event.click': '点击',
    'Control.event.click.description': '点击 Control 表单项外壳时触发',
    'Control.event.mouseenter': '鼠标移入',
    'Control.event.mouseenter.description': '鼠标移入 Control 表单项外壳时触发',
    'Control.event.mouseleave': '鼠标移出',
    'Control.event.mouseleave.description': '鼠标移出 Control 表单项外壳时触发',
    'Control.event.data.context': '上下文',
    'Control.event.data.nativeEvent': '鼠标事件对象',
  },
  'en-US': {
    'Control.property.body': 'Wrapped body',
    'Control.group.body': 'Wrapped content',
    'Control.property.control': 'Wrapped control alias',
    'Control.event.click': 'Click',
    'Control.event.click.description': 'Triggered when clicking the Control form item shell',
    'Control.event.mouseenter': 'Mouse enter',
    'Control.event.mouseenter.description': 'Triggered when the pointer enters the Control form item shell',
    'Control.event.mouseleave': 'Mouse leave',
    'Control.event.mouseleave.description': 'Triggered when the pointer leaves the Control form item shell',
    'Control.event.data.context': 'Context',
    'Control.event.data.nativeEvent': 'Mouse event object',
  },
}

export const CONTROL_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': { ...FORM_ITEM_LOCALES['zh-CN'], ...CONTROL_OWN_LOCALES['zh-CN'] },
  'en-US': { ...FORM_ITEM_LOCALES['en-US'], ...CONTROL_OWN_LOCALES['en-US'] },
}
