import {
  createDisplayLocalePair,
  createDisplayProperties,
  type DisplayGroupSpec,
  type DisplayPropertySpec,
} from './text-display-properties'

/**
 * 图片 / 图片集共有的缩略图与放大片段。
 * labelKey 由各自 Pascal 前缀生成，Image 与 Images 复用同一份语义定义。
 */
export const MEDIA_THUMB_MODE_SPEC: DisplayPropertySpec = {
  name: 'thumbMode',
  zh: '缩略图裁剪模式',
  en: 'Thumbnail mode',
  valueType: 'string',
  edit: 'auto',
  defaultValue: 'contain',
  options: [
    { value: 'contain', zh: '完整显示', en: 'Contain' },
    { value: 'cover', zh: '铺满裁剪', en: 'Cover' },
    { value: 'w-full', zh: '撑满宽度', en: 'Fill width' },
    { value: 'h-full', zh: '撑满高度', en: 'Fill height' },
    { value: 'h-stretch', zh: '高度拉伸', en: 'Stretch height' },
  ],
}

export const MEDIA_THUMB_RATIO_SPEC: DisplayPropertySpec = {
  name: 'thumbRatio',
  zh: '缩略图比例',
  en: 'Thumbnail ratio',
  valueType: 'string',
  edit: 'auto',
  defaultValue: '1:1',
  options: [
    { value: '1:1', zh: '1:1', en: '1:1' },
    { value: '4:3', zh: '4:3', en: '4:3' },
    { value: '16:9', zh: '16:9', en: '16:9' },
  ],
}

export const MEDIA_ENLARGE_ABLE_SPEC: DisplayPropertySpec = {
  name: 'enlargeAble',
  zh: '支持放大预览',
  en: 'Enable enlarge preview',
  valueType: 'boolean',
  edit: 'auto',
}

export const MEDIA_ENLARGE_WITH_GALLERY_SPEC: DisplayPropertySpec = {
  name: 'enlargeWithGallary',
  zh: '放大时显示图集',
  en: 'Show gallery when enlarged',
  valueType: 'boolean',
  edit: 'auto',
  defaultValue: true,
}

export const MEDIA_SHOW_TOOLBAR_SPEC: DisplayPropertySpec = {
  name: 'showToolbar',
  zh: '显示放大工具栏',
  en: 'Show enlarge toolbar',
  valueType: 'boolean',
  edit: 'auto',
}

export const MEDIA_TOOLBAR_ACTIONS_SPEC: DisplayPropertySpec = {
  name: 'toolbarActions',
  zh: '放大工具栏配置',
  en: 'Enlarge toolbar actions',
  valueType: 'array',
  edit: 'custom',
}

export const MEDIA_GALLERY_CLASS_SPEC: DisplayPropertySpec = {
  name: 'imageGallaryClassName',
  zh: '放大图集类名',
  en: 'Gallery class name',
  valueType: 'string',
  edit: 'auto',
}

const HOVER_MODE_OPTIONS = [
  { value: 'hover-slide', zh: '悬停滑入', en: 'Hover slide' },
  { value: 'pull-top', zh: '顶部拉出', en: 'Pull top' },
  { value: 'scale-center', zh: '居中缩放', en: 'Scale center' },
  { value: 'scale-top', zh: '顶部缩放', en: 'Scale top' },
  { value: 'text-style-1', zh: '文字样式 1', en: 'Text style 1' },
  { value: 'text-style-2', zh: '文字样式 2', en: 'Text style 2' },
  { value: 'text-style-3', zh: '文字样式 3', en: 'Text style 3' },
  { value: 'text-style-4', zh: '文字样式 4', en: 'Text style 4' },
  { value: 'text-style-5', zh: '文字样式 5', en: 'Text style 5' },
  { value: 'text-style-6', zh: '文字样式 6', en: 'Text style 6' },
  { value: 'text-style-7', zh: '文字样式 7', en: 'Text style 7' },
] as const

