import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'
import { INPUT_KV_TOTAL_SPECS, createKeyValueLocaleEntries } from './key-value-properties'

const hostPair = hostMouseEventLocalePair('InputKV')
const ownEntries = createKeyValueLocaleEntries('InputKV', INPUT_KV_TOTAL_SPECS)

export const INPUT_KV_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    ...ownEntries.zh,
    'InputKV.group.basic': '基本',
    'InputKV.group.value': '键值配置',
    'InputKV.group.row': '增删与排序',
    'InputKV.group.state': '状态',
    'InputKV.group.validation': '校验',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    ...ownEntries.en,
    'InputKV.group.basic': 'Basic',
    'InputKV.group.value': 'Key-value settings',
    'InputKV.group.row': 'Add, remove and sort',
    'InputKV.group.state': 'State',
    'InputKV.group.validation': 'Validation',
  },
}
