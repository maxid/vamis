import type { ComponentContractScalar } from '../component-contract'
import {
  createDisplayLocalePair,
  createDisplayProperties,
  type DisplayGroupSpec,
  type DisplayPropertySpec,
} from './text-display-properties'

const LEVEL_OPTIONS = [
  { value: 'L', zh: '低 (L)', en: 'Low (L)' },
  { value: 'M', zh: '中 (M)', en: 'Medium (M)' },
  { value: 'Q', zh: '较高 (Q)', en: 'Quartile (Q)' },
  { value: 'H', zh: '高 (H)', en: 'High (H)' },
] as const

const SIZE_OPTIONS = [
  { value: 'default', zh: '默认', en: 'Default' },
  { value: 'sm', zh: '小', en: 'Small' },
  { value: 'xs', zh: '超小', en: 'Extra small' },
] as const

export const COLOR_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: '颜色值', en: 'Color value', valueType: 'string', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'defaultColor', zh: '默认颜色', en: 'Default color', valueType: 'string', edit: 'auto' },
  {
    name: 'showValue',
    zh: '显示颜色值文本',
    en: 'Show color value text',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
]

export const COLOR_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '颜色', en: 'Color' },
}

export const NUMBER_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: '数字值', en: 'Number value', valueType: 'string', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  {
    name: 'precision',
    zh: '小数位数',
    en: 'Precision',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  { name: 'prefix', zh: '前缀', en: 'Prefix', valueType: 'string', edit: 'auto' },
  { name: 'suffix', zh: '后缀', en: 'Suffix', valueType: 'string', edit: 'auto' },
  { name: 'affix', zh: '单位后缀（affix）', en: 'Affix suffix', valueType: 'string', edit: 'auto' },
  {
    name: 'percent',
    zh: '百分比显示（小数位）',
    en: 'Percentage (decimal places)',
    valueType: 'number',
    edit: 'custom',
    accepts: [true, false],
  },
  {
    name: 'kilobitSeparator',
    zh: '千分位分隔',
    en: 'Thousands separator',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'unitOptions', zh: '单位选项', en: 'Unit options', valueType: 'array', edit: 'custom' },
]

export const NUMBER_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '数值', en: 'Number' },
  format: { zh: '格式与单位', en: 'Format & units' },
}

export const ICON_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'icon', zh: '图标', en: 'Icon', valueType: 'string', edit: 'auto' },
  { name: 'vendor', zh: '图标库', en: 'Icon vendor', valueType: 'string', edit: 'auto' },
  { name: 'iconContent', zh: '图标内容类名', en: 'Icon content class', valueType: 'string', edit: 'auto' },
  { name: 'badge', zh: '角标', en: 'Badge', valueType: 'object', edit: 'custom' },
]

export const ICON_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  content: { zh: '图标与内容', en: 'Icon & content' },
  overlay: { zh: '角标', en: 'Badge' },
}

export const PROGRESS_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: '进度值', en: 'Progress value', valueType: 'number', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'string', edit: 'auto' },
  {
    name: 'mode',
    zh: '进度条类型',
    en: 'Mode',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'line',
    options: [
      { value: 'line', zh: '线性', en: 'Line' },
      { value: 'circle', zh: '环形', en: 'Circle' },
      { value: 'dashboard', zh: '仪表盘', en: 'Dashboard' },
    ],
  },
  {
    name: 'showLabel',
    zh: '显示进度值',
    en: 'Show label',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'valueTpl', zh: '进度值模板', en: 'Value template', valueType: 'string', edit: 'auto' },
  { name: 'strokeWidth', zh: '线条宽度', en: 'Stroke width', valueType: 'number', edit: 'auto' },
  { name: 'stripe', zh: '条纹效果', en: 'Stripe', valueType: 'boolean', edit: 'auto' },
  {
    name: 'animate',
    zh: '显示动画',
    en: 'Animate',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'gapDegree', zh: '缺口角度', en: 'Gap degree', valueType: 'number', edit: 'auto' },
  {
    name: 'gapPosition',
    zh: '缺口位置',
    en: 'Gap position',
    valueType: 'string',
    edit: 'auto',
    options: [
      { value: 'top', zh: '顶部', en: 'Top' },
      { value: 'bottom', zh: '底部', en: 'Bottom' },
      { value: 'left', zh: '左侧', en: 'Left' },
      { value: 'right', zh: '右侧', en: 'Right' },
    ],
  },
  { name: 'map', zh: '颜色映射', en: 'Color map', valueType: 'array', edit: 'custom' },
  { name: 'threshold', zh: '阈值', en: 'Threshold', valueType: 'array', edit: 'custom' },
  {
    name: 'showThresholdText',
    zh: '显示阈值文本',
    en: 'Show threshold text',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'progressClassName',
    zh: '进度条 CSS 类名',
    en: 'Progress CSS class',
    valueType: 'string',
    edit: 'auto',
  },
]

