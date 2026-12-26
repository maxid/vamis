import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('SwitchContainer')

export const SWITCH_CONTAINER_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...hostPair.zh,
    'SwitchContainer.property.items': '状态列表',
    'SwitchContainer.style.baseControlClassName': '状态容器样式',
    'SwitchContainer.style.selector.root': '根容器自定义样式',
    'SwitchContainer.style.selector.child': '当前状态子节点样式',
    'SwitchContainer.style.selector.body': '状态内容层自定义样式',
  },
  'en-US': {
    ...hostPair.en,
    'SwitchContainer.property.items': 'State items',
    'SwitchContainer.style.baseControlClassName': 'Switch container style',
    'SwitchContainer.style.selector.root': 'Root custom CSS',
    'SwitchContainer.style.selector.child': 'Active child custom CSS',
    'SwitchContainer.style.selector.body': 'State body custom CSS',
  },
}