export const IMAGE_HOVER_MODE_SPEC: DisplayPropertySpec = {
  name: 'hoverMode',
  zh: '悬浮展示模式',
  en: 'Hover display mode',
  valueType: 'string',
  edit: 'auto',
  options: HOVER_MODE_OPTIONS as unknown as DisplayPropertySpec['options'],
}

export const IMAGES_HOVER_MODE_SPEC: DisplayPropertySpec = {
  name: 'hoverMode',
  zh: '悬浮展示模式',
  en: 'Hover display mode',
  valueType: 'string',
  edit: 'auto',
  defaultValue: 'text-style-4',
  options: HOVER_MODE_OPTIONS as unknown as DisplayPropertySpec['options'],
}

export const MEDIA_MASK_COLOR_SPEC: DisplayPropertySpec = {
  name: 'maskColor',
  zh: '蒙层颜色',
  en: 'Mask color',
  valueType: 'string',
  edit: 'auto',
}

export const MEDIA_FONT_STYLE_SPEC: DisplayPropertySpec = {
  name: 'fontStyle',
  zh: '文字样式配置',
  en: 'Font style config',
  valueType: 'object',
  edit: 'custom',
}

export const IFRAME_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'src', zh: '内嵌页面地址', en: 'Embedded page URL', valueType: 'string', edit: 'custom' },
  { name: 'width', zh: '宽度', en: 'Width', valueType: 'string', edit: 'custom', defaultValue: '100%' },
  { name: 'height', zh: '高度', en: 'Height', valueType: 'string', edit: 'custom', defaultValue: '100%' },
  { name: 'name', zh: '窗口名称', en: 'Window name', valueType: 'string', edit: 'auto' },
  { name: 'allow', zh: '权限策略（allow）', en: 'Permissions policy (allow)', valueType: 'string', edit: 'auto' },
  { name: 'sandbox', zh: '沙箱策略（sandbox）', en: 'Sandbox', valueType: 'string', edit: 'auto' },
  {
    name: 'referrerpolicy',
    zh: '来源策略（referrerpolicy）',
    en: 'Referrer policy',
    valueType: 'string',
    edit: 'auto',
    options: [
      { value: 'no-referrer', zh: '不发送 Referer', en: 'No referrer' },
      { value: 'no-referrer-when-downgrade', zh: '降级时不发送', en: 'No referrer on downgrade' },
      { value: 'origin', zh: '仅发送源', en: 'Origin only' },
      { value: 'origin-when-cross-origin', zh: '跨域时仅发送源', en: 'Origin on cross-origin' },
      { value: 'same-origin', zh: '仅同源', en: 'Same origin' },
      { value: 'strict-origin', zh: '严格仅发送源', en: 'Strict origin' },
      { value: 'strict-origin-when-cross-origin', zh: '严格跨域仅发送源', en: 'Strict origin on cross-origin' },
      { value: 'unsafe-url', zh: '完整地址', en: 'Full URL' },
    ],
  },
  {
    name: 'frameBorder',
    zh: '边框宽度（frameBorder）',
    en: 'Frame border',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 0,
    editorPrecision: 0,
  },
]

export const IFRAME_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '地址与尺寸', en: 'Source & size' },
  embed: { zh: '嵌入与原生属性', en: 'Embed & native attributes' },
}

