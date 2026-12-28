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

export const COMBO_EVENT = {
  add: 'add',
  delete: 'delete',
  dragEnd: 'dragEnd',
  tabsChange: 'tabsChange',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type ComboEventName = (typeof COMBO_EVENT)[keyof typeof COMBO_EVENT]

/** 行操作字段复用共享嵌套行片段（addable/removable 默认 true）。 */
const COMBO_ROW_PROPERTIES: readonly ComponentPropertyContract[] = createNestedRowProperties('Combo', {
  overrides: {
    addable: { defaultValue: true },
    removable: { defaultValue: true },
  },
})

const COMBO_LEADING_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'items', labelKey: 'Combo.property.items', descriptionKey: 'Combo.property.items.description', valueType: 'array', edit: 'custom' },
  { name: 'columns', labelKey: 'Combo.property.columns', descriptionKey: 'Combo.property.columns.description', valueType: 'array', edit: 'custom' },
  { name: 'conditions', labelKey: 'Combo.property.conditions', descriptionKey: 'Combo.property.conditions.description', valueType: 'array', edit: 'custom' },
]

const COMBO_TRAILING_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'multiple', labelKey: 'Combo.property.multiple', valueType: 'boolean', edit: 'auto' },
  { name: 'flat', labelKey: 'Combo.property.flat', descriptionKey: 'Combo.property.flat.description', valueType: 'boolean', edit: 'auto' },
  { name: 'joinValues', labelKey: 'Combo.property.joinValues', valueType: 'boolean', edit: 'auto' },
  { name: 'delimiter', labelKey: 'Combo.property.delimiter', valueType: 'string', edit: 'auto' },
  { name: 'draggableTip', labelKey: 'Combo.property.draggableTip', valueType: 'string', edit: 'auto' },
  { name: 'addButtonText', labelKey: 'Combo.property.addButtonText', valueType: 'string', edit: 'auto' },
  { name: 'addButtonClassName', labelKey: 'Combo.property.addButtonClassName', valueType: 'string', edit: 'auto' },
  { name: 'addattop', labelKey: 'Combo.property.addattop', valueType: 'boolean', edit: 'auto' },
  { name: 'nullable', labelKey: 'Combo.property.nullable', valueType: 'boolean', edit: 'auto' },
  { name: 'tabsMode', labelKey: 'Combo.property.tabsMode', valueType: 'boolean', edit: 'auto' },
  {
    name: 'tabsStyle',
    labelKey: 'Combo.property.tabsStyle',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Combo.property.tabsStyle.option.line', value: 'line' },
      { labelKey: 'Combo.property.tabsStyle.option.card', value: 'card' },
    ],
  },
  { name: 'tabsLabelTpl', labelKey: 'Combo.property.tabsLabelTpl', valueType: 'string', edit: 'auto' },
  { name: 'lazyLoad', labelKey: 'Combo.property.lazyLoad', valueType: 'boolean', edit: 'auto' },
  { name: 'multiLine', labelKey: 'Combo.property.multiLine', valueType: 'boolean', edit: 'auto' },
  { name: 'noBorder', labelKey: 'Combo.property.noBorder', valueType: 'boolean', edit: 'auto' },
  { name: 'perPage', labelKey: 'Combo.property.perPage', descriptionKey: 'Combo.property.perPage.description', valueType: 'number', accepts: ['string'], editorPrecision: 0, edit: 'custom' },
  { name: 'typeSwitchable', labelKey: 'Combo.property.typeSwitchable', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'canAccessSuperData', labelKey: 'Combo.property.canAccessSuperData', valueType: 'boolean', edit: 'auto' },
  { name: 'strictMode', labelKey: 'Combo.property.strictMode', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'syncFields', labelKey: 'Combo.property.syncFields', descriptionKey: 'Combo.property.syncFields.description', valueType: 'array', edit: 'custom' },
  { name: 'syncDefaultValue', labelKey: 'Combo.property.syncDefaultValue', valueType: 'boolean', edit: 'auto', defaultValue: true },
  {
    name: 'subFormMode',
    labelKey: 'Combo.property.subFormMode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Combo.property.subFormMode.option.normal', value: 'normal' },
      { labelKey: 'Combo.property.subFormMode.option.horizontal', value: 'horizontal' },
      { labelKey: 'Combo.property.subFormMode.option.inline', value: 'inline' },
      { labelKey: 'Combo.property.subFormMode.option.row', value: 'row' },
    ],
  },
  { name: 'subFormHorizontal', labelKey: 'Combo.property.subFormHorizontal', valueType: 'object', edit: 'custom' },
  { name: 'itemClassName', labelKey: 'Combo.property.itemClassName', valueType: 'string', edit: 'auto' },
  { name: 'itemsWrapperClassName', labelKey: 'Combo.property.itemsWrapperClassName', valueType: 'string', edit: 'auto' },
  { name: 'formClassName', labelKey: 'Combo.property.formClassName', valueType: 'string', edit: 'auto' },
  { name: 'mobileUI', labelKey: 'Combo.property.mobileUI', valueType: 'boolean', edit: 'auto' },
  { name: 'deleteBtn', labelKey: 'Combo.property.deleteBtn', descriptionKey: 'Combo.property.deleteBtn.description', valueType: 'object', accepts: ['string'], edit: 'custom' },
  { name: 'addBtn', labelKey: 'Combo.property.addBtn', descriptionKey: 'Combo.property.addBtn.description', valueType: 'object', edit: 'custom' },
]

