import type { LocaleConfig } from '@maxid-open/vamis-core'
import type {
  ComponentContractScalar,
  ComponentPropertyContract,
} from '../component-contract'
import { hostMouseEventLocalePair } from './host-mouse-events'

export interface DisplayOptionSpec {
  value: string
  zh: string
  en: string
}

export interface DisplayPropertySpec {
  name: string
  zh: string
  en: string
  valueType: ComponentPropertyContract['valueType']
  edit: ComponentPropertyContract['edit']
  defaultValue?: ComponentContractScalar
  editorPrecision?: number
  accepts?: readonly ComponentContractScalar[]
  options?: readonly DisplayOptionSpec[]
}

export interface DisplayGroupSpec {
  zh: string
  en: string
}

export function createDisplayProperties(
  prefix: string,
  specs: readonly DisplayPropertySpec[],
): ComponentPropertyContract[] {
  return specs.map((spec) => {
    const property: ComponentPropertyContract = {
      name: spec.name,
      labelKey: `${prefix}.property.${spec.name}`,
      valueType: spec.valueType,
      edit: spec.edit,
    }
    if (spec.defaultValue !== undefined) property.defaultValue = spec.defaultValue
    if (spec.editorPrecision !== undefined) property.editorPrecision = spec.editorPrecision
    if (spec.accepts !== undefined) property.accepts = [...spec.accepts]
    if (spec.options !== undefined) {
      property.options = spec.options.map((option) => ({
        labelKey: `${prefix}.property.${spec.name}.option.${option.value}`,
        value: option.value,
      }))
    }
    return property
  })
}

/** 原始双语词包：宿主鼠标事件 + 字段/枚举/分组标签。纯函数，不注册 locale。 */
export function createDisplayLocalePair(
  prefix: string,
  specs: readonly DisplayPropertySpec[],
  groups: Readonly<Record<string, DisplayGroupSpec>>,
): Record<string, LocaleConfig> {
  const host = hostMouseEventLocalePair(prefix)
  const zh: LocaleConfig = { ...host.zh }
  const en: LocaleConfig = { ...host.en }

  for (const [id, group] of Object.entries(groups)) {
    zh[`${prefix}.group.${id}`] = group.zh
    en[`${prefix}.group.${id}`] = group.en
  }
  for (const spec of specs) {
    zh[`${prefix}.property.${spec.name}`] = spec.zh
    en[`${prefix}.property.${spec.name}`] = spec.en
    if (!spec.options) continue
    for (const option of spec.options) {
      zh[`${prefix}.property.${spec.name}.option.${option.value}`] = option.zh
      en[`${prefix}.property.${spec.name}.option.${option.value}`] = option.en
    }
  }
  return { 'zh-CN': zh, 'en-US': en }
}

const TEXT_ON_OFF = [
  { value: 'on', zh: '显示', en: 'On' },
  { value: 'off', zh: '关闭', en: 'Off' },
  { value: 'relative', zh: '相对行号', en: 'Relative' },
] as const

export const CODE_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: '代码内容', en: 'Code content', valueType: 'string', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'string', edit: 'auto' },
  { name: 'language', zh: '高亮语言', en: 'Language', valueType: 'string', edit: 'auto' },
  {
    name: 'editorTheme',
    zh: '编辑器主题',
    en: 'Editor theme',
    valueType: 'string',
    edit: 'auto',
    options: [
      { value: 'vs', zh: '浅色', en: 'Light' },
      { value: 'vs-dark', zh: '深色', en: 'Dark' },
      { value: 'hc-black', zh: '高对比度', en: 'High contrast' },
    ],
  },
  {
    name: 'tabSize',
    zh: '缩进宽度',
    en: 'Tab size',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 4,
    editorPrecision: 0,
  },
  {
    name: 'wordWrap',
    zh: '自动折行',
    en: 'Word wrap',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'lineNumbers',
    zh: '显示行号',
    en: 'Line numbers',
    valueType: 'string',
    edit: 'auto',
    accepts: [false, true],
    defaultValue: 'off',
    options: TEXT_ON_OFF,
  },
  { name: 'folding', zh: '代码折叠', en: 'Code folding', valueType: 'boolean', edit: 'auto' },
  { name: 'customLang', zh: '自定义语言规则', en: 'Custom language', valueType: 'object', edit: 'custom' },
  { name: 'maxHeight', zh: '最大高度', en: 'Max height', valueType: 'string', edit: 'custom' },
]

export const CODE_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '内容与语言', en: 'Content & language' },
  display: { zh: '显示行为', en: 'Display behavior' },
}

