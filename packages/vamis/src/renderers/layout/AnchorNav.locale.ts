import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('AnchorNav')

export const ANCHOR_NAV_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...hostPair.zh,
    'AnchorNav.property.links': '锚点列表',
    'AnchorNav.property.direction': '导航方向',
    'AnchorNav.property.direction.option.vertical': '垂直',
    'AnchorNav.property.direction.option.horizontal': '水平',
    'AnchorNav.property.active': '默认激活锚点（href 或索引）',
    'AnchorNav.property.linkClassName': '锚点链接类名',
    'AnchorNav.property.sectionClassName': '内容区域类名',
    'AnchorNav.group.basic': '锚点设置',
    'AnchorNav.group.css': '锚点类名',
  },
  'en-US': {
    ...hostPair.en,
    'AnchorNav.property.links': 'Anchor links',
    'AnchorNav.property.direction': 'Direction',
    'AnchorNav.property.direction.option.vertical': 'Vertical',
    'AnchorNav.property.direction.option.horizontal': 'Horizontal',
    'AnchorNav.property.active': 'Active anchor (href or index)',
    'AnchorNav.property.linkClassName': 'Link CSS class',
    'AnchorNav.property.sectionClassName': 'Section content CSS class',
    'AnchorNav.group.basic': 'Anchor settings',
    'AnchorNav.group.css': 'Anchor classes',
  },
}
