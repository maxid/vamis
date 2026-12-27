import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'

export const FORMULA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    'Formula.group.basic': '基本',
    'Formula.group.compute': '公式计算',
    'Formula.group.state': '状态',
    'Formula.property.id': '组件 ID（动作 target 标识）',
    'Formula.property.formula': '公式表达式',
    'Formula.property.value': '默认值 / 备用公式',
    'Formula.property.condition': '作用条件表达式',
    'Formula.property.initSet': '初始应用',
    'Formula.property.autoSet': '数据变化自动应用',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    'Formula.group.basic': 'Basic',
    'Formula.group.compute': 'Formula computation',
    'Formula.group.state': 'State',
    'Formula.property.id': 'Component ID (action target)',
    'Formula.property.formula': 'Formula expression',
    'Formula.property.value': 'Default / fallback formula',
    'Formula.property.condition': 'Apply condition',
    'Formula.property.initSet': 'Apply on init',
    'Formula.property.autoSet': 'Auto apply on data change',
  },
}
