import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('InputSubForm')

export const INPUT_SUB_FORM_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'SubForm.staticSeparator': '、',
  },
  'en-US': {
    'SubForm.staticSeparator': ', ',
  },
}

export const INPUT_SUB_FORM_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    'InputSubForm.group.basic': '基本',
    'InputSubForm.group.form': '子表单 Schema 与摘要',
    'InputSubForm.group.behavior': '增删、数量与拖拽',
    'InputSubForm.group.classes': '自定义类名',
    'InputSubForm.property.form': '子表单 form Schema（form.body / 弹层配置）',
    'InputSubForm.property.value': '默认值（单选对象 / 多选对象数组）',
    'InputSubForm.property.multiple': '多值数组模式',
    'InputSubForm.property.addable': '允许新增',
    'InputSubForm.property.removable': '允许删除',
    'InputSubForm.property.minLength': '最少份数（0 不限，多值模式生效）',
    'InputSubForm.property.maxLength': '最多份数（0 不限，多值模式生效）',
    'InputSubForm.property.labelField': '摘要字段名（默认 label）',
    'InputSubForm.property.btnLabel': '行标签模板（优先于 labelField，支持 ${}）',
    'InputSubForm.property.addButtonText': '新增按钮文字（空则默认词包）',
    'InputSubForm.property.draggable': '允许拖拽排序',
    'InputSubForm.property.draggableTip': '拖拽提示文字（显式配置才展示）',
    'InputSubForm.property.readOnly': '只读',
    'InputSubForm.property.resetValue': '重置值（对象或数组）',
    'InputSubForm.property.addButtonClassName': '新增按钮类名',
    'InputSubForm.property.itemClassName': '值行类名',
    'InputSubForm.property.itemsClassName': '值列表容器类名',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    'InputSubForm.group.basic': 'Basic',
    'InputSubForm.group.form': 'Form schema & summary',
    'InputSubForm.group.behavior': 'Add/remove, count & drag',
    'InputSubForm.group.classes': 'Custom classes',
    'InputSubForm.property.form': 'Sub form schema (form.body / dialog config)',
    'InputSubForm.property.value': 'Default value (object or array of objects)',
    'InputSubForm.property.multiple': 'Multiple (array value) mode',
    'InputSubForm.property.addable': 'Allow adding',
    'InputSubForm.property.removable': 'Allow removing',
    'InputSubForm.property.minLength': 'Min items (0 = unlimited, multiple only)',
    'InputSubForm.property.maxLength': 'Max items (0 = unlimited, multiple only)',
    'InputSubForm.property.labelField': 'Summary label field (default label)',
    'InputSubForm.property.btnLabel': 'Row label template (wins over labelField, ${})',
    'InputSubForm.property.addButtonText': 'Add button text (default locale label when empty)',
    'InputSubForm.property.draggable': 'Allow drag sorting',
    'InputSubForm.property.draggableTip': 'Drag sorting hint (shown when explicitly set)',
    'InputSubForm.property.readOnly': 'Read-only',
    'InputSubForm.property.resetValue': 'Reset value (object or array)',
    'InputSubForm.property.addButtonClassName': 'Add button class',
    'InputSubForm.property.itemClassName': 'Row item class',
    'InputSubForm.property.itemsClassName': 'Items container class',
  },
}

Object.assign(INPUT_SUB_FORM_LOCALES['zh-CN'], INPUT_SUB_FORM_RUNTIME_LOCALES['zh-CN'])
Object.assign(INPUT_SUB_FORM_LOCALES['en-US'], INPUT_SUB_FORM_RUNTIME_LOCALES['en-US'])