export const DATE_DISPLAY_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: '日期值', en: 'Date value', valueType: 'string', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'format', zh: '展示格式（format）', en: 'Display format (format)', valueType: 'string', edit: 'auto' },
  { name: 'displayFormat', zh: '展示格式', en: 'Display format', valueType: 'string', edit: 'auto' },
  { name: 'valueFormat', zh: '数据格式', en: 'Value format', valueType: 'string', edit: 'auto' },
  { name: 'fromNow', zh: '相对时间', en: 'Relative time', valueType: 'boolean', edit: 'auto' },
  {
    name: 'updateFrequency',
    zh: '更新频率（毫秒）',
    en: 'Update frequency (ms)',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  { name: 'placeholder', zh: '空值占位', en: 'Placeholder', valueType: 'string', edit: 'auto' },
  { name: 'displayTimeZone', zh: '展示时区', en: 'Display time zone', valueType: 'string', edit: 'auto' },
]

export const DATE_DISPLAY_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '基本', en: 'Basic' },
  format: { zh: '格式与显示', en: 'Format & display' },
}

export const TPL_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: '回退值', en: 'Fallback value', valueType: 'string', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'string', edit: 'auto' },
  { name: 'tpl', zh: '模板内容', en: 'Template content', valueType: 'string', edit: 'custom' },
  { name: 'html', zh: 'HTML 模板', en: 'HTML template', valueType: 'string', edit: 'custom' },
  { name: 'text', zh: '纯文本模板', en: 'Plain text template', valueType: 'string', edit: 'custom' },
  { name: 'raw', zh: '原始 HTML', en: 'Raw HTML', valueType: 'string', edit: 'custom' },
  { name: 'inline', zh: '行内显示', en: 'Inline', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'wrapperComponent', zh: '外层标签', en: 'Wrapper tag', valueType: 'string', edit: 'auto' },
  { name: 'showNativeTitle', zh: '悬浮显示完整文本', en: 'Show native title', valueType: 'boolean', edit: 'auto' },
  {
    name: 'maxLine',
    zh: '最大显示行数',
    en: 'Max lines',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  { name: 'badge', zh: '角标', en: 'Badge', valueType: 'object', edit: 'custom' },
  { name: 'popOver', zh: '详情弹层配置', en: 'Popover config', valueType: 'schema', edit: 'custom' },
  {
    name: 'popOverEnable',
    zh: '启用详情弹层',
    en: 'Enable popover',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'popOverEnabled',
    zh: '启用详情弹层（兼容）',
    en: 'Enable popover (legacy)',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'popOverEnableOn',
    zh: '弹层启用条件',
    en: 'Popover condition',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'textOverflow',
    zh: '文本溢出处理',
    en: 'Text overflow',
    valueType: 'string',
    edit: 'auto',
    options: [
      { value: 'ellipsis', zh: '省略并弹出', en: 'Ellipsis with popover' },
      { value: 'noWrap', zh: '不换行', en: 'No wrap' },
    ],
  },
]

export const TPL_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  content: { zh: '模板内容', en: 'Template content' },
  layout: { zh: '排版与标题', en: 'Layout & title' },
  overlay: { zh: '角标与弹层', en: 'Badge & popover' },
}

export const JSON_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: 'JSON 值', en: 'JSON value', valueType: 'object', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'string', edit: 'auto' },
  { name: 'placeholder', zh: '空值占位', en: 'Placeholder', valueType: 'string', edit: 'auto' },
  {
    name: 'levelExpand',
    zh: '默认展开层级',
    en: 'Default expand level',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 1,
    editorPrecision: 0,
  },
  { name: 'mutable', zh: '可编辑', en: 'Mutable', valueType: 'boolean', edit: 'auto' },
  { name: 'displayDataTypes', zh: '显示数据类型', en: 'Show data types', valueType: 'boolean', edit: 'auto' },
  { name: 'sortKeys', zh: '键排序', en: 'Sort keys', valueType: 'boolean', edit: 'auto' },
  {
    name: 'quotesOnKeys',
    zh: '键显示引号',
    en: 'Quote keys',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'ellipsisThreshold',
    zh: '字符串截断长度',
    en: 'String truncation limit',
    valueType: 'number',
    edit: 'custom',
    accepts: [false],
  },
  { name: 'enableClipboard', zh: '允许复制', en: 'Enable clipboard', valueType: 'boolean', edit: 'auto' },
  { name: 'enablePathCopy', zh: '允许复制路径', en: 'Enable path copy', valueType: 'boolean', edit: 'auto' },
  { name: 'searchable', zh: '可搜索', en: 'Searchable', valueType: 'boolean', edit: 'auto' },
  { name: 'searchPlaceholder', zh: '搜索占位', en: 'Search placeholder', valueType: 'string', edit: 'auto' },
  {
    name: 'virtualThreshold',
    zh: '虚拟化阈值',
    en: 'Virtualization threshold',
    valueType: 'number',
    edit: 'custom',
    accepts: [false],
  },
]

