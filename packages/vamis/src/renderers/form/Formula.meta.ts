import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'

const FORMULA_ITEM_PROPS = createFormItemProperties()
const formItemField = (name: string): ComponentPropertyContract[] =>
  FORMULA_ITEM_PROPS.filter((prop) => prop.name === name)

const FORMULA_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'id', labelKey: 'Formula.property.id', valueType: 'string', edit: 'auto' },
  { name: 'formula', labelKey: 'Formula.property.formula', valueType: 'string', edit: 'custom' },
  { name: 'value', labelKey: 'Formula.property.value', valueType: 'string', edit: 'auto' },
  { name: 'condition', labelKey: 'Formula.property.condition', valueType: 'string', edit: 'auto' },
  { name: 'initSet', labelKey: 'Formula.property.initSet', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'autoSet', labelKey: 'Formula.property.autoSet', valueType: 'boolean', edit: 'auto', defaultValue: true },
]

export const FORMULA_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  [
    ...formItemField('name'),
    ...formItemField('disabled'),
    ...formItemField('disabledOn'),
    ...formItemField('visible'),
    ...formItemField('visibleOn'),
  ],
  FORMULA_OWN_PROPERTIES,
])

export const FORMULA_STYLES: readonly ComponentStyleContract[] = []
export const FORMULA_EVENTS: readonly ComponentEventContract[] = []

export interface FormulaNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const FORMULA_NON_PROPERTY_FIELDS: Record<string, FormulaNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由渲染器注册体系持有，不进入业务属性编辑。' },
  label: { owner: '无运行时消费：Formula.vue 仅 schema.type===input-formula 才挂 FormItem，formula 类型不渲染 FormItem', reason: 'Amis Formula @FormItem wrap:false 且 render() 返回 null，Vamis formula 无标签/外壳 DOM，不声明 G4 外壳 label 属性。' },
  placeholder: { owner: '无运行时消费：formula 类型无输入框与 FormItem 外壳', reason: 'Formula.vue 不读取 schema.placeholder。' },
  className: { owner: '无运行时 DOM 落点：formula 注册 wrap:false，Formula.vue 无自身元素', reason: '运行时裸渲染无 .vamis-node 外层包装与 FormItem DOM；编辑器选中包装仅编辑态存在。' },
  style: { owner: '无运行时 DOM 落点：wrap:false 无元素承接内联样式', reason: 'Formula.vue 不渲染元素，通用内联 style 无运行时目标。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：Formula.vue', reason: 'FORMULA_STYLES 显式 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: '无组件级 useCustomStyle 挂载：Formula.vue 且无运行时包裹元素', reason: '不声明 selectors，原值在 Schema 中透传保真。' },
  onEvent: { owner: '无组件真实派发点：Formula.vue 不调用 runOnEvent/dispatch，wrap:false 无宿主 .vamis-node 监听', reason: 'FORMULA_EVENTS 显式 []，专有事件与 3 宿主鼠标事件均不声明。' },
}

export const FORMULA_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'formula',
  properties: FORMULA_PROPERTIES,
  styles: FORMULA_STYLES,
  events: FORMULA_EVENTS,
}
