import type { ComponentContractScalar } from '../component-contract'
import {
  createDisplayLocalePair,
  createDisplayProperties,
  type DisplayGroupSpec,
  type DisplayPropertySpec,
} from './text-display-properties'

export const CALENDAR_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: '当前值', en: 'Current value', valueType: 'string', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'format', zh: '存储格式（format）', en: 'Storage format (format)', valueType: 'string', edit: 'auto' },
  {
    name: 'valueFormat',
    zh: '提交值格式（valueFormat）',
    en: 'Value format (valueFormat)',
    valueType: 'string',
    edit: 'auto',
  },
  { name: 'schedules', zh: '日程数据', en: 'Schedules', valueType: 'array', edit: 'custom' },
  {
    name: 'scheduleClassNames',
    zh: '日程颜色类名',
    en: 'Schedule class names',
    valueType: 'array',
    edit: 'custom',
  },
  { name: 'scheduleAction', zh: '日程展示动作', en: 'Schedule action', valueType: 'schema', edit: 'custom' },
  { name: 'largeMode', zh: '放大模式', en: 'Large mode', valueType: 'boolean', edit: 'auto' },
  {
    name: 'todayActiveStyle',
    zh: '今日激活样式',
    en: 'Today active style',
    valueType: 'object',
    edit: 'custom',
  },
]

export const CALENDAR_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '值与格式', en: 'Value & format' },
  schedules: { zh: '日程与动作', en: 'Schedules & actions' },
  view: { zh: '视图与样式', en: 'View & styles' },
}

export const CHART_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'api', zh: '数据接口', en: 'Data API', valueType: 'object', edit: 'custom' },
  {
    name: 'config',
    zh: '图表配置（ECharts option）',
    en: 'Chart config (ECharts option)',
    valueType: 'object',
    edit: 'custom',
  },
  {
    name: 'chart',
    zh: '图表配置别名（chart）',
    en: 'Chart config alias (chart)',
    valueType: 'object',
    edit: 'custom',
  },
  { name: 'source', zh: '数据映射源', en: 'Data mapping source', valueType: 'object', edit: 'custom' },
  { name: 'dataFilter', zh: '数据过滤表达式', en: 'Data filter expression', valueType: 'string', edit: 'auto' },
  {
    name: 'disableDataMapping',
    zh: '禁用数据映射',
    en: 'Disable data mapping',
    valueType: 'boolean',
    edit: 'auto',
  },
  { name: 'height', zh: '高度', en: 'Height', valueType: 'string', edit: 'auto' },
  { name: 'width', zh: '宽度', en: 'Width', valueType: 'string', edit: 'auto' },
  {
    name: 'initFetch',
    zh: '初始化时拉取接口',
    en: 'Fetch on init',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'replaceChartOption',
    zh: '整体替换图表配置',
    en: 'Replace chart option',
    valueType: 'boolean',
    edit: 'auto',
  },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  {
    name: 'interval',
    zh: '刷新间隔（毫秒）',
    en: 'Refresh interval (ms)',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  {
    name: 'trackExpression',
    zh: '跟踪表达式',
    en: 'Track expression',
    valueType: 'string',
    edit: 'auto',
  },
  { name: 'mapURL', zh: '地图 GeoJSON 地址', en: 'Map GeoJSON URL', valueType: 'object', edit: 'custom' },
  { name: 'mapName', zh: '地图名称', en: 'Map name', valueType: 'string', edit: 'auto' },
  { name: 'chartTheme', zh: '自定义图表主题', en: 'Custom chart theme', valueType: 'object', edit: 'custom' },
  { name: 'data', zh: '静态数据域', en: 'Static data scope', valueType: 'object', edit: 'custom' },
  { name: 'unMountOnHidden', zh: '隐藏时卸载', en: 'Unmount when hidden', valueType: 'boolean', edit: 'auto' },
  { name: 'clickAction', zh: '点击动作（clickAction）', en: 'Click action (clickAction)', valueType: 'object', edit: 'custom' },
]

