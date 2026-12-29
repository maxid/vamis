import type { ComponentPropertyContract } from '../../component-contract'

interface TransferOptSpec { value: string; labelZh: string; labelEn: string }
interface TransferCoreSpec {
  name: string
  valueType: ComponentPropertyContract['valueType']
  edit: 'auto' | 'custom'
  labelZh: string
  labelEn: string
  options?: readonly TransferOptSpec[]
  defaultValue?: string | boolean
  precision?: number
}

const TRANSFER_CORE_SPECS: readonly TransferCoreSpec[] = [
  { name: "selectMode", valueType: 'string', edit: 'auto', labelZh: "选择模式", labelEn: "Select mode", options: [{ value: "list", labelZh: "普通列表", labelEn: "List" }, { value: "table", labelZh: "表格", labelEn: "Table" }, { value: "tree", labelZh: "树形", labelEn: "Tree" }, { value: "chained", labelZh: "链式级联", labelEn: "Chained" }, { value: "associated", labelZh: "左右关联", labelEn: "Associated" }], defaultValue: "list" },
  { name: "selectTitle", valueType: 'string', edit: 'auto', labelZh: "待选区标题（优先于 leftTitle）", labelEn: "Select pane title (takes priority over leftTitle)" },
  { name: "resultTitle", valueType: 'string', edit: 'auto', labelZh: "结果区标题（优先于 rightTitle）", labelEn: "Result pane title (takes priority over rightTitle)" },
  { name: "leftTitle", valueType: 'string', edit: 'auto', labelZh: "左侧标题别名", labelEn: "Left title alias" },
  { name: "rightTitle", valueType: 'string', edit: 'auto', labelZh: "右侧标题别名", labelEn: "Right title alias" },
  { name: "showArrow", valueType: 'boolean', edit: 'auto', labelZh: "显示中间箭头", labelEn: "Show middle arrow" },
  { name: "sortable", valueType: 'boolean', edit: 'auto', labelZh: "结果支持拖拽排序", labelEn: "Sortable result list" },
  { name: "statistics", valueType: 'boolean', edit: 'auto', labelZh: "显示统计数量", labelEn: "Show statistics counts", defaultValue: true },
  { name: "checkAllLabel", valueType: 'string', edit: 'auto', labelZh: "全选标签文案（树/链式面板）", labelEn: "Check-all label (tree/chained panes)" },
  { name: "noResultsText", valueType: 'string', edit: 'auto', labelZh: "无结果文案（表格/链式面板）", labelEn: "No results text (table/chained panes)" },
  { name: "searchPlaceholder", valueType: 'string', edit: 'auto', labelZh: "左侧搜索占位", labelEn: "Left search placeholder" },
  { name: "resultSearchable", valueType: 'boolean', edit: 'auto', labelZh: "结果区可搜索", labelEn: "Result pane searchable" },
  { name: "resultSearchPlaceholder", valueType: 'string', edit: 'auto', labelZh: "结果搜索占位", labelEn: "Result search placeholder" },
  { name: "resultListModeFollowSelect", valueType: 'boolean', edit: 'auto', labelZh: "结果面板模式跟随选择模式", labelEn: "Result pane mode follows select mode" },
  { name: "searchResultMode", valueType: 'string', edit: 'auto', labelZh: "远程搜索结果模式", labelEn: "Remote search result mode", options: [{ value: "list", labelZh: "列表", labelEn: "List" }, { value: "table", labelZh: "表格", labelEn: "Table" }, { value: "tree", labelZh: "树形", labelEn: "Tree" }, { value: "chained", labelZh: "链式", labelEn: "Chained" }] },
  { name: "leftOptions", valueType: 'array', edit: 'custom', labelZh: "关联模式左侧选项", labelEn: "Associated left options" },
  { name: "leftDefaultValue", valueType: 'string', edit: 'custom', labelZh: "关联模式默认左值", labelEn: "Associated default left value" },
  { name: "leftMode", valueType: 'string', edit: 'auto', labelZh: "关联左侧模式", labelEn: "Associated left mode", options: [{ value: "list", labelZh: "列表", labelEn: "List" }, { value: "tree", labelZh: "树形", labelEn: "Tree" }], defaultValue: "list" },
  { name: "rightMode", valueType: 'string', edit: 'auto', labelZh: "关联右侧模式", labelEn: "Associated right mode", options: [{ value: "list", labelZh: "列表", labelEn: "List" }, { value: "table", labelZh: "表格", labelEn: "Table" }, { value: "tree", labelZh: "树形", labelEn: "Tree" }, { value: "chained", labelZh: "链式", labelEn: "Chained" }], defaultValue: "list" },
  { name: "columns", valueType: 'array', edit: 'custom', labelZh: "表格列配置", labelEn: "Table columns config" },
  { name: "searchResultColumns", valueType: 'array', edit: 'custom', labelZh: "远程搜索结果表格列", labelEn: "Search result table columns" },
  { name: "menuTpl", valueType: 'schema', edit: 'custom', labelZh: "候选选项渲染模板", labelEn: "Option row template" },
  { name: "valueTpl", valueType: 'schema', edit: 'custom', labelZh: "结果项渲染模板", labelEn: "Result item template" },
  { name: "optionClassName", valueType: 'string', edit: 'auto', labelZh: "选项类名", labelEn: "Option class name" },
  { name: "loadingConfig", valueType: 'object', edit: 'custom', labelZh: "树/面板加载配置", labelEn: "Tree/pane loading config" },
  { name: "itemHeight", valueType: 'number', edit: 'auto', labelZh: "虚拟列表项高度（默认 38）", labelEn: "Virtual item height (default 38)", precision: 1 },
  { name: "virtualThreshold", valueType: 'number', edit: 'auto', labelZh: "虚拟滚动阈值（默认 100）", labelEn: "Virtual scroll threshold (default 100)", precision: 1 },
  { name: "showInvalidMatch", valueType: 'boolean', edit: 'auto', labelZh: "标记未匹配的结果项", labelEn: "Highlight unmatched result items" },
  { name: "onlyChildren", valueType: 'boolean', edit: 'auto', labelZh: "树面板仅子节点进入值", labelEn: "Tree pane only children in value" },
  { name: "initiallyOpen", valueType: 'boolean', edit: 'auto', labelZh: "树节点默认展开", labelEn: "Expand tree nodes initially", defaultValue: true },
  { name: "autoCheckChildren", valueType: 'boolean', edit: 'auto', labelZh: "自动勾选子节点", labelEn: "Auto check children nodes", defaultValue: true },
  { name: "autoCancelParent", valueType: 'boolean', edit: 'auto', labelZh: "自动取消父节点", labelEn: "Auto cancel parent node" },
  { name: "deferApi", valueType: 'object', edit: 'custom', labelZh: "树懒加载接口", labelEn: "Tree lazy-load API" },
  { name: "deferField", valueType: 'string', edit: 'auto', labelZh: "懒加载标记字段（默认 defer）", labelEn: "Lazy-load flag field (default defer)" },
  { name: "unfoldedLevel", valueType: 'number', edit: 'auto', labelZh: "树默认展开层级", labelEn: "Default unfolded level", precision: 1 },
  { name: "itemActions", valueType: 'array', edit: 'custom', labelZh: "树节点自定义操作", labelEn: "Custom tree node actions" },
  { name: "pagination", valueType: 'object', edit: 'custom', labelZh: "分页配置（enable 控制开关）", labelEn: "Pagination config (enable flag)" },
]

