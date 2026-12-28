import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const HOST = hostMouseEventLocalePair('WebComponent')

export const WEB_COMPONENT_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...HOST.zh,
    'WebComponent.property.tag': '标签名',
    'WebComponent.property.props': '元素属性',
    'WebComponent.property.body': '子内容',
    'WebComponent.property.name': '字段名',
    'WebComponent.event.change': '内容变更',
    'WebComponent.event.change.description':
      '元素触发 DOM change 事件时派发；detail 合并进事件数据，配置 name 时回写数据域字段',
    'WebComponent.event.data.data': '事件数据',
    'WebComponent.event.data.value': '变更值',
    'WebComponent.group.basic': '基本',
  },
  'en-US': {
    ...HOST.en,
    'WebComponent.property.tag': 'Tag name',
    'WebComponent.property.props': 'Element props',
    'WebComponent.property.body': 'Child content',
    'WebComponent.property.name': 'Field name',
    'WebComponent.event.change': 'Change',
    'WebComponent.event.change.description':
      'Fired when the element emits a DOM change event; detail is merged into event data and written back when name is bound',
    'WebComponent.event.data.data': 'Event data',
    'WebComponent.event.data.value': 'Changed value',
    'WebComponent.group.basic': 'Basic',
  },
}