export const CHART_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  data: { zh: '数据源与配置', en: 'Data source & config' },
  display: { zh: '尺寸与加载', en: 'Size & loading' },
  theme: { zh: '主题与数据', en: 'Theme & data' },
}

export const STEPS_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'steps', zh: '步骤列表', en: 'Steps', valueType: 'array', edit: 'custom' },
  { name: 'options', zh: '步骤列表别名（options）', en: 'Steps alias (options)', valueType: 'array', edit: 'custom' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'object', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'value', zh: '当前步骤', en: 'Current step', valueType: 'string', edit: 'custom' },
  { name: 'status', zh: '步骤状态', en: 'Step status', valueType: 'string', edit: 'custom' },
  {
    name: 'mode',
    zh: '显示模式',
    en: 'Mode',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'horizontal',
    options: [
      { value: 'horizontal', zh: '水平', en: 'Horizontal' },
      { value: 'vertical', zh: '垂直', en: 'Vertical' },
      { value: 'simple', zh: '简洁', en: 'Simple' },
    ],
  },
  {
    name: 'labelPlacement',
    zh: '标题位置',
    en: 'Label placement',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'horizontal',
    options: [
      { value: 'horizontal', zh: '水平', en: 'Horizontal' },
      { value: 'vertical', zh: '垂直', en: 'Vertical' },
    ],
  },
  { name: 'progressDot', zh: '点状进度条', en: 'Progress dot', valueType: 'boolean', edit: 'auto' },
  { name: 'iconPosition', zh: '图标在上方', en: 'Icon above label', valueType: 'boolean', edit: 'auto' },
  { name: 'mobileUI', zh: '移动端界面', en: 'Mobile UI', valueType: 'boolean', edit: 'auto' },
  { name: 'iconClassName', zh: '图标类名', en: 'Icon class name', valueType: 'string', edit: 'auto' },
  { name: 'titleClassName', zh: '标题类名', en: 'Title class name', valueType: 'string', edit: 'auto' },
  { name: 'subTitleClassName', zh: '子标题类名', en: 'Subtitle class name', valueType: 'string', edit: 'auto' },
  {
    name: 'descriptionClassName',
    zh: '描述类名',
    en: 'Description class name',
    valueType: 'string',
    edit: 'auto',
  },
]

export const STEPS_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '步骤与数据', en: 'Steps & data' },
  display: { zh: '显示与布局', en: 'Display & layout' },
  style: { zh: '文案样式', en: 'Text styles' },
}

export const PROPERTY_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'title', zh: '标题', en: 'Title', valueType: 'string', edit: 'custom' },
  {
    name: 'column',
    zh: '每行显示列数',
    en: 'Columns per row',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  {
    name: 'mode',
    zh: '显示模式',
    en: 'Display mode',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'table',
    options: [
      { value: 'table', zh: '表格', en: 'Table' },
      { value: 'simple', zh: '简洁', en: 'Simple' },
    ],
  },
  { name: 'separator', zh: '分隔符', en: 'Separator', valueType: 'string', edit: 'auto' },
  { name: 'items', zh: '属性列表', en: 'Property items', valueType: 'array', edit: 'custom' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'array', edit: 'custom' },
  { name: 'labelStyle', zh: '属性名样式', en: 'Label style', valueType: 'object', edit: 'custom' },
  { name: 'contentStyle', zh: '属性值样式', en: 'Content style', valueType: 'object', edit: 'custom' },
  { name: 'titleStyle', zh: '标题样式', en: 'Title style', valueType: 'object', edit: 'custom' },
]

export const PROPERTY_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '基本', en: 'Basic' },
  data: { zh: '数据与内容', en: 'Data & content' },
  styles: { zh: '样式配置', en: 'Style config' },
}

