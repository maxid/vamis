import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'
import { INPUT_KVS_TOTAL_SPECS, createKeyValueLocaleEntries } from './key-value-properties'

const hostPair = hostMouseEventLocalePair('InputKVS')
const ownEntries = createKeyValueLocaleEntries('InputKVS', INPUT_KVS_TOTAL_SPECS)

export const INPUT_KVS_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    ...ownEntries.zh,
    'InputKVS.group.basic': '基本',
    'InputKVS.group.value': '键值与值控件',
    'InputKVS.group.row': '增删与排序',
    'InputKVS.group.state': '状态',
    'InputKVS.group.validation': '校验',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    ...ownEntries.en,
    'InputKVS.group.basic': 'Basic',
    'InputKVS.group.value': 'Key & value items',
    'InputKVS.group.row': 'Add, remove and sort',
    'InputKVS.group.state': 'State',
    'InputKVS.group.validation': 'Validation',
  },
}
