import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const TABS_EVENT = {
  change: 'change',
  delete: 'delete',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type TabsEventName = (typeof TABS_EVENT)[keyof typeof TABS_EVENT]

export interface TabsNonPropertyFieldMeta {
  owner: string
  reason: string
}

const TABS_MODE_OPTIONS = [
  { labelKey: 'Tabs.property.tabsMode.option.line', value: 'line' },
  { labelKey: 'Tabs.property.tabsMode.option.card', value: 'card' },
  { labelKey: 'Tabs.property.tabsMode.option.radio', value: 'radio' },
  { labelKey: 'Tabs.property.tabsMode.option.vertical', value: 'vertical' },
  { labelKey: 'Tabs.property.tabsMode.option.chrome', value: 'chrome' },
  { labelKey: 'Tabs.property.tabsMode.option.simple', value: 'simple' },
  { labelKey: 'Tabs.property.tabsMode.option.strong', value: 'strong' },
  { labelKey: 'Tabs.property.tabsMode.option.tiled', value: 'tiled' },
  { labelKey: 'Tabs.property.tabsMode.option.sidebar', value: 'sidebar' },
]

export const TABS_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'tabsMode',
    labelKey: 'Tabs.property.tabsMode',
    valueType: 'string',
    edit: 'auto',
    options: TABS_MODE_OPTIONS,
  },
  {
    name: 'sidePosition',
    labelKey: 'Tabs.property.sidePosition',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Tabs.property.sidePosition.option.left', value: 'left' },
      { labelKey: 'Tabs.property.sidePosition.option.right', value: 'right' },
    ],
  },
  {
    name: 'tabs',
    labelKey: 'Tabs.property.tabs',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'source',
    labelKey: 'Tabs.property.source',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'defaultKey',
    labelKey: 'Tabs.property.defaultKey',
    valueType: 'string',
    edit: 'custom',
  },
  {
    name: 'activeKey',
    labelKey: 'Tabs.property.activeKey',
    valueType: 'string',
    edit: 'custom',
  },
  {
    name: 'toolbar',
    labelKey: 'Tabs.property.toolbar',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'closable',
    labelKey: 'Tabs.property.closable',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'addable',
    labelKey: 'Tabs.property.addable',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'editable',
    labelKey: 'Tabs.property.editable',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'draggable',
    labelKey: 'Tabs.property.draggable',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'swipeable',
    labelKey: 'Tabs.property.swipeable',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'mountOnEnter',
    labelKey: 'Tabs.property.mountOnEnter',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'unmountOnExit',
    labelKey: 'Tabs.property.unmountOnExit',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'collapseOnExceed',
    labelKey: 'Tabs.property.collapseOnExceed',
    valueType: 'number',
    edit: 'auto',
  },
  {
    name: 'linksClassName',
    labelKey: 'Tabs.property.linksClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'toolbarClassName',
    labelKey: 'Tabs.property.toolbarClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'contentClassName',
    labelKey: 'Tabs.property.contentClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'addBtnText',
    labelKey: 'Tabs.property.addBtnText',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'collapseBtnLabel',
    labelKey: 'Tabs.property.collapseBtnLabel',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'showTip',
    labelKey: 'Tabs.property.showTip',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'showTipClassName',
    labelKey: 'Tabs.property.showTipClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'onSelect',
    labelKey: 'Tabs.property.onSelect',
    valueType: 'string',
    edit: 'readonly',
  },
  {
    name: 'name',
    labelKey: 'Tabs.property.name',
    valueType: 'string',
    edit: 'auto',
  },
]

export const TABS_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'titleControlClassName',
    labelKey: 'Tabs.style.titleControlClassName',
    states: ['default', 'hover', 'focused', 'disabled'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [
      { labelKey: 'Tabs.style.selector.root', selector: 'root', isRoot: true },
      { labelKey: 'Tabs.style.selector.text', selector: '.vamis-tabs__text' },
    ],
  },
  {
    className: 'toolbarControlClassName',
    labelKey: 'Tabs.style.toolbarControlClassName',
    states: ['default'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [{ labelKey: 'Tabs.style.selector.toolbar', selector: '.vamis-tabs__toolbar' }],
  },
  {
    className: 'contentControlClassName',
    labelKey: 'Tabs.style.contentControlClassName',
    states: ['default'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [{ labelKey: 'Tabs.style.selector.content', selector: '.vamis-tabs__content' }],
  },
]

export const TABS_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: TABS_EVENT.change,
    eventLabel: 'Tabs.event.change',
    description: 'Tabs.event.change.description',
    defaultShow: true,
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            title: 'Tabs.event.data.data',
            properties: {
              value: { type: 'string', title: 'Tabs.event.data.value' },
            },
          },
        },
      },
    ],
  },
  {
    eventName: TABS_EVENT.delete,
    eventLabel: 'Tabs.event.delete',
    description: 'Tabs.event.delete.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            title: 'Tabs.event.data.data',
            properties: {
              value: { type: 'string', title: 'Tabs.event.data.value' },
            },
          },
        },
      },
    ],
  },
  ...createHostMouseEvents('Tabs'),
]