/** 穿梭器内层 Transfer（含子 Pane）共享自有字段纯工厂；按传入 Pascal 前缀产出全新对象与 labelKey。 */
export function createTransferCoreProperties(prefix: string, options: { exclude?: readonly string[] } = {}): ComponentPropertyContract[] {
  const excluded = new Set(options.exclude || [])
  const out: ComponentPropertyContract[] = []
  for (const spec of TRANSFER_CORE_SPECS) {
    if (excluded.has(spec.name)) continue
    const prop: ComponentPropertyContract = {
      name: spec.name,
      labelKey: `${prefix}.property.${spec.name}`,
      valueType: spec.valueType,
      edit: spec.edit,
    }
    if (spec.defaultValue !== undefined) prop.defaultValue = spec.defaultValue
    if (spec.precision !== undefined) prop.editorPrecision = spec.precision
    if (spec.options) prop.options = spec.options.map((o) => ({ labelKey: `${prefix}.property.${spec.name}.option.${o.value}`, value: o.value }))
    out.push(prop)
  }
  return out
}

export function createTransferCoreLocaleEntries(prefix: string): { zh: Record<string, string>; en: Record<string, string> } {
  const zh: Record<string, string> = {}
  const en: Record<string, string> = {}
  for (const spec of TRANSFER_CORE_SPECS) {
    zh[`${prefix}.property.${spec.name}`] = spec.labelZh
    en[`${prefix}.property.${spec.name}`] = spec.labelEn
    for (const o of spec.options || []) {
      zh[`${prefix}.property.${spec.name}.option.${o.value}`] = o.labelZh
      en[`${prefix}.property.${spec.name}.option.${o.value}`] = o.labelEn
    }
  }
  return { zh, en }
}