export const IMAGE_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'src', zh: '图片地址', en: 'Image URL', valueType: 'string', edit: 'auto' },
  { name: 'url', zh: '图片地址别名（url）', en: 'Image URL alias (url)', valueType: 'string', edit: 'auto' },
  { name: 'value', zh: '图片地址回退值', en: 'Image URL fallback value', valueType: 'string', edit: 'auto' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'title', zh: '图片标题', en: 'Title', valueType: 'string', edit: 'custom' },
  { name: 'imageCaption', zh: '图片描述', en: 'Caption', valueType: 'string', edit: 'custom' },
  { name: 'caption', zh: '图片描述别名（caption）', en: 'Caption alias (caption)', valueType: 'string', edit: 'custom' },
  { name: 'alt', zh: '替代文本', en: 'Alt text', valueType: 'string', edit: 'auto' },
  { name: 'href', zh: '跳转链接', en: 'Link URL', valueType: 'string', edit: 'auto' },
  { name: 'originalSrc', zh: '原图地址', en: 'Original image URL', valueType: 'string', edit: 'auto' },
  MEDIA_ENLARGE_ABLE_SPEC,
  { name: 'enlargeTitle', zh: '放大标题', en: 'Enlarge title', valueType: 'string', edit: 'custom' },
  { name: 'enlargeCaption', zh: '放大描述', en: 'Enlarge caption', valueType: 'string', edit: 'custom' },
  MEDIA_ENLARGE_WITH_GALLERY_SPEC,
  MEDIA_THUMB_MODE_SPEC,
  MEDIA_THUMB_RATIO_SPEC,
  {
    name: 'imageMode',
    zh: '展示模式',
    en: 'Image mode',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'thumb',
    options: [
      { value: 'thumb', zh: '缩略图', en: 'Thumbnail' },
      { value: 'original', zh: '原图', en: 'Original' },
    ],
  },
  { name: 'width', zh: '缩略图宽度', en: 'Thumbnail width', valueType: 'string', edit: 'custom' },
  { name: 'height', zh: '缩略图高度', en: 'Thumbnail height', valueType: 'string', edit: 'custom' },
  { name: 'defaultImage', zh: '默认占位图', en: 'Default placeholder image', valueType: 'string', edit: 'auto' },
  { name: 'placeholder', zh: '空数据占位文本', en: 'Empty placeholder text', valueType: 'string', edit: 'custom' },
  MEDIA_SHOW_TOOLBAR_SPEC,
  MEDIA_TOOLBAR_ACTIONS_SPEC,
  { name: 'clickAction', zh: '点击动作', en: 'Click action', valueType: 'object', edit: 'custom' },
  { name: 'maxScale', zh: '最大缩放百分比', en: 'Maximum scale percent', valueType: 'number', edit: 'custom' },
  { name: 'minScale', zh: '最小缩放百分比', en: 'Minimum scale percent', valueType: 'number', edit: 'custom' },
  { name: 'innerClassName', zh: '组件内层类名', en: 'Inner class name', valueType: 'string', edit: 'auto' },
  { name: 'imageClassName', zh: '图片类名', en: 'Image class name', valueType: 'string', edit: 'auto' },
  { name: 'thumbClassName', zh: '缩略图类名', en: 'Thumbnail class name', valueType: 'string', edit: 'auto' },
  MEDIA_GALLERY_CLASS_SPEC,
  { name: 'htmlTarget', zh: '链接 target', en: 'Link target', valueType: 'string', edit: 'auto' },
  { name: 'blank', zh: '新窗口打开', en: 'Open in new window', valueType: 'boolean', edit: 'auto' },
  IMAGE_HOVER_MODE_SPEC,
  MEDIA_MASK_COLOR_SPEC,
  MEDIA_FONT_STYLE_SPEC,
]

export const IMAGE_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '图片与文字', en: 'Image & text' },
  display: { zh: '尺寸与悬浮', en: 'Size & hover' },
  preview: { zh: '放大预览', en: 'Enlarge preview' },
  link: { zh: '跳转与点击', en: 'Link & click' },
  scale: { zh: '缩放动作', en: 'Zoom action' },
  classes: { zh: '样式类名', en: 'Class names' },
}

