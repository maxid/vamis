import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const PAGE_EVENT = {
  init: 'init',
  inited: 'inited',
  pullRefresh: 'pullRefresh',
} as const

export type PageEventName = (typeof PAGE_EVENT)[keyof typeof PAGE_EVENT]

export const PAGE_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'title', labelKey: 'Page.property.title', valueType: 'schema', edit: 'custom' },
  { name: 'subTitle', labelKey: 'Page.property.subTitle', valueType: 'schema', edit: 'custom' },
  { name: 'remark', labelKey: 'Page.property.remark', valueType: 'schema', edit: 'custom' },
  {
    name: 'remarkPlacement',
    labelKey: 'Page.property.remarkPlacement',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'bottom',
    options: [
      { labelKey: 'Page.property.remarkPlacement.option.top', value: 'top' },
      { labelKey: 'Page.property.remarkPlacement.option.right', value: 'right' },
      { labelKey: 'Page.property.remarkPlacement.option.bottom', value: 'bottom' },
      { labelKey: 'Page.property.remarkPlacement.option.left', value: 'left' },
    ],
  },
  { name: 'toolbar', labelKey: 'Page.property.toolbar', valueType: 'schema', edit: 'custom' },
  { name: 'aside', labelKey: 'Page.property.aside', valueType: 'schema', edit: 'custom' },
  { name: 'body', labelKey: 'Page.property.body', valueType: 'schema', edit: 'custom' },
  { name: 'data', labelKey: 'Page.property.data', valueType: 'object', edit: 'custom' },
  { name: 'regions', labelKey: 'Page.property.regions', valueType: 'array', edit: 'custom' },
  { name: 'asideResizor', labelKey: 'Page.property.asideResizor', valueType: 'boolean', edit: 'auto' },
  {
    name: 'asideMinWidth',
    labelKey: 'Page.property.asideMinWidth',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 160,
    editorPrecision: 0,
  },
  {
    name: 'asideMaxWidth',
    labelKey: 'Page.property.asideMaxWidth',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 350,
    editorPrecision: 0,
  },
  {
    name: 'asideSticky',
    labelKey: 'Page.property.asideSticky',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'asidePosition',
    labelKey: 'Page.property.asidePosition',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'left',
    options: [
      { labelKey: 'Page.property.asidePosition.option.left', value: 'left' },
      { labelKey: 'Page.property.asidePosition.option.right', value: 'right' },
    ],
  },
  { name: 'mobileUI', labelKey: 'Page.property.mobileUI', valueType: 'boolean', edit: 'auto' },
  { name: 'useMobileUI', labelKey: 'Page.property.useMobileUI', valueType: 'boolean', edit: 'auto' },
  { name: 'initApi', labelKey: 'Page.property.initApi', valueType: 'object', edit: 'custom' },
  {
    name: 'initFetch',
    labelKey: 'Page.property.initFetch',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'initFetchOn', labelKey: 'Page.property.initFetchOn', valueType: 'string', edit: 'auto' },
  {
    name: 'interval',
    labelKey: 'Page.property.interval',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  { name: 'silentPolling', labelKey: 'Page.property.silentPolling', valueType: 'boolean', edit: 'auto' },
  {
    name: 'stopAutoRefreshWhen',
    labelKey: 'Page.property.stopAutoRefreshWhen',
    valueType: 'string',
    edit: 'auto',
  },
  { name: 'pullRefresh', labelKey: 'Page.property.pullRefresh', valueType: 'object', edit: 'custom' },
  { name: 'loadingConfig', labelKey: 'Page.property.loadingConfig', valueType: 'object', edit: 'custom' },
  { name: 'css', labelKey: 'Page.property.css', valueType: 'object', edit: 'custom' },
  { name: 'cssVars', labelKey: 'Page.property.cssVars', valueType: 'object', edit: 'custom' },
  { name: 'headerClassName', labelKey: 'Page.property.headerClassName', valueType: 'string', edit: 'auto' },
  { name: 'toolbarClassName', labelKey: 'Page.property.toolbarClassName', valueType: 'string', edit: 'auto' },
  { name: 'bodyClassName', labelKey: 'Page.property.bodyClassName', valueType: 'string', edit: 'auto' },
  { name: 'asideClassName', labelKey: 'Page.property.asideClassName', valueType: 'string', edit: 'auto' },
  { name: 'name', labelKey: 'Page.property.name', valueType: 'string', edit: 'auto' },
]

