import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const COLLAPSE_GROUP_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type CollapseGroupEventName = (typeof COLLAPSE_GROUP_EVENT)[keyof typeof COLLAPSE_GROUP_EVENT]

export interface CollapseGroupNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const COLLAPSE_GROUP_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'accordion',
    labelKey: 'CollapseGroup.property.accordion',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'expandIconPosition',
    labelKey: 'CollapseGroup.property.expandIconPosition',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'CollapseGroup.property.expandIconPosition.option.left', value: 'left' },
      { labelKey: 'CollapseGroup.property.expandIconPosition.option.right', value: 'right' },
    ],
  },
  {
    name: 'body',
    labelKey: 'CollapseGroup.property.body',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'accordions',
    labelKey: 'CollapseGroup.property.accordions',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'activeKey',
    labelKey: 'CollapseGroup.property.activeKey',
    valueType: 'string',
    edit: 'custom',
  },
  {
    name: 'expandIcon',
    labelKey: 'CollapseGroup.property.expandIcon',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'enableFieldSetStyle',
    labelKey: 'CollapseGroup.property.enableFieldSetStyle',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
]

export const COLLAPSE_GROUP_STYLES: readonly ComponentStyleContract[] = []

export const COLLAPSE_GROUP_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: COLLAPSE_GROUP_EVENT.change,
    eventLabel: 'CollapseGroup.event.change',
    description: 'CollapseGroup.event.change.description',
    defaultShow: true,
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            title: 'CollapseGroup.event.data.data',
            properties: {
              activeKeys: { type: 'array', items: { type: 'string' }, title: 'CollapseGroup.event.data.activeKeys' },
              collapseId: { type: 'string', title: 'CollapseGroup.event.data.collapseId' },
              collapsed: { type: 'boolean', title: 'CollapseGroup.event.data.collapsed' },
            },
          },
        },
      },
    ],
  },
  ...createHostMouseEvents('CollapseGroup'),
]

export const COLLAPSE_GROUP_NON_PROPERTY_FIELDS: Record<string, CollapseGroupNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical collapse-group，独立于 collapse）', reason: 'collapse-group 使用 CollapseGroup.vue 且 contract.type 为 collapse-group，不与 collapse 合并契约。' },
  id: { owner: 'SchemaRenderer nodeId', reason: 'CollapseGroup.vue 无 useCustomStyle，id 不驱动 themeCss 注入。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位', reason: '顶层 className 挂外层宿主 div.vamis-node；内层根 div.vamis-collapse-group 类由组件自身与状态控制。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: 'CollapseGroup.vue 根 div 不直接合并 schema.style，内联 style 由外层宿主承接。' },
  themeCss: { owner: '无运行时挂载：CollapseGroup.vue 未调用 useCustomStyle 或 <CustomStyle>', reason: 'COLLAPSE_GROUP_STYLES 显式为 []，不伪造 themeCss 区域（Amis group 插件的 themeCss.className 在 Vamis SFC 未挂载）。' },
  wrapperCustomStyle: { owner: '无运行时挂载：CollapseGroup.vue 未注入 wrapperCustomStyle CSS', reason: '不声明 selectors，原 wrapperCustomStyle 随 Schema 透传保真。' },
  onEvent: { owner: '事件页 EventEditor + COLLAPSE_GROUP_CONTRACT.events', reason: '分组自身只 dispatch change（含 activeKeys/collapseId/collapsed），不 dispatch expand/collapse；宿主鼠标事件由 SchemaRenderer 派发。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入。' },
  mobileUI: { owner: 'env.mobileUI（CollapseGroup.vue mobileUI = env.mobileUI === true，不读 schema.mobileUI）', reason: '分组移动端皮肤只看环境 mobileUI，不声明顶层 mobileUI 属性避免假配置。' },
  'body[i]/accordions[i]': { owner: 'CollapseGroup.vue items 归一化与子 Collapse 项（key/type/header/title/body/collapsed/active 等）', reason: '子项若无 type 补 collapse，key 缺省取 collapseItemKey 或 index 并回写渲染副本；子项级属性归子 Collapse 契约，不提升为分组顶层属性。' },
}

export const COLLAPSE_GROUP_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'collapse-group',
  properties: COLLAPSE_GROUP_PROPERTIES,
  styles: COLLAPSE_GROUP_STYLES,
  events: COLLAPSE_GROUP_EVENTS,
}
