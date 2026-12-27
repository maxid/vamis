import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents } from '../host-mouse-events'

export const INPUT_GROUP_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const INPUT_GROUP_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'body', labelKey: 'InputGroup.property.body', valueType: 'array', edit: 'custom' },
  { name: 'controls', labelKey: 'InputGroup.property.controls', valueType: 'array', edit: 'custom' },
  { name: 'validationConfig', labelKey: 'InputGroup.property.validationConfig', valueType: 'object', edit: 'custom' },
]

export const INPUT_GROUP_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  INPUT_GROUP_OWN_PROPERTIES,
])

export const INPUT_GROUP_STYLES: readonly ComponentStyleContract[] = []
export const INPUT_GROUP_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('InputGroup')

export interface InputGroupNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_GROUP_NON_PROPERTY_FIELDS: Record<string, InputGroupNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由渲染器注册体系持有，不进入业务属性编辑。' },
  placeholder: { owner: '无运行时消费：InputGroup.vue 不读 schema.placeholder，FormItem 外壳也不渲染 placeholder', reason: '按 G4 适用子集剔除 placeholder，不伪造占位输入框。' },
  value: { owner: '子字段各自 value 由 SchemaRenderer 子项表单域持有', reason: 'InputGroup.vue 只按 name 聚合子字段校验错误（form.store.errors[name]），不读写自身 schema.value。' },
  errorMode: { owner: '嵌套于 validationConfig.errorMode（InputGroup.vue errorMode computed）', reason: '实际读取路径是 validationConfig.errorMode（partial 或默认 full），顶层 schema.errorMode 不被读取。' },
  delimiter: { owner: '嵌套于 validationConfig.delimiter（InputGroup.vue delimiter computed）', reason: '实际读取路径是 validationConfig.delimiter（非空字符串，默认 "; "），顶层 schema.delimiter 不被 InputGroup 读取。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 FormItem labelClass 回退', reason: '通用节点 class 由外观通用 className 槽位编辑；.vamis-input-group 上 is-full/is-partial 由 validationConfig.errorMode 生成。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputGroup.vue', reason: 'INPUT_GROUP_STYLES 显式 []，不伪造 themeCss 区域；FormItem descriptionClassName 归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'InputGroup.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  onEvent: { owner: '事件页 EventEditor + INPUT_GROUP_EVENTS（3 宿主鼠标）', reason: 'InputGroup.vue 自身无 runOnEvent/emitEvent；子项各自 onEvent 归子 Schema，外层 .vamis-node 真实派发 click/mouseenter/mouseleave（context.nativeEvent）。' },
}

export const INPUT_GROUP_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-group',
  properties: INPUT_GROUP_PROPERTIES,
  styles: INPUT_GROUP_STYLES,
  events: INPUT_GROUP_EVENTS,
}
