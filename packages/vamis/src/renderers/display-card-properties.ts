import {
  createDisplayLocalePair,
  createDisplayProperties,
  type DisplayGroupSpec,
  type DisplayPropertySpec,
} from './text-display-properties'

/**
 * 共享片段：卡片项 / 列表项共有的标题与选择语义。
 * card / cards / list 三个 canonical 复用同一份 spec 定义，labelKey 由各自 Pascal 前缀生成。
 */
export const CARD_TITLE_SPEC: DisplayPropertySpec = {
  name: 'title',
  zh: '标题',
  en: 'Title',
  valueType: 'string',
  edit: 'custom',
}

export const CARD_SELECTABLE_SPEC: DisplayPropertySpec = {
  name: 'selectable',
  zh: '可选择',
  en: 'Selectable',
  valueType: 'boolean',
  edit: 'auto',
}

export const CARD_CHECK_ON_ITEM_CLICK_SPEC: DisplayPropertySpec = {
  name: 'checkOnItemClick',
  zh: '点击项时勾选',
  en: 'Check on item click',
  valueType: 'boolean',
  edit: 'auto',
}

export const CARD_HIDE_CHECK_TOGGLER_SPEC: DisplayPropertySpec = {
  name: 'hideCheckToggler',
  zh: '隐藏勾选框',
  en: 'Hide check toggler',
  valueType: 'boolean',
  edit: 'auto',
}

export const CARD_ITEM_SHARED_SPECS: readonly DisplayPropertySpec[] = [
  CARD_TITLE_SPEC,
  CARD_SELECTABLE_SPEC,
  CARD_CHECK_ON_ITEM_CLICK_SPEC,
  CARD_HIDE_CHECK_TOGGLER_SPEC,
]

/**
 * 共享片段：cards 与 list 的 header / footer 区域节点与类名。
 * 两个 canonical 的区域语义一致（SchemaNode 或节点数组，经 SchemaRenderer 渲染），只是容器不同。
 */
export const CARD_HEADER_SPEC: DisplayPropertySpec = {
  name: 'header',
  zh: '头部区域',
  en: 'Header region',
  valueType: 'schema',
  edit: 'custom',
}

export const CARD_FOOTER_SPEC: DisplayPropertySpec = {
  name: 'footer',
  zh: '底部区域',
  en: 'Footer region',
  valueType: 'schema',
  edit: 'custom',
}

export const CARD_HEADER_CLASS_SPEC: DisplayPropertySpec = {
  name: 'headerClassName',
  zh: '头部类名',
  en: 'Header class name',
  valueType: 'string',
  edit: 'auto',
}

export const CARD_FOOTER_CLASS_SPEC: DisplayPropertySpec = {
  name: 'footerClassName',
  zh: '底部类名',
  en: 'Footer class name',
  valueType: 'string',
  edit: 'auto',
}

export const CARD_HEADER_FOOTER_SPECS: readonly DisplayPropertySpec[] = [
  CARD_HEADER_SPEC,
  CARD_FOOTER_SPEC,
  CARD_HEADER_CLASS_SPEC,
  CARD_FOOTER_CLASS_SPEC,
]

const CARD_MEDIA_POSITIONS = [
  { value: 'left', zh: '左侧', en: 'Left' },
  { value: 'right', zh: '右侧', en: 'Right' },
  { value: 'top', zh: '上方', en: 'Top' },
  { value: 'bottom', zh: '下方', en: 'Bottom' },
] as const

const DIRECTION_OPTIONS = [
  { value: 'horizontal', zh: '水平', en: 'Horizontal' },
  { value: 'vertical', zh: '垂直', en: 'Vertical' },
] as const