const PAGE_STYLE_STATES = ['default', 'hover', 'active', 'focused', 'disabled'] as const
const PAGE_REGION_CAPABILITIES = [
  'border',
  'radius',
  'padding',
  'margin',
  'background',
  'shadow',
] as const

export const PAGE_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'baseControlClassName',
    labelKey: 'Page.style.baseControlClassName',
    states: PAGE_STYLE_STATES,
    capabilities: PAGE_REGION_CAPABILITIES,
    selectors: [
      { labelKey: 'Page.style.selector.root', selector: 'root', isRoot: true },
      { labelKey: 'Page.style.selector.body', selector: '.vamis-page__body' },
      { labelKey: 'Page.style.selector.header', selector: '.vamis-page__header' },
      { labelKey: 'Page.style.selector.title', selector: '.vamis-page__title' },
      { labelKey: 'Page.style.selector.toolbar', selector: '.vamis-page__toolbar' },
      { labelKey: 'Page.style.selector.aside', selector: '.vamis-page__aside' },
    ],
  },
  {
    className: 'bodyControlClassName',
    labelKey: 'Page.style.bodyControlClassName',
    states: PAGE_STYLE_STATES,
    capabilities: PAGE_REGION_CAPABILITIES,
  },
  {
    className: 'headerControlClassName',
    labelKey: 'Page.style.headerControlClassName',
    states: PAGE_STYLE_STATES,
    capabilities: PAGE_REGION_CAPABILITIES,
  },
  {
    className: 'titleControlClassName',
    labelKey: 'Page.style.titleControlClassName',
    states: PAGE_STYLE_STATES,
    capabilities: ['font', 'background'],
  },
  {
    className: 'toolbarControlClassName',
    labelKey: 'Page.style.toolbarControlClassName',
    states: PAGE_STYLE_STATES,
    capabilities: PAGE_REGION_CAPABILITIES,
  },
  {
    className: 'asideControlClassName',
    labelKey: 'Page.style.asideControlClassName',
    states: PAGE_STYLE_STATES,
    capabilities: PAGE_REGION_CAPABILITIES,
  },
]

export const PAGE_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: PAGE_EVENT.init,
    eventLabel: 'Page.event.init',
    description: 'Page.event.init.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: { type: 'object', title: 'Page.event.data.data' },
        },
      },
    ],
  },
  {
    eventName: PAGE_EVENT.inited,
    eventLabel: 'Page.event.inited',
    description: 'Page.event.inited.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            title: 'Page.event.data.data',
            properties: {
              responseData: { title: 'Page.event.data.responseData' },
              responseStatus: { type: 'number', title: 'Page.event.data.responseStatus' },
              responseMsg: { type: 'string', title: 'Page.event.data.responseMsg' },
              error: { type: 'boolean', title: 'Page.event.data.error' },
            },
          },
        },
      },
    ],
  },
  {
    eventName: PAGE_EVENT.pullRefresh,
    eventLabel: 'Page.event.pullRefresh',
    description: 'Page.event.pullRefresh.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: { type: 'object', title: 'Page.event.data.data' },
        },
      },
    ],
  },
  ...createHostMouseEvents('Page'),
]

export const PAGE_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'reload',
    actionLabel: 'Page.action.reload',
    description: 'Page.action.reload.description',
  },
  {
    actionType: 'setValue',
    actionLabel: 'Page.action.setValue',
    description: 'Page.action.setValue.description',
  },
]

