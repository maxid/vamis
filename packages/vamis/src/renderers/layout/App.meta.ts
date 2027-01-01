import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

export const APP_EVENT = {
  init: 'init',
} as const

export type AppEventName = (typeof APP_EVENT)[keyof typeof APP_EVENT]

export const APP_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'brandName',
    labelKey: 'App.property.brandName',
    valueType: 'string',
    accepts: [false],
    edit: 'auto',
  },
  { name: 'logo', labelKey: 'App.property.logo', valueType: 'string', edit: 'auto' },
  { name: 'pages', labelKey: 'App.property.pages', valueType: 'array', edit: 'custom' },
  { name: 'api', labelKey: 'App.property.api', valueType: 'object', edit: 'custom' },
  { name: 'data', labelKey: 'App.property.data', valueType: 'object', edit: 'custom' },
  {
    name: 'layout',
    labelKey: 'App.property.layout',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'App.property.layout.option.auto', value: '' },
      { labelKey: 'App.property.layout.option.side', value: 'side' },
      { labelKey: 'App.property.layout.option.top', value: 'top' },
      { labelKey: 'App.property.layout.option.mix', value: 'mix' },
    ],
  },
  { name: 'viewport', labelKey: 'App.property.viewport', valueType: 'boolean', edit: 'auto' },
  {
    name: 'sidebarWidth',
    labelKey: 'App.property.sidebarWidth',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  {
    name: 'headerHeight',
    labelKey: 'App.property.headerHeight',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  {
    name: 'collapsibleSidebar',
    labelKey: 'App.property.collapsibleSidebar',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'sidebarFolded',
    labelKey: 'App.property.sidebarFolded',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'brandPlacement',
    labelKey: 'App.property.brandPlacement',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'header',
    options: [
      { labelKey: 'App.property.brandPlacement.option.header', value: 'header' },
      { labelKey: 'App.property.brandPlacement.option.aside', value: 'aside' },
    ],
  },
  {
    name: 'breadcrumbPlacement',
    labelKey: 'App.property.breadcrumbPlacement',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'main',
    options: [
      { labelKey: 'App.property.breadcrumbPlacement.option.main', value: 'main' },
      { labelKey: 'App.property.breadcrumbPlacement.option.header', value: 'header' },
    ],
  },
  { name: 'asideDark', labelKey: 'App.property.asideDark', valueType: 'boolean', edit: 'auto' },
  {
    name: 'showBreadcrumb',
    labelKey: 'App.property.showBreadcrumb',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'showFullBreadcrumbPath',
    labelKey: 'App.property.showFullBreadcrumbPath',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'showBreadcrumbHomePath',
    labelKey: 'App.property.showBreadcrumbHomePath',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'appearance', labelKey: 'App.property.appearance', valueType: 'object', edit: 'custom' },
  { name: 'header', labelKey: 'App.property.header', valueType: 'schema', edit: 'custom' },
  { name: 'asideHeader', labelKey: 'App.property.asideHeader', valueType: 'schema', edit: 'custom' },
  { name: 'asideBefore', labelKey: 'App.property.asideBefore', valueType: 'schema', edit: 'custom' },
  { name: 'asideAfter', labelKey: 'App.property.asideAfter', valueType: 'schema', edit: 'custom' },
  { name: 'asideFooter', labelKey: 'App.property.asideFooter', valueType: 'schema', edit: 'custom' },
  { name: 'footer', labelKey: 'App.property.footer', valueType: 'schema', edit: 'custom' },
  { name: 'name', labelKey: 'App.property.name', valueType: 'string', edit: 'auto' },
]

export const APP_STYLES: readonly ComponentStyleContract[] = []

export const APP_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: APP_EVENT.init,
    eventLabel: 'App.event.init',
    description: 'App.event.init.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: { type: 'object', title: 'App.event.data.data' },
        },
      },
    ],
  },
  ...createHostMouseEvents('App'),
]

