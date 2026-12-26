import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const NAV_EVENT = {
  click: 'click',
  change: 'change',
  toggled: 'toggled',
  collapsed: 'collapsed',
  loaded: 'loaded',
} as const

export type NavEventName = (typeof NAV_EVENT)[keyof typeof NAV_EVENT] | 'mouseenter' | 'mouseleave'

export interface NavNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const NAV_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'links', labelKey: 'Nav.property.links', valueType: 'array', edit: 'custom' },
  { name: 'body', labelKey: 'Nav.property.body', valueType: 'array', edit: 'custom' },
  { name: 'source', labelKey: 'Nav.property.source', valueType: 'schema', edit: 'custom' },
  {
    name: 'mode',
    labelKey: 'Nav.property.mode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Nav.property.mode.option.inline', value: 'inline' },
      { labelKey: 'Nav.property.mode.option.float', value: 'float' },
      { labelKey: 'Nav.property.mode.option.panel', value: 'panel' },
      { labelKey: 'Nav.property.mode.option.horizontal', value: 'horizontal' },
    ],
  },
  { name: 'stacked', labelKey: 'Nav.property.stacked', valueType: 'boolean', edit: 'auto' },
  { name: 'collapsed', labelKey: 'Nav.property.collapsed', valueType: 'boolean', edit: 'auto' },
  { name: 'indentSize', labelKey: 'Nav.property.indentSize', valueType: 'number', edit: 'auto' },
  { name: 'valueField', labelKey: 'Nav.property.valueField', valueType: 'string', edit: 'auto' },
  { name: 'level', labelKey: 'Nav.property.level', valueType: 'number', edit: 'auto' },
  { name: 'defaultOpenLevel', labelKey: 'Nav.property.defaultOpenLevel', valueType: 'number', edit: 'auto' },
  { name: 'accordion', labelKey: 'Nav.property.accordion', valueType: 'boolean', edit: 'auto' },
  {
    name: 'expandPosition',
    labelKey: 'Nav.property.expandPosition',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Nav.property.expandPosition.option.before', value: 'before' },
      { labelKey: 'Nav.property.expandPosition.option.after', value: 'after' },
    ],
  },
  { name: 'expandIcon', labelKey: 'Nav.property.expandIcon', valueType: 'schema', edit: 'custom' },
  { name: 'itemBadge', labelKey: 'Nav.property.itemBadge', valueType: 'object', edit: 'custom' },
  { name: 'itemActions', labelKey: 'Nav.property.itemActions', valueType: 'array', edit: 'custom' },
  { name: 'popupClassName', labelKey: 'Nav.property.popupClassName', valueType: 'string', edit: 'auto' },
  { name: 'draggable', labelKey: 'Nav.property.draggable', valueType: 'boolean', edit: 'auto' },
  { name: 'dragOnSameLevel', labelKey: 'Nav.property.dragOnSameLevel', valueType: 'boolean', edit: 'auto' },
  { name: 'searchable', labelKey: 'Nav.property.searchable', valueType: 'boolean', edit: 'auto' },
  { name: 'searchConfig', labelKey: 'Nav.property.searchConfig', valueType: 'object', edit: 'custom' },
  { name: 'showKey', labelKey: 'Nav.property.showKey', valueType: 'string', edit: 'auto' },
  { name: 'overflow', labelKey: 'Nav.property.overflow', valueType: 'object', edit: 'custom' },
  { name: 'deferApi', labelKey: 'Nav.property.deferApi', valueType: 'schema', edit: 'custom' },
  { name: 'saveOrderApi', labelKey: 'Nav.property.saveOrderApi', valueType: 'schema', edit: 'custom' },
  { name: 'name', labelKey: 'Nav.property.name', valueType: 'string', edit: 'auto' },
]

export const NAV_STYLES = [] as const

function eventDataSchema(properties: Record<string, unknown>): Array<Record<string, unknown>> {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'Nav.event.data.data',
          properties,
        },
      },
    },
  ]
}

