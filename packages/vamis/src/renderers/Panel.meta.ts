import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const PANEL_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type PanelEventName = (typeof PANEL_EVENT)[keyof typeof PANEL_EVENT]

export interface PanelNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const PANEL_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'collapsible',
    labelKey: 'Panel.property.collapsible',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'affixFooter',
    labelKey: 'Panel.property.affixFooter',
    valueType: 'boolean',
    edit: 'auto',
    accepts: ['always'],
  },
  {
    name: 'subFormMode',
    labelKey: 'Panel.property.subFormMode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Panel.property.subFormMode.option.inherit', value: '' },
      { labelKey: 'Panel.property.subFormMode.option.normal', value: 'normal' },
      { labelKey: 'Panel.property.subFormMode.option.inline', value: 'inline' },
      { labelKey: 'Panel.property.subFormMode.option.horizontal', value: 'horizontal' },
    ],
  },
  {
    name: 'title',
    labelKey: 'Panel.property.title',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'header',
    labelKey: 'Panel.property.header',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'body',
    labelKey: 'Panel.property.body',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'footer',
    labelKey: 'Panel.property.footer',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'actions',
    labelKey: 'Panel.property.actions',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'subFormHorizontal',
    labelKey: 'Panel.property.subFormHorizontal',
    valueType: 'object',
    edit: 'custom',
  },
  {
    name: 'headerClassName',
    labelKey: 'Panel.property.headerClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'bodyClassName',
    labelKey: 'Panel.property.bodyClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'footerClassName',
    labelKey: 'Panel.property.footerClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'footerWrapClassName',
    labelKey: 'Panel.property.footerWrapClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'actionsClassName',
    labelKey: 'Panel.property.actionsClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'headerControlClassName',
    labelKey: 'Panel.property.headerControlClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'bodyControlClassName',
    labelKey: 'Panel.property.bodyControlClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'headerTitleControlClassName',
    labelKey: 'Panel.property.headerTitleControlClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'actionsControlClassName',
    labelKey: 'Panel.property.actionsControlClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'panelClassName',
    labelKey: 'Panel.property.panelClassName',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Panel.property.panelClassName.option.default', value: 'Panel--default' },
      { labelKey: 'Panel.property.panelClassName.option.primary', value: 'Panel--primary' },
      { labelKey: 'Panel.property.panelClassName.option.success', value: 'Panel--success' },
      { labelKey: 'Panel.property.panelClassName.option.info', value: 'Panel--info' },
      { labelKey: 'Panel.property.panelClassName.option.warning', value: 'Panel--warning' },
      { labelKey: 'Panel.property.panelClassName.option.danger', value: 'Panel--danger' },
    ],
  },
  {
    name: 'mobileUI',
    labelKey: 'Panel.property.mobileUI',
    valueType: 'boolean',
    edit: 'auto',
  },
]

export const PANEL_NON_PROPERTY_FIELDS: Record<string, PanelNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical panel）', reason: '节点渲染类型标识由节点类型负责。' },
  id: { owner: 'SchemaRenderer nodeId 与 useCustomStyle 样式 ID', reason: '节点 id 决定 Panel 5 个 themeCss 区域类名后缀、wrapperCustomStyle 类名与 <style> 注入 id。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass（panelThemeClass 也从中提取 Panel--* 色档）+ 外观 CSS 类名组 className', reason: '顶层 className 由 SchemaRenderer 挂外层宿主并参与 Panel--* 色档提取，非 themeCss 控制键，由外观通用类名槽位编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle（Panel.vue 根 div 不直接绑定 schema.style）', reason: '内联 style 落在外层宿主节点，通用外观槽位提供宽高/背景/文字色编辑。' },
  themeCss: { owner: 'PANEL_STYLES 5 个真实挂载区域（base/body/header/title/footer ControlClassName）+ contract-style 区域控件', reason: 'themeCss 5 键与顶层作者字符串类（如 headerTitleControlClassName）分属不同 Schema 层级，themeCss 对象由样式区域编辑。' },
  wrapperCustomStyle: { owner: 'Panel useCustomStyle wrapperClass 挂 [data-vamis-panel] 根 div + useCustomStyleEffect CSS 注入', reason: 'wrapperCustomStyle 由契约样式 selector 槽位编辑，未知 selector 块深等保真。' },
  onEvent: { owner: '事件页 EventEditor + PANEL_CONTRACT.events', reason: '事件监听与动作配置归事件页与事件契约。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关（含 pipeIn/pipeOut）并控制宿主节点显隐。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件表达式输入。' },
  disabled: { owner: 'SchemaRenderer disabled 计算与状态禁用语义（Panel.vue 不声明 disabled prop）', reason: 'Panel.vue 不消费 disabled 业务属性，panel-coverage 既有约定 Panel 状态组不提供 disabled 开关。' },
}

export const PANEL_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'baseControlClassName',
    labelKey: 'Panel.style.baseControlClassName',
    states: ['default', 'hover', 'active', 'focused', 'disabled'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [
      { labelKey: 'Panel.style.selector.root', selector: 'root', isRoot: true },
      { labelKey: 'Panel.style.selector.child', selector: '.vamis-node' },
    ],
  },
  {
    className: 'headerControlClassName',
    labelKey: 'Panel.style.headerControlClassName',
    states: ['default', 'hover', 'active', 'focused', 'disabled'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [{ labelKey: 'Panel.style.selector.heading', selector: '.vamis-panel-heading' }],
  },
  {
    className: 'bodyControlClassName',
    labelKey: 'Panel.style.bodyControlClassName',
    states: ['default', 'hover', 'active', 'focused', 'disabled'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [{ labelKey: 'Panel.style.selector.body', selector: '.vamis-panel-body' }],
  },
  {
    className: 'titleControlClassName',
    labelKey: 'Panel.style.titleControlClassName',
    states: ['default', 'hover', 'active', 'focused', 'disabled'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [{ labelKey: 'Panel.style.selector.title', selector: 'h3' }],
  },
  {
    className: 'footerControlClassName',
    labelKey: 'Panel.style.footerControlClassName',
    states: ['default', 'hover', 'active', 'focused', 'disabled'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [{ labelKey: 'Panel.style.selector.footer', selector: '.vamis-panel-footer' }],
  },
]

export const PANEL_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Panel')

export const PANEL_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'panel',
  properties: PANEL_PROPERTIES,
  styles: PANEL_STYLES,
  events: PANEL_EVENTS,
}
