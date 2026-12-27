import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsValueSerializationProperties } from '../Options.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'
import { createOptionValueProperties, optionCommonNonPropertyFields } from '../options-contract-shared'

export const MATRIX_CHECKBOXES_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const MATRIX_CHECKBOXES_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'columns', labelKey: 'MatrixCheckboxes.property.columns', valueType: 'array', edit: 'custom' },
  { name: 'rows', labelKey: 'MatrixCheckboxes.property.rows', valueType: 'array', edit: 'custom' },
  { name: 'source', labelKey: 'MatrixCheckboxes.property.source', valueType: 'object', edit: 'custom' },
  { name: 'rowLabel', labelKey: 'MatrixCheckboxes.property.rowLabel', valueType: 'string', edit: 'auto' },
  {
    name: 'textAlign',
    labelKey: 'MatrixCheckboxes.property.textAlign',
    descriptionKey: 'MatrixCheckboxes.property.textAlign.description',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'MatrixCheckboxes.property.textAlign.option.left', value: 'left' },
      { labelKey: 'MatrixCheckboxes.property.textAlign.option.center', value: 'center' },
      { labelKey: 'MatrixCheckboxes.property.textAlign.option.right', value: 'right' },
    ],
  },
  { name: 'xCheckAll', labelKey: 'MatrixCheckboxes.property.xCheckAll', valueType: 'boolean', edit: 'auto' },
  { name: 'yCheckAll', labelKey: 'MatrixCheckboxes.property.yCheckAll', valueType: 'boolean', edit: 'auto' },
  {
    name: 'singleSelectMode',
    labelKey: 'MatrixCheckboxes.property.singleSelectMode',
    descriptionKey: 'MatrixCheckboxes.property.singleSelectMode.description',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'MatrixCheckboxes.property.singleSelectMode.option.cell', value: 'cell' },
      { labelKey: 'MatrixCheckboxes.property.singleSelectMode.option.row', value: 'row' },
      { labelKey: 'MatrixCheckboxes.property.singleSelectMode.option.column', value: 'column' },
    ],
  },
  ...createOptionValueProperties('MatrixCheckboxes'),
]

export const MATRIX_CHECKBOXES_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  createOptionsValueSerializationProperties({ exclude: ['joinValues', 'extractValue', 'delimiter'] }),
  MATRIX_CHECKBOXES_OWN_PROPERTIES,
])

export const MATRIX_CHECKBOXES_STYLES: readonly ComponentStyleContract[] = []

export const MATRIX_CHECKBOXES_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: MATRIX_CHECKBOXES_EVENT.change,
    eventLabel: 'MatrixCheckboxes.event.change',
    description: 'MatrixCheckboxes.event.change.description',
    defaultShow: true,
    dataSchema: valueEventDataSchema('MatrixCheckboxes', false),
  },
  ...createHostMouseEvents('MatrixCheckboxes'),
]