export const CARD_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  {
    name: 'header',
    zh: '头部配置',
    en: 'Header config',
    valueType: 'object',
    edit: 'custom',
  },
  CARD_TITLE_SPEC,
  { name: 'subTitle', zh: '副标题', en: 'Subtitle', valueType: 'string', edit: 'custom' },
  { name: 'description', zh: '描述', en: 'Description', valueType: 'string', edit: 'custom' },
  { name: 'desc', zh: '描述别名（desc）', en: 'Description alias (desc)', valueType: 'string', edit: 'custom' },
  { name: 'avatar', zh: '头像地址', en: 'Avatar URL', valueType: 'string', edit: 'auto' },
  { name: 'avatarText', zh: '头像文字', en: 'Avatar text', valueType: 'string', edit: 'auto' },
  {
    name: 'highlight',
    zh: '高亮显示',
    en: 'Highlight',
    valueType: 'boolean',
    edit: 'custom',
  },
  { name: 'href', zh: '跳转链接', en: 'Link URL', valueType: 'string', edit: 'auto' },
  { name: 'blank', zh: '新窗口打开', en: 'Open in new window', valueType: 'boolean', edit: 'auto' },
  { name: 'body', zh: '内容区', en: 'Body', valueType: 'schema', edit: 'custom' },
  { name: 'media', zh: '媒体配置', en: 'Media config', valueType: 'object', edit: 'custom' },
  {
    name: 'mediaPosition',
    zh: '媒体位置',
    en: 'Media position',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'left',
    options: CARD_MEDIA_POSITIONS as unknown as DisplayPropertySpec['options'],
  },
  { name: 'actions', zh: '底部操作按钮', en: 'Footer actions', valueType: 'array', edit: 'custom' },
  {
    name: 'actionsCount',
    zh: '每行操作按钮数',
    en: 'Actions per row',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 4,
    editorPrecision: 0,
  },
  { name: 'toolbar', zh: '工具栏按钮', en: 'Toolbar buttons', valueType: 'array', edit: 'custom' },
  { name: 'itemAction', zh: '卡片点击动作', en: 'Card click action', valueType: 'schema', edit: 'custom' },
  { name: 'secondary', zh: '次要说明', en: 'Secondary text', valueType: 'string', edit: 'custom' },
  { name: 'bodyClassName', zh: '内容区类名', en: 'Body class name', valueType: 'string', edit: 'auto' },
  {
    name: 'footerClassName',
    zh: '底部类名',
    en: 'Footer class name',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'secondaryClassName',
    zh: '次要说明类名',
    en: 'Secondary class name',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'headerClassName',
    zh: '头部类名',
    en: 'Header class name',
    valueType: 'string',
    edit: 'auto',
  },
  { name: 'titleClassName', zh: '标题类名', en: 'Title class name', valueType: 'string', edit: 'auto' },
  {
    name: 'subTitleClassName',
    zh: '副标题类名',
    en: 'Subtitle class name',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'descriptionClassName',
    zh: '描述类名',
    en: 'Description class name',
    valueType: 'string',
    edit: 'auto',
  },
  { name: 'imageClassName', zh: '头像图片类名', en: 'Image class name', valueType: 'string', edit: 'auto' },
  { name: 'dragging', zh: '显示拖拽图标', en: 'Show drag handle', valueType: 'boolean', edit: 'auto' },
  CARD_SELECTABLE_SPEC,
  {
    name: 'checkable',
    zh: '可勾选',
    en: 'Checkable',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'selected', zh: '默认选中', en: 'Selected', valueType: 'boolean', edit: 'auto' },
  CARD_HIDE_CHECK_TOGGLER_SPEC,
  {
    name: 'useCardLabel',
    zh: '使用卡片内标签样式',
    en: 'Use card label style',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  CARD_CHECK_ON_ITEM_CLICK_SPEC,
]

export const CARD_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '内容与头部', en: 'Content & header' },
  content: { zh: '内容与媒体', en: 'Content & media' },
  actions: { zh: '操作与次要说明', en: 'Actions & secondary' },
  classes: { zh: '类名', en: 'Class names' },
  behavior: { zh: '选择与交互', en: 'Selection & behavior' },
}

