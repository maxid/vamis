import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents } from '../host-mouse-events'

export const INPUT_ARRAY_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const INPUT_ARRAY_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'value', labelKey: 'InputArray.property.value', valueType: 'array', edit: 'custom' },
  { name: 'items', labelKey: 'InputArray.property.items', valueType: 'array', edit: 'custom' },
  { name: 'item', labelKey: 'InputArray.property.item', valueType: 'schema', edit: 'custom' },
  { name: 'scaffold', labelKey: 'InputArray.property.scaffold', valueType: 'object', edit: 'custom' },
  { name: 'addable', labelKey: 'InputArray.property.addable', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'removable', labelKey: 'InputArray.property.removable', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'addButtonText', labelKey: 'InputArray.property.addButtonText', valueType: 'string', edit: 'auto' },
  { name: 'deleteApi', labelKey: 'InputArray.property.deleteApi', valueType: 'object', edit: 'custom' },
  { name: 'deleteConfirmText', labelKey: 'InputArray.property.deleteConfirmText', valueType: 'string', edit: 'auto' },
  { name: 'draggable', labelKey: 'InputArray.property.draggable', valueType: 'boolean', edit: 'auto' },
  { name: 'draggableTip', labelKey: 'InputArray.property.draggableTip', valueType: 'string', edit: 'auto' },
  { name: 'minLength', labelKey: 'InputArray.property.minLength', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'maxLength', labelKey: 'InputArray.property.maxLength', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'joinValues', labelKey: 'InputArray.property.joinValues', valueType: 'boolean', edit: 'auto' },
  { name: 'delimiter', labelKey: 'InputArray.property.delimiter', valueType: 'string', edit: 'auto' },
  { name: 'addButtonClassName', labelKey: 'InputArray.property.addButtonClassName', valueType: 'string', edit: 'auto' },
  { name: 'itemClassName', labelKey: 'InputArray.property.itemClassName', valueType: 'string', edit: 'auto' },
  { name: 'itemsWrapperClassName', labelKey: 'InputArray.property.itemsWrapperClassName', valueType: 'string', edit: 'auto' },
]

export const INPUT_ARRAY_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  INPUT_ARRAY_OWN_PROPERTIES,
])

export const INPUT_ARRAY_STYLES: readonly ComponentStyleContract[] = []
export const INPUT_ARRAY_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('InputArray')

export interface InputArrayNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_ARRAY_NON_PROPERTY_FIELDS: Record<string, InputArrayNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由渲染器注册体系持有；委托 Combo 时由 inputArrayComboSchema 改写为 combo。' },
  flat: { owner: 'inputArrayComboSchema 强制输出 flat:true（core form-extra.ts）', reason: '展开 ...schema 后硬编码 flat:true，顶层 schema.flat=false 不生效；扁平值是否拼接成字符串由 joinValues 控制。' },
  multiple: { owner: 'inputArrayComboSchema 强制输出 multiple:true', reason: '展开 ...schema 后硬编码 multiple:true，顶层 schema.multiple 不生效。' },
  multiLine: { owner: 'inputArrayComboSchema 强制输出 multiLine:false', reason: '展开 ...schema 后硬编码 multiLine:false，多行编辑面板配置不生效。' },
  addBtnText: { owner: 'Combo.vue addLabel 的 addButtonText 回退别名', reason: 'schema.addButtonText ?? schema.addBtnText，编辑入口统一收敛到 addButtonText 避免双写。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 FormItem labelClass 回退', reason: '通用节点 class 由外观通用 className 槽位编辑；行/列表类由 itemClassName/itemsWrapperClassName 自有属性编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputArray.vue', reason: 'INPUT_ARRAY_STYLES 显式 []，不伪造 themeCss 区域；FormItem descriptionClassName 归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'InputArray.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  onEvent: { owner: '事件页 EventEditor + INPUT_ARRAY_EVENTS（3 宿主鼠标）', reason: 'InputArray.vue 自身不调用 runOnEvent；外层 .vamis-node 派发 click/mouseenter/mouseleave（context.nativeEvent）。onEvent 透传给 Combo，Combo 的 add（仅 onEvent.add 存在时先派后加、prevented 阻止新增）/delete（prevented 阻止删除）/dragEnd（拖拽落位后通知）与 tabsMode 下 tabsChange 属 Combo 委托运行时能力，契约不复制未迁移 Combo 专有事件清单。' },
}

export const INPUT_ARRAY_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-array',
  properties: INPUT_ARRAY_PROPERTIES,
  styles: INPUT_ARRAY_STYLES,
  events: INPUT_ARRAY_EVENTS,
}
