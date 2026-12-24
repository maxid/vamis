import type { SchemaObject } from '@maxid-open/vamis-core'

export interface PaletteItem {
  type: string
  label: string
  icon: string
  snippet: SchemaObject
}

export interface PaletteGroup {
  title: string
  items: PaletteItem[]
}

export const PALETTE_MIME = 'application/x-vamis-type'
export const TREE_MIME = 'application/x-vamis-tree-path'

export const paletteGroups: PaletteGroup[] = [
  {
    title: '布局容器',
    items: [
      { type: 'container', label: '容器', icon: 'container-plugin', snippet: { type: 'container', body: [] } },
      { type: 'panel', label: '面板', icon: 'panel-plugin', snippet: { type: 'panel', title: '面板', body: [] } },
      { type: 'wrapper', label: '包裹', icon: 'container-plugin', snippet: { type: 'wrapper', body: [] } },
      { type: 'flex', label: 'Flex 布局', icon: 'flex-container-plugin', snippet: { type: 'flex', items: [{ type: 'tpl', tpl: '列' }] } },
      { type: 'tabs', label: '选项卡', icon: 'tabs-plugin', snippet: { type: 'tabs', tabs: [{ title: 'Tab 1', body: [{ type: 'tpl', tpl: '内容' }] }] } },
      { type: 'collapse-group', label: '折叠面板', icon: 'collapse-plugin', snippet: { type: 'collapse-group', body: [{ type: 'collapse', title: '分组', body: [{ type: 'tpl', tpl: '内容' }] }] } },
    ],
  },
  {
    title: '数据容器',
    items: [
      { type: 'form', label: '表单', icon: 'form-plugin', snippet: { type: 'form', title: '表单', body: [] } },
      { type: 'crud', label: '增删改查', icon: 'table-plugin', snippet: { type: 'crud', name: 'list', api: '/api/mock2/sample', columns: [{ name: 'id', label: 'ID' }, { name: 'engine', label: '渲染引擎' }, { name: 'browser', label: 'Browser' }] } },
    ],
  },
  {
    title: '表单项',
    items: [
      { type: 'input-text', label: '文本框', icon: 'input-text-plugin', snippet: { type: 'input-text', name: 'field', label: '字段' } },
      { type: 'textarea', label: '多行文本框', icon: 'textarea-plugin', snippet: { type: 'textarea', name: 'remark', label: '备注' } },
      { type: 'input-number', label: '数字框', icon: 'input-number-plugin', snippet: { type: 'input-number', name: 'count', label: '数量' } },
      { type: 'select', label: '下拉框', icon: 'select-plugin', snippet: { type: 'select', name: 'status', label: '状态', options: [{ label: '启用', value: 'on' }] } },
      { type: 'checkbox', label: '勾选框', icon: 'checkbox-plugin', snippet: { type: 'checkbox', name: 'agree', label: '同意' } },
      { type: 'switch', label: '开关', icon: 'switch-plugin', snippet: { type: 'switch', name: 'enabled', label: '启用' } },
      { type: 'input-date', label: '日期', icon: 'input-date-plugin', snippet: { type: 'input-date', name: 'date', label: '日期' } },
      { type: 'input-date-range', label: '日期范围', icon: 'input-date-range-plugin', snippet: { type: 'input-date-range', name: 'range', label: '区间' } },
      { type: 'combo', label: '组合输入', icon: 'combo-plugin', snippet: { type: 'combo', name: 'items', label: '组合', multiple: true, items: [{ type: 'input-text', name: 'label', label: '项' }] } },
      { type: 'input-table', label: '表格编辑框', icon: 'table-plugin', snippet: { type: 'input-table', name: 'rows', label: '表格', columns: [{ type: 'input-text', name: 'name', label: '名称' }] } },
      { type: 'transfer', label: '穿梭器', icon: 'transfer-plugin', snippet: { type: 'transfer', name: 'picked', label: '穿梭', options: [{ label: '甲', value: 'a' }, { label: '乙', value: 'b' }] } },
      { type: 'tree-select', label: '树选择', icon: 'tree-select-plugin', snippet: { type: 'tree-select', name: 'tree', label: '树', options: [{ label: '华东', children: [{ label: '上海', value: 'sh' }] }] } },
      { type: 'nested-select', label: '级联选择器', icon: 'nested-select-plugin', snippet: { type: 'nested-select', name: 'region', label: '级联', options: [{ label: '华北', children: [{ label: '北京', value: 'bj' }] }] } },
      { type: 'input-tree', label: '树组件', icon: 'input-tree-plugin', snippet: { type: 'input-tree', name: 'dept', label: '部门', options: [{ label: '研发', children: [{ label: '前端', value: 'fe' }] }] } },
      { type: 'input-file', label: '文件上传', icon: 'input-file-plugin', snippet: { type: 'input-file', name: 'file', label: '文件' } },
      { type: 'input-image', label: '图片上传', icon: 'input-image-plugin', snippet: { type: 'input-image', name: 'photo', label: '图片' } },
      { type: 'search-box', label: '搜索框', icon: 'search-box-plugin', snippet: { type: 'search-box', name: 'keywords', placeholder: '搜索' } },
      { type: 'input-rating', label: '评分', icon: 'input-rating-plugin', snippet: { type: 'input-rating', name: 'score', label: '评分' } },
      { type: 'button-group-select', label: '按钮点选', icon: 'btn-select-plugin', snippet: { type: 'button-group-select', name: 'level', label: '级别', options: [{ label: '低', value: 'low' }, { label: '高', value: 'high' }] } },
      { type: 'input-city', label: '城市选择', icon: 'input-city-plugin', snippet: { type: 'input-city', name: 'city', label: '城市' } },
      { type: 'uuid', label: 'UUID', icon: 'uuid-plugin', snippet: { type: 'uuid', name: 'uid', label: 'UUID' } },
      { type: 'list-select', label: '列表选择', icon: 'list-select-plugin', snippet: { type: 'list-select', name: 'item', label: '列表', options: ['A', 'B'] } },
      { type: 'button-toolbar', label: '按钮工具栏', icon: 'btn-toolbar-plugin', snippet: { type: 'button-toolbar', buttons: [{ type: 'button', label: '保存' }, { type: 'button', label: '取消' }] } },
      { type: 'dropdown-button', label: '下拉按钮', icon: 'dropdown-btn-plugin', snippet: { type: 'dropdown-button', label: '更多', buttons: [{ type: 'button', label: '编辑' }] } },
    ],
  },
  {
    title: '功能',
    items: [
      { type: 'alert', label: '提示', icon: 'tooltip-plugin', snippet: { type: 'alert', title: '提示', body: '说明文字' } },
      { type: 'wizard', label: '向导', icon: 'wizard-plugin', snippet: { type: 'wizard', steps: [{ title: '步骤 1', body: [{ type: 'tpl', tpl: '第一步' }] }] } },
      { type: 'nav', label: '导航', icon: 'nav-plugin', snippet: { type: 'nav', stacked: false, links: [{ label: '首页', to: '/' }, { label: '编辑器', to: '/editor' }] } },
      { type: 'button', label: '按钮', icon: 'button-plugin', snippet: { type: 'button', label: '按钮', actionType: 'toast', msg: '已点击' } },
      { type: 'button-group', label: '按钮组', icon: 'btn-group-plugin', snippet: { type: 'button-group', buttons: [{ type: 'button', label: 'A' }, { type: 'button', label: 'B' }] } },
      { type: 'each', label: '循环 Each', icon: 'each-plugin', snippet: { type: 'each', source: '${items}', items: { type: 'tpl', tpl: '${name}' } } },
      { type: 'property', label: '属性表', icon: 'property-sheet-plugin', snippet: { type: 'property', title: '属性', items: [{ label: '名称', content: '示例' }] } },
    ],
  },
  {
    title: '展示',
    items: [
      { type: 'tpl', label: '文本', icon: 'plain-plugin', snippet: { type: 'tpl', tpl: '文本内容' } },
      { type: 'divider', label: '分隔线', icon: 'divider-plugin', snippet: { type: 'divider' } },
      { type: 'image', label: '图片', icon: 'image-plugin', snippet: { type: 'image', src: 'https://placehold.co/160x90', title: '示意图' } },
      { type: 'breadcrumb', label: '面包屑', icon: 'breadcrumb-plugin', snippet: { type: 'breadcrumb', items: [{ label: '首页', href: '/' }, { label: '当前' }] } },
      { type: 'progress', label: '进度展示', icon: 'progress-plugin', snippet: { type: 'progress', value: 64 } },
      { type: 'status', label: '状态显示', icon: 'status-plugin', snippet: { type: 'status', value: 'online' } },
      { type: 'mapping', label: '映射', icon: 'mapping-plugin', snippet: { type: 'mapping', name: 'status', map: { online: '在线', offline: '离线' } } },
      { type: 'steps', label: '步骤条', icon: 'steps-plugin', snippet: { type: 'steps', value: 1, steps: [{ title: '填写' }, { title: '确认' }] } },
      { type: 'chart', label: '图表', icon: 'chart-plugin', snippet: { type: 'chart', config: { title: { text: '示例' }, xAxis: { type: 'category', data: ['A', 'B'] }, yAxis: { type: 'value' }, series: [{ type: 'bar', data: [3, 8] }] } } },
      { type: 'remark', label: '备注', icon: 'tooltip-plugin', snippet: { type: 'remark', content: '说明' } },
    ],
  },
]

