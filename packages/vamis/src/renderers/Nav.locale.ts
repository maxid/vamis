import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from './host-mouse-events'

const hostPair = hostMouseEventLocalePair('Nav')

const PAIRS: Record<string, [string, string]> = {
  'Nav.event.click': ['菜单点击', 'Menu item click'],
  'Nav.event.click.description': ['点击导航菜单项时触发（preventDefault 阻止选中/跳转/展开）', 'Triggered when a menu item is clicked (preventDefault blocks selection/navigation/toggle)'],
  'Nav.event.change': ['菜单选中变化', 'Active links changed'],
  'Nav.event.change.description': ['高亮选中项集合变化时触发', 'Triggered when active menu items change'],
  'Nav.event.toggled': ['菜单展开状态变化', 'Menu branch toggled'],
  'Nav.event.toggled.description': ['父级菜单展开或收起前触发', 'Triggered before a parent menu expands or collapses'],
  'Nav.event.collapsed': ['菜单折叠变化', 'Collapsed state changed'],
  'Nav.event.collapsed.description': ['侧栏折叠状态变化时触发', 'Triggered when collapsed state changes'],
  'Nav.event.loaded': ['菜单数据加载完成', 'Menu data loaded'],
  'Nav.event.loaded.description': ['source 接口或 defer 子级懒加载返回时触发', 'Triggered when source API or defer children finish loading'],
  'Nav.event.data.data': ['事件数据', 'Event data'],
  'Nav.event.data.item': ['当前菜单项', 'Menu item'],
  'Nav.event.data.open': ['目标展开状态', 'Target open state'],
  'Nav.event.data.value': ['选中菜单项数组', 'Active menu items'],
  'Nav.event.data.collapsed': ['是否折叠', 'Collapsed'],
  'Nav.event.data.payload': ['接口返回数据', 'Response data'],
  'Nav.event.data.items': ['加载得到的菜单数组', 'Loaded menu items'],
  'Nav.property.links': ['菜单链接树（links）', 'Menu links tree (links)'],
  'Nav.property.body': ['菜单数据别名（body）', 'Menu data alias (body)'],
  'Nav.property.source': ['菜单数据源（source）', 'Menu data source (source)'],
  'Nav.property.mode': ['菜单模式', 'Menu mode'],
  'Nav.property.mode.option.inline': ['内联模式', 'Inline'],
  'Nav.property.mode.option.float': ['悬浮模式', 'Float'],
  'Nav.property.mode.option.panel': ['面板模式', 'Panel'],
  'Nav.property.mode.option.horizontal': ['横向模式', 'Horizontal'],
  'Nav.property.stacked': ['纵向堆叠（关闭为横向）', 'Stacked vertically (off for horizontal)'],
  'Nav.property.collapsed': ['折叠侧栏菜单', 'Collapsed'],
  'Nav.property.indentSize': ['层级缩进宽度', 'Indent size'],
  'Nav.property.valueField': ['值匹配字段（valueField）', 'Value field (valueField)'],
  'Nav.property.level': ['最大显示层级', 'Max level'],
  'Nav.property.defaultOpenLevel': ['默认展开层级', 'Default open level'],
  'Nav.property.accordion': ['手风琴展开', 'Accordion'],
  'Nav.property.expandPosition': ['展开箭头位置', 'Expand arrow position'],
  'Nav.property.expandPosition.option.before': ['文字前', 'Before label'],
  'Nav.property.expandPosition.option.after': ['文字后', 'After label'],
  'Nav.property.expandIcon': ['展开图标（expandIcon）', 'Expand icon (expandIcon)'],
  'Nav.property.itemBadge': ['菜单项角标配置', 'Item badge config'],
  'Nav.property.itemActions': ['菜单项操作按钮', 'Item actions'],
  'Nav.property.popupClassName': ['弹出子菜单类名', 'Popup menu CSS class'],
  'Nav.property.draggable': ['允许拖拽排序', 'Draggable'],
  'Nav.property.dragOnSameLevel': ['仅同级拖拽', 'Drag on same level only'],
  'Nav.property.searchable': ['显示菜单搜索框', 'Searchable'],
  'Nav.property.searchConfig': ['搜索配置（searchConfig）', 'Search config'],
  'Nav.property.showKey': ['初始定位菜单键（showKey）', 'Initial show key'],
  'Nav.property.overflow': ['横向溢出收纳配置', 'Overflow config'],
  'Nav.property.deferApi': ['懒加载接口（deferApi）', 'Defer API'],
  'Nav.property.saveOrderApi': ['保存排序接口（saveOrderApi）', 'Save order API'],
  'Nav.property.name': ['组件名称（scoped 注册名）', 'Scoped component name'],
  'Nav.group.mode': ['菜单模式与层级', 'Menu mode & levels'],
  'Nav.group.data': ['菜单数据与定位', 'Menu data & keys'],
  'Nav.group.interact': ['搜索、拖拽与交互', 'Search, drag & interaction'],
  'Nav.group.items': ['角标、操作与展开外观', 'Badges, actions & expand look'],
  'Nav.group.css': ['弹出层类名', 'Popup classes'],
}

export const NAV_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Nav.clearSearch': '清除搜索',
    'Nav.cancelSearch': '取消搜索',
    'Nav.dragSort': '拖拽排序',
    'Nav.saveOrderApiRequired': 'NAV saveOrderApi is required!',
  },
  'en-US': {
    'Nav.clearSearch': 'Clear search',
    'Nav.cancelSearch': 'Cancel search',
    'Nav.dragSort': 'Drag to sort',
    'Nav.saveOrderApiRequired': 'saveOrderApi is required to save menu order',
  },
}

function buildSide(index: 0 | 1): LocaleConfig {
  const base = index === 0 ? hostPair.zh : hostPair.en
  const out: LocaleConfig = { ...base }
  for (const [key, pair] of Object.entries(PAIRS)) out[key] = pair[index]
  const runtime = index === 0 ? NAV_RUNTIME_LOCALES['zh-CN'] : NAV_RUNTIME_LOCALES['en-US']
  for (const [key, value] of Object.entries(runtime)) out[key] = value
  return out
}

export const NAV_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': buildSide(0),
  'en-US': buildSide(1),
}