export const PROGRESS_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '进度与类型', en: 'Progress & mode' },
  display: { zh: '显示与模板', en: 'Display & template' },
  style: { zh: '样式细节', en: 'Style details' },
}

export const QRCODE_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: '二维码内容', en: 'QR code content', valueType: 'string', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'string', edit: 'auto' },
  { name: 'placeholder', zh: '空值占位', en: 'Placeholder', valueType: 'string', edit: 'auto' },
  {
    name: 'qrcodeClassName',
    zh: '二维码 CSS 类名',
    en: 'QR code CSS class',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'codeSize',
    zh: '二维码尺寸',
    en: 'Code size',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 128,
    editorPrecision: 0,
  },
  {
    name: 'backgroundColor',
    zh: '背景色',
    en: 'Background color',
    valueType: 'string',
    edit: 'auto',
    defaultValue: '#fff',
  },
  {
    name: 'foregroundColor',
    zh: '前景色',
    en: 'Foreground color',
    valueType: 'string',
    edit: 'auto',
    defaultValue: '#000',
  },
  {
    name: 'level',
    zh: '容错级别',
    en: 'Error correction level',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'L',
    options: LEVEL_OPTIONS,
  },
  {
    name: 'mode',
    zh: '渲染模式',
    en: 'Render mode',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'canvas',
    options: [
      { value: 'canvas', zh: 'Canvas', en: 'Canvas' },
      { value: 'svg', zh: 'SVG', en: 'SVG' },
    ],
  },
  { name: 'imageSettings', zh: '中心图片配置', en: 'Image settings', valueType: 'object', edit: 'custom' },
  {
    name: 'eyeType',
    zh: '码眼类型',
    en: 'Eye type',
    valueType: 'string',
    edit: 'auto',
    options: [
      { value: 'default', zh: '默认', en: 'Default' },
      { value: 'circle', zh: '圆形', en: 'Circle' },
      { value: 'rounded', zh: '圆角', en: 'Rounded' },
    ],
  },
  { name: 'eyeBorderColor', zh: '码眼边框颜色', en: 'Eye border color', valueType: 'string', edit: 'auto' },
  {
    name: 'eyeBorderSize',
    zh: '码眼边框大小',
    en: 'Eye border size',
    valueType: 'string',
    edit: 'auto',
    options: SIZE_OPTIONS,
  },
  { name: 'eyeInnerColor', zh: '码眼内部颜色', en: 'Eye inner color', valueType: 'string', edit: 'auto' },
  {
    name: 'pointType',
    zh: '码点类型',
    en: 'Point type',
    valueType: 'string',
    edit: 'auto',
    options: [
      { value: 'default', zh: '默认', en: 'Default' },
      { value: 'circle', zh: '圆形', en: 'Circle' },
    ],
  },
  {
    name: 'pointSize',
    zh: '码点大小',
    en: 'Point size',
    valueType: 'string',
    edit: 'auto',
    options: SIZE_OPTIONS,
  },
  {
    name: 'pointSizeRandom',
    zh: '码点大小随机',
    en: 'Random point size',
    valueType: 'boolean',
    edit: 'auto',
  },
]

export const QRCODE_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  content: { zh: '内容与占位', en: 'Content & placeholder' },
  render: { zh: '尺寸与颜色', en: 'Size & colors' },
  styling: { zh: '码眼与码点', en: 'Eyes & points' },
}

export const BARCODE_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: '条码内容', en: 'Barcode content', valueType: 'string', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'string', edit: 'auto' },
  { name: 'options', zh: '条码选项', en: 'Barcode options', valueType: 'object', edit: 'custom' },
]

export const BARCODE_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  content: { zh: '内容', en: 'Content' },
  options: { zh: '条码选项', en: 'Barcode options' },
}

