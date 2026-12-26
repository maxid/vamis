import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from './host-mouse-events'

const hostPair = hostMouseEventLocalePair('Container')

export const CONTAINER_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...hostPair.zh,
    'Container.property.wrapperComponent': '容器标签',
    'Container.property.body': '容器内容',
    'Container.property.bodyClassName': '内容区 CSS 类名',
    'Container.property.wrapperBody': '包裹内容层',
    'Container.style.baseControlClassName': '内容区样式',
    'Container.style.selector.root': '根容器自定义样式',
    'Container.style.selector.child': '子内容自定义样式',
    'Container.group.cssClass': 'CSS 类名',
  },
  'en-US': {
    ...hostPair.en,
    'Container.property.wrapperComponent': 'Wrapper tag',
    'Container.property.body': 'Container body',
    'Container.property.bodyClassName': 'Body class name',
    'Container.property.wrapperBody': 'Wrap body layer',
    'Container.style.baseControlClassName': 'Content box style',
    'Container.style.selector.root': 'Root custom CSS',
    'Container.style.selector.child': 'Child content custom CSS',
    'Container.group.cssClass': 'CSS classes',
  },
}
