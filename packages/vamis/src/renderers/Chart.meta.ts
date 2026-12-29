import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../component-contract'
import { CHART_PROPERTIES } from './display-chart-properties'
export { CHART_PROPERTIES }

export const CHART_EVENT = {
  init: 'init',
  click: 'click',
  mouseover: 'mouseover',
  legendselectchanged: 'legendselectchanged',
  finished: 'finished',
} as const

export type ChartEventName = (typeof CHART_EVENT)[keyof typeof CHART_EVENT]

function title(path: string, type?: string): Record<string, unknown> {
  return type ? { type, title: `Chart.event.data.${path}` } : { title: `Chart.event.data.${path}` }
}

function chartDataSchema(properties: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = { type: 'object', title: 'Chart.event.data.data' }
  if (Object.keys(properties).length) data.properties = properties
  return [{ type: 'object', properties: { data } }]
}

/** Amis Chart `DEFAULT_EVENT_PARAMS`：click / mouseover 的 ECharts 参数。 */
const CHART_POINT_PARAMS = {
  componentType: title('componentType', 'string'),
  seriesType: title('seriesType', 'string'),
  seriesIndex: title('seriesIndex', 'number'),
  seriesName: title('seriesName', 'string'),
  name: title('name', 'string'),
  dataIndex: title('dataIndex', 'number'),
  data: title('itemData'),
  dataType: title('dataType', 'string'),
  value: title('value'),
  color: title('color', 'string'),
}

export const CHART_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'baseControlClassName',
    labelKey: 'Chart.style.baseControlClassName',
    states: ['default', 'hover', 'active'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [
      { labelKey: 'Chart.style.selector.root', selector: 'root', isRoot: true },
      { labelKey: 'Chart.style.selector.child', selector: '.vamis-node' },
    ],
  },
]

export const CHART_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: CHART_EVENT.init,
    eventLabel: 'Chart.event.init',
    description: 'Chart.event.init.description',
    dataSchema: chartDataSchema(),
  },
  {
    eventName: CHART_EVENT.click,
    eventLabel: 'Chart.event.click',
    description: 'Chart.event.click.description',
    defaultShow: true,
    dataSchema: chartDataSchema(CHART_POINT_PARAMS),
  },
  {
    eventName: CHART_EVENT.mouseover,
    eventLabel: 'Chart.event.mouseover',
    description: 'Chart.event.mouseover.description',
    dataSchema: chartDataSchema(CHART_POINT_PARAMS),
  },
  {
    eventName: CHART_EVENT.legendselectchanged,
    eventLabel: 'Chart.event.legendselectchanged',
    description: 'Chart.event.legendselectchanged.description',
    dataSchema: chartDataSchema({
      name: title('name', 'string'),
      selected: title('selected', 'object'),
    }),
  },
  {
    eventName: CHART_EVENT.finished,
    eventLabel: 'Chart.event.finished',
    description: 'Chart.event.finished.description',
    dataSchema: chartDataSchema({ echarts: title('echarts', 'object') }),
  },
]

export const CHART_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'reload',
    actionLabel: 'Chart.action.reload',
    description: 'Chart.action.reload.description',
  },
  {
    actionType: 'setValue',
    actionLabel: 'Chart.action.setValue',
    description: 'Chart.action.setValue.description',
  },
]

export interface ChartNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CHART_NON_PROPERTY_FIELDS: Record<string, ChartNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS chart',
    reason: '节点 type 保持 chart。',
  },
  id: {
    owner: 'Chart.vue chartApi 注册与 useCustomStyle 样式类后缀',
    reason: '节点 id 决定 themeCss/wrapperCustomStyle 类名后缀与 scoped API 标识。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass',
    reason: '通用节点 class 由外观通用槽位编辑；图表根 div 的 themeClass 由样式契约管理。',
  },
  style: {
    owner: 'Chart.vue rootStyle 合并 schema.style 与 width/height，同时 SchemaRenderer 外层 nodeStyle',
    reason: 'schema.style 的 width/height 优先于 width/height 属性；由外观通用槽位编辑并作为根节点尺寸来源。',
  },
  themeCss: {
    owner: 'CHART_STYLES baseControlClassName 区域与 Chart.vue useCustomStyle 注入',
    reason: 'themeCss 控制键由对应 contract-style 区域编辑，不建顶层字符串属性。',
  },
  wrapperCustomStyle: {
    owner: 'Chart.vue useCustomStyle wrapperClass 挂 .vamis-chart 根 + CSS 注入',
    reason: 'wrapperCustomStyle 由契约 selector 槽位编辑并随 Schema 深等保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + CHART_EVENTS（init/click/mouseover/legendselectchanged/finished）与 CHART_ACTIONS',
    reason:
      'init/click/mouseover/legendselectchanged/finished 由 Chart.vue 真实 ECharts 回调派发；click/mouseover 仅带 DEFAULT_EVENT_PARAMS 与数据域字段，chart 已加入 SELF_CLICK_TYPES 避免外层宿主 click 重复。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  body: {
    owner: 'Amis 文档声明但 Vamis Chart.vue 不读取 schema.body',
    reason: '运行时由 config/chart/api/source 驱动，不虚报 body 子 Schema 属性。',
  },
  loadBaiduMap: {
    owner: 'Chart.vue 在 init 前加载 echarts bmap 扩展与百度地图脚本（schema.ak）',
    reason: '对齐 Amis Chart.tsx loadBaiduMap / ak。',
  },
  'clickAction.*': {
    owner: 'clickAction 动作对象经 runAction 消费（完整 ECharts 参数）',
    reason: '复杂动作配置以 custom 只读卡展示源码入口，不字符串化。',
  },
  'config.*': {
    owner: 'config/chart ECharts option 由 prepareChartOption 消费',
    reason: 'ECharts option 整体作为 object custom 编辑，不拆顶层键、不自动字符串化。',
  },
  'chart.*': {
    owner: 'chart 是 config 的运行时别名（schema.config ?? schema.chart）',
    reason: '与 config 一致整体 object custom 编辑，不拆顶层键。',
  },
  'api.*': {
    owner: 'api 对象经 isEffectiveApi/requestApi 消费',
    reason: 'API 配置整体编辑（api-config-control），不拆嵌套字段。',
  },
  'chartTheme.*': {
    owner: 'chartTheme 对象经 echarts.registerTheme(custom) 消费',
    reason: '自定义主题整体 JSON custom 编辑。',
  },
  'data.*': {
    owner: 'schema.data 经 dataMapping 作为默认数据域',
    reason: '静态数据对象整体 JSON custom 编辑。',
  },
}

export const CHART_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'chart',
  properties: CHART_PROPERTIES,
  styles: CHART_STYLES,
  events: CHART_EVENTS,
  actions: CHART_ACTIONS,
}