export interface PageNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const PAGE_NON_PROPERTY_FIELDS: Record<string, PageNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS page', reason: '节点 type 保持 page。' },
  id: { owner: 'SchemaRenderer nodeId 与 Page useCustomStyle 区域类名后缀', reason: 'id 决定 6 个 themeCss 区域类名、wrapperCustomStyle 类名与 <style> 注入 id，不是页面属性。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass', reason: 'Page.vue 根只消费区域 className 属性与 themeCss，通用外层 className 由 SchemaRenderer 负责。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: 'Page.vue 根样式只消费 cssVars 与 css，schema.style 由外层通用样式通道处理。' },
  themeCss: { owner: 'PAGE_STYLES 6 个真实 useCustomStyle 区域 + contract-style 区域控件', reason: 'themeCss 嵌套区域对象由 6 个样式区域编辑，不伪造顶层字符串属性。' },
  wrapperCustomStyle: { owner: 'Page useCustomStyle wrapperClass 挂 .vamis-page 根 + contract-style selectors', reason: 'wrapperCustomStyle 由契约样式 selector 槽位编辑，root 与页面区域子选择器在真实 DOM 生效。' },
  onEvent: { owner: '事件页 EventEditor + PAGE_CONTRACT.events', reason: '事件监听与动作链归事件页与事件契约。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件表达式。' },
  children: { owner: 'Page.vue body || schema.children 兼容回退别名', reason: 'children 是 body 的历史别名（body 优先），编辑收敛到 body 避免双写。' },
  baseControlClassName: { owner: 'PAGE_STYLES baseControlClassName（themeCss 区域键）', reason: 'themeCss 区域键，不是顶层作者类名字符串。' },
  headerControlClassName: { owner: 'PAGE_STYLES headerControlClassName（themeCss 区域键）', reason: '顶层作者类为 headerClassName（已在属性中），headerControlClassName 只属 themeCss。' },
  titleControlClassName: { owner: 'PAGE_STYLES titleControlClassName（themeCss 区域键）', reason: '标题文字主题区域，不伪造顶层作者类属性。' },
  toolbarControlClassName: { owner: 'PAGE_STYLES toolbarControlClassName（themeCss 区域键）', reason: '顶层作者类为 toolbarClassName（已在属性中），toolbarControlClassName 只属 themeCss。' },
  bodyControlClassName: { owner: 'PAGE_STYLES bodyControlClassName（themeCss 区域键）', reason: '顶层作者类为 bodyClassName（已在属性中），bodyControlClassName 只属 themeCss。' },
  asideControlClassName: { owner: 'PAGE_STYLES asideControlClassName（themeCss 区域键）', reason: '顶层作者类为 asideClassName（已在属性中），asideControlClassName 只属 themeCss。' },
  'pullRefresh.*': { owner: 'Page.vue resolvePullRefreshConfig + PullRefresh.vue，整体由 pullRefresh（object custom JSON）编辑', reason: 'disabled/contentText/pullingText/loosingText 等属于嵌套对象，不拆为顶层属性。' },
  'initApi.*': { owner: 'core requestApi/normalizeApi，整体由 initApi（api-config-control）编辑', reason: 'url/method/data/messages 等属于 API 配置对象。' },
  'loadingConfig.*': { owner: 'Spinner loadingConfig 消费方', reason: '嵌套加载配置本身不升为 Page 顶层属性。' },
  'data.*': { owner: 'Page 独立 Scope 初始数据（通用 data 对象）', reason: 'data 内业务字段由数据域维护，不拆顶层属性。' },
  'css.*': { owner: 'Page.vue buildCssBlock(schema.css)', reason: '选择器到声明的映射整体 JSON 编辑。' },
  'cssVars.*': { owner: 'Page.vue resolveCssVars(schema.cssVars) 挂根内联 CSS 变量', reason: 'CSS 变量映射整体 JSON 编辑。' },
}

export const PAGE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'page',
  properties: PAGE_PROPERTIES,
  styles: PAGE_STYLES,
  events: PAGE_EVENTS,
  actions: PAGE_ACTIONS,
}
