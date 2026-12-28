import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { composeContractProperties } from '../FormItem.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import {
  createNestedFormItemProperties,
  createNestedRowProperties,
} from './nested-row-properties'

export const INPUT_TABLE_EVENT = {
  add: 'add',
  addConfirm: 'addConfirm',
  addSuccess: 'addSuccess',
  addFail: 'addFail',
  edit: 'edit',
  editConfirm: 'editConfirm',
  editSuccess: 'editSuccess',
  editFail: 'editFail',
  delete: 'delete',
  deleteSuccess: 'deleteSuccess',
  deleteFail: 'deleteFail',
  change: 'change',
  orderChange: 'orderChange',
  rowClick: 'rowClick',
  rowDbClick: 'rowDbClick',
  rowMouseEnter: 'rowMouseEnter',
  rowMouseLeave: 'rowMouseLeave',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type InputTableEventName = (typeof INPUT_TABLE_EVENT)[keyof typeof INPUT_TABLE_EVENT]

const INPUT_TABLE_ROW_PROPERTIES: readonly ComponentPropertyContract[] = createNestedRowProperties('InputTable')

const INPUT_TABLE_LEADING_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'columns', labelKey: 'InputTable.property.columns', descriptionKey: 'InputTable.property.columns.description', valueType: 'array', edit: 'custom' },
  { name: 'items', labelKey: 'InputTable.property.items', descriptionKey: 'InputTable.property.items.description', valueType: 'array', edit: 'custom' },
]