export const JSON_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '数据与字段', en: 'Data & field' },
  display: { zh: '展示与格式', en: 'Display & format' },
  interaction: { zh: '搜索、复制与编辑', en: 'Search, copy & edit' },
}

export const LINK_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'href', zh: '链接地址', en: 'Link URL', valueType: 'string', edit: 'auto' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'body', zh: '链接内容', en: 'Link content', valueType: 'schema', edit: 'custom' },
  {
    name: 'blank',
    zh: '新窗口打开',
    en: 'Open in new window',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'htmlTarget', zh: '链接 target', en: 'Link target', valueType: 'string', edit: 'auto' },
  { name: 'title', zh: '悬浮提示', en: 'Tooltip title', valueType: 'string', edit: 'auto' },
  { name: 'disabled', zh: '禁用链接', en: 'Disabled', valueType: 'boolean', edit: 'auto' },
  { name: 'icon', zh: '图标', en: 'Icon', valueType: 'string', edit: 'auto' },
  { name: 'rightIcon', zh: '右侧图标', en: 'Right icon', valueType: 'string', edit: 'auto' },
  { name: 'badge', zh: '角标', en: 'Badge', valueType: 'object', edit: 'custom' },
]

export const LINK_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  content: { zh: '链接与内容', en: 'Link & content' },
  behavior: { zh: '行为设置', en: 'Behavior' },
  appearance: { zh: '图标与角标', en: 'Icons & badge' },
}

export const MAPPING_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'value', zh: '映射值', en: 'Mapping value', valueType: 'string', edit: 'custom' },
  { name: 'map', zh: '映射表', en: 'Mapping table', valueType: 'object', edit: 'custom' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'object', edit: 'custom' },
  { name: 'placeholder', zh: '空值占位', en: 'Placeholder', valueType: 'string', edit: 'auto' },
  { name: 'defaultValue', zh: '默认展示', en: 'Default display', valueType: 'string', edit: 'auto' },
  { name: 'valueField', zh: '值字段', en: 'Value field', valueType: 'string', edit: 'auto' },
  { name: 'labelField', zh: '标签字段', en: 'Label field', valueType: 'string', edit: 'auto' },
  { name: 'itemSchema', zh: '自定义模板', en: 'Custom item template', valueType: 'schema', edit: 'custom' },
  { name: 'data', zh: '静态数据', en: 'Static data', valueType: 'object', edit: 'custom' },
]

export const MAPPING_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '值与占位', en: 'Value & placeholder' },
  mapping: { zh: '映射配置', en: 'Mapping config' },
}

export const MARKDOWN_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: 'Markdown 内容', en: 'Markdown content', valueType: 'string', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'string', edit: 'auto' },
  { name: 'src', zh: '内容接口', en: 'Content API', valueType: 'object', edit: 'custom' },
  { name: 'options', zh: '渲染选项', en: 'Renderer options', valueType: 'object', edit: 'custom' },
]

export const MARKDOWN_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  content: { zh: '内容来源与选项', en: 'Content source & options' },
}

