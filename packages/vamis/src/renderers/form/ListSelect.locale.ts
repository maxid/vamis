import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { OPTIONS_LOCALES } from '../Options.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'
import { optionDataSchemaLocalePair } from '../options-contract-shared'

const hostPair = hostMouseEventLocalePair('ListSelect')
const dataPair = optionDataSchemaLocalePair('ListSelect', '点选后的值（单选单值，多选按 joinValues/extractValue 拼接或数组/对象数组）', 'Picked value (scalar for single, joined string or value/object array for multiple per joinValues/extractValue)')

export const LIST_SELECT_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'ListSelect.runtime.optionIndex': '选项{{index}}',
  },
  'en-US': {
    'ListSelect.runtime.optionIndex': 'Option {{index}}',
  },
}

export const LIST_SELECT_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...OPTIONS_LOCALES['zh-CN'],
    ...hostPair.zh,
    ...dataPair.zh,
    'ListSelect.event.change': '值变化',
    'ListSelect.event.change.description': '点击卡片（非内嵌 a/button 目标）调用 ctl.toggle，写表单域前派发一次 change（value/options/items/selectedItems 与同名字段，无 nativeEvent）；preventDefault 阻止写值；双击卡片且 submitOnDBClick:true 时 toggle 完成后提交父表单（表单自身派 submit 事件）',
    'ListSelect.group.basic': '基本',
    'ListSelect.group.options': '选项数据',
    'ListSelect.group.behavior': '选择行为与值',
    'ListSelect.group.display': '卡片模板与类名',
    'ListSelect.group.layout': '表单布局与静态',
    'ListSelect.group.state': '状态',
    'ListSelect.group.validation': '校验',
    'ListSelect.group.appearance': '基本样式',
    'ListSelect.property.itemSchema': '卡片自定义模板',
    'ListSelect.property.activeItemSchema': '激活卡片模板',
    'ListSelect.property.imageClassName': '图片容器类名',
    'ListSelect.property.itemClassName': '卡片项类名',
    'ListSelect.property.listClassName': '卡片列表容器类名',
    'ListSelect.property.submitOnDBClick': '双击提交表单',
    'ListSelect.property.readOnly': '只读',
    'ListSelect.property.readOnlyOn': '条件只读',
    'ListSelect.property.value': '初始值',
    'ListSelect.property.resetValue': '清空回退值',
    ...LIST_SELECT_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...OPTIONS_LOCALES['en-US'],
    ...hostPair.en,
    ...dataPair.en,
    'ListSelect.event.change': 'Value change',
    'ListSelect.event.change.description': 'Dispatched once before store write via ctl.toggle on card click (excluding inner a/button targets; value/options/items/selectedItems and same-name key, no nativeEvent); preventDefault blocks write; double click with submitOnDBClick:true submits parent form after toggle (form dispatches its own submit event)',
    'ListSelect.group.basic': 'Basic',
    'ListSelect.group.options': 'Options data',
    'ListSelect.group.behavior': 'Selection behavior',
    'ListSelect.group.display': 'Card templates & classes',
    'ListSelect.group.layout': 'Form layout & static',
    'ListSelect.group.state': 'State',
    'ListSelect.group.validation': 'Validation',
    'ListSelect.group.appearance': 'Basic styles',
    'ListSelect.property.itemSchema': 'Item custom schema',
    'ListSelect.property.activeItemSchema': 'Active item schema',
    'ListSelect.property.imageClassName': 'Image wrapper class',
    'ListSelect.property.itemClassName': 'Card item class',
    'ListSelect.property.listClassName': 'List container class',
    'ListSelect.property.submitOnDBClick': 'Submit on double click',
    'ListSelect.property.readOnly': 'Read-only',
    'ListSelect.property.readOnlyOn': 'Conditional read-only',
    'ListSelect.property.value': 'Initial value',
    'ListSelect.property.resetValue': 'Reset value on clear',
    ...LIST_SELECT_RUNTIME_LOCALES['en-US'],
  },
}