export const CARDS_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'card', zh: '单张卡片模板', en: 'Card template', valueType: 'object', edit: 'custom' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'object', edit: 'custom' },
  {
    name: 'placeholder',
    zh: '空数据提示',
    en: 'Empty placeholder',
    valueType: 'string',
    edit: 'custom',
  },
  CARD_TITLE_SPEC,
  CARD_HEADER_SPEC,
  CARD_FOOTER_SPEC,
  CARD_HEADER_CLASS_SPEC,
  CARD_FOOTER_CLASS_SPEC,
  {
    name: 'itemClassName',
    zh: '卡片项类名',
    en: 'Item class name',
    valueType: 'string',
    edit: 'custom',
  },
  {
    name: 'columnsCount',
    zh: '固定列数',
    en: 'Fixed columns',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  { name: 'masonryLayout', zh: '瀑布流布局', en: 'Masonry layout', valueType: 'boolean', edit: 'auto' },
  CARD_SELECTABLE_SPEC,
  {
    name: 'multiple',
    zh: '多选',
    en: 'Multiple selection',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  CARD_CHECK_ON_ITEM_CLICK_SPEC,
  CARD_HIDE_CHECK_TOGGLER_SPEC,
  {
    name: 'checkAll',
    zh: '显示全选',
    en: 'Show check all',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'hideQuickSaveBtn',
    zh: '隐藏快速编辑提交按钮',
    en: 'Hide quick save buttons',
    valueType: 'boolean',
    edit: 'auto',
  },
]

export const CARDS_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '数据与标题', en: 'Data & title' },
  layout: { zh: '布局与列', en: 'Layout & columns' },
  sections: { zh: '头部与底部', en: 'Header & footer' },
  selection: { zh: '选择与快速编辑', en: 'Selection & quick edit' },
}

const CAROUSEL_ANIMATIONS = [
  { value: 'fade', zh: '淡入淡出', en: 'Fade' },
  { value: 'slide', zh: '滑动', en: 'Slide' },
  { value: 'marquee', zh: '跑马灯', en: 'Marquee' },
] as const

const CONTROLS_THEMES = [
  { value: 'light', zh: '浅色', en: 'Light' },
  { value: 'dark', zh: '深色', en: 'Dark' },
] as const

const THUMB_MODES = [
  { value: 'contain', zh: '完整显示', en: 'Contain' },
  { value: 'cover', zh: '铺满裁剪', en: 'Cover' },
] as const

export const CAROUSEL_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'options', zh: '轮播项', en: 'Carousel items', valueType: 'array', edit: 'custom' },
  { name: 'value', zh: '轮播数据值', en: 'Carousel value', valueType: 'array', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'itemSchema', zh: '单条展示模板', en: 'Item template', valueType: 'schema', edit: 'custom' },
  {
    name: 'auto',
    zh: '自动播放',
    en: 'Autoplay',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'interval',
    zh: '轮播间隔（毫秒）',
    en: 'Interval (ms)',
    valueType: 'number',
    edit: 'custom',
  },
  {
    name: 'duration',
    zh: '切换动画时长（毫秒）',
    en: 'Duration (ms)',
    valueType: 'number',
    edit: 'custom',
    defaultValue: 500,
  },
  { name: 'width', zh: '宽度', en: 'Width', valueType: 'string', edit: 'custom' },
  { name: 'height', zh: '高度', en: 'Height', valueType: 'string', edit: 'custom' },
  { name: 'controls', zh: '显示控件', en: 'Controls', valueType: 'array', edit: 'custom' },
  {
    name: 'controlsTheme',
    zh: '控件主题',
    en: 'Controls theme',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'light',
    options: CONTROLS_THEMES as unknown as DisplayPropertySpec['options'],
  },
  {
    name: 'animation',
    zh: '动画类型',
    en: 'Animation',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'fade',
    options: CAROUSEL_ANIMATIONS as unknown as DisplayPropertySpec['options'],
  },
  {
    name: 'thumbMode',
    zh: '图片裁剪模式',
    en: 'Thumb mode',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'contain',
    options: THUMB_MODES as unknown as DisplayPropertySpec['options'],
  },
  { name: 'alwaysShowArrow', zh: '始终显示箭头', en: 'Always show arrow', valueType: 'boolean', edit: 'auto' },
  { name: 'mouseEvent', zh: '支持鼠标拖拽切换', en: 'Mouse drag switching', valueType: 'boolean', edit: 'auto' },
  {
    name: 'loop',
    zh: '循环播放',
    en: 'Loop',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'direction',
    zh: '轮播方向',
    en: 'Direction',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'horizontal',
    options: DIRECTION_OPTIONS as unknown as DisplayPropertySpec['options'],
  },
  { name: 'icons', zh: '自定义箭头图标', en: 'Custom arrow icons', valueType: 'object', edit: 'custom' },
  { name: 'multiple', zh: '多图模式', en: 'Multiple mode', valueType: 'object', edit: 'custom' },
  { name: 'placeholder', zh: '空数据占位', en: 'Empty placeholder', valueType: 'string', edit: 'auto' },
]

