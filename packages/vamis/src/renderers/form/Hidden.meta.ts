import type { ComponentPropertyContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'

const FORM_ITEM_PROPS = createFormItemProperties()
const formItemField = (name: string): ComponentPropertyContract[] =>
  FORM_ITEM_PROPS.filter((prop) => prop.name === name)

export const HIDDEN_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  formItemField('name'),
  [{ name: 'value', labelKey: 'Hidden.property.value', valueType: 'string', edit: 'custom' }],
  formItemField('clearValueOnHidden'),
  formItemField('visible'),
  formItemField('visibleOn'),
])

export const HIDDEN_STYLES: readonly never[] = []
export const HIDDEN_EVENTS: readonly never[] = []

export interface HiddenNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const HIDDEN_NON_PROPERTY_FIELDS: Record<string, HiddenNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由通用渲染器注册体系持有，不进入业务属性编辑。' },
  label: { owner: '无运行时消费：Hidden.vue 不挂载 FormItem', reason: 'Hidden.vue 返回 v-if=false 空渲染（注释节点），不渲染标签外壳，不塞 FormItem label。' },
  description: { owner: '无运行时消费：Hidden.vue 不挂载 FormItem', reason: 'Hidden 无描述 DOM，不把 FormItem 描述属性放进最小契约。' },
  placeholder: { owner: '无运行时消费：Hidden.vue 不挂载输入框', reason: 'Hidden 无输入控件，placeholder 无落点。' },
  mode: { owner: 'Form 布局模式（对子表单项 label 布局生效）', reason: 'Hidden 不渲染表单项外壳，横向/行内布局属性无实际 DOM 效果。' },
  required: { owner: 'Form 校验体系对空值字段的规则（非 Hidden SFC）', reason: 'Hidden 仅承载数据，不单独声明 required 外壳属性。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node（仅编辑器选中包装存在）', reason: 'hidden 在 RENDERER_DEFS/register.ts 中 wrap:false，运行时裸渲染无 .vamis-node 包裹，className 无运行时 DOM 落点。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle（仅编辑器选中包装存在）', reason: '运行时无 DOM 包装，内联 style 只可能出现在编辑器选中包装层，不属于业务字段属性。' },
  themeCss: { owner: '无运行时 useCustomStyle 挂载：Hidden.vue', reason: 'HIDDEN_STYLES 显式 []，不伪造 themeCss 样式区域。' },
  wrapperCustomStyle: { owner: '无运行时 useCustomStyle 挂载：Hidden.vue', reason: 'HIDDEN_STYLES 无 selectors，原值透传保真不伪造自定义样式选择器。' },
  onEvent: { owner: '无组件真实派发点（Hidden.vue 不 dispatch，wrap:false 无宿主 .vamis-node 监听）', reason: 'HIDDEN_EVENTS 显式 []，专有 change 与宿主 click/mouseenter/mouseleave 均不声明。' },
}

export const HIDDEN_CONTRACT = {
  protocol: 1,
  type: 'hidden',
  properties: HIDDEN_PROPERTIES,
  styles: HIDDEN_STYLES,
  events: HIDDEN_EVENTS,
} as const
