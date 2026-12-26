import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

export const CUSTOM_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type CustomEventName = (typeof CUSTOM_EVENT)[keyof typeof CUSTOM_EVENT]

export interface CustomNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CUSTOM_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'html', labelKey: 'Custom.property.html', valueType: 'string', edit: 'custom' },
  { name: 'body', labelKey: 'Custom.property.body', valueType: 'schema', edit: 'custom' },
  { name: 'onMount', labelKey: 'Custom.property.onMount', valueType: 'schema', edit: 'custom' },
  { name: 'onUpdate', labelKey: 'Custom.property.onUpdate', valueType: 'schema', edit: 'custom' },
  { name: 'onUnmount', labelKey: 'Custom.property.onUnmount', valueType: 'schema', edit: 'custom' },
  { name: 'name', labelKey: 'Custom.property.name', valueType: 'string', edit: 'auto' },
  { name: 'value', labelKey: 'Custom.property.value', valueType: 'schema', edit: 'custom' },
  { name: 'id', labelKey: 'Custom.property.id', valueType: 'string', edit: 'auto' },
  { name: 'wrapperComponent', labelKey: 'Custom.property.wrapperComponent', valueType: 'string', edit: 'auto' },
  { name: 'inline', labelKey: 'Custom.property.inline', valueType: 'boolean', edit: 'auto' },
  { name: 'cssVars', labelKey: 'Custom.property.cssVars', valueType: 'object', edit: 'custom' },
]

export const CUSTOM_STYLES = [] as const

export const CUSTOM_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Custom')

export const CUSTOM_NON_PROPERTY_FIELDS: Record<string, CustomNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（custom，wrap:false）', reason: '节点 type 保持 custom。' },
  className: { owner: 'Custom.vue rootClass 绑定根标签（运行时 wrap:false 无外层 .vamis-node；编辑器选中包装 div.vamis-node 另有自己的 nodeClass）', reason: '通用 className 走外观通用槽位编辑 schema.className；Custom.vue 用 resolveClassName(schema.className, publicData) 直接落自定义根元素。' },
  style: { owner: 'Custom.vue rootStyle（schema.style + cssVars 合并）绑定根标签', reason: '内联 style 与 cssVars 直接作用于 Custom 根元素，不走 themeCss。' },
  themeCss: { owner: '无运行时挂载：Custom.vue 未调用 useCustomStyle 或 CustomStyle', reason: 'CUSTOM_STYLES 显式为 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: '无运行时挂载：Custom.vue 未注入 wrapperCustomStyle', reason: '不声明 selectors，原值透传保真。' },
  onEvent: { owner: '事件页 EventEditor + CUSTOM_CONTRACT.events；Custom.vue onHostEvent 228–233 自行 dispatch click/mouseenter/mouseleave', reason: '组件 wrap:false 自派 3 个鼠标事件（context.nativeEvent 由 createVamisEvent 生成）；运行时无外层包装，编辑器选中包装则由 SchemaRenderer SELF_CLICK_TYPES/SELF_POINTER_TYPES 对 custom 豁免避免双派。' },
  onChange: { owner: 'hookPropsFor 内部提供的 applyChange 函数（非 schema 字符串字段）', reason: 'Custom 把 onChange 回调通过 props 传给 onMount/onUpdate/onUnmount 钩子，不读取顶层 schema.onChange 配置，不建伪属性。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入。' },
  hookDiagnosticMessage: { owner: 'D8 reportDiagnostic / env.onDiagnostic（诊断日志通道，非界面固定 UI 文案）', reason: 'Custom 钩子跳过/失败 message 按现有 D8 中文诊断规范保留，不在本批盲目翻译 Error.message 或诊断 message。' },
}

export const CUSTOM_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'custom',
  properties: CUSTOM_PROPERTIES,
  styles: CUSTOM_STYLES,
  events: CUSTOM_EVENTS,
}