export const COMBO_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createNestedFormItemProperties(),
  COMBO_LEADING_PROPERTIES,
  COMBO_ROW_PROPERTIES,
  COMBO_TRAILING_PROPERTIES,
])

export const COMBO_STYLES: readonly ComponentStyleContract[] = []

function comboEventSchema(fields: readonly string[]): Array<Record<string, unknown>> {
  const properties: Record<string, unknown> = {}
  for (const field of fields) {
    properties[field] = { title: `Combo.event.data.${field}` }
  }
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'Combo.event.data.data',
          properties,
        },
      },
    },
  ]
}

export const COMBO_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: COMBO_EVENT.add,
    eventLabel: 'Combo.event.add',
    description: 'Combo.event.add.description',
    dataSchema: comboEventSchema(['value']),
  },
  {
    eventName: COMBO_EVENT.delete,
    eventLabel: 'Combo.event.delete',
    description: 'Combo.event.delete.description',
    dataSchema: comboEventSchema(['key', 'index', 'item', 'value']),
  },
  {
    eventName: COMBO_EVENT.dragEnd,
    eventLabel: 'Combo.event.dragEnd',
    description: 'Combo.event.dragEnd.description',
    dataSchema: comboEventSchema(['index', 'oldIndex', 'item', 'value', 'oldValue']),
  },
  {
    eventName: COMBO_EVENT.tabsChange,
    eventLabel: 'Combo.event.tabsChange',
    description: 'Combo.event.tabsChange.description',
    dataSchema: comboEventSchema(['key', 'index', 'item', 'value']),
  },
  ...createHostMouseEvents('Combo'),
]

export const COMBO_ACTIONS: readonly ComponentActionContract[] = [
  { actionType: 'addItem', actionLabel: 'Combo.action.addItem', description: 'Combo.action.addItem.description' },
  { actionType: 'clear', actionLabel: 'Combo.action.clear', description: 'Combo.action.clear.description' },
  { actionType: 'reset', actionLabel: 'Combo.action.reset', description: 'Combo.action.reset.description' },
  { actionType: 'setValue', actionLabel: 'Combo.action.setValue', description: 'Combo.action.setValue.description' },
]

export interface ComboNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const COMBO_NON_PROPERTY_FIELDS: Record<string, ComboNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS combo', reason: '节点 type 由通用渲染器注册体系持有，不进入属性编辑。' },
  id: { owner: 'SchemaRenderer 节点 id 与 scoped registry', reason: '通用节点标识，用于组件动作定位，不作为 combo 业务属性。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node 与外观通用 className 槽位', reason: '通用节点类名；行/按钮类名由 itemClassName/itemsWrapperClassName/formClassName/addButtonClassName 自有属性编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联样式作用于外层节点，不重复声明 style 对象。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：Combo.vue', reason: 'COMBO_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass', reason: 'Combo.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  onEvent: { owner: '事件页 EventEditor + COMBO_EVENTS（add/delete/dragEnd/tabsChange + 3 宿主鼠标）', reason: '四个专有事件由 Combo.vue emitComboEvent 经 createVamisEvent/runOnEvent 真实派发；宿主鼠标由外层 .vamis-node 派发。' },
  value: { owner: 'Combo.vue useFieldValue(schema) 读表单域/作用域值', reason: 'Combo 不读取 schema.value；当前值来自表单字段 name（或作用域），避免面板写入无效字段。' },
  defaultValue: { owner: '表单域/行 scaffold 与 applyFormItemDefaults', reason: 'Combo 不读取 schema.defaultValue；新增行默认值走 scaffold 与 items 自带默认值。' },
  addBtnText: { owner: 'Combo.vue addLabel 的 addButtonText 回退别名', reason: 'schema.addButtonText ?? schema.addBtnText，编辑入口统一收敛到 addButtonText 避免双写。' },
  desc: { owner: 'FormItem.vue description ?? desc 回退别名', reason: 'FormItem 兼容别名，编辑入口统一收敛到 description 避免双写。' },
}

export const COMBO_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'combo',
  properties: COMBO_PROPERTIES,
  styles: COMBO_STYLES,
  events: COMBO_EVENTS,
  actions: COMBO_ACTIONS,
}