export const REMARK_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'content', zh: '提示内容', en: 'Tooltip content', valueType: 'string', edit: 'custom' },
  { name: 'title', zh: '提示标题', en: 'Tooltip title', valueType: 'string', edit: 'auto', accepts: [false] },
  { name: 'body', zh: '提示正文', en: 'Tooltip body', valueType: 'string', edit: 'custom' },
  { name: 'label', zh: '图标旁文字', en: 'Inline label', valueType: 'string', edit: 'auto' },
  { name: 'icon', zh: '图标', en: 'Icon', valueType: 'string', edit: 'auto' },
  {
    name: 'shape',
    zh: '图标形状',
    en: 'Icon shape',
    valueType: 'string',
    edit: 'auto',
    options: [
      { value: 'circle', zh: '圆形', en: 'Circle' },
      { value: 'square', zh: '方形', en: 'Square' },
    ],
  },
  {
    name: 'placement',
    zh: '弹出位置',
    en: 'Placement',
    valueType: 'string',
    edit: 'auto',
    options: [
      { value: 'top', zh: '上方', en: 'Top' },
      { value: 'right', zh: '右侧', en: 'Right' },
      { value: 'bottom', zh: '下方', en: 'Bottom' },
      { value: 'left', zh: '左侧', en: 'Left' },
    ],
  },
  {
    name: 'trigger',
    zh: '触发方式',
    en: 'Trigger',
    valueType: 'array',
    edit: 'custom',
  },
  { name: 'rootClose', zh: '外部点击关闭', en: 'Close on outside click', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'delay', zh: '显示/隐藏延迟', en: 'Show/hide delay', valueType: 'object', edit: 'custom' },
  { name: 'mouseEnterDelay', zh: '移入延迟', en: 'Mouse enter delay', valueType: 'number', edit: 'auto' },
  { name: 'mouseLeaveDelay', zh: '移出延迟', en: 'Mouse leave delay', valueType: 'number', edit: 'auto' },
  { name: 'mobileUI', zh: '移动端弹窗', en: 'Mobile dialog', valueType: 'boolean', edit: 'auto' },
  {
    name: 'popOverContainerSelector',
    zh: '浮层容器选择器',
    en: 'Overlay container selector',
    valueType: 'string',
    edit: 'auto',
  },
  { name: 'tooltip', zh: '提示浮层配置', en: 'Tooltip config', valueType: 'object', edit: 'custom' },
  { name: 'tooltipClassName', zh: '浮层类名', en: 'Tooltip class name', valueType: 'string', edit: 'auto' },
  { name: 'tooltipStyle', zh: '浮层样式', en: 'Tooltip style', valueType: 'object', edit: 'custom' },
  {
    name: 'tooltipTheme',
    zh: '浮层主题',
    en: 'Tooltip theme',
    valueType: 'string',
    edit: 'auto',
    options: [
      { value: 'light', zh: '浅色', en: 'Light' },
      { value: 'dark', zh: '深色', en: 'Dark' },
    ],
  },
  { name: 'offset', zh: '浮层偏移', en: 'Tooltip offset', valueType: 'array', edit: 'custom' },
  { name: 'showArrow', zh: '显示箭头', en: 'Show arrow', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'enterable', zh: '可进入浮层', en: 'Enterable', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'tooltipArrowClassName', zh: '箭头类名', en: 'Arrow class name', valueType: 'string', edit: 'auto' },
  { name: 'tooltipBodyClassName', zh: '浮层内容类名', en: 'Tooltip content class name', valueType: 'string', edit: 'auto' },
]

export const REMARK_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  content: { zh: '提示内容与图标', en: 'Content & icon' },
  trigger: { zh: '触发与浮层行为', en: 'Trigger & overlay behavior' },
  overlay: { zh: '浮层外观', en: 'Overlay appearance' },
}

export const SEARCH_BOX_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'placeholder', zh: '占位提示', en: 'Placeholder', valueType: 'string', edit: 'auto' },
  { name: 'target', zh: '目标组件 ID', en: 'Target component ID', valueType: 'string', edit: 'auto' },
  { name: 'value', zh: '默认值', en: 'Default value', valueType: 'string', edit: 'custom' },
  { name: 'mini', zh: 'mini 模式', en: 'Mini mode', valueType: 'boolean', edit: 'auto', defaultValue: false },
  { name: 'enhance', zh: '加强样式', en: 'Enhanced style', valueType: 'boolean', edit: 'auto', defaultValue: false },
  { name: 'clearable', zh: '可清除', en: 'Clearable', valueType: 'boolean', edit: 'auto', defaultValue: false },
  {
    name: 'searchImediately',
    zh: '输入即搜索',
    en: 'Search immediately',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: false,
  },
  {
    name: 'clearAndSubmit',
    zh: '清除后立即搜索',
    en: 'Search after clear',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: false,
  },
  { name: 'loading', zh: '加载中', en: 'Loading', valueType: 'boolean', edit: 'auto', defaultValue: false },
  { name: 'loadingOn', zh: '加载条件', en: 'Loading condition', valueType: 'string', edit: 'auto' },
  { name: 'mobileUI', zh: '移动端界面', en: 'Mobile UI', valueType: 'boolean', edit: 'auto' },
  { name: 'history', zh: '搜索历史配置', en: 'Search history config', valueType: 'object', edit: 'custom' },
]

export const SEARCH_BOX_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '字段与搜索目标', en: 'Field & search target' },
  behavior: { zh: '交互与加载', en: 'Behavior & loading' },
  history: { zh: '搜索历史', en: 'Search history' },
}
