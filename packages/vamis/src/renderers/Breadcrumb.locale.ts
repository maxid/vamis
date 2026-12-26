import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from './host-mouse-events'

const hostPair = hostMouseEventLocalePair('Breadcrumb')

export const BREADCRUMB_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Breadcrumb.dropdown': '下拉菜单',
  },
  'en-US': {
    'Breadcrumb.dropdown': 'Dropdown menu',
  },
}

export const BREADCRUMB_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...hostPair.zh,
    ...BREADCRUMB_RUNTIME_LOCALES['zh-CN'],
    'Breadcrumb.property.items': '面包屑项',
    'Breadcrumb.property.links': '面包屑项别名（links）',
    'Breadcrumb.property.options': '面包屑项别名（options）',
    'Breadcrumb.property.source': '动态数据源',
    'Breadcrumb.property.separator': '分隔符',
    'Breadcrumb.property.labelMaxLength': '中间项标签最大长度',
    'Breadcrumb.property.tooltipPosition': '截断提示位置',
    'Breadcrumb.property.tooltipPosition.option.top': '上方',
    'Breadcrumb.property.tooltipPosition.option.bottom': '下方',
    'Breadcrumb.property.tooltipPosition.option.left': '左侧',
    'Breadcrumb.property.tooltipPosition.option.right': '右侧',
    'Breadcrumb.property.itemClassName': '面包屑项类名',
    'Breadcrumb.property.separatorClassName': '分隔符类名',
    'Breadcrumb.property.dropdownClassName': '下拉菜单类名',
    'Breadcrumb.property.dropdownItemClassName': '下拉项类名',
    'Breadcrumb.property.popOverContainerSelector': '浮层挂载容器选择器',
    'Breadcrumb.group.basic': '基本',
    'Breadcrumb.group.data': '面包屑数据',
    'Breadcrumb.group.css': '样式类名',
  },
  'en-US': {
    ...hostPair.en,
    ...BREADCRUMB_RUNTIME_LOCALES['en-US'],
    'Breadcrumb.property.items': 'Breadcrumb items',
    'Breadcrumb.property.links': 'Items alias (links)',
    'Breadcrumb.property.options': 'Items alias (options)',
    'Breadcrumb.property.source': 'Dynamic data source',
    'Breadcrumb.property.separator': 'Separator',
    'Breadcrumb.property.labelMaxLength': 'Max label length',
    'Breadcrumb.property.tooltipPosition': 'Truncation tooltip position',
    'Breadcrumb.property.tooltipPosition.option.top': 'Top',
    'Breadcrumb.property.tooltipPosition.option.bottom': 'Bottom',
    'Breadcrumb.property.tooltipPosition.option.left': 'Left',
    'Breadcrumb.property.tooltipPosition.option.right': 'Right',
    'Breadcrumb.property.itemClassName': 'Item CSS class',
    'Breadcrumb.property.separatorClassName': 'Separator CSS class',
    'Breadcrumb.property.dropdownClassName': 'Dropdown CSS class',
    'Breadcrumb.property.dropdownItemClassName': 'Dropdown item CSS class',
    'Breadcrumb.property.popOverContainerSelector': 'Popover container selector',
    'Breadcrumb.group.basic': 'Basics',
    'Breadcrumb.group.data': 'Breadcrumb data',
    'Breadcrumb.group.css': 'CSS classes',
  },
}