export const STATUS_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: '状态值', en: 'Status value', valueType: 'string', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'data', zh: '数据对象', en: 'Data object', valueType: 'object', edit: 'custom' },
  { name: 'placeholder', zh: '空值占位', en: 'Placeholder', valueType: 'string', edit: 'auto' },
  { name: 'source', zh: '状态映射源', en: 'Status source', valueType: 'object', edit: 'custom' },
  { name: 'map', zh: '状态图标映射', en: 'Icon map', valueType: 'object', edit: 'custom' },
  { name: 'labelMap', zh: '状态标签映射', en: 'Label map', valueType: 'object', edit: 'custom' },
]

export const STATUS_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '状态与取值', en: 'Status & value' },
  mapping: { zh: '映射配置', en: 'Mapping' },
}

export const TAG_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'label', zh: '标签文案', en: 'Label', valueType: 'string', edit: 'custom' },
  { name: 'value', zh: '标签值', en: 'Value', valueType: 'string', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  {
    name: 'displayMode',
    zh: '显示模式',
    en: 'Display mode',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'normal',
    options: [
      { value: 'normal', zh: '面性', en: 'Normal' },
      { value: 'rounded', zh: '线性', en: 'Rounded' },
      { value: 'status', zh: '状态', en: 'Status' },
    ],
  },
  { name: 'color', zh: '颜色', en: 'Color', valueType: 'string', edit: 'auto' },
  { name: 'icon', zh: '状态图标', en: 'Icon', valueType: 'string', edit: 'auto' },
  { name: 'closeIcon', zh: '关闭图标', en: 'Close icon', valueType: 'string', edit: 'auto' },
  { name: 'closable', zh: '可关闭', en: 'Closable', valueType: 'boolean', edit: 'auto' },
  { name: 'checkable', zh: '可选中', en: 'Checkable', valueType: 'boolean', edit: 'auto' },
  { name: 'checked', zh: '默认选中', en: 'Checked', valueType: 'boolean', edit: 'auto' },
  { name: 'disabled', zh: '禁用', en: 'Disabled', valueType: 'boolean', edit: 'auto' },
]

export const TAG_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  content: { zh: '内容', en: 'Content' },
  appearance: { zh: '外观', en: 'Appearance' },
  behavior: { zh: '行为', en: 'Behavior' },
}

export const COLOR_PROPERTIES = createDisplayProperties('Color', COLOR_PROPERTY_SPECS)
export const NUMBER_PROPERTIES = createDisplayProperties('Number', NUMBER_PROPERTY_SPECS)
export const ICON_PROPERTIES = createDisplayProperties('Icon', ICON_PROPERTY_SPECS)
export const PROGRESS_PROPERTIES = createDisplayProperties('Progress', PROGRESS_PROPERTY_SPECS)
export const QRCODE_PROPERTIES = createDisplayProperties('QRCode', QRCODE_PROPERTY_SPECS)
export const BARCODE_PROPERTIES = createDisplayProperties('BarCode', BARCODE_PROPERTY_SPECS)
export const STATUS_PROPERTIES = createDisplayProperties('Status', STATUS_PROPERTY_SPECS)
export const TAG_PROPERTIES = createDisplayProperties('Tag', TAG_PROPERTY_SPECS)

export const COLOR_LOCALE_BASE = createDisplayLocalePair('Color', COLOR_PROPERTY_SPECS, COLOR_GROUPS)
export const NUMBER_LOCALE_BASE = createDisplayLocalePair('Number', NUMBER_PROPERTY_SPECS, NUMBER_GROUPS)
export const ICON_LOCALE_BASE = createDisplayLocalePair('Icon', ICON_PROPERTY_SPECS, ICON_GROUPS)
export const PROGRESS_LOCALE_BASE = createDisplayLocalePair(
  'Progress',
  PROGRESS_PROPERTY_SPECS,
  PROGRESS_GROUPS,
)
export const QRCODE_LOCALE_BASE = createDisplayLocalePair('QRCode', QRCODE_PROPERTY_SPECS, QRCODE_GROUPS)
export const BARCODE_LOCALE_BASE = createDisplayLocalePair('BarCode', BARCODE_PROPERTY_SPECS, BARCODE_GROUPS)
export const STATUS_LOCALE_BASE = createDisplayLocalePair('Status', STATUS_PROPERTY_SPECS, STATUS_GROUPS)
export const TAG_LOCALE_BASE = createDisplayLocalePair('Tag', TAG_PROPERTY_SPECS, TAG_GROUPS)

export type { ComponentContractScalar }