const INPUT_TABLE_TRAILING_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'editable', labelKey: 'InputTable.property.editable', valueType: 'boolean', edit: 'auto' },
  { name: 'needConfirm', labelKey: 'InputTable.property.needConfirm', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'copyable', labelKey: 'InputTable.property.copyable', valueType: 'boolean', edit: 'auto' },
  { name: 'copyData', labelKey: 'InputTable.property.copyData', descriptionKey: 'InputTable.property.copyData.description', valueType: 'object', edit: 'custom' },
  { name: 'copyBtnLabel', labelKey: 'InputTable.property.copyBtnLabel', valueType: 'string', edit: 'auto' },
  { name: 'copyBtnIcon', labelKey: 'InputTable.property.copyBtnIcon', valueType: 'string', accepts: [false], edit: 'auto' },
  { name: 'showCopyBtn', labelKey: 'InputTable.property.showCopyBtn', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'addBtnLabel', labelKey: 'InputTable.property.addBtnLabel', valueType: 'string', edit: 'auto' },
  { name: 'addBtnIcon', labelKey: 'InputTable.property.addBtnIcon', valueType: 'string', accepts: [false], edit: 'auto' },
  { name: 'editBtnLabel', labelKey: 'InputTable.property.editBtnLabel', valueType: 'string', edit: 'auto' },
  { name: 'editBtnIcon', labelKey: 'InputTable.property.editBtnIcon', valueType: 'string', accepts: [false], edit: 'auto' },
  { name: 'updateBtnLabel', labelKey: 'InputTable.property.updateBtnLabel', valueType: 'string', edit: 'auto' },
  { name: 'updateBtnIcon', labelKey: 'InputTable.property.updateBtnIcon', valueType: 'string', accepts: [false], edit: 'auto' },
  { name: 'deleteBtnLabel', labelKey: 'InputTable.property.deleteBtnLabel', valueType: 'string', edit: 'auto' },
  { name: 'deleteBtnIcon', labelKey: 'InputTable.property.deleteBtnIcon', valueType: 'string', accepts: [false], edit: 'auto' },
  { name: 'confirmBtnLabel', labelKey: 'InputTable.property.confirmBtnLabel', valueType: 'string', edit: 'auto' },
  { name: 'confirmBtnIcon', labelKey: 'InputTable.property.confirmBtnIcon', valueType: 'string', accepts: [false], edit: 'auto' },
  { name: 'cancelBtnLabel', labelKey: 'InputTable.property.cancelBtnLabel', valueType: 'string', edit: 'auto' },
  { name: 'cancelBtnIcon', labelKey: 'InputTable.property.cancelBtnIcon', valueType: 'string', accepts: [false], edit: 'auto' },
  { name: 'showIndex', labelKey: 'InputTable.property.showIndex', valueType: 'boolean', edit: 'auto' },
  { name: 'resizable', labelKey: 'InputTable.property.resizable', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'showTableAddBtn', labelKey: 'InputTable.property.showTableAddBtn', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'showFooterAddBtn', labelKey: 'InputTable.property.showFooterAddBtn', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'footerAddBtn', labelKey: 'InputTable.property.footerAddBtn', descriptionKey: 'InputTable.property.footerAddBtn.description', valueType: 'object', edit: 'custom' },
  { name: 'childrenAddable', labelKey: 'InputTable.property.childrenAddable', valueType: 'boolean', edit: 'auto' },
  { name: 'childrenColumnName', labelKey: 'InputTable.property.childrenColumnName', valueType: 'string', edit: 'auto', defaultValue: 'children' },
  { name: 'subAddBtnLabel', labelKey: 'InputTable.property.subAddBtnLabel', valueType: 'string', edit: 'auto' },
  { name: 'subAddBtnIcon', labelKey: 'InputTable.property.subAddBtnIcon', valueType: 'string', accepts: [false], edit: 'auto' },
  { name: 'addApi', labelKey: 'InputTable.property.addApi', descriptionKey: 'InputTable.property.addApi.description', valueType: 'object', accepts: ['string'], edit: 'custom' },
  { name: 'updateApi', labelKey: 'InputTable.property.updateApi', descriptionKey: 'InputTable.property.updateApi.description', valueType: 'object', accepts: ['string'], edit: 'custom' },
  { name: 'perPage', labelKey: 'InputTable.property.perPage', descriptionKey: 'InputTable.property.perPage.description', valueType: 'number', accepts: ['string'], editorPrecision: 0, edit: 'custom' },
  { name: 'deferApi', labelKey: 'InputTable.property.deferApi', descriptionKey: 'InputTable.property.deferApi.description', valueType: 'object', accepts: ['string'], edit: 'custom' },
  { name: 'itemDraggableOn', labelKey: 'InputTable.property.itemDraggableOn', descriptionKey: 'InputTable.property.itemDraggableOn.description', valueType: 'string', edit: 'auto' },
  { name: 'matchFunc', labelKey: 'InputTable.property.matchFunc', descriptionKey: 'InputTable.property.matchFunc.description', valueType: 'string', edit: 'auto' },
  {
    name: 'tableLayout',
    labelKey: 'InputTable.property.tableLayout',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'auto',
    options: [
      { labelKey: 'InputTable.property.tableLayout.option.auto', value: 'auto' },
      { labelKey: 'InputTable.property.tableLayout.option.fixed', value: 'fixed' },
    ],
  },
  { name: 'toolbarClassName', labelKey: 'InputTable.property.toolbarClassName', valueType: 'string', edit: 'auto' },
  { name: 'rowClassName', labelKey: 'InputTable.property.rowClassName', valueType: 'string', edit: 'auto' },
  { name: 'rowClassNameExpr', labelKey: 'InputTable.property.rowClassNameExpr', valueType: 'string', edit: 'auto' },
  { name: 'valueField', labelKey: 'InputTable.property.valueField', descriptionKey: 'InputTable.property.valueField.description', valueType: 'string', edit: 'auto' },
  { name: 'resetValue', labelKey: 'InputTable.property.resetValue', valueType: 'array', edit: 'custom' },
  { name: 'strictMode', labelKey: 'InputTable.property.strictMode', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'canAccessSuperData', labelKey: 'InputTable.property.canAccessSuperData', valueType: 'boolean', edit: 'auto' },
]

export const INPUT_TABLE_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createNestedFormItemProperties(),
  INPUT_TABLE_LEADING_PROPERTIES,
  INPUT_TABLE_ROW_PROPERTIES,
  INPUT_TABLE_TRAILING_PROPERTIES,
])