export const IMAGES_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'source', zh: '数据源表达式', en: 'Source expression', valueType: 'string', edit: 'auto' },
  { name: 'options', zh: '静态图片数组', en: 'Static image options', valueType: 'array', edit: 'custom' },
  { name: 'value', zh: '图片数据', en: 'Image value', valueType: 'array', edit: 'custom' },
  { name: 'name', zh: '字段名', en: 'Field name', valueType: 'string', edit: 'auto' },
  { name: 'delimiter', zh: '字符串分隔符', en: 'String delimiter', valueType: 'string', edit: 'auto' },
  { name: 'src', zh: '项图片地址模板', en: 'Item image URL template', valueType: 'string', edit: 'auto' },
  { name: 'originalSrc', zh: '项原图地址模板', en: 'Item original URL template', valueType: 'string', edit: 'auto' },
  { name: 'defaultImage', zh: '默认展示图片', en: 'Default image', valueType: 'string', edit: 'auto' },
  { name: 'placeholder', zh: '空数据占位文本', en: 'Empty placeholder text', valueType: 'string', edit: 'auto' },
  {
    name: 'displayMode',
    zh: '展示模式',
    en: 'Display mode',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'thumb',
    options: [
      { value: 'thumb', zh: '缩略图', en: 'Thumbnails' },
      { value: 'full', zh: '大图轮播', en: 'Full carousel' },
    ],
  },
  {
    name: 'fullThumbMode',
    zh: '大图缩放模式',
    en: 'Full image fit mode',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'cover',
    options: [
      { value: 'cover', zh: '铺满裁剪', en: 'Cover' },
      { value: 'contain', zh: '完整显示', en: 'Contain' },
    ],
  },
  MEDIA_THUMB_MODE_SPEC,
  MEDIA_THUMB_RATIO_SPEC,
  { name: 'sortType', zh: '图集排版方式', en: 'Gallery layout type', valueType: 'string', edit: 'custom' },
  { name: 'width', zh: '排版宽度', en: 'Layout width', valueType: 'string', edit: 'custom' },
  { name: 'height', zh: '排版高度', en: 'Layout height', valueType: 'string', edit: 'custom' },
  IMAGES_HOVER_MODE_SPEC,
  MEDIA_MASK_COLOR_SPEC,
  MEDIA_FONT_STYLE_SPEC,
  { name: 'listClassName', zh: '列表类名', en: 'List class name', valueType: 'string', edit: 'auto' },
  MEDIA_ENLARGE_ABLE_SPEC,
  MEDIA_ENLARGE_WITH_GALLERY_SPEC,
  MEDIA_SHOW_TOOLBAR_SPEC,
  MEDIA_TOOLBAR_ACTIONS_SPEC,
  MEDIA_GALLERY_CLASS_SPEC,
]

export const IMAGES_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  data: { zh: '数据与占位', en: 'Data & placeholder' },
  display: { zh: '展示与布局', en: 'Display & layout' },
  preview: { zh: '放大与工具栏', en: 'Enlarge & toolbar' },
}

export const LOG_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'source', zh: '日志数据源', en: 'Log source', valueType: 'string', edit: 'custom' },
  { name: 'placeholder', zh: '加载占位文案', en: 'Loading placeholder', valueType: 'string', edit: 'auto' },
  { name: 'encoding', zh: '返回内容编码', en: 'Response encoding', valueType: 'string', edit: 'auto' },
  {
    name: 'credentials',
    zh: 'fetch 凭据策略',
    en: 'Fetch credentials',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'include',
    options: [
      { value: 'include', zh: '包含凭据', en: 'Include' },
      { value: 'omit', zh: '省略凭据', en: 'Omit' },
      { value: 'same-origin', zh: '仅同源', en: 'Same origin' },
    ],
  },
  { name: 'height', zh: '日志区域高度', en: 'Log height', valueType: 'number', edit: 'auto', defaultValue: 500, editorPrecision: 0 },
  { name: 'rowHeight', zh: '每行高度（虚拟渲染）', en: 'Row height (virtualized)', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  {
    name: 'autoScroll',
    zh: '自动滚动到底部',
    en: 'Auto scroll to bottom',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'maxLength', zh: '最大日志行数', en: 'Maximum log lines', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'disableColor', zh: '禁用 ANSI 颜色', en: 'Disable ANSI colors', valueType: 'boolean', edit: 'auto' },
  { name: 'operation', zh: '操作栏按钮', en: 'Toolbar operations', valueType: 'array', edit: 'custom' },
]

