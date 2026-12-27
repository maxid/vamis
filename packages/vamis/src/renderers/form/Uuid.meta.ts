import type { ComponentPropertyContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'

const FORM_ITEM_PROPS = createFormItemProperties()
const formItemField = (name: string): ComponentPropertyContract[] =>
  FORM_ITEM_PROPS.filter((prop) => prop.name === name)

export const UUID_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  formItemField('name'),
  [{ name: 'length', labelKey: 'Uuid.property.length', valueType: 'number', edit: 'auto', editorPrecision: 0 }],
  formItemField('visible'),
  formItemField('visibleOn'),
])

export const UUID_STYLES: readonly never[] = []
export const UUID_EVENTS: readonly never[] = []

export interface UuidNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const UUID_NON_PROPERTY_FIELDS: Record<string, UuidNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由通用渲染器注册体系持有，不进入业务属性编辑。' },
  value: {
    owner: 'Form initFormStoreData / applyFormItemDefaults 初始播种与 fieldApi 表单域',
    reason: 'Uuid.vue 自身只按 name 读取/写入 fieldApi 值并在空值时生成，不直接读 props.schema.value；初始非空值经 Form applyFormItemDefaults 播种，故不重复建 value 编辑项以免面板覆盖生成值。',
  },
  label: { owner: '无运行时消费：Uuid.vue 不挂载 FormItem', reason: 'Uuid 渲染 v-if=false 空节点（无 DOM 元素），不渲染 FormItem 标签，不声明 label。' },
  description: { owner: '无运行时消费：Uuid.vue 不挂载 FormItem', reason: 'Uuid 无描述 DOM，不声明 description。' },
  placeholder: { owner: '无运行时消费：Uuid.vue 不挂载输入框', reason: 'Uuid 无可见输入控件，placeholder 无落点。' },
  mode: { owner: '无运行时消费：Uuid.vue 不挂载 FormItem', reason: '不渲染 FormItem 排版外壳，布局属性不适用。' },
  horizontal: { owner: '无运行时消费：Uuid.vue 不挂载 FormItem', reason: '不渲染 FormItem 排版外壳，horizontal 不适用。' },
  readOnly: { owner: '无运行时消费：Uuid.vue 无交互控件', reason: 'Uuid 无鼠标键盘交互，readOnly 不被 SFC 读取。' },
  disabled: { owner: 'SchemaRenderer 通用状态与 Uuid.vue props.disabled（SFC 内未使用 disabled）', reason: 'Uuid.vue 声明 disabled prop 但生成逻辑未读取它，不伪造成组件专有配置项。' },
  size: { owner: '无 FormItem 控件宽度落点', reason: 'Uuid 不渲染控件盒，G4 size 宽度档无视觉效果。' },
  className: { owner: 'SchemaRenderer 编辑器选中包装 .vamis-node（wrap:false 运行时裸渲染无包裹）', reason: '对齐 Amis @FormItem({ wrap: false })，运行时无 DOM 元素承载 className。' },
  style: { owner: 'SchemaRenderer 编辑器选中包装 .vamis-node（运行时无包裹）', reason: '运行时无 DOM 元素承载内联 style。' },
  themeCss: { owner: '无运行时 useCustomStyle 挂载：Uuid.vue', reason: 'UUID_STYLES 显式 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: '无运行时 useCustomStyle 挂载：Uuid.vue', reason: 'UUID_STYLES 无 selectors，原值透传保真。' },
  onEvent: { owner: '无组件真实派发点（Uuid.vue 不 dispatch，wrap:false 运行时无宿主 .vamis-node 鼠标监听）', reason: 'UUID_EVENTS 显式 []，不伪造专有或宿主鼠标事件。' },
}

export const UUID_CONTRACT = {
  protocol: 1,
  type: 'uuid',
  properties: UUID_PROPERTIES,
  styles: UUID_STYLES,
  events: UUID_EVENTS,
} as const
