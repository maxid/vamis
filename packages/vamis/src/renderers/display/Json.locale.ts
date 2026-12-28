import type { LocaleConfig } from '@maxid-open/vamis-core'
import {
  JSON_GROUPS,
  JSON_PROPERTY_SPECS,
  createDisplayLocalePair,
} from '../text-display-properties'

export const JSON_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Json.runtime.searchPlaceholder': '搜索 key / 值',
    'Json.runtime.addItem': '新增项',
    'Json.runtime.copied': '已复制',
    'Json.runtime.copyValue': '复制到剪贴板',
    'Json.runtime.copyPath': '复制路径',
    'Json.runtime.removeItem': '移除项',
    'Json.runtime.keyName': '键名：',
    'Json.runtime.addKey': '添加键',
    'Json.runtime.updateValue': '更新此值',
    'Json.runtime.check': '确认',
    'Json.runtime.edit': '编辑',
    'Json.runtime.item': '{{count}} 项',
    'Json.runtime.items': '{{count}} 项',
  },
  'en-US': {
    'Json.runtime.searchPlaceholder': 'Search key / value',
    'Json.runtime.addItem': 'Add Item',
    'Json.runtime.copied': 'Copied',
    'Json.runtime.copyValue': 'Copy to clipboard',
    'Json.runtime.copyPath': 'Copy path',
    'Json.runtime.removeItem': 'Remove Item',
    'Json.runtime.keyName': 'Key Name:',
    'Json.runtime.addKey': 'Add key',
    'Json.runtime.updateValue': 'update this value',
    'Json.runtime.check': 'Check',
    'Json.runtime.edit': 'Edit',
    'Json.runtime.item': '{{count}} item',
    'Json.runtime.items': '{{count}} items',
  },
}

const base = createDisplayLocalePair('Json', JSON_PROPERTY_SPECS, JSON_GROUPS)

export const JSON_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': { ...base['zh-CN'], ...JSON_RUNTIME_LOCALES['zh-CN'] },
  'en-US': { ...base['en-US'], ...JSON_RUNTIME_LOCALES['en-US'] },
}
