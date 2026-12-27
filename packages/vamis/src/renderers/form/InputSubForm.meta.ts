import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents } from '../host-mouse-events'

export const INPUT_SUB_FORM_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const INPUT_SUB_FORM_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'form', labelKey: 'InputSubForm.property.form', valueType: 'schema', edit: 'custom' },
  { name: 'value', labelKey: 'InputSubForm.property.value', valueType: 'object', edit: 'custom' },
  { name: 'multiple', labelKey: 'InputSubForm.property.multiple', valueType: 'boolean', edit: 'auto' },
  { name: 'addable', labelKey: 'InputSubForm.property.addable', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'removable', labelKey: 'InputSubForm.property.removable', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'minLength', labelKey: 'InputSubForm.property.minLength', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'maxLength', labelKey: 'InputSubForm.property.maxLength', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'labelField', labelKey: 'InputSubForm.property.labelField', valueType: 'string', edit: 'auto' },
  { name: 'btnLabel', labelKey: 'InputSubForm.property.btnLabel', valueType: 'string', edit: 'auto' },
  { name: 'addButtonText', labelKey: 'InputSubForm.property.addButtonText', valueType: 'string', edit: 'auto' },
  { name: 'draggable', labelKey: 'InputSubForm.property.draggable', valueType: 'boolean', edit: 'auto' },
  { name: 'draggableTip', labelKey: 'InputSubForm.property.draggableTip', valueType: 'string', edit: 'auto' },
  { name: 'readOnly', labelKey: 'InputSubForm.property.readOnly', valueType: 'boolean', edit: 'auto' },
  { name: 'resetValue', labelKey: 'InputSubForm.property.resetValue', valueType: 'object', edit: 'custom' },
  { name: 'addButtonClassName', labelKey: 'InputSubForm.property.addButtonClassName', valueType: 'string', edit: 'auto' },
  { name: 'itemClassName', labelKey: 'InputSubForm.property.itemClassName', valueType: 'string', edit: 'auto' },
  { name: 'itemsClassName', labelKey: 'InputSubForm.property.itemsClassName', valueType: 'string', edit: 'auto' },
]

export const INPUT_SUB_FORM_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  INPUT_SUB_FORM_OWN_PROPERTIES,
])

export const INPUT_SUB_FORM_STYLES: readonly ComponentStyleContract[] = []
export const INPUT_SUB_FORM_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('InputSubForm')

export interface InputSubFormNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_SUB_FORM_NON_PROPERTY_FIELDS: Record<string, InputSubFormNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由渲染器注册体系持有，不进入业务属性编辑。' },
  lazyLoad: { owner: '无运行时消费：InputSubForm.vue 与 buildDialogSchema 不读取顶层 schema.lazyLoad', reason: 'SFC 未读取顶层 lazyLoad（Amis SubForm 也非本 SFC 读取字段）；需要懒加载配置时可在嵌套 form Schema 内部自行携带并原样透传，不虚报顶层属性。' },
  scaffold: { owner: 'Amis 新增弹窗 initialData 合并字段，Vamis openEditor 未读取 schema.scaffold', reason: 'Vamis openEditor initialData 仅 {...data.value, ...(item||{})}；未实现顶层 scaffold 合并，故不虚报顶层 scaffold 可编辑生效（子字段自身 value 默认值仍由弹层 Form 初始化处理）。' },
  body: { owner: '非顶层字段源：InputSubForm.vue 只读 formSchema.body（props.schema.form.body）', reason: '顶层 schema.body 不被 SFC 读取（不同于陈旧设计文档描述）；子表单项源在 form.body / form.controls。' },
  controls: { owner: '非顶层字段源：SFC 读 formSchema.controls（props.schema.form.controls）回退', reason: '顶层 schema.controls 不被 InputSubForm.vue 读取；回退别名位于 form.controls。' },
  readonly: { owner: '未消费的小写别名：locked 只读 schema.readOnly === true', reason: 'SFC 不读小写 readonly，统一用 readOnly。' },
  btnClassName: { owner: '未消费字段：Amis defaultProps 有 btnClassName，但 Vamis SFC 只读 addButtonClassName', reason: '新增按钮类名由 addButtonClassName 编辑。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 FormItem labelClass 回退', reason: '通用 class 由外观通用 className 槽位编辑；列表/行/按钮类由 itemsClassName/itemClassName/addButtonClassName 编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputSubForm.vue', reason: 'INPUT_SUB_FORM_STYLES 显式 []，不伪造 themeCss 区域；FormItem descriptionClassName 归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'InputSubForm.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  onEvent: { owner: '事件页 EventEditor + INPUT_SUB_FORM_EVENTS（3 宿主鼠标）', reason: 'InputSubForm.vue 全程无 runOnEvent/emitEvent：弹层确认（openEditor 回调）、删除（removeItem）、拖拽落位（onEnd）与 doAction clear/reset/setValue 均直接 writeValue->fieldApi.setValue，不派专有 change/add/delete/dragEnd 事件；与 Amis SubFormControl 一致（Amis 插件也未声明专有 events）。外层 .vamis-node 真实派发 click/mouseenter/mouseleave（context.nativeEvent）；弹层 portal 在外层节点之外，弹窗内点击不冒泡到本节点宿主鼠标。' },
}

export const INPUT_SUB_FORM_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-sub-form',
  properties: INPUT_SUB_FORM_PROPERTIES,
  styles: INPUT_SUB_FORM_STYLES,
  events: INPUT_SUB_FORM_EVENTS,
}
