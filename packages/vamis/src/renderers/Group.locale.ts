import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from './FormItem.locale'
import { hostMouseEventLocalePair } from './host-mouse-events'

const hostPair = hostMouseEventLocalePair('Group')

export const GROUP_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    'Group.property.body': '子表单项集合',
    'Group.property.direction': '排列方向',
    'Group.property.direction.option.horizontal': '横向排列',
    'Group.property.direction.option.vertical': '纵向排列',
    'Group.property.gap': '间隔大小',
    'Group.property.gap.option.xs': '极小',
    'Group.property.gap.option.sm': '小',
    'Group.property.gap.option.normal': '常规',
    'Group.property.subFormMode': '子表单项模式',
    'Group.property.subFormMode.option.normal': '上下布局',
    'Group.property.subFormMode.option.inline': '行内布局',
    'Group.property.subFormMode.option.horizontal': '水平布局',
    'Group.group.basic': '基本',
    'Group.group.layout': '布局与列',
    'Group.group.labelStyle': '标签样式',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    'Group.property.body': 'Child form items',
    'Group.property.direction': 'Direction',
    'Group.property.direction.option.horizontal': 'Horizontal',
    'Group.property.direction.option.vertical': 'Vertical',
    'Group.property.gap': 'Gap size',
    'Group.property.gap.option.xs': 'Extra small',
    'Group.property.gap.option.sm': 'Small',
    'Group.property.gap.option.normal': 'Normal',
    'Group.property.subFormMode': 'Child form mode',
    'Group.property.subFormMode.option.normal': 'Normal',
    'Group.property.subFormMode.option.inline': 'Inline',
    'Group.property.subFormMode.option.horizontal': 'Horizontal layout',
    'Group.group.basic': 'Basic',
    'Group.group.layout': 'Layout & columns',
    'Group.group.labelStyle': 'Label style',
  },
}
