import type { LocaleConfig } from '@maxid-open/vamis-core'
import type {
  ComponentContractScalar,
  ComponentPropertyContract,
} from '../component-contract'

/**
 * 表格列模型共享契约片段（Table / Table2 共用）。
 *
 * - Table 与 Table2 的 `columns` 都是数组 custom 属性：面板保留单个列表编辑器承载顶层列，
 *   列内部字段（label/name/fixed/quickEdit…）由本片段统一描述，不升为组件顶层契约属性。
 * - `TableColumnPlugin` 继续负责画布树上单个 `__table-column` 节点的专属面板；组件契约只描述
 *   `columns` 这个整体属性及其顶层数据字段，两者职责不重叠。
 * - labelKey 由 canonical 大写前缀生成：Table.column.<field> / Table2.column.<field>。
 */
export interface TableColumnFieldOptionSpec {
  value: string
  zh: string
  en: string
}

export interface TableColumnFieldSpec {
  name: string
  zh: string
  en: string
  valueType: ComponentPropertyContract['valueType']
  editor: 'text' | 'switch' | 'select' | 'json'
  defaultValue?: ComponentContractScalar
  options?: readonly TableColumnFieldOptionSpec[]
}

const ALIGN_OPTIONS: readonly TableColumnFieldOptionSpec[] = [
  { value: 'left', zh: '左对齐', en: 'Left' },
  { value: 'right', zh: '右对齐', en: 'Right' },
  { value: 'center', zh: '居中', en: 'Center' },
  { value: 'justify', zh: '两端对齐', en: 'Justify' },
]

const V_ALIGN_OPTIONS: readonly TableColumnFieldOptionSpec[] = [
  { value: 'top', zh: '顶部对齐', en: 'Top' },
  { value: 'middle', zh: '垂直居中', en: 'Middle' },
  { value: 'bottom', zh: '底部对齐', en: 'Bottom' },
]

const FIXED_OPTIONS: readonly TableColumnFieldOptionSpec[] = [
  { value: 'left', zh: '固定在左', en: 'Fixed left' },
  { value: 'right', zh: '固定在右', en: 'Fixed right' },
  { value: 'none', zh: '不固定', en: 'Not fixed' },
]

const TEXT_OVERFLOW_OPTIONS: readonly TableColumnFieldOptionSpec[] = [
  { value: 'default', zh: '默认换行', en: 'Default' },
  { value: 'ellipsis', zh: '省略并弹出', en: 'Ellipsis with popover' },
  { value: 'noWrap', zh: '不换行', en: 'No wrap' },
]