export const CAROUSEL_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  data: { zh: '数据与模板', en: 'Data & template' },
  playback: { zh: '播放与动画', en: 'Playback & animation' },
  layout: { zh: '尺寸与方向', en: 'Size & direction' },
  controls: { zh: '控件与图标', en: 'Controls & icons' },
}

export const EACH_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'value', zh: '循环数组', en: 'Iteration value', valueType: 'array', edit: 'custom' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'object', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'items', zh: '循环模板', en: 'Item template', valueType: 'schema', edit: 'custom' },
  { name: 'body', zh: '循环模板（body）', en: 'Item template (body)', valueType: 'schema', edit: 'custom' },
  { name: 'placeholder', zh: '空数据占位', en: 'Empty placeholder', valueType: 'string', edit: 'auto' },
  { name: 'itemKeyName', zh: '数据项变量名', en: 'Item variable name', valueType: 'string', edit: 'auto' },
  { name: 'indexKeyName', zh: '索引变量名', en: 'Index variable name', valueType: 'string', edit: 'auto' },
  { name: 'maxLength', zh: '最大循环次数', en: 'Max items', valueType: 'number', edit: 'custom' },
]

export const EACH_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  data: { zh: '数据与字段', en: 'Data & field' },
  template: { zh: '模板与占位', en: 'Template & placeholder' },
  variables: { zh: '循环变量', en: 'Loop variables' },
}

export const GRID_NAV_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'options', zh: '宫格项', en: 'Grid items', valueType: 'array', edit: 'custom' },
  { name: 'value', zh: '静态数组', en: 'Static array', valueType: 'array', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'string', edit: 'auto' },
  {
    name: 'columnNum',
    zh: '列数',
    en: 'Columns',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 4,
    editorPrecision: 0,
  },
  { name: 'square', zh: '固定正方形', en: 'Square items', valueType: 'boolean', edit: 'auto' },
  {
    name: 'center',
    zh: '内容居中',
    en: 'Center content',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'border',
    zh: '显示边框',
    en: 'Show border',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'reverse', zh: '图标与文字换位', en: 'Reverse icon and text', valueType: 'boolean', edit: 'auto' },
  {
    name: 'direction',
    zh: '内容排列方向',
    en: 'Content direction',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'vertical',
    options: DIRECTION_OPTIONS as unknown as DisplayPropertySpec['options'],
  },
  { name: 'gutter', zh: '项间距', en: 'Gutter', valueType: 'number', edit: 'custom' },
  {
    name: 'iconRatio',
    zh: '图标宽度占比',
    en: 'Icon width ratio',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 60,
    editorPrecision: 0,
  },
  { name: 'itemClassName', zh: '列表项类名', en: 'Item class name', valueType: 'string', edit: 'custom' },
  {
    name: 'contentClassName',
    zh: '内容类名',
    en: 'Content class name',
    valueType: 'string',
    edit: 'custom',
  },
]