export const APP_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'reload',
    actionLabel: 'App.action.reload',
    description: 'App.action.reload.description',
  },
  {
    actionType: 'refreshSchema',
    actionLabel: 'App.action.refreshSchema',
    description: 'App.action.refreshSchema.description',
  },
  {
    actionType: 'reloadSchema',
    actionLabel: 'App.action.reloadSchema',
    description: 'App.action.reloadSchema.description',
  },
  {
    actionType: 'setValue',
    actionLabel: 'App.action.setValue',
    description: 'App.action.setValue.description',
  },
]

export interface AppNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const APP_NON_PROPERTY_FIELDS: Record<string, AppNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS app', reason: '节点 type 保持 app。' },
  id: { owner: 'SchemaRenderer nodeId 与 scoped App id', reason: 'id 是通用节点标识，不是 App 业务属性。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass', reason: 'App.vue 未读取 schema.className，外层宿主节点处理。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: 'App.vue 根只消费 shellStyle CSS 变量，schema.style 由外层通用样式通道处理。' },
  themeCss: { owner: '无运行时挂载：App.vue 未调用 useCustomStyle / CustomStyle', reason: 'APP_STYLES 显式 []，主题外观由 appearance（pack/dark/density 等）真实消费，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: '无运行时挂载：App.vue 未调用 useCustomStyle', reason: '不声明 selectors，原值透传保真。' },
  onEvent: { owner: '事件页 EventEditor + APP_CONTRACT.events', reason: '事件监听与动作链归事件页与事件契约。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件表达式。' },
  'pages[].*': { owner: 'App.vue appNav/appRoutes 消费 pages 数组；整组由 pages（array custom JSON）编辑', reason: 'label/url/schema/schemaApi/link/redirect/rewrite/isDefaultPage/visible/children/bare/className 等均属页面项嵌套字段，不升为顶层属性。' },
  'appearance.*': { owner: 'core appAppearance/normalizeAppearanceFields（theme/dark/density/chromeRadius/brandColor）+ VamisRoot/vamis.embed 消费', reason: 'appearance 对象整体 JSON 编辑，不拆嵌套字段。' },
  'data.*': { owner: 'App 根数据域（通用 data 对象）', reason: 'data 内业务字段由数据域维护，不拆顶层属性。' },
  definitions: { owner: 'SchemaRenderer definitions 上下文与当前页 schema.definitions', reason: 'App.vue 仅消费当前页 definitions，顶层 App definitions 不单独编辑。' },
  'shellStyle.*': { owner: 'App.vue 内部 shellStyle（sidebarWidth/headerHeight 派生 --app-sidebar-width/--app-header-height）', reason: '仅派生内联 CSS 变量，不是 Schema 属性。' },
  contentWidth: { owner: 'pro-admin / AdminStyleConfig.contentWidth（App.vue 消费）', reason: 'Pro 壳内容区宽度扩展字段；App.vue 真实消费（fixed 时居中限宽），不进入 Amis app 契约面板以保持既有面板属性集。' },
  contentMaxWidth: { owner: 'pro-admin / AdminStyleConfig.contentMaxWidth（App.vue 消费）', reason: 'Pro 壳 fixed 内容宽度上限（px，默认 1200），内联写入 --pro-content-max-width，不进入 Amis app 契约面板。' },
  showHeader: { owner: 'pro-admin / AdminStyleConfig.showHeader（App.vue 消费）', reason: 'Pro 壳顶栏显隐开关（默认 true），不进入 Amis app 契约面板。' },
  showMenu: { owner: 'pro-admin / AdminStyleConfig.showMenu（App.vue 消费）', reason: 'Pro 壳导航侧栏显隐开关（默认 true，与 showAside 联动），不进入 Amis app 契约面板。' },
  menuHeader: { owner: 'pro-admin / AdminStyleConfig.menuHeader（App.vue 消费）', reason: 'Pro 壳品牌 Logo/标题显隐开关（默认 true），不进入 Amis app 契约面板。' },
  fixedHeader: { owner: 'pro-admin / AdminStyleConfig.fixedHeader（App.vue 消费）', reason: 'Pro 壳顶栏吸顶开关（默认 false），不进入 Amis app 契约面板。' },
}

export const APP_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'app',
  properties: APP_PROPERTIES,
  styles: APP_STYLES,
  events: APP_EVENTS,
  actions: APP_ACTIONS,
}
