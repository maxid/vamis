import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

export const PORTLET_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type PortletEventName = (typeof PORTLET_EVENT)[keyof typeof PORTLET_EVENT]

export interface PortletNonPropertyFieldMeta {
  owner: string
  reason: string
}

const PORTLET_TABS_MODE_OPTIONS = [
  { labelKey: 'Portlet.property.tabsMode.option.line', value: 'line' },
  { labelKey: 'Portlet.property.tabsMode.option.card', value: 'card' },
  { labelKey: 'Portlet.property.tabsMode.option.radio', value: 'radio' },
  { labelKey: 'Portlet.property.tabsMode.option.vertical', value: 'vertical' },
  { labelKey: 'Portlet.property.tabsMode.option.chrome', value: 'chrome' },
  { labelKey: 'Portlet.property.tabsMode.option.simple', value: 'simple' },
  { labelKey: 'Portlet.property.tabsMode.option.strong', value: 'strong' },
  { labelKey: 'Portlet.property.tabsMode.option.tiled', value: 'tiled' },
  { labelKey: 'Portlet.property.tabsMode.option.sidebar', value: 'sidebar' },
]

export const PORTLET_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'tabsMode',
    labelKey: 'Portlet.property.tabsMode',
    valueType: 'string',
    edit: 'auto',
    options: PORTLET_TABS_MODE_OPTIONS,
  },
  {
    name: 'description',
    labelKey: 'Portlet.property.description',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'hideHeader',
    labelKey: 'Portlet.property.hideHeader',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'divider',
    labelKey: 'Portlet.property.divider',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'mountOnEnter',
    labelKey: 'Portlet.property.mountOnEnter',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'tabs',
    labelKey: 'Portlet.property.tabs',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'toolbar',
    labelKey: 'Portlet.property.toolbar',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'activeKey',
    labelKey: 'Portlet.property.activeKey',
    valueType: 'string',
    edit: 'custom',
  },
  {
    name: 'tabsClassName',
    labelKey: 'Portlet.property.tabsClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'linksClassName',
    labelKey: 'Portlet.property.linksClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'contentClassName',
    labelKey: 'Portlet.property.contentClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'unmountOnExit',
    labelKey: 'Portlet.property.unmountOnExit',
    valueType: 'boolean',
    edit: 'auto',
  },
]

export const PORTLET_STYLES: readonly ComponentStyleContract[] = []

export const PORTLET_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: PORTLET_EVENT.change,
    eventLabel: 'Portlet.event.change',
    description: 'Portlet.event.change.description',
    defaultShow: true,
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            title: 'Portlet.event.data.data',
            properties: {
              value: { type: 'string', title: 'Portlet.event.data.value' },
            },
          },
        },
      },
    ],
  },
  ...createHostMouseEvents('Portlet'),
]

export const PORTLET_NON_PROPERTY_FIELDS: Record<string, PortletNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical portlet）', reason: '节点渲染类型标识由节点类型负责。' },
  id: { owner: 'SchemaRenderer nodeId（Portlet.vue 无 useCustomStyle）', reason: 'Portlet 无 themeCss 样式注入；嵌套 tab 的 id 也不用于 Portlet 自身样式。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位', reason: '顶层 className 由外层宿主承载；栏目容器类由 tabsClassName 挂内层 .vamis-tabs。' },
  style: { owner: 'renderer-defs styleToComponent:true → Portlet.vue rootStyle（resolveInlineStyle(schema.style, data)）挂根 div[data-vamis-portlet]', reason: 'Portlet.vue 根 div 绑定 :style="rootStyle"，SchemaRenderer 外层 .vamis-node 因 styleToComponent:true 不重复写内联 style；通用外观 style.* 槽位编辑。' },
  mode: { owner: 'core/utils/portlet.ts portletTabsMode 的 rec.tabsMode || rec.mode 回退', reason: 'mode 是 tabsMode 未提供时的旧别名回退（空串也回退），不重复建独立顶层控件以免与 tabsMode 冲突。' },
  themeCss: { owner: '无运行时挂载：Portlet.vue 未调用 useCustomStyle 或 <CustomStyle>', reason: 'PORTLET_STYLES 显式为 []，不伪造 themeCss 区域；原 themeCss 透传保真。' },
  wrapperCustomStyle: { owner: '无运行时挂载：Portlet.vue 未注入 wrapperCustomStyle CSS', reason: '不声明 selectors，原 wrapperCustomStyle 随 Schema 透传保真。' },
  onEvent: { owner: '事件页 EventEditor + PORTLET_CONTRACT.events', reason: 'change 由 runOnEvent 派发，宿主鼠标事件由 SchemaRenderer 派发。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入。' },
  disabled: { owner: 'SchemaRenderer disabled 计算（Portlet.vue 不读顶层 disabled，tab 禁用只读 tab.disabled 经 tabDisabled）', reason: 'Portlet 顶层不消费 disabled 且不在 DISABLED_PANEL_TYPES，不伪造顶层 disabled 开关。' },
  'tabs[i]': { owner: 'tabs[i] 内嵌栏目配置（title/icon/iconPosition/hash/key/body/tab/toolbar/reload/unmountOnExit/disabled/visible 等）', reason: '栏目子项 title、icon、iconPosition、hash/key、body/tab、toolbar、reload 等归各 tab 项消费；portletTabUnmountOnExit 优先级 tab.reload > tab.unmountOnExit > 顶层 unmountOnExit，不提升为顶层控件。' },
}

export const PORTLET_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'portlet',
  properties: PORTLET_PROPERTIES,
  styles: PORTLET_STYLES,
  events: PORTLET_EVENTS,
}