export const NAV_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: 'click',
    eventLabel: 'Nav.event.click',
    description: 'Nav.event.click.description',
    defaultShow: true,
    dataSchema: eventDataSchema({ item: { type: 'object', title: 'Nav.event.data.item' } }),
  },
  {
    eventName: 'change',
    eventLabel: 'Nav.event.change',
    description: 'Nav.event.change.description',
    dataSchema: eventDataSchema({ value: { type: 'array', title: 'Nav.event.data.value' } }),
  },
  {
    eventName: 'toggled',
    eventLabel: 'Nav.event.toggled',
    description: 'Nav.event.toggled.description',
    dataSchema: eventDataSchema({
      item: { type: 'object', title: 'Nav.event.data.item' },
      open: { type: 'boolean', title: 'Nav.event.data.open' },
    }),
  },
  {
    eventName: 'collapsed',
    eventLabel: 'Nav.event.collapsed',
    description: 'Nav.event.collapsed.description',
    dataSchema: eventDataSchema({ collapsed: { type: 'boolean', title: 'Nav.event.data.collapsed' } }),
  },
  {
    eventName: 'loaded',
    eventLabel: 'Nav.event.loaded',
    description: 'Nav.event.loaded.description',
    dataSchema: eventDataSchema({
      data: { title: 'Nav.event.data.payload' },
      item: { type: 'object', title: 'Nav.event.data.item' },
      items: { type: 'array', title: 'Nav.event.data.items' },
    }),
  },
  ...createHostMouseEvents('Nav').filter((event) => event.eventName !== 'click'),
]

export const NAV_NON_PROPERTY_FIELDS: Record<string, NavNonPropertyFieldMeta> = {
  badge: { owner: 'itemBadge（Nav.vue itemBadge ?? badge 回退）', reason: 'badge 是 itemBadge 的兼容别名，只保留 itemBadge 单一面板入口避免双写；原 schema.badge 保真透传。' },
  defer: { owner: 'links[i].defer（菜单项级字段，isDeferPending 读 link.defer，顶层 schema.defer 未读取）', reason: 'defer 属于每个菜单链接对象属性而非 Nav 顶层配置，不建顶层开关。' },
  disabledTip: { owner: 'links[i].disabledTip（菜单项级字段，eventItem/linkData 读 link.schema.disabledTip）', reason: '脚本枚举中看到的 disabledTip 来自 link 展开而非顶层 props.schema.disabledTip，顶层不消费。' },
  activeKey: { owner: 'showKey / currentKey（Nav.vue 只读 schema.showKey 初始化 currentKey）', reason: 'Nav 当前下钻 key 用 showKey 字段，不伪造 Amis Tabs 式 activeKey 顶层属性。' },
  onSelect: { owner: 'click 事件（event.preventDefault 阻止选中/跳转）与 JS props 回调', reason: 'Amis 的 onSelect 是函数回调；JSON Schema 侧通过 click onEvent preventDefault 实现拦截，Vamis 不编译 schema.onSelect 字符串。' },
  onOrderChange: { owner: 'saveOrderApi（finishDrag 只调 saveOrder 读取 schema.saveOrderApi）', reason: 'Vamis 拖拽落库接口走 saveOrderApi，顶层 onOrderChange 回调不被 SFC 读取。' },
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical nav，静态 alias navigation）', reason: 'alias navigation 索引 nav 属性契约，事件保持 generic 回退不误继承 nav 专有菜单事件。' },
  id: { owner: 'SchemaRenderer nodeId 与 Nav.vue api.id scoped 组件注册回退', reason: 'id 参与 scoped 组件查找（api.name = schema.id || schema.name，api.id = schema.id），通用节点 id 管道管理。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位', reason: 'Nav.vue 内层 nav.vamis-nav 未直接绑 schema.className，顶层类名落外层 .vamis-node；浮层类名走 popupClassName。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle + 外观通用 style.* 槽位', reason: 'Nav.vue 仅把 overflow.style 绑到内部菜单 ul（menuStyle），顶层 style 落外层 .vamis-node。' },
  themeCss: { owner: '无运行时挂载：Nav.vue 未调用 useCustomStyle 或 CustomStyle', reason: 'NAV_STYLES 显式为 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: '无运行时挂载：Nav.vue 未注入 wrapperCustomStyle', reason: '不声明 selectors，原值透传保真。' },
  onEvent: { owner: '事件页 EventEditor + NAV_CONTRACT.events（click/change/toggled/collapsed/loaded + 宿主 mouseenter/mouseleave）', reason: 'Nav 在 SELF_CLICK_TYPES（nav 与 navigation 均在内），专有 click 由 emitEvent 派发且外层宿主 click 不重复；不在 SELF_POINTER_TYPES，mouseenter/mouseleave 由外层 .vamis-node 派发。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入；link.visibleOn/visible 由 navNormalizeLinks isVisible 消费。' },
}

export const NAV_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'nav',
  properties: NAV_PROPERTIES,
  styles: NAV_STYLES,
  events: NAV_EVENTS,
}