export const SPARKLINE_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: '数据点数组', en: 'Data points', valueType: 'array', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'source', zh: '数据源表达式', en: 'Data source expression', valueType: 'string', edit: 'auto' },
  {
    name: 'width',
    zh: '宽度',
    en: 'Width',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 100,
    editorPrecision: 0,
  },
  {
    name: 'height',
    zh: '高度',
    en: 'Height',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 50,
    editorPrecision: 0,
  },
  { name: 'placeholder', zh: '空数据占位', en: 'Empty placeholder', valueType: 'string', edit: 'auto' },
  { name: 'clickAction', zh: '点击动作', en: 'Click action', valueType: 'object', edit: 'custom' },
]

export const SPARKLINE_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '数据与字段', en: 'Data & fields' },
  display: { zh: '尺寸与占位', en: 'Size & placeholder' },
  action: { zh: '点击行为', en: 'Click behavior' },
}

export const TIMELINE_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'items', zh: '节点数组', en: 'Timeline items', valueType: 'array', edit: 'custom' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'object', edit: 'custom' },
  { name: 'reverse', zh: '倒序显示', en: 'Reverse order', valueType: 'boolean', edit: 'auto' },
  {
    name: 'direction',
    zh: '时间轴方向',
    en: 'Direction',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'vertical',
    options: [
      { value: 'vertical', zh: '垂直', en: 'Vertical' },
      { value: 'horizontal', zh: '水平', en: 'Horizontal' },
    ],
  },
  {
    name: 'mode',
    zh: '节点布局模式',
    en: 'Layout mode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { value: 'left', zh: '左侧', en: 'Left' },
      { value: 'right', zh: '右侧', en: 'Right' },
      { value: 'alternate', zh: '交错', en: 'Alternate' },
      { value: 'top', zh: '上方', en: 'Top' },
      { value: 'bottom', zh: '下方', en: 'Bottom' },
    ],
  },
  { name: 'itemKeyName', zh: '节点数据变量名', en: 'Item data key', valueType: 'string', edit: 'auto' },
  { name: 'indexKeyName', zh: '索引变量名', en: 'Index data key', valueType: 'string', edit: 'auto' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'itemTitleSchema', zh: '统一标题模板', en: 'Title template', valueType: 'schema', edit: 'custom' },
  { name: 'cardSchema', zh: '统一卡片模板', en: 'Card template', valueType: 'schema', edit: 'custom' },
  { name: 'itemClassName', zh: '节点类名', en: 'Item class name', valueType: 'string', edit: 'auto' },
  { name: 'timeClassName', zh: '时间类名', en: 'Time class name', valueType: 'string', edit: 'auto' },
  { name: 'titleClassName', zh: '标题类名', en: 'Title class name', valueType: 'string', edit: 'auto' },
  { name: 'detailClassName', zh: '详情类名', en: 'Detail class name', valueType: 'string', edit: 'auto' },
  { name: 'iconClassName', zh: '图标类名', en: 'Icon class name', valueType: 'string', edit: 'auto' },
]

export const TIMELINE_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '数据与方向', en: 'Data & direction' },
  fields: { zh: '字段名', en: 'Field names' },
  templates: { zh: '模板与样式', en: 'Templates & styles' },
}

export const SHAPE_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'shapeType', zh: '形状种类', en: 'Shape type', valueType: 'string', edit: 'auto' },
  { name: 'paths', zh: '自定义路径', en: 'Custom paths', valueType: 'array', edit: 'custom' },
  { name: 'radius', zh: '圆角大小', en: 'Corner radius', valueType: 'number', edit: 'custom' },
  {
    name: 'width',
    zh: '宽度',
    en: 'Width',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 200,
    editorPrecision: 0,
  },
  {
    name: 'height',
    zh: '高度',
    en: 'Height',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 200,
    editorPrecision: 0,
  },
  { name: 'color', zh: '填充颜色', en: 'Fill color', valueType: 'string', edit: 'auto' },
  { name: 'stroke', zh: '描边颜色', en: 'Stroke color', valueType: 'string', edit: 'auto' },
  {
    name: 'strokeWidth',
    zh: '描边宽度',
    en: 'Stroke width',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  {
    name: 'strokeType',
    zh: '描边类型',
    en: 'Stroke type',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'line',
    options: [
      { value: 'line', zh: '实线', en: 'Line' },
      { value: 'dash', zh: '虚线', en: 'Dash' },
      { value: 'dot', zh: '点线', en: 'Dot' },
    ],
  },
]

