import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { INPUT_TEXT_EVENT_LOCALES } from '../InputText.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('Textarea')

export const TEXTAREA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    'Textarea.event.data.data': '事件数据',
    'Textarea.event.data.value': '当前文本内容',
    'Textarea.event.change': '值变化',
    'Textarea.event.change.description': '输入、点击清空或清空后悔时触发；输入时 preventDefault 回滚输入框且不落库，清空按钮时阻止回填并撤销本次后悔栈记录；仅原生输入触发带 context.nativeEvent',
    'Textarea.event.focus': '获取焦点',
    'Textarea.event.focus.description': '聚焦时触发，event.data.value 为聚焦时字段原值，preventDefault 不改聚焦状态',
    'Textarea.event.blur': '失去焦点',
    'Textarea.event.blur.description': '失焦时触发；trimContents 默认先去首尾空格并写回再派发 blur，blur 的 preventDefault 不回滚去空格结果',
    'Textarea.group.basic': '基本',
    'Textarea.group.input': '输入设置',
    'Textarea.property.minRows': '最小行数',
    'Textarea.property.maxRows': '最大行数',
    'Textarea.property.maxLength': '最大字数',
    'Textarea.property.minLength': '最小字数',
    'Textarea.property.showCounter': '显示字数统计',
    'Textarea.property.trimContents': '失焦去除首尾空格',
    'Textarea.property.clearable': '可清除',
    'Textarea.property.resetValue': '清除回填值',
    'Textarea.property.readOnly': '只读',
    'Textarea.property.value': '默认值',
    'Textarea.property.borderMode': '边框模式',
    'Textarea.property.borderMode.option.full': '完整边框',
    'Textarea.property.borderMode.option.half': '半边框',
    'Textarea.property.borderMode.option.none': '无边框',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    'Textarea.event.data.data': 'Event data',
    'Textarea.event.data.value': 'Current text content',
    'Textarea.event.change': 'Value change',
    'Textarea.event.change.description': 'Fired on typing, clear button or undo after clear; input preventDefault restores DOM value and skips store write, clear preventDefault skips resetValue and pops undo entry; context.nativeEvent present only on native input',
    'Textarea.event.focus': 'Focus',
    'Textarea.event.focus.description': 'Fired on focus with the current raw field value in event.data.value; preventDefault does not alter focus state',
    'Textarea.event.blur': 'Blur',
    'Textarea.event.blur.description': 'Fired on blur; trimContents (default true) trims and writes back before emitting blur, and blur preventDefault does not roll back trimming',
    'Textarea.group.basic': 'Basic',
    'Textarea.group.input': 'Input settings',
    'Textarea.property.minRows': 'Minimum rows',
    'Textarea.property.maxRows': 'Maximum rows',
    'Textarea.property.maxLength': 'Max character length',
    'Textarea.property.minLength': 'Min character length',
    'Textarea.property.showCounter': 'Show character counter',
    'Textarea.property.trimContents': 'Trim whitespace on blur',
    'Textarea.property.clearable': 'Clearable',
    'Textarea.property.resetValue': 'Value after clear',
    'Textarea.property.readOnly': 'Read-only',
    'Textarea.property.value': 'Default value',
    'Textarea.property.borderMode': 'Border mode',
    'Textarea.property.borderMode.option.full': 'Full border',
    'Textarea.property.borderMode.option.half': 'Half border',
    'Textarea.property.borderMode.option.none': 'No border',
  },
}

export const TEXTAREA_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'InputText.runtime.clear': INPUT_TEXT_EVENT_LOCALES['zh-CN']['InputText.runtime.clear'],
  },
  'en-US': {
    'InputText.runtime.clear': INPUT_TEXT_EVENT_LOCALES['en-US']['InputText.runtime.clear'],
  },
}

Object.assign(TEXTAREA_LOCALES['zh-CN'], TEXTAREA_RUNTIME_LOCALES['zh-CN'])
Object.assign(TEXTAREA_LOCALES['en-US'], TEXTAREA_RUNTIME_LOCALES['en-US'])
