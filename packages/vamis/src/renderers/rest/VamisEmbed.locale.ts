import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const HOST = hostMouseEventLocalePair('VamisEmbed')

export const VAMIS_EMBED_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...HOST.zh,
    'VamisEmbed.property.value': '内嵌 Schema 值',
    'VamisEmbed.property.name': '数据字段名',
    'VamisEmbed.property.defaultValue': '默认 Schema 值（defaultValue）',
    'VamisEmbed.property.schema': '内嵌 Schema（schema）',
    'VamisEmbed.property.body': '内嵌内容（body）',
    'VamisEmbed.property.props': '覆盖属性（props）',
    'VamisEmbed.group.content': '内嵌 Schema',
    'VamisEmbed.group.data': '数据绑定与透传',
  },
  'en-US': {
    ...HOST.en,
    'VamisEmbed.property.value': 'Embedded schema value',
    'VamisEmbed.property.name': 'Data field name',
    'VamisEmbed.property.defaultValue': 'Default schema value (defaultValue)',
    'VamisEmbed.property.schema': 'Embedded schema (schema)',
    'VamisEmbed.property.body': 'Embedded body (body)',
    'VamisEmbed.property.props': 'Override props',
    'VamisEmbed.group.content': 'Embedded schema',
    'VamisEmbed.group.data': 'Data binding & overrides',
  },
}
