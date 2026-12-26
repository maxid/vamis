import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from './host-mouse-events'

const hostPair = hostMouseEventLocalePair('CollapseGroup')

export const COLLAPSE_GROUP_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...hostPair.zh,
    'CollapseGroup.event.change': '折叠分组状态改变',
    'CollapseGroup.event.change.description': '分组内折叠器展开状态改变时触发',
    'CollapseGroup.event.data.data': '事件数据',
    'CollapseGroup.event.data.activeKeys': '当前展开 key 数组',
    'CollapseGroup.event.data.collapseId': '变更的面板 key',
    'CollapseGroup.event.data.collapsed': '是否折叠',
    'CollapseGroup.group.options': '折叠选项',
    'CollapseGroup.group.items': '分组子项',
    'CollapseGroup.property.accordion': '手风琴模式',
    'CollapseGroup.property.expandIconPosition': '图标位置',
    'CollapseGroup.property.expandIconPosition.option.left': '左侧',
    'CollapseGroup.property.expandIconPosition.option.right': '右侧',
    'CollapseGroup.property.body': '子折叠器列表',
    'CollapseGroup.property.accordions': '子折叠器别名（accordions）',
    'CollapseGroup.property.activeKey': '激活面板 key',
    'CollapseGroup.property.expandIcon': '自定义展开图标',
    'CollapseGroup.property.enableFieldSetStyle': 'FieldSet 风格',
  },
  'en-US': {
    ...hostPair.en,
    'CollapseGroup.event.change': 'Group active state changed',
    'CollapseGroup.event.change.description': 'Triggered when a child collapse state changes in the group',
    'CollapseGroup.event.data.data': 'Event data',
    'CollapseGroup.event.data.activeKeys': 'Active key array',
    'CollapseGroup.event.data.collapseId': 'Changed panel key',
    'CollapseGroup.event.data.collapsed': 'Whether collapsed',
    'CollapseGroup.group.options': 'Fold options',
    'CollapseGroup.group.items': 'Group items',
    'CollapseGroup.property.accordion': 'Accordion mode',
    'CollapseGroup.property.expandIconPosition': 'Icon position',
    'CollapseGroup.property.expandIconPosition.option.left': 'Left',
    'CollapseGroup.property.expandIconPosition.option.right': 'Right',
    'CollapseGroup.property.body': 'Child collapse items',
    'CollapseGroup.property.accordions': 'Accordions fallback alias',
    'CollapseGroup.property.activeKey': 'Active panel key',
    'CollapseGroup.property.expandIcon': 'Custom expand icon',
    'CollapseGroup.property.enableFieldSetStyle': 'FieldSet style',
  },
}