const AMIS_SEARCH_KEYWORDS: Record<string, string> = {
  'input-text': '文本框、邮箱框、input-email、URL框、input-url、密码框、input-password、密码输入框',
  textarea: '多行文本输入框',
  'input-number': '数字输入框',
  select: '选择器',
  'input-date':
    '日期框、input-datetime、日期时间框、input-time、时间框、input-month、月份框、input-quarter、季度框、input-year、年框、年份框、年份选择',
  'input-date-range':
    '日期范围框、input-datetime-range、日期时间范围、input-time-range、时间范围、input-month-range、月份范围、input-quarter-range、季度范围、input-year-range、年范围、年份范围',
  'tree-select': 'tree、树下拉、树下拉框、tree-select、树形选择框、树形选择器',
  'input-tree': 'tree、树下拉、树下拉框、tree-select、树形选择框、树形选择器',
  'search-box': '搜索框、searchbox',
  'input-city': '城市选择器',
  uuid: 'uuid字段',
  'dropdown-button': '下拉菜单',
  each: '循环渲染器',
  progress: '进度条、progress',
}

const PALETTE_SYNONYMS: Record<string, string> = {
  tpl: '文本 文字 text tpl',
  container: '容器 container',
  panel: '面板 panel',
  wrapper: '包裹 包装 wrapper',
  flex: '弹性布局 flex 布局',
  tabs: '选项卡 标签页 tabs tab',
  'collapse-group': '折叠面板 折叠 collapse',
  form: '表单 form',
  crud: '增删改查 crud 数据表',
  'input-text': '单行文本 text 邮箱 email 密码 password 链接 url',
  textarea: '多行 textarea 文本域 备注',
  'input-number': '数字 数值 number',
  select: '下拉 下拉框 select',
  checkbox: '勾选 勾选框 复选 checkbox',
  switch: '开关 switch',
  'input-date': '日期 时间 date time',
  'input-date-range': '日期区间 日期范围 date range',
  combo: '组合 组合输入 combo',
  'input-table': '表格录入 表格编辑 table',
  transfer: '穿梭 穿梭器 transfer',
  'tree-select': '树选择 下拉树',
  'nested-select': '级联 级联选择 cascader',
  'input-tree': '树 树组件 tree',
  'input-file': '文件 上传 upload file',
  'input-image': '图片上传 上传图片 image upload',
  'search-box': '搜索 search',
  'input-rating': '评分 星级 rating rate',
  'button-group-select': '按钮点选 按钮选择',
  'input-city': '城市 地区 city',
  uuid: '唯一标识 id',
  'list-select': '列表选择 list',
  'button-toolbar': '工具条 工具栏 toolbar',
  button: '按钮 button',
  'button-group': '按钮组 group',
  'dropdown-button': '下拉按钮 dropdown',
  alert: '提示 警告 alert',
  wizard: '向导 wizard',
  nav: '导航 菜单 nav menu',
  each: '循环 each',
  property: '属性表 属性 property',
  divider: '分割线 分隔线 divider',
  image: '图片 image img',
  breadcrumb: '面包屑 breadcrumb',
  progress: '进度',
  status: '状态 status',
  mapping: '映射 map mapping',
  steps: '步骤条 步骤 steps',
  chart: '图表 chart echarts',
  remark: '备注 提示 remark',
}