export const LOG_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  data: { zh: '数据源与编码', en: 'Source & encoding' },
  display: { zh: '展示与滚动', en: 'Display & scroll' },
  controls: { zh: '操作栏', en: 'Toolbar' },
}

export const OFFICE_VIEWER_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'src', zh: '文档地址', en: 'Document URL', valueType: 'string', edit: 'custom' },
  { name: 'url', zh: '文档地址别名（url）', en: 'Document URL alias (url)', valueType: 'string', edit: 'custom' },
  { name: 'name', zh: '文件字段名', en: 'File field name', valueType: 'string', edit: 'auto' },
  { name: 'display', zh: '是否渲染文档', en: 'Render document', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'loading', zh: '显示加载中', en: 'Show loading indicator', valueType: 'boolean', edit: 'auto' },
  { name: 'enableVar', zh: '开启变量替换', en: 'Enable variables', valueType: 'boolean', edit: 'auto' },
  { name: 'trackExpression', zh: '变量跟踪表达式', en: 'Track expression', valueType: 'string', edit: 'auto' },
  { name: 'wordOptions', zh: 'Word 渲染配置（场景字段）', en: 'Word rendering options', valueType: 'object', edit: 'custom' },
  { name: 'excelOptions', zh: 'Excel 渲染配置（场景字段）', en: 'Excel rendering options', valueType: 'object', edit: 'custom' },
]

export const OFFICE_VIEWER_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '文档来源', en: 'Document source' },
  scenario: { zh: 'Word / Excel 场景配置', en: 'Word / Excel options' },
}

export const PDF_VIEWER_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'src', zh: 'PDF 地址', en: 'PDF URL', valueType: 'string', edit: 'custom' },
  { name: 'url', zh: 'PDF 地址别名（url）', en: 'PDF URL alias (url)', valueType: 'string', edit: 'custom' },
  { name: 'name', zh: '文件字段名', en: 'File field name', valueType: 'string', edit: 'auto' },
  { name: 'width', zh: 'PDF 宽度', en: 'PDF width', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'height', zh: 'PDF 高度', en: 'PDF height', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'background', zh: 'PDF 背景色', en: 'PDF background', valueType: 'string', edit: 'auto' },
]

export const PDF_VIEWER_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '文档来源', en: 'Document source' },
}

