import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { OPTIONS_LOCALES } from '../Options.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'
import { createTransferCoreLocaleEntries, createTransferPickerTriggerLocaleEntries } from './transfer-properties'

const hostPair = hostMouseEventLocalePair('TransferPicker')
const corePair = createTransferCoreLocaleEntries('TransferPicker')
const triggerPair = createTransferPickerTriggerLocaleEntries('TransferPicker')

export const TRANSFER_PICKER_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...OPTIONS_LOCALES['zh-CN'],
    ...hostPair.zh,
    ...corePair.zh,
    ...triggerPair.zh,
    "TransferPicker.event.data.data": "事件数据",
    "TransferPicker.event.data.value": "字段值（change 为确认写入的新值，focus/blur 为触发时当前值）",
    "TransferPicker.event.data.item": "首个选中结果选项对象（无选中时为 null）",
    "TransferPicker.event.data.options": "扁平候选叶子选项数组（flatOptions）",
    "TransferPicker.event.data.items": "扁平候选叶子选项数组（同 options，非选中结果）",
    "TransferPicker.event.data.selectedItems": "当前结果对应的选中选项对象数组",
    "TransferPicker.event.change": "值变化",
    "TransferPicker.event.change.description": "在弹层确认（confirmPicker）、doAction clear/reset/setValue 时先经 commitValue 派发；payload 含 value/item/selectedItems 及扁平候选叶子数组 options/items（无 nativeEvent）。preventDefault 阻写 store：确认路径返回 false 使弹窗保持打开且不派随后的 blur。doAction setData 直写不派 change。",
    "TransferPicker.event.focus": "获取焦点",
    "TransferPicker.event.focus.description": "openPicker 打开弹窗时先 void emitNamed(\"focus\") 再冒泡宿主 click（payload 仅 value 与 [name]，无 options/selectedItems，无 nativeEvent），preventDefault 不阻止打开。",
    "TransferPicker.event.blur": "失去焦点",
    "TransferPicker.event.blur.description": "取消弹窗（cancelPicker）或确认写值成功后关闭弹窗时 emitNamed(\"blur\")（payload 仅 value 与 [name]，value 为关闭时当前字段值，无 nativeEvent）；change prevented 取消关闭时不触发 blur。",
    "TransferPicker.property.value": "初始值（拼接串或值数组）",
    "TransferPicker.property.resetValue": "重置回退值（pristine 为空时使用）",
    "TransferPicker.property.readOnly": "只读锁定",
    "TransferPicker.group.basic": "基本",
    "TransferPicker.group.optionData": "选项与数据源",
    "TransferPicker.group.value": "值序列化",
    "TransferPicker.group.selection": "选择与面板行为",
    "TransferPicker.group.search": "搜索与远程检索",
    "TransferPicker.group.panes": "左右面板与关联/树配置",
    "TransferPicker.group.display": "弹层、边框与结果展示",
    "TransferPicker.group.state": "状态",
    "TransferPicker.group.validation": "校验",
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...OPTIONS_LOCALES['en-US'],
    ...hostPair.en,
    ...corePair.en,
    ...triggerPair.en,
    "TransferPicker.event.data.data": "Event data",
    "TransferPicker.event.data.value": "Field value (next value on change; current value on focus/blur)",
    "TransferPicker.event.data.item": "First selected result option object (null when none selected)",
    "TransferPicker.event.data.options": "Flat candidate leaf options array (flatOptions)",
    "TransferPicker.event.data.items": "Flat candidate leaf options array (same as options, NOT selected items)",
    "TransferPicker.event.data.selectedItems": "Selected result option objects array",
    "TransferPicker.event.change": "Change",
    "TransferPicker.event.change.description": "Dispatched by commitValue before dialog confirm or doAction clear/reset/setValue writes. Payload has value/item/selectedItems and flat leaf candidate arrays options/items (no nativeEvent). preventDefault blocks store write: on confirm it keeps dialog open and skips the subsequent blur. doAction setData writes directly without change.",
    "TransferPicker.event.focus": "Focus",
    "TransferPicker.event.focus.description": "Emitted first via void emitNamed(\"focus\") in openPicker before host click bubbles (payload only value and [name], no options/selectedItems, no nativeEvent); preventDefault does not block opening.",
    "TransferPicker.event.blur": "Blur",
    "TransferPicker.event.blur.description": "Emitted by cancelPicker or after successful confirm write when closing dialog (payload only value and [name] with current value at close, no nativeEvent); not fired when prevented change keeps confirm dialog open.",
    "TransferPicker.property.value": "Initial value (string or array)",
    "TransferPicker.property.resetValue": "Reset fallback value (used when pristine is undefined)",
    "TransferPicker.property.readOnly": "Read-only lock",
    "TransferPicker.group.basic": "Basic",
    "TransferPicker.group.optionData": "Options & source",
    "TransferPicker.group.value": "Value serialization",
    "TransferPicker.group.selection": "Selection & pane behavior",
    "TransferPicker.group.search": "Search & remote query",
    "TransferPicker.group.panes": "Panes, association & tree",
    "TransferPicker.group.display": "Dialog, border & result display",
    "TransferPicker.group.state": "State",
    "TransferPicker.group.validation": "Validation",
  },
}