export const TABLE_COLUMN_FIELD_SPECS: readonly TableColumnFieldSpec[] = [
  { name: 'label', zh: '列名', en: 'Column label', valueType: 'string', editor: 'text' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', editor: 'text' },
  { name: 'title', zh: '列标题', en: 'Column title', valueType: 'string', editor: 'text' },
  { name: 'type', zh: '列类型', en: 'Column type', valueType: 'string', editor: 'text' },
  { name: 'width', zh: '列宽', en: 'Column width', valueType: 'string', editor: 'text' },
  { name: 'align', zh: '水平对齐', en: 'Align', valueType: 'string', editor: 'select', options: ALIGN_OPTIONS },
  { name: 'headerAlign', zh: '表头对齐', en: 'Header align', valueType: 'string', editor: 'select', options: ALIGN_OPTIONS },
  { name: 'vAlign', zh: '垂直对齐', en: 'Vertical align', valueType: 'string', editor: 'select', options: V_ALIGN_OPTIONS },
  { name: 'fixed', zh: '固定列', en: 'Fixed column', valueType: 'string', editor: 'select', options: FIXED_OPTIONS },
  { name: 'sortable', zh: '可排序', en: 'Sortable', valueType: 'boolean', editor: 'switch' },
  { name: 'sorter', zh: '排序表达式', en: 'Sorter expression', valueType: 'string', editor: 'text' },
  { name: 'searchable', zh: '可搜索', en: 'Searchable', valueType: 'schema', editor: 'json' },
  { name: 'filterable', zh: '可筛选', en: 'Filterable', valueType: 'object', editor: 'json' },
  { name: 'filters', zh: '筛选项', en: 'Filters', valueType: 'array', editor: 'json' },
  { name: 'quickEdit', zh: '快速编辑', en: 'Quick edit', valueType: 'object', editor: 'json' },
  { name: 'copyable', zh: '可复制', en: 'Copyable', valueType: 'object', editor: 'json' },
  { name: 'popOver', zh: '弹出框', en: 'Popover', valueType: 'schema', editor: 'json' },
  { name: 'remark', zh: '表头提示', en: 'Header remark', valueType: 'schema', editor: 'json' },
  { name: 'textOverflow', zh: '文本溢出', en: 'Text overflow', valueType: 'string', editor: 'select', options: TEXT_OVERFLOW_OPTIONS },
  { name: 'toggled', zh: '默认显示', en: 'Visible by default', valueType: 'boolean', editor: 'switch', defaultValue: true },
  { name: 'toggable', zh: '允许列显隐', en: 'Togglable', valueType: 'boolean', editor: 'switch', defaultValue: true },
  { name: 'breakpoint', zh: '响应式断点', en: 'Breakpoint', valueType: 'string', editor: 'text' },
  { name: 'groupName', zh: '分组名', en: 'Group name', valueType: 'string', editor: 'text' },
  { name: 'children', zh: '子列', en: 'Child columns', valueType: 'array', editor: 'json' },
  { name: 'className', zh: '列类名', en: 'Column class name', valueType: 'string', editor: 'text' },
  { name: 'classNameExpr', zh: '列类名表达式', en: 'Column class expression', valueType: 'string', editor: 'text' },
  { name: 'labelClassName', zh: '表头类名', en: 'Header class name', valueType: 'string', editor: 'text' },
  { name: 'style', zh: '单元格样式', en: 'Cell style', valueType: 'object', editor: 'json' },
  { name: 'innerStyle', zh: '单元格内部样式', en: 'Inner style', valueType: 'object', editor: 'json' },
  { name: 'backgroundScale', zh: '背景色阶', en: 'Background scale', valueType: 'string', editor: 'text' },
]

/** `columns` 列表编辑器里展示的紧凑列字段（与 Expansion 共用，其他列字段走单列节点插件/JSON）。 */
export const TABLE_COLUMNS_EDITOR_FIELD_KEYS = ['label', 'name'] as const

export function tableColumnFieldSpec(name: string): TableColumnFieldSpec | undefined {
  return TABLE_COLUMN_FIELD_SPECS.find((spec) => spec.name === name)
}

/** 紧凑列列表编辑器的字段配置（带 labelKey，供 ListItemsEditor 随语言切换）。 */
export function tableColumnsEditorFields(prefix: string): Array<{ key: string; label: string; labelKey: string }> {
  return TABLE_COLUMNS_EDITOR_FIELD_KEYS.map((key) => {
    const spec = tableColumnFieldSpec(key)
    if (!spec) throw new Error(`Unknown table column field spec: ${key}`)
    return { key, label: spec.zh, labelKey: `${prefix}.column.${key}` }
  })
}

export function createTableColumnsProperty(
  prefix: string,
  options: {
    labelKey?: string
    descriptionKey?: string
  } = {},
): ComponentPropertyContract {
  return {
    name: 'columns',
    labelKey: options.labelKey || `${prefix}.property.columns`,
    ...(options.descriptionKey ? { descriptionKey: options.descriptionKey } : {}),
    valueType: 'array',
    edit: 'custom',
  }
}

/** 表格列字段能力片段原始双语词包：prefix.column.<field> 与选项键。纯函数，不注册 locale。 */
export function createTableColumnLocalePair(
  prefix: string,
  specs: readonly TableColumnFieldSpec[] = TABLE_COLUMN_FIELD_SPECS,
): Record<string, LocaleConfig> {
  const zh: LocaleConfig = {}
  const en: LocaleConfig = {}
  for (const spec of specs) {
    zh[`${prefix}.column.${spec.name}`] = spec.zh
    en[`${prefix}.column.${spec.name}`] = spec.en
    for (const option of spec.options || []) {
      zh[`${prefix}.column.${spec.name}.option.${option.value}`] = option.zh
      en[`${prefix}.column.${spec.name}.option.${option.value}`] = option.en
    }
  }
  return { 'zh-CN': zh, 'en-US': en }
}

/**
 * TableView 的静态列视图配置片段（cols / trs / tds）。Table / Table2 的 columns 是动态列模型，
 * TableView 的 cols 是列样式声明（span/style），两者不混用；该片段作为 cols/trs 的列视图能力说明。
 */
export interface TableViewFieldCapacitySpec {
  name: string
  zh: string
  en: string
  valueType: ComponentPropertyContract['valueType']
  scope: 'column' | 'row' | 'cell'
}

export const TABLE_VIEW_COLUMN_CAPACITIES: readonly TableViewFieldCapacitySpec[] = [
  { name: 'span', zh: '跨列数', en: 'Column span', valueType: 'number', scope: 'column' },
  { name: 'style', zh: '列样式', en: 'Column style', valueType: 'object', scope: 'column' },
]

export const TABLE_VIEW_ROW_CAPACITIES: readonly TableViewFieldCapacitySpec[] = [
  { name: 'height', zh: '行高', en: 'Row height', valueType: 'string', scope: 'row' },
  { name: 'background', zh: '行背景色', en: 'Row background', valueType: 'string', scope: 'row' },
  { name: 'tds', zh: '单元格集合', en: 'Cells', valueType: 'array', scope: 'row' },
  { name: 'visibleOn', zh: '显示条件', en: 'Visible on', valueType: 'string', scope: 'row' },
]

export const TABLE_VIEW_CELL_CAPACITIES: readonly TableViewFieldCapacitySpec[] = [
  { name: 'background', zh: '单元格背景色', en: 'Cell background', valueType: 'string', scope: 'cell' },
  { name: 'color', zh: '文字颜色', en: 'Text color', valueType: 'string', scope: 'cell' },
  { name: 'bold', zh: '文字加粗', en: 'Bold', valueType: 'boolean', scope: 'cell' },
  { name: 'width', zh: '单元格宽度', en: 'Cell width', valueType: 'string', scope: 'cell' },
  { name: 'padding', zh: '单元格内边距', en: 'Cell padding', valueType: 'string', scope: 'cell' },
  { name: 'align', zh: '水平对齐', en: 'Align', valueType: 'string', scope: 'cell' },
  { name: 'valign', zh: '垂直对齐', en: 'Vertical align', valueType: 'string', scope: 'cell' },
  { name: 'colspan', zh: '跨列数', en: 'Colspan', valueType: 'number', scope: 'cell' },
  { name: 'rowspan', zh: '跨行数', en: 'Rowspan', valueType: 'number', scope: 'cell' },
  { name: 'body', zh: '单元格内容', en: 'Cell body', valueType: 'schema', scope: 'cell' },
]

export const TABLE_VIEW_CAPACITY_SPECS: readonly TableViewFieldCapacitySpec[] = [
  ...TABLE_VIEW_COLUMN_CAPACITIES,
  ...TABLE_VIEW_ROW_CAPACITIES,
  ...TABLE_VIEW_CELL_CAPACITIES,
]

/** TableView 列视图能力片段原始双语词包：prefix.view.<scope>.<field>。纯函数，不注册 locale。 */
export function createTableViewColumnLocalePair(prefix = 'TableView'): Record<string, LocaleConfig> {
  const zh: LocaleConfig = {}
  const en: LocaleConfig = {}
  for (const spec of TABLE_VIEW_CAPACITY_SPECS) {
    zh[`${prefix}.view.${spec.scope}.${spec.name}`] = spec.zh
    en[`${prefix}.view.${spec.scope}.${spec.name}`] = spec.en
  }
  return { 'zh-CN': zh, 'en-US': en }
}