export const SHAPE_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '形状与尺寸', en: 'Shape & size' },
  appearance: { zh: '填充与描边', en: 'Fill & stroke' },
  custom: { zh: '自定义几何', en: 'Custom geometry' },
}

export const SLIDER_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'body', zh: '中间内容', en: 'Body content', valueType: 'schema', edit: 'custom' },
  { name: 'left', zh: '左侧内容', en: 'Left content', valueType: 'schema', edit: 'custom' },
  { name: 'right', zh: '右侧内容', en: 'Right content', valueType: 'schema', edit: 'custom' },
  { name: 'bodyWidth', zh: '中间宽度占比', en: 'Body width', valueType: 'string', edit: 'auto' },
  {
    name: 'canSwitch',
    zh: '允许滑动切换',
    en: 'Can switch',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'mobileUI', zh: '移动端界面', en: 'Mobile UI', valueType: 'boolean', edit: 'auto' },
]

export const SLIDER_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '内容与宽度', en: 'Content & width' },
  behavior: { zh: '交互行为', en: 'Interaction' },
}

export const CALENDAR_PROPERTIES = createDisplayProperties('Calendar', CALENDAR_PROPERTY_SPECS)
export const CHART_PROPERTIES = createDisplayProperties('Chart', CHART_PROPERTY_SPECS)
export const STEPS_PROPERTIES = createDisplayProperties('Steps', STEPS_PROPERTY_SPECS)
export const PROPERTY_PROPERTIES = createDisplayProperties('Property', PROPERTY_PROPERTY_SPECS)
export const SPARKLINE_PROPERTIES = createDisplayProperties('Sparkline', SPARKLINE_PROPERTY_SPECS)
export const TIMELINE_PROPERTIES = createDisplayProperties('Timeline', TIMELINE_PROPERTY_SPECS)
export const SHAPE_PROPERTIES = createDisplayProperties('Shape', SHAPE_PROPERTY_SPECS)
export const SLIDER_PROPERTIES = createDisplayProperties('Slider', SLIDER_PROPERTY_SPECS)

export const CALENDAR_LOCALE_BASE = createDisplayLocalePair('Calendar', CALENDAR_PROPERTY_SPECS, CALENDAR_GROUPS)
export const CHART_LOCALE_BASE = createDisplayLocalePair('Chart', CHART_PROPERTY_SPECS, CHART_GROUPS)
export const STEPS_LOCALE_BASE = createDisplayLocalePair('Steps', STEPS_PROPERTY_SPECS, STEPS_GROUPS)
export const PROPERTY_LOCALE_BASE = createDisplayLocalePair('Property', PROPERTY_PROPERTY_SPECS, PROPERTY_GROUPS)
export const SPARKLINE_LOCALE_BASE = createDisplayLocalePair('Sparkline', SPARKLINE_PROPERTY_SPECS, SPARKLINE_GROUPS)
export const TIMELINE_LOCALE_BASE = createDisplayLocalePair('Timeline', TIMELINE_PROPERTY_SPECS, TIMELINE_GROUPS)
export const SHAPE_LOCALE_BASE = createDisplayLocalePair('Shape', SHAPE_PROPERTY_SPECS, SHAPE_GROUPS)
export const SLIDER_LOCALE_BASE = createDisplayLocalePair('Slider', SLIDER_PROPERTY_SPECS, SLIDER_GROUPS)

export type { ComponentContractScalar }
