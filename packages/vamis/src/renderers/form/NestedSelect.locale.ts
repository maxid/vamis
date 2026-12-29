import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { OPTIONS_LOCALES } from '../Options.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'
import { optionDataSchemaLocalePair } from '../options-contract-shared'

const hostPair = hostMouseEventLocalePair('NestedSelect')
const dataPair = optionDataSchemaLocalePair('NestedSelect', '字段值（按 dumpOptionsValue 序列化）', 'Field value (serialized via dumpOptionsValue)')

export const NESTED_SELECT_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'NestedSelect.runtime.noResultsText': '未找到任何结果',
  },
  'en-US': {
    'NestedSelect.runtime.noResultsText': 'No results found',
  },
}

export const NESTED_SELECT_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...OPTIONS_LOCALES['zh-CN'],
    ...hostPair.zh,
    ...dataPair.zh,
    "NestedSelect.property.value": "初始值",
    "NestedSelect.property.resetValue": "重置/清空回退值",
    "NestedSelect.property.withChildren": "选中包含子节点值",
    "NestedSelect.property.onlyChildren": "仅子节点进入值",
    "NestedSelect.property.onlyLeaf": "仅叶子可选",
    "NestedSelect.property.cascade": "级联模式（父子路径）",
    "NestedSelect.property.hideNodePathLabel": "隐藏层级路径标签",
    "NestedSelect.property.checkAllLabel": "全选项文案",
    "NestedSelect.property.noResultsText": "搜索无结果文案",
    "NestedSelect.property.menuClassName": "列菜单类名",
    "NestedSelect.property.maxTagCount": "最大标签数",
    "NestedSelect.property.overflowTagPopover": "溢出标签浮层配置",
    "NestedSelect.event.change": "值变化",
    "NestedSelect.event.change.description": "由 NestedSelect 选择/标签移除/清空按钮/doAction clear 经 ctl.commit 派发（dumpOptionsValue 序列化，单选 joinValues 或 extractValue 取 value 字段，否则完整 option 对象；多选按 joinValues/extractValue 组合拼接或数组），payload 含 value/options/items/selectedItems 与 [name]，无 nativeEvent，preventDefault 阻止写表单值（单选 pickSingle 随后仍 closeMenu）。doAction reset/setValue 与挂载 selectFirst 直写不派 change。",
    "NestedSelect.event.focus": "获取焦点",
    "NestedSelect.event.focus.description": "useOptionsControl watch(open) 在 ctl.open 变为 true（触发器点击/空格/搜索框 focus）时异步派发，payload 含当前 value/options/items/selectedItems（无 nativeEvent），preventDefault 不阻止打开。",
    "NestedSelect.event.blur": "失去焦点",
    "NestedSelect.event.blur.description": "useOptionsControl watch(open) 在 ctl.open 变为 false（选中关闭/外部点击关闭）时异步派发，payload 为当前 value 与选项快照（无 nativeEvent），preventDefault 不回滚关闭。",
    "NestedSelect.group.basic": "基本",
    "NestedSelect.group.option": "选项与数据源",
    "NestedSelect.group.selection": "级联与多选行为",
    "NestedSelect.group.value": "值序列化",
    "NestedSelect.group.search": "搜索与全选",
    "NestedSelect.group.display": "显示与清空",
    "NestedSelect.group.state": "状态",
    "NestedSelect.group.validation": "校验",
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...OPTIONS_LOCALES['en-US'],
    ...hostPair.en,
    ...dataPair.en,
    "NestedSelect.property.value": "Initial value",
    "NestedSelect.property.resetValue": "Reset / clear fallback value",
    "NestedSelect.property.withChildren": "Include children in value",
    "NestedSelect.property.onlyChildren": "Only child nodes in value",
    "NestedSelect.property.onlyLeaf": "Only leaf nodes selectable",
    "NestedSelect.property.cascade": "Cascade (ancestor path) mode",
    "NestedSelect.property.hideNodePathLabel": "Hide path labels",
    "NestedSelect.property.checkAllLabel": "Check all label",
    "NestedSelect.property.noResultsText": "No results text",
    "NestedSelect.property.menuClassName": "Column menu class",
    "NestedSelect.property.maxTagCount": "Max tag count",
    "NestedSelect.property.overflowTagPopover": "Overflow tag popover config",
    "NestedSelect.event.change": "Change",
    "NestedSelect.event.change.description": "Dispatched via ctl.commit on select, tag remove, clear button, or doAction clear (dumpOptionsValue serialization; payload has value/options/items/selectedItems and [name], no nativeEvent). preventDefault blocks form store write (pickSingle still closes menu afterwards). doAction reset/setValue write directly without change.",
    "NestedSelect.event.focus": "Focus",
    "NestedSelect.event.focus.description": "Dispatched asynchronously by useOptionsControl watch(open) when ctl.open becomes true; payload has current value/options/items/selectedItems and no nativeEvent; preventDefault does not block opening.",
    "NestedSelect.event.blur": "Blur",
    "NestedSelect.event.blur.description": "Dispatched asynchronously by useOptionsControl watch(open) when ctl.open becomes false; payload has current value and option snapshot without nativeEvent; preventDefault does not roll back closing.",
    "NestedSelect.group.basic": "Basic",
    "NestedSelect.group.option": "Options & source",
    "NestedSelect.group.selection": "Cascade & selection",
    "NestedSelect.group.value": "Value serialization",
    "NestedSelect.group.search": "Search & check all",
    "NestedSelect.group.display": "Display & clear",
    "NestedSelect.group.state": "State",
    "NestedSelect.group.validation": "Validation",
  },
}
