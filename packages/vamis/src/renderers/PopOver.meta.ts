import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../component-contract'

export const POP_OVER_EVENT = {} as const

export interface PopOverNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const POP_OVER_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'popOver', labelKey: 'PopOver.property.popOver', valueType: 'schema', edit: 'custom' },
  { name: 'popOverEnable', labelKey: 'PopOver.property.popOverEnable', valueType: 'boolean', edit: 'auto' },
  { name: 'popOverEnabled', labelKey: 'PopOver.property.popOverEnabled', valueType: 'boolean', edit: 'auto' },
  { name: 'popOverEnableOn', labelKey: 'PopOver.property.popOverEnableOn', valueType: 'string', edit: 'auto' },
  {
    name: 'textOverflow',
    labelKey: 'PopOver.property.textOverflow',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'PopOver.property.textOverflow.option.ellipsis', value: 'ellipsis' },
      { labelKey: 'PopOver.property.textOverflow.option.noWrap', value: 'noWrap' },
    ],
  },
]

export const POP_OVER_STYLES = [] as const

export const POP_OVER_EVENTS: readonly ComponentEventContract[] = []

export const POP_OVER_NON_PROPERTY_FIELDS: Record<string, PopOverNonPropertyFieldMeta> = {
  trigger: { owner: 'popOver.trigger（popOver 对象内部字段，core popOverTrigger 只读 popOverObject(schema).trigger）', reason: '顶层 schema.trigger 不会被 PopOverHost 读取；与 TooltipWrapper 顶层 trigger 不同，归嵌套 popOver 配置。' },
  showIcon: { owner: 'popOver.showIcon（popOver 对象内部字段，core popOverShowIcon）', reason: '放大镜开关只在 popOver 对象内读取，放顶层会伪造独立配置。' },
  title: { owner: 'popOver.title（popOver 对象内部字段，core popOverTitle）', reason: '浮层标题从 popOver.title 读取并模板解析；顶层 title 属于宿主组件自身标题。' },
  body: { owner: 'popOver.body（popOver 对象内部字段，core popOverBodyNode）', reason: '浮层正文支持字符串/数字/布尔/Schema/数组或 popOver.tpl 回退；宿主顶层 body 属宿主组件内容。' },
  position: { owner: 'popOver.position（popOver 对象内部字段，core popOverPosition）', reason: '支持 center/left-top 等定位名与 fixed-*；textOverflow=ellipsis 无 popOver 时回退 auto。' },
  mode: { owner: 'popOver.mode（popOver 对象内部字段，core popOverMode）', reason: 'popOver/dialog/drawer 模式在 popOver.mode 内读取。' },
  offset: { owner: 'popOver.offset（popOver 对象内部字段，core popOverOffset 读取 {left,top} 或 {x,y}）', reason: '对象偏移配置嵌套在 popOver.offset，不是顶层数组 offset。' },
  popOverClassName: { owner: 'popOver.popOverClassName（PopOverHost.popOverObjectClass 读 popOver.popOverClassName ?? popOver.className）', reason: '浮层类名从 popOver 对象内 popOverClassName/className 读取并挂在 .vamis-popover-layer 内层；顶层 schema.popOverClassName 不被 PopOverHost 读取。' },
  type: { owner: '宿主业务组件自身 type（table 列/static/tpl/list/cards 等），popOver 不是 RENDERER_DEFS type', reason: '契约 canonical 键为 popover（兼容查询 popOver），不注册 renderer、不进 PANEL_BUILDERS 或调色板。' },
  id: { owner: '宿主业务组件自身 id 与 SchemaRenderer 节点管道', reason: 'PopOverHost 不读取独立 popOver id。' },
  className: { owner: '宿主业务组件 className 通道（或 popOver.className 嵌套浮层类名回退）', reason: '宿主 className 与 popOver.className 分属宿主根和浮层，不混作顶层浮层字段。' },
  style: { owner: '宿主业务组件 style 通道', reason: 'PopOverHost 未把顶层 style 传给浮层或宿主 span；浮层偏移走 popOver.offset。' },
  themeCss: { owner: '无运行时挂载：PopOverHost.vue 未调用 useCustomStyle 或 CustomStyle', reason: 'POP_OVER_STYLES 显式为 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: '无运行时挂载：PopOverHost.vue 未注入 wrapperCustomStyle', reason: '不声明 selectors，原值透传保真。' },
  onEvent: { owner: '宿主业务组件自身 onEvent 通道（PopOverHost 自身不 runOnEvent/dispatch，契约 events 显式 []）', reason: 'popOver 是宿主属性不是独立业务 renderer，不能伪造独立 onEvent 契约。' },
}

export const POP_OVER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'popover',
  properties: POP_OVER_PROPERTIES,
  styles: POP_OVER_STYLES,
  events: POP_OVER_EVENTS,
}