export const GRID_NAV_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  data: { zh: '数据与基础', en: 'Data & basics' },
  layout: { zh: '网格与布局', en: 'Grid & layout' },
  items: { zh: '项样式', en: 'Item styles' },
}

export const LIST_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  CARD_TITLE_SPEC,
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'object', edit: 'custom' },
  { name: 'value', zh: '列表数据', en: 'List value', valueType: 'array', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'maxLength', zh: '最大显示条数', en: 'Max items', valueType: 'number', edit: 'custom' },
  { name: 'listItem', zh: '单项模板', en: 'Item template', valueType: 'schema', edit: 'custom' },
  { name: 'placeholder', zh: '空数据占位', en: 'Empty placeholder', valueType: 'string', edit: 'auto' },
  CARD_HEADER_SPEC,
  CARD_FOOTER_SPEC,
  CARD_HEADER_CLASS_SPEC,
  CARD_FOOTER_CLASS_SPEC,
  { name: 'itemClassName', zh: '列表项类名', en: 'Item class name', valueType: 'string', edit: 'auto' },
  { name: 'innerClassName', zh: '主体容器类名', en: 'Main container class name', valueType: 'string', edit: 'auto' },
  { name: 'itemAction', zh: '整行点击动作', en: 'Item click action', valueType: 'schema', edit: 'custom' },
  { name: 'showIndexBar', zh: '显示字母索引条', en: 'Show index bar', valueType: 'boolean', edit: 'auto' },
  { name: 'indexField', zh: '索引字段', en: 'Index field', valueType: 'string', edit: 'auto' },
  {
    name: 'indexBarOffset',
    zh: '索引跳转偏移量',
    en: 'Index scroll offset',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  CARD_SELECTABLE_SPEC,
  {
    name: 'multiple',
    zh: '多选',
    en: 'Multiple selection',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  CARD_CHECK_ON_ITEM_CLICK_SPEC,
]

export const LIST_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  data: { zh: '数据与字段', en: 'Data & field' },
  template: { zh: '标题与模板', en: 'Title & template' },
  sections: { zh: '头部与底部', en: 'Header & footer' },
  index: { zh: '字母索引', en: 'Letter index' },
  selection: { zh: '选择与点击', en: 'Selection & click' },
  classes: { zh: '类名', en: 'Class names' },
}

export const CARD_PROPERTIES = createDisplayProperties('Card', CARD_PROPERTY_SPECS)
export const CARDS_PROPERTIES = createDisplayProperties('Cards', CARDS_PROPERTY_SPECS)
export const CAROUSEL_PROPERTIES = createDisplayProperties('Carousel', CAROUSEL_PROPERTY_SPECS)
export const EACH_PROPERTIES = createDisplayProperties('Each', EACH_PROPERTY_SPECS)
export const GRID_NAV_PROPERTIES = createDisplayProperties('GridNav', GRID_NAV_PROPERTY_SPECS)
export const LIST_PROPERTIES = createDisplayProperties('List', LIST_PROPERTY_SPECS)

export const CARD_LOCALE_BASE = createDisplayLocalePair('Card', CARD_PROPERTY_SPECS, CARD_GROUPS)
export const CARDS_LOCALE_BASE = createDisplayLocalePair('Cards', CARDS_PROPERTY_SPECS, CARDS_GROUPS)
export const CAROUSEL_LOCALE_BASE = createDisplayLocalePair(
  'Carousel',
  CAROUSEL_PROPERTY_SPECS,
  CAROUSEL_GROUPS,
)
export const EACH_LOCALE_BASE = createDisplayLocalePair('Each', EACH_PROPERTY_SPECS, EACH_GROUPS)
export const GRID_NAV_LOCALE_BASE = createDisplayLocalePair(
  'GridNav',
  GRID_NAV_PROPERTY_SPECS,
  GRID_NAV_GROUPS,
)
export const LIST_LOCALE_BASE = createDisplayLocalePair('List', LIST_PROPERTY_SPECS, LIST_GROUPS)