export const INPUT_TABLE_STYLES: readonly ComponentStyleContract[] = []

function inputTableEventSchema(fields: readonly string[]): Array<Record<string, unknown>> {
  const properties: Record<string, unknown> = {}
  for (const field of fields) {
    properties[field] = { title: `InputTable.event.data.${field}` }
  }
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'InputTable.event.data.data',
          properties,
        },
      },
    },
  ]
}

const ROW_PAYLOAD_FIELDS = ['value', 'index', 'indexPath', 'item'] as const
const ROW_ERROR_FIELDS = ['value', 'index', 'indexPath', 'item', 'error'] as const
const ROW_EVENT_FIELDS = ['item', 'index', 'indexPath'] as const

function rowChangeEvent(
  eventName: string,
  description: string,
  fields: readonly string[] = ROW_PAYLOAD_FIELDS,
): ComponentEventContract {
  return {
    eventName,
    eventLabel: `InputTable.event.${eventName}`,
    description: `InputTable.event.${eventName}.description`,
    dataSchema: inputTableEventSchema(fields),
  }
}

export const INPUT_TABLE_EVENTS: readonly ComponentEventContract[] = [
  rowChangeEvent(INPUT_TABLE_EVENT.add, 'add'),
  rowChangeEvent(INPUT_TABLE_EVENT.addConfirm, 'addConfirm'),
  rowChangeEvent(INPUT_TABLE_EVENT.addSuccess, 'addSuccess'),
  {
    eventName: INPUT_TABLE_EVENT.addFail,
    eventLabel: 'InputTable.event.addFail',
    description: 'InputTable.event.addFail.description',
    dataSchema: inputTableEventSchema(ROW_ERROR_FIELDS),
  },
  rowChangeEvent(INPUT_TABLE_EVENT.edit, 'edit'),
  rowChangeEvent(INPUT_TABLE_EVENT.editConfirm, 'editConfirm'),
  rowChangeEvent(INPUT_TABLE_EVENT.editSuccess, 'editSuccess'),
  {
    eventName: INPUT_TABLE_EVENT.editFail,
    eventLabel: 'InputTable.event.editFail',
    description: 'InputTable.event.editFail.description',
    dataSchema: inputTableEventSchema(ROW_ERROR_FIELDS),
  },
  rowChangeEvent(INPUT_TABLE_EVENT.delete, 'delete'),
  rowChangeEvent(INPUT_TABLE_EVENT.deleteSuccess, 'deleteSuccess'),
  {
    eventName: INPUT_TABLE_EVENT.deleteFail,
    eventLabel: 'InputTable.event.deleteFail',
    description: 'InputTable.event.deleteFail.description',
    dataSchema: inputTableEventSchema(ROW_ERROR_FIELDS),
  },
  rowChangeEvent(INPUT_TABLE_EVENT.change, 'change'),
  {
    eventName: INPUT_TABLE_EVENT.orderChange,
    eventLabel: 'InputTable.event.orderChange',
    description: 'InputTable.event.orderChange.description',
    dataSchema: inputTableEventSchema(['movedItems', 'value']),
  },
  {
    eventName: INPUT_TABLE_EVENT.rowClick,
    eventLabel: 'InputTable.event.rowClick',
    description: 'InputTable.event.rowClick.description',
    dataSchema: inputTableEventSchema(['rowItem', ...ROW_EVENT_FIELDS]),
  },
  {
    eventName: INPUT_TABLE_EVENT.rowDbClick,
    eventLabel: 'InputTable.event.rowDbClick',
    description: 'InputTable.event.rowDbClick.description',
    dataSchema: inputTableEventSchema([...ROW_EVENT_FIELDS]),
  },
  {
    eventName: INPUT_TABLE_EVENT.rowMouseEnter,
    eventLabel: 'InputTable.event.rowMouseEnter',
    description: 'InputTable.event.rowMouseEnter.description',
    dataSchema: inputTableEventSchema([...ROW_EVENT_FIELDS]),
  },
  {
    eventName: INPUT_TABLE_EVENT.rowMouseLeave,
    eventLabel: 'InputTable.event.rowMouseLeave',
    description: 'InputTable.event.rowMouseLeave.description',
    dataSchema: inputTableEventSchema([...ROW_EVENT_FIELDS]),
  },
  ...createHostMouseEvents('InputTable'),
]