export interface MatrixCheckboxesNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const MATRIX_CHECKBOXES_NON_PROPERTY_FIELDS: Record<string, MatrixCheckboxesNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('MatrixCheckboxes', 'change 由 MatrixCheckboxes.vue 自身 emitChange 派发（payload 仅 value 与同名字段，不含 options/items/selectedItems，无 nativeEvent）；preventDefault 阻止 commit 写值。宿主鼠标事件由外层 .vamis-node 派发。'),
  placeholder: { owner: 'MatrixCheckboxes.vue 未读取 placeholder', reason: '矩阵勾选无占位输入框，G4 片段剔除 placeholder。' },
  readOnly: { owner: 'MatrixCheckboxes.vue locked 仅读 props.disabled 与 schema.disabled', reason: 'MatrixCheckboxes 不消费 readOnly（与单 Radio 不同），只读场景用 static 或 disabled。' },
  readOnlyOn: { owner: 'MatrixCheckboxes.vue locked 未读 readOnlyOn', reason: '条件禁用走 disabledOn（经 SchemaRenderer disabled prop 生效），不声明 readOnlyOn。' },
  labelField: { owner: 'core normalizeOptions 默认 label 字段（MatrixCheckboxes 调用未传映射）', reason: 'columns/rows 归一化使用默认 label 字段，MatrixCheckboxes 未将 schema.labelField 传给 normalizeOptions，不虚报映射开关。' },
  valueField: { owner: 'core normalizeOptions 默认 value 字段（MatrixCheckboxes 调用未传映射）', reason: 'MatrixCheckboxes 未传 valueField 给 normalizeOptions，不声明 valueField 假开关。' },
  joinValues: { owner: 'MatrixCheckboxes.vue 不使用 dumpOptionsValue', reason: '矩阵值恒为二维单元格对象数组（外层列索引、内层行索引），不做分隔符拼接，不声明 joinValues。' },
  extractValue: { owner: 'MatrixCheckboxes.vue 不使用 dumpOptionsValue', reason: '矩阵值不做 extractValue 提取序列化，不声明 extractValue。' },
  delimiter: { owner: 'MatrixCheckboxes.vue 无拼接分隔逻辑', reason: '不声明 delimiter。' },
  creatable: { owner: 'MatrixCheckboxes.vue 无新增行列/选项按钮', reason: '矩阵行列来自 columns/rows/source 配置，不声明 creatable。' },
  clearable: { owner: 'MatrixCheckboxes.vue 无清除按钮（doAction clear 写空串）', reason: '清空通过 doAction clear（直接写空串不派 change），无 clearable 按钮，不声明 clearable。' },
  searchable: { owner: 'MatrixCheckboxes.vue 未使用 useOptionsControl', reason: '矩阵自管 rows/columns，无搜索框，不声明 searchable。' },
  searchApi: { owner: 'MatrixCheckboxes.vue 未使用 useOptionsControl', reason: '不声明 searchApi。' },
  filterOption: { owner: 'MatrixCheckboxes.vue 未使用 useOptionsControl', reason: '不声明 filterOption。' },
  selectFirst: { owner: 'MatrixCheckboxes.vue 无 optionsControl selectFirst 逻辑', reason: '矩阵初始勾选来自 value 字段而非 selectFirst，不声明 selectFirst。' },
  checkAll: { owner: 'MatrixCheckboxes.vue 行列全选键为 xCheckAll/yCheckAll', reason: '矩阵不使用 Options checkAll 字段，避免与 xCheckAll/yCheckAll 混淆。' },
  checkAllBySearch: { owner: 'MatrixCheckboxes.vue 未使用 useOptionsControl', reason: '不声明 checkAllBySearch。' },
  hideSelected: { owner: 'MatrixCheckboxes.vue 未使用 useOptionsControl', reason: '不声明 hideSelected。' },
  autoComplete: { owner: 'MatrixCheckboxes.vue 未使用 useOptionsControl', reason: '不声明 autoComplete。' },
  'textAlign.justify': { owner: 'Vamis styles.css 无 .vamis-matrix__text--justify CSS 规则', reason: 'Amis 第四档 justify 在 Vamis 皮肤无对应 text-align 规则，契约只声明已实测计算值生效的 left/center/right 三档，避免虚报。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：MatrixCheckboxes.vue', reason: 'MATRIX_CHECKBOXES_STYLES 显式 []，不伪造 themeCss 区域；对齐由 textAlign 类名控制。' },
  wrapperCustomStyle: { owner: 'MatrixCheckboxes.vue 未调用 useCustomStyle（FormItem 子壳为 inject:false）', reason: '不声明 selectors，wrapperCustomStyle 原值透传。' },
}

export const MATRIX_CHECKBOXES_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'matrix-checkboxes',
  properties: MATRIX_CHECKBOXES_PROPERTIES,
  styles: MATRIX_CHECKBOXES_STYLES,
  events: MATRIX_CHECKBOXES_EVENTS,
}