export const VIDEO_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'src', zh: '视频地址', en: 'Video URL', valueType: 'string', edit: 'custom' },
  { name: 'poster', zh: '视频封面地址', en: 'Poster URL', valueType: 'string', edit: 'custom' },
  {
    name: 'videoType',
    zh: '直播视频格式',
    en: 'Live video type',
    valueType: 'string',
    edit: 'auto',
    options: [
      { value: 'video/x-flv', zh: 'FLV 直播流', en: 'FLV live stream' },
      { value: 'application/x-mpegURL', zh: 'HLS 直播流', en: 'HLS live stream' },
    ],
  },
  { name: 'isLive', zh: '实时视频流', en: 'Live stream', valueType: 'boolean', edit: 'auto' },
  {
    name: 'aspectRatio',
    zh: '视频比率',
    en: 'Aspect ratio',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'auto',
    options: [
      { value: 'auto', zh: '自适应', en: 'Auto' },
      { value: '4:3', zh: '4:3', en: '4:3' },
      { value: '16:9', zh: '16:9', en: '16:9' },
    ],
  },
  { name: 'minVideoDuration', zh: '最小时长（秒）', en: 'Minimum duration (s)', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'jumpFrame', zh: '点击帧跳转播放', en: 'Jump on frame click', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'frames', zh: '视频帧配置', en: 'Video frames', valueType: 'object', edit: 'custom' },
  {
    name: 'columnsCount',
    zh: '帧列表每行列数',
    en: 'Columns per frame row',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 8,
    editorPrecision: 0,
  },
  { name: 'jumpBufferDuration', zh: '跳帧提前量（秒）', en: 'Jump buffer (s)', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'stopOnNextFrame', zh: '到下一帧停止播放', en: 'Stop on next frame', valueType: 'boolean', edit: 'auto' },
  { name: 'framesClassName', zh: '帧列表类名', en: 'Frame list class name', valueType: 'string', edit: 'auto' },
  { name: 'playerClassName', zh: '播放器类名', en: 'Player class name', valueType: 'string', edit: 'auto' },
  { name: 'rates', zh: '倍速列表', en: 'Playback rates', valueType: 'array', edit: 'custom' },
  { name: 'minPosterDimension', zh: '封面最小尺寸', en: 'Minimum poster dimensions', valueType: 'object', edit: 'custom' },
  { name: 'splitPoster', zh: '分开展示封面与播放器', en: 'Split poster and player', valueType: 'boolean', edit: 'auto' },
  { name: 'autoPlay', zh: '自动播放', en: 'Auto play', valueType: 'boolean', edit: 'auto' },
  { name: 'muted', zh: '静音', en: 'Muted', valueType: 'boolean', edit: 'auto' },
  { name: 'loop', zh: '循环播放', en: 'Loop', valueType: 'boolean', edit: 'auto' },
]

export const VIDEO_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  source: { zh: '视频来源', en: 'Video source' },
  playback: { zh: '播放行为', en: 'Playback' },
  frames: { zh: '帧与封面', en: 'Frames & poster' },
  extras: { zh: '倍速与附加配置', en: 'Rates & extras' },
}

export const IFRAME_PROPERTIES = createDisplayProperties('Iframe', IFRAME_PROPERTY_SPECS)
export const IMAGE_PROPERTIES = createDisplayProperties('Image', IMAGE_PROPERTY_SPECS)
export const IMAGES_PROPERTIES = createDisplayProperties('Images', IMAGES_PROPERTY_SPECS)
export const LOG_PROPERTIES = createDisplayProperties('Log', LOG_PROPERTY_SPECS)
export const OFFICE_VIEWER_PROPERTIES = createDisplayProperties('OfficeViewer', OFFICE_VIEWER_PROPERTY_SPECS)
export const PDF_VIEWER_PROPERTIES = createDisplayProperties('PdfViewer', PDF_VIEWER_PROPERTY_SPECS)
export const VIDEO_PROPERTIES = createDisplayProperties('Video', VIDEO_PROPERTY_SPECS)

export const IFRAME_LOCALE_BASE = createDisplayLocalePair('Iframe', IFRAME_PROPERTY_SPECS, IFRAME_GROUPS)
export const IMAGE_LOCALE_BASE = createDisplayLocalePair('Image', IMAGE_PROPERTY_SPECS, IMAGE_GROUPS)
export const IMAGES_LOCALE_BASE = createDisplayLocalePair('Images', IMAGES_PROPERTY_SPECS, IMAGES_GROUPS)
export const LOG_LOCALE_BASE = createDisplayLocalePair('Log', LOG_PROPERTY_SPECS, LOG_GROUPS)
export const OFFICE_VIEWER_LOCALE_BASE = createDisplayLocalePair(
  'OfficeViewer',
  OFFICE_VIEWER_PROPERTY_SPECS,
  OFFICE_VIEWER_GROUPS,
)
export const PDF_VIEWER_LOCALE_BASE = createDisplayLocalePair(
  'PdfViewer',
  PDF_VIEWER_PROPERTY_SPECS,
  PDF_VIEWER_GROUPS,
)
export const VIDEO_LOCALE_BASE = createDisplayLocalePair('Video', VIDEO_PROPERTY_SPECS, VIDEO_GROUPS)