export const INPUT_TABLE_ACTIONS: readonly ComponentActionContract[] = [
  { actionType: 'add', actionLabel: 'InputTable.action.add', description: 'InputTable.action.add.description' },
  { actionType: 'addItem', actionLabel: 'InputTable.action.addItem', description: 'InputTable.action.addItem.description' },
  { actionType: 'deleteItem', actionLabel: 'InputTable.action.deleteItem', description: 'InputTable.action.deleteItem.description' },
  { actionType: 'remove', actionLabel: 'InputTable.action.remove', description: 'InputTable.action.remove.description' },
  { actionType: 'delete', actionLabel: 'InputTable.action.delete', description: 'InputTable.action.delete.description' },
  { actionType: 'clear', actionLabel: 'InputTable.action.clear', description: 'InputTable.action.clear.description' },
  { actionType: 'reset', actionLabel: 'InputTable.action.reset', description: 'InputTable.action.reset.description' },
  { actionType: 'initDrag', actionLabel: 'InputTable.action.initDrag', description: 'InputTable.action.initDrag.description' },
  { actionType: 'cancelDrag', actionLabel: 'InputTable.action.cancelDrag', description: 'InputTable.action.cancelDrag.description' },
  { actionType: 'setValue', actionLabel: 'InputTable.action.setValue', description: 'InputTable.action.setValue.description' },
]

export interface InputTableNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_TABLE_NON_PROPERTY_FIELDS: Record<string, InputTableNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS input-table', reason: '节点 type 由通用渲染器注册体系持有，不进入属性编辑。' },
  id: { owner: 'SchemaRenderer 节点 id 与 scoped registry', reason: '通用节点标识，用于组件动作定位，不作为 input-table 业务属性。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node 与外观通用 className 槽位', reason: '通用节点类名；表格类名由 toolbarClassName/rowClassName 等自有属性编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联样式作用于外层节点，不重复声明 style 对象。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputTable.vue', reason: 'INPUT_TABLE_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass', reason: 'InputTable.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  onEvent: { owner: '事件页 EventEditor + INPUT_TABLE_EVENTS（17 专有 + 3 宿主鼠标）', reason: '行级事件由 InputTable.vue emitTableEvent 经 createVamisEvent/runOnEvent 真实派发；宿主鼠标由外层 .vamis-node 派发。' },
  value: { owner: 'InputTable.vue useFieldValue(schema) 读表单域/作用域值', reason: 'InputTable 不读取 schema.value；当前值来自表单字段 name（或作用域）。' },
  defaultValue: { owner: '表单域与行 scaffold', reason: 'InputTable 不读取 schema.defaultValue；新增行默认值走 scaffold。' },
  unique: { owner: '列级字段 columns[].unique（inputTableUniqueError 读取）', reason: '顶层 schema.unique 运行时不读取，唯一校验配置在列定义上。' },
  quickEdit: { owner: '列级字段 columns[].quickEdit / quickEditOnUpdate（inputTableCellSchema 读取）', reason: '顶层 schema.quickEdit 运行时不读取，行内编辑方式配置在列定义上。' },
  showFooter: { owner: 'InputTable 底栏由 showFooterAddBtn / showPager 控制', reason: 'InputTable.vue 不读取 schema.showFooter，不虚报为可编辑属性。' },
  desc: { owner: 'FormItem.vue description ?? desc 回退别名', reason: 'FormItem 兼容别名，编辑入口统一收敛到 description 避免双写。' },
}

export const INPUT_TABLE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-table',
  properties: INPUT_TABLE_PROPERTIES,
  styles: INPUT_TABLE_STYLES,
  events: INPUT_TABLE_EVENTS,
  actions: INPUT_TABLE_ACTIONS,
}
