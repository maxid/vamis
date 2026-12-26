import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const COLLAPSE_EVENT = {
  change: 'change',
  expand: 'expand',
  collapse: 'collapse',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type CollapseEventName = (typeof COLLAPSE_EVENT)[keyof typeof COLLAPSE_EVENT]

export interface CollapseNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const COLLAPSE_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'collapsed',
    labelKey: 'Collapse.property.collapsed',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'collapsable',
    labelKey: 'Collapse.property.collapsable',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'showArrow',
    labelKey: 'Collapse.property.showArrow',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'title',
    labelKey: 'Collapse.property.title',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'header',
    labelKey: 'Collapse.property.header',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'label',
    labelKey: 'Collapse.property.label',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'key',
    labelKey: 'Collapse.property.key',
    valueType: 'string',
    edit: 'custom',
  },
  {
    name: 'body',
    labelKey: 'Collapse.property.body',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'expandIcon',
    labelKey: 'Collapse.property.expandIcon',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'expandIconPosition',
    labelKey: 'Collapse.property.expandIconPosition',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Collapse.property.expandIconPosition.option.left', value: 'left' },
      { labelKey: 'Collapse.property.expandIconPosition.option.right', value: 'right' },
    ],
  },
  {
    name: 'active',
    labelKey: 'Collapse.property.active',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'mountOnEnter',
    labelKey: 'Collapse.property.mountOnEnter',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'headingClassName',
    labelKey: 'Collapse.property.headingClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'bodyClassName',
    labelKey: 'Collapse.property.bodyClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'enableFieldSetStyle',
    labelKey: 'Collapse.property.enableFieldSetStyle',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'unmountOnExit',
    labelKey: 'Collapse.property.unmountOnExit',
    valueType: 'boolean',
    edit: 'auto',
  },
]

export const COLLAPSE_STYLES: readonly ComponentStyleContract[] = []

export const COLLAPSE_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: COLLAPSE_EVENT.change,
    eventLabel: 'Collapse.event.change',
    description: 'Collapse.event.change.description',
      defaultShow: true,
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            title: 'Collapse.event.data.data',
            properties: {
              collapsed: { type: 'boolean', title: 'Collapse.event.data.collapsed' },
            },
          },
        },
      },
    ],
  },
  {
    eventName: COLLAPSE_EVENT.expand,
    eventLabel: 'Collapse.event.expand',
    description: 'Collapse.event.expand.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            title: 'Collapse.event.data.data',
            properties: {
              collapsed: { type: 'boolean', title: 'Collapse.event.data.collapsed' },
            },
          },
        },
      },
    ],
  },
  {
    eventName: COLLAPSE_EVENT.collapse,
    eventLabel: 'Collapse.event.collapse',
    description: 'Collapse.event.collapse.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            title: 'Collapse.event.data.data',
            properties: {
              collapsed: { type: 'boolean', title: 'Collapse.event.data.collapsed' },
            },
          },
        },
      },
    ],
  },
  ...createHostMouseEvents('Collapse'),
]

export const COLLAPSE_NON_PROPERTY_FIELDS: Record<string, CollapseNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical collapse，非 collapse-group 别名）', reason: 'collapse 与 collapse-group 是两个独立 canonical type 与渲染文件，不共享同一 contract.type。' },
  id: { owner: 'SchemaRenderer nodeId 与 scoped 组件动作注册 id（Collapse.vue collapseRegistrations）', reason: 'Collapse.vue 无 useCustomStyle，id 不生成 themeCss 类名，但用于 scoped doAction expand/collapse 查找与 name 别名注册。' },
  name: { owner: 'Collapse.vue collapseName scoped 动作注册别名（非表单值绑定）', reason: 'Collapse.vue 用 schema.name 注册 scoped 组件名供 doAction 查找，不调用 field.setValue，不作表单字段。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位', reason: '顶层 className 挂外层宿主 div.vamis-node；标题栏类名用 headingClassName，内容区用 bodyClassName。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: 'Collapse.vue 根 div 不直接合并 schema.style，内联 style 由外层宿主承接。' },
  themeCss: { owner: '无运行时挂载：Collapse.vue 未调用 useCustomStyle 或 <CustomStyle>（Amis 有 themeCss，Vamis 尚未接此管道）', reason: '按真实挂载原则 COLLAPSE_STYLES 为 []，不声明 base/header/body 假 themeCss 区域；原 themeCss 深等保真。' },
  wrapperCustomStyle: { owner: '无运行时挂载：Collapse.vue 未注入 wrapperCustomStyle CSS', reason: '不声明 selectors，原 wrapperCustomStyle 随 Schema 透传保真。' },
  onEvent: { owner: '事件页 EventEditor + COLLAPSE_CONTRACT.events', reason: 'change/expand/collapse 由 rendererApi.dispatch 派发，宿主鼠标事件由 SchemaRenderer 派发。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入。' },
  disabled: { owner: '属性页公共状态组 stateGroup（DISABLED_PANEL_TYPES 含 collapse）+ Collapse.vue locked（schema.disabled === true）', reason: '公共状态组已提供 disabled 开关；若再入契约会产生重复字段与 ref 冲突，故记 owner 不重复声明。' },
}

export const COLLAPSE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'collapse',
  properties: COLLAPSE_PROPERTIES,
  styles: COLLAPSE_STYLES,
  events: COLLAPSE_EVENTS,
}
