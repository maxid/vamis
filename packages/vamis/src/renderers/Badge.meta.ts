import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'

export const BADGE_EVENT = {} as const

export const BADGE_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'mode',
    labelKey: 'Badge.property.mode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Badge.property.mode.option.dot', value: 'dot' },
      { labelKey: 'Badge.property.mode.option.text', value: 'text' },
      { labelKey: 'Badge.property.mode.option.ribbon', value: 'ribbon' },
    ],
  },
  { name: 'text', labelKey: 'Badge.property.text', valueType: 'string', edit: 'custom' },
  { name: 'value', labelKey: 'Badge.property.value', valueType: 'string', edit: 'custom' },
  { name: 'size', labelKey: 'Badge.property.size', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  {
    name: 'level',
    labelKey: 'Badge.property.level',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Badge.property.level.option.info', value: 'info' },
      { labelKey: 'Badge.property.level.option.success', value: 'success' },
      { labelKey: 'Badge.property.level.option.warning', value: 'warning' },
      { labelKey: 'Badge.property.level.option.danger', value: 'danger' },
    ],
  },
  {
    name: 'overflowCount',
    labelKey: 'Badge.property.overflowCount',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  {
    name: 'position',
    labelKey: 'Badge.property.position',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Badge.property.position.option.topRight', value: 'top-right' },
      { labelKey: 'Badge.property.position.option.topLeft', value: 'top-left' },
      { labelKey: 'Badge.property.position.option.bottomRight', value: 'bottom-right' },
      { labelKey: 'Badge.property.position.option.bottomLeft', value: 'bottom-left' },
    ],
  },
  { name: 'offset', labelKey: 'Badge.property.offset', valueType: 'array', edit: 'custom' },
  { name: 'animation', labelKey: 'Badge.property.animation', valueType: 'boolean', edit: 'auto' },
  { name: 'visibleOn', labelKey: 'Badge.property.visibleOn', valueType: 'string', edit: 'auto' },
  { name: 'className', labelKey: 'Badge.property.className', valueType: 'string', edit: 'auto' },
  { name: 'style', labelKey: 'Badge.property.style', valueType: 'object', edit: 'custom' },
]

export const BADGE_STYLES: readonly ComponentStyleContract[] = []

export const BADGE_EVENTS: readonly ComponentEventContract[] = []

export interface BadgeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const BADGE_NON_PROPERTY_FIELDS: Record<string, BadgeNonPropertyFieldMeta> = {
  type: {
    owner: '宿主组件 type（BadgeHost.vue 由宿主 schema.badge 驱动；badge 非独立 RENDERER_DEFS renderer）',
    reason: 'Vamis 不注册 badge SFC/调色板/PANEL_BUILDERS；badge 是跨组件角标包装属性。',
  },
  id: {
    owner: '宿主组件节点 id 与 SchemaRenderer 节点管道',
    reason: 'badge 配置对象自身不读取 id。',
  },
  badge: {
    owner: '宿主 schema.badge 根值（对象/布尔/数字/表达式字符串，BadgeHost.vue hasBadge/badgeRecord）',
    reason: '本契约描述角标对象内部字段，宿主面板以 bindPath badge.* 写回；根简写（如 badge:"this.count>0"）原样透传。',
  },
  'host.className': {
    owner: '宿主组件 className 通道（角标自身类名是 badge.className 属性）',
    reason: '宿主 className 与角标 className 分属外层宿主与角标节点。',
  },
  'host.style': {
    owner: '宿主组件 style 通道（角标自身内联样式是 badge.style 属性）',
    reason: '宿主 style 与角标 style 分属外层宿主与角标节点。',
  },
  themeCss: {
    owner: '无运行时挂载：BadgeHost.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'BADGE_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：BadgeHost.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '宿主组件自身 onEvent 通道；BadgeHost.vue 无 runOnEvent，BADGE_EVENTS 显式 []',
    reason: 'badge 是宿主包装属性，事件归宿主组件契约，不伪造独立 onEvent。',
  },
  visible: {
    owner: '宿主组件可见性通道',
    reason: 'badge 配置对象不读取 visible；角标显隐由 badge.visibleOn 或 badge 表达式控制。',
  },
  'host.visibleOn': {
    owner: '宿主组件可见性通道（角标显隐为 badge.visibleOn 属性）',
    reason: '顶层 visibleOn 不被 BadgeHost 读取。',
  },
  items: {
    owner: '无（badge 无列表项配置）',
    reason: 'BadgeHost 不读取该键。',
  },
}

export const BADGE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'badge',
  properties: BADGE_PROPERTIES,
  styles: BADGE_STYLES,
  events: BADGE_EVENTS,
}
