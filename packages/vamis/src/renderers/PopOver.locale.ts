import type { LocaleConfig } from '@maxid-open/vamis-core'

export const POP_OVER_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'PopOver.viewDetail': '查看详情',
    'PopOver.close': '关闭',
  },
  'en-US': {
    'PopOver.viewDetail': 'View details',
    'PopOver.close': 'Close',
  },
}

export const POP_OVER_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...POP_OVER_RUNTIME_LOCALES['zh-CN'],
    'PopOver.property.popOver': '弹出提示配置（popOver）',
    'PopOver.property.popOverEnable': '启用弹出提示（popOverEnable）',
    'PopOver.property.popOverEnabled': '启用弹出提示别名（popOverEnabled）',
    'PopOver.property.popOverEnableOn': '启用条件表达式（popOverEnableOn）',
    'PopOver.property.textOverflow': '文本溢出模式（textOverflow）',
    'PopOver.property.textOverflow.option.ellipsis': '省略并悬浮弹出',
    'PopOver.property.textOverflow.option.noWrap': '不换行',
    'PopOver.group.host': '弹出提示配置',
  },
  'en-US': {
    ...POP_OVER_RUNTIME_LOCALES['en-US'],
    'PopOver.property.popOver': 'PopOver config (popOver)',
    'PopOver.property.popOverEnable': 'Enable popOver (popOverEnable)',
    'PopOver.property.popOverEnabled': 'Enable popOver alias (popOverEnabled)',
    'PopOver.property.popOverEnableOn': 'Enable expression (popOverEnableOn)',
    'PopOver.property.textOverflow': 'Text overflow (textOverflow)',
    'PopOver.property.textOverflow.option.ellipsis': 'Ellipsis with hover popover',
    'PopOver.property.textOverflow.option.noWrap': 'No wrap',
    'PopOver.group.host': 'PopOver settings',
  },
}