export function createTransferPickerTriggerProperties(prefix: string): ComponentPropertyContract[] {
  const sizes = [
    { value: 'xs', labelKey: `${prefix}.property.pickerSize.option.xs` },
    { value: 'sm', labelKey: `${prefix}.property.pickerSize.option.sm` },
    { value: 'md', labelKey: `${prefix}.property.pickerSize.option.md` },
    { value: 'lg', labelKey: `${prefix}.property.pickerSize.option.lg` },
    { value: 'xl', labelKey: `${prefix}.property.pickerSize.option.xl` },
    { value: 'full', labelKey: `${prefix}.property.pickerSize.option.full` },
  ]
  return [
    { name: 'pickerSize', labelKey: `${prefix}.property.pickerSize`, valueType: 'string', edit: 'auto', options: sizes },
    { name: 'borderMode', labelKey: `${prefix}.property.borderMode`, valueType: 'string', edit: 'auto', options: [
      { labelKey: `${prefix}.property.borderMode.option.full`, value: 'full' },
      { labelKey: `${prefix}.property.borderMode.option.half`, value: 'half' },
      { labelKey: `${prefix}.property.borderMode.option.none`, value: 'none' },
    ] },
    { name: 'maxTagCount', labelKey: `${prefix}.property.maxTagCount`, valueType: 'number', edit: 'auto', editorPrecision: 0 },
    { name: 'overflowTagPopover', labelKey: `${prefix}.property.overflowTagPopover`, valueType: 'object', edit: 'custom' },
  ]
}

export function createTransferPickerTriggerLocaleEntries(prefix: string): { zh: Record<string, string>; en: Record<string, string> } {
  return {
    zh: {
      [`${prefix}.property.pickerSize`]: '弹层尺寸',
      [`${prefix}.property.pickerSize.option.xs`]: '超小 xs',
      [`${prefix}.property.pickerSize.option.sm`]: '小 sm',
      [`${prefix}.property.pickerSize.option.md`]: '中 md',
      [`${prefix}.property.pickerSize.option.lg`]: '大 lg',
      [`${prefix}.property.pickerSize.option.xl`]: '超大 xl',
      [`${prefix}.property.pickerSize.option.full`]: '全屏 full',
      [`${prefix}.property.borderMode`]: '边框样式',
      [`${prefix}.property.borderMode.option.full`]: '完整边框',
      [`${prefix}.property.borderMode.option.half`]: '半边框',
      [`${prefix}.property.borderMode.option.none`]: '无边框',
      [`${prefix}.property.maxTagCount`]: '结果标签折叠数量',
      [`${prefix}.property.overflowTagPopover`]: '溢出标签浮层配置',
    },
    en: {
      [`${prefix}.property.pickerSize`]: 'Dialog size',
      [`${prefix}.property.pickerSize.option.xs`]: 'Extra small xs',
      [`${prefix}.property.pickerSize.option.sm`]: 'Small sm',
      [`${prefix}.property.pickerSize.option.md`]: 'Medium md',
      [`${prefix}.property.pickerSize.option.lg`]: 'Large lg',
      [`${prefix}.property.pickerSize.option.xl`]: 'Extra large xl',
      [`${prefix}.property.pickerSize.option.full`]: 'Full width full',
      [`${prefix}.property.borderMode`]: 'Border mode',
      [`${prefix}.property.borderMode.option.full`]: 'Full border',
      [`${prefix}.property.borderMode.option.half`]: 'Half border',
      [`${prefix}.property.borderMode.option.none`]: 'No border',
      [`${prefix}.property.maxTagCount`]: 'Max visible tags',
      [`${prefix}.property.overflowTagPopover`]: 'Overflow tag popover config',
    },
  }
}

export const TRANSFER_RUNTIME_LOCALES = {
  'zh-CN': {
    'Transfer.runtime.columnLabel': '名称',
    'Transfer.runtime.columnValue': '值',
    'Transfer.runtime.searchFailed': '搜索失败',
    'Transfer.runtime.clearSearch': '清空搜索结果',
    'Transfer.runtime.all': '全部',
  },
  'en-US': {
    'Transfer.runtime.columnLabel': 'Label',
    'Transfer.runtime.columnValue': 'Value',
    'Transfer.runtime.searchFailed': 'Search failed',
    'Transfer.runtime.clearSearch': 'Clear search results',
    'Transfer.runtime.all': 'All',
  },
}