export function paletteSearchText(item: { type: string; label: string }): string {
  return [item.label, item.type, AMIS_SEARCH_KEYWORDS[item.type] || '', PALETTE_SYNONYMS[item.type] || '']
    .filter(Boolean)
    .join(' ')
}

export function matchesPaletteKeyword(
  renderer: {
    name?: string
    description?: string
    searchKeywords?: string
    type?: string
    rendererName?: string
    scaffold?: { type?: string }
  },
  rawQuery: string,
): boolean {
  const tokens = rawQuery
    .trim()
    .toLowerCase()
    .replace(/[、，,；;]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  if (!tokens.length) return true
  const haystack = [
    renderer.name,
    renderer.description,
    renderer.searchKeywords,
    renderer.type,
    renderer.rendererName,
    renderer.scaffold?.type,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return tokens.every((token) => haystack.includes(token))
}

export function matchesPaletteScope(
  renderer: { isBaseComponent?: boolean },
  scope: 'base' | 'custom',
): boolean {
  return scope === 'base' ? !!renderer.isBaseComponent : !renderer.isBaseComponent
}

export function snippetByType(type: string): SchemaObject | null {
  for (const group of paletteGroups) {
    const item = group.items.find((entry) => entry.type === type)
    if (item) return JSON.parse(JSON.stringify(item.snippet))
  }
  return { type }
}