export const TABS_NON_PROPERTY_FIELDS: Record<string, TabsNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical tabs）', reason: '节点渲染类型标识由节点类型负责。' },
  id: { owner: 'SchemaRenderer nodeId 与 useCustomStyle 根 themeClass/wrapperClass id', reason: 'id 决定 titleControlClassName-<id>、toolbarControlClassName-<id>、contentControlClassName-<id> 与 wrapperCustomStyle-<id> 类后缀及 <style id="amis-..."> 注入 id。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位', reason: 'Tabs.vue rootClass 不直接读 schema.className；顶层 className 挂外层宿主 div.vamis-node。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle（tabs def 无 styleToComponent）', reason: '内联 style 落外层宿主节点，通用外观 style.* 槽位编辑。' },
  mode: { owner: 'core/utils/tabs.ts tabsMode 的 rec.tabsMode ?? rec.mode 回退', reason: 'mode 是 tabsMode 未定义（??）时的别名回退，不重复建独立下拉与 tabsMode 抢同一路径。' },
  themeCss: { owner: 'TABS_STYLES 顶层 3 区域（titleControlClassName/toolbarControlClassName/contentControlClassName）+ tabs[i].themeCss.panelControlClassName 嵌套项', reason: '根 themeCss 仅 TABS_CUSTOM_STYLE_CLASSES 三键挂载到 tabThemeClass；嵌套 panelControlClassName 属 tabs[i] owner 不升为第 4 个顶层样式区域；未知 themeCss 键原样保真。' },
  wrapperCustomStyle: { owner: 'useCustomStyle wrapperClass（tabsWrapperClass）挂根 div[data-vamis-tabs] rootClass + useCustomStyleEffect 注入', reason: 'wrapperCustomStyle 由 TABS_STYLES selectors 槽位编辑（root 仅声明一次避免字段名重复），未知 selector 块深等保真。' },
  onEvent: { owner: '事件页 EventEditor + TABS_CONTRACT.events', reason: 'change/delete 由 runOnEvent 派发，宿主鼠标事件由 SchemaRenderer 派发。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入。' },
  disabled: { owner: 'SchemaRenderer disabled 计算（Tabs.vue 顶层不读 disabled prop，tab 禁用仅读 tab.disabled/tab.disabledOn 经 tabDisabled → isDisabled）', reason: 'Tabs.vue 未把顶层 schema.disabled 合并进 tabDisabled，不伪造顶层 disabled 开关。' },
  'tabs[i]': { owner: 'tabs[i] 内嵌 tab 项字段（title/body/tab/hash/key/value/icon/iconPosition/disabled/visible/closable/reload/unmountOnExit/tip/className/id 等）', reason: 'tabBody 读 body ?? tab，tabKey 读 hash（filterTpl 模板）> key > String(index)，tabFormValue 读 value > title > key，tabHasHash 控制 hash 同步，tip 在 showTip 时作 tooltip，className 挂 pane，id 驱动 panelControlClassName 类后缀；均属 tabs[i] 内嵌 owner。' },
  'tabs[i].themeCss': { owner: 'tabs[i].themeCss.panelControlClassName（TABS_PANEL_CUSTOM_STYLE_CLASSES）经 tabPanelThemeClass 挂 .vamis-tabs__link 与 .vamis-tabs__pane，并由 <CustomStyle :id="tab.id" :theme-css="tab.themeCss"> 注入', reason: '嵌套单 tab 样式 owner 是 tabs[i]（需非空 tab.id 才生成 panelControlClassName-<id> 类与 <style id="amis-<tabId>">），仅消费 themeCss.panelControlClassName 键且 <CustomStyle> 未传 wrapper-custom-style；不声明为顶层第 4 样式区域。' },
}

export const TABS_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'tabs',
  properties: TABS_PROPERTIES,
  styles: TABS_STYLES,
  events: TABS_EVENTS,
  slots: [
    {
      key: 'toolbar',
      labelKey: 'Tabs.slot.toolbar',
      multiple: true,
    },
  ],
}
