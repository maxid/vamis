import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import { composeContractProperties, createFormItemBasicProperties, createFormItemLayoutProperties } from './FormItem.meta'
import { createHostMouseEvents } from './host-mouse-events'

const FIELD_SET_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'title', labelKey: 'FieldSet.property.title', valueType: 'string', accepts: [false], edit: 'custom' },
  { name: 'collapsable', labelKey: 'FieldSet.property.collapsable', valueType: 'boolean', edit: 'auto' },
  { name: 'collapsed', labelKey: 'FieldSet.property.collapsed', valueType: 'boolean', edit: 'auto' },
  {
    name: 'titlePosition',
    labelKey: 'FieldSet.property.titlePosition',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'FieldSet.property.titlePosition.option.top', value: 'top' },
      { labelKey: 'FieldSet.property.titlePosition.option.bottom', value: 'bottom' },
    ],
  },
  { name: 'collapseTitle', labelKey: 'FieldSet.property.collapseTitle', valueType: 'string', edit: 'custom' },
  { name: 'mountOnEnter', labelKey: 'FieldSet.property.mountOnEnter', valueType: 'boolean', edit: 'auto' },
  { name: 'unmountOnExit', labelKey: 'FieldSet.property.unmountOnExit', valueType: 'boolean', edit: 'auto' },
  { name: 'showArrow', labelKey: 'FieldSet.property.showArrow', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'expandIcon', labelKey: 'FieldSet.property.expandIcon', valueType: 'schema', edit: 'custom' },
  {
    name: 'subFormMode',
    labelKey: 'FieldSet.property.subFormMode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'FieldSet.property.subFormMode.option.normal', value: 'normal' },
      { labelKey: 'FieldSet.property.subFormMode.option.inline', value: 'inline' },
      { labelKey: 'FieldSet.property.subFormMode.option.horizontal', value: 'horizontal' },
    ],
  },
  { name: 'headingClassName', labelKey: 'FieldSet.property.headingClassName', valueType: 'string', edit: 'auto' },
  { name: 'bodyClassName', labelKey: 'FieldSet.property.bodyClassName', valueType: 'string', edit: 'auto' },
  { name: 'body', labelKey: 'FieldSet.property.body', valueType: 'array', edit: 'custom' },
]

const FIELD_SET_FORM_ITEM_PROPERTIES = composeContractProperties([
  createFormItemBasicProperties(),
  createFormItemLayoutProperties(),
]).filter((prop) => prop.name === 'label' || prop.name === 'mode')

export const FIELD_SET_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  FIELD_SET_OWN_PROPERTIES,
  FIELD_SET_FORM_ITEM_PROPERTIES,
])

export interface FieldSetNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const FIELD_SET_NON_PROPERTY_FIELDS: Record<string, FieldSetNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS', reason: '节点类型标识归 SchemaRenderer。' },
  id: { owner: 'SchemaRenderer nodeId', reason: '节点 id 归通用节点管道。' },
  controls: { owner: 'FieldSet.vue body || controls 回退别名', reason: 'controls 为 body 兼容别名，编辑收敛到 body 避免双写。' },
  collapseHeader: { owner: 'FieldSet.vue headingSource 中 collapseTitle 之后的回退别名', reason: '编辑统一收敛到 collapseTitle，避免两个输入框写不同优先级字段。' },
  subFormHorizontal: { owner: 'Amis 预留字段，当前 Vamis FieldSet.vue 未读取', reason: 'FieldSet.vue provideFormLayout 仅覆盖 mode 并沿用父 horizontal，未读取 subFormHorizontal，不虚报属性。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass', reason: 'FieldSet SFC 根 fieldset 不直接绑 schema.className，外层类由通用外观槽位负责。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联样式由通用外观槽位编辑。' },
  themeCss: { owner: '无（FieldSet.vue 未调用 useCustomStyle）', reason: 'FieldSet 无 themeCss 区域挂载，styles 显式为空。' },
  wrapperCustomStyle: { owner: '无（FieldSet.vue 未调用 useCustomStyle）', reason: 'FieldSet 不注入 wrapperCustomStyle 类与 CSS，不伪造样式槽位。' },
  onEvent: { owner: '事件页 EventEditor + FIELD_SET_CONTRACT.events', reason: 'FieldSet 折叠只改本地 collapsed ref，不派发专有 change/expand/collapse 事件；事件页只列真实宿主鼠标事件。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件表达式。' },
  disabled: { owner: '属性页公共状态组 stateGroup（DISABLED_PANEL_TYPES 含 fieldset）+ FieldSet.vue props.disabled', reason: 'FieldSet.vue 消费 SchemaRenderer 传入的 disabled（fieldset[disabled]、折叠按钮禁用与子项 disabled 透传），由公共状态组单点编辑。' },
}

export const FIELD_SET_STYLES: readonly ComponentStyleContract[] = []

export const FIELD_SET_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('FieldSet')

export const FIELD_SET_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'fieldset',
  properties: FIELD_SET_PROPERTIES,
  styles: FIELD_SET_STYLES,
  events: FIELD_SET_EVENTS,
}
