import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('ConditionBuilder')

export const CONDITION_BUILDER_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    'ConditionBuilder.group.basic': '基本',
    'ConditionBuilder.group.fields': '条件字段',
    'ConditionBuilder.group.behavior': '行为与表达式',
    'ConditionBuilder.group.state': '状态',
    'ConditionBuilder.group.validation': '校验',
    'ConditionBuilder.property.value': '默认值（条件组）',
    'ConditionBuilder.property.value.description': '表单初始化时写入字段的条件组对象；缺省使用空条件组',
    'ConditionBuilder.property.fields': '字段定义',
    'ConditionBuilder.property.fields.description':
      '可选条件字段数组，支持 children 分组/嵌套；每项可配 type/operators/options/defaultValue 等',
    'ConditionBuilder.property.formula': '公式配置',
    'ConditionBuilder.property.formula.description':
      '将条件右侧值切换为公式输入（变量、mixedMode、evalMode）',
    'ConditionBuilder.property.showNot': '显示「非」按钮',
    'ConditionBuilder.property.showNot.description': '显示条件组的取反按钮；组数据写入 not: true',
    'ConditionBuilder.property.addBtnVisibleOn': '添加条件按钮显示表达式',
    'ConditionBuilder.property.addBtnVisibleOn.description':
      '按 depth/breadth 表达式控制「添加条件」按钮显示',
    'ConditionBuilder.property.addGroupBtnVisibleOn': '添加条件组按钮显示表达式',
    'ConditionBuilder.property.addGroupBtnVisibleOn.description':
      '按 depth/breadth 表达式控制「添加条件组」按钮显示',
    'ConditionBuilder.property.resetValue': '重置值',
    'ConditionBuilder.property.resetValue.description': 'reset 动作优先恢复的初始条件组',
    'ConditionBuilder.action.clear': '清空',
    'ConditionBuilder.action.clear.description': '清空条件值为空串',
    'ConditionBuilder.action.reset': '重置',
    'ConditionBuilder.action.reset.description': '恢复为初始条件组或 resetValue',
    'ConditionBuilder.action.setValue': '赋值',
    'ConditionBuilder.action.setValue.description': '写入条件组对象（args.value）',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    'ConditionBuilder.group.basic': 'Basic',
    'ConditionBuilder.group.fields': 'Condition fields',
    'ConditionBuilder.group.behavior': 'Behavior & expressions',
    'ConditionBuilder.group.state': 'State',
    'ConditionBuilder.group.validation': 'Validation',
    'ConditionBuilder.property.value': 'Default value (condition group)',
    'ConditionBuilder.property.value.description':
      'Condition group object seeded into the form field; an empty group is used when unset',
    'ConditionBuilder.property.fields': 'Field definitions',
    'ConditionBuilder.property.fields.description':
      'Condition field array; children allow nested groups and items support type/operators/options/defaultValue',
    'ConditionBuilder.property.formula': 'Formula config',
    'ConditionBuilder.property.formula.description':
      'Turns right-hand condition values into formula inputs (variables, mixedMode, evalMode)',
    'ConditionBuilder.property.showNot': 'Show NOT toggle',
    'ConditionBuilder.property.showNot.description': 'Show the NOT toggle for groups; writes not: true',
    'ConditionBuilder.property.addBtnVisibleOn': 'Add condition visibility expression',
    'ConditionBuilder.property.addBtnVisibleOn.description':
      'Expression over depth/breadth controlling the Add condition button',
    'ConditionBuilder.property.addGroupBtnVisibleOn': 'Add group visibility expression',
    'ConditionBuilder.property.addGroupBtnVisibleOn.description':
      'Expression over depth/breadth controlling the Add group button',
    'ConditionBuilder.property.resetValue': 'Reset value',
    'ConditionBuilder.property.resetValue.description': 'Condition group restored first by the reset action',
    'ConditionBuilder.action.clear': 'Clear',
    'ConditionBuilder.action.clear.description': 'Clear the condition value to an empty string',
    'ConditionBuilder.action.reset': 'Reset',
    'ConditionBuilder.action.reset.description': 'Restore the initial condition group or resetValue',
    'ConditionBuilder.action.setValue': 'Set value',
    'ConditionBuilder.action.setValue.description': 'Write a condition group object (args.value)',
  },
}
