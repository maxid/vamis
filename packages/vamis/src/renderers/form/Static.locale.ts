import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('Static')

export const STATIC_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    'Static.group.basic': '基本',
    'Static.group.display': '展示内容',
    'Static.group.interactive': '快速编辑与详情',
    'Static.property.value': '静态值',
    'Static.property.tpl': '内容模板（HTML）',
    'Static.property.text': '纯文本内容',
    'Static.property.borderMode': '边框模式',
    'Static.property.borderMode.option.full': '完整边框',
    'Static.property.borderMode.option.half': '半边框',
    'Static.property.borderMode.option.none': '无边框',
    'Static.property.quickEdit': '快速编辑配置',
    'Static.property.quickSaveItemApi': '快速保存接口',
    'Static.property.popOver': '详情弹层配置',
    'Static.property.copyable': '复制配置',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    'Static.group.basic': 'Basic',
    'Static.group.display': 'Content display',
    'Static.group.interactive': 'Quick edit & detail',
    'Static.property.value': 'Static value',
    'Static.property.tpl': 'Content template (HTML)',
    'Static.property.text': 'Plain text content',
    'Static.property.borderMode': 'Border mode',
    'Static.property.borderMode.option.full': 'Full border',
    'Static.property.borderMode.option.half': 'Half border',
    'Static.property.borderMode.option.none': 'No border',
    'Static.property.quickEdit': 'Quick edit config',
    'Static.property.quickSaveItemApi': 'Quick save API',
    'Static.property.popOver': 'Detail popover config',
    'Static.property.copyable': 'Copy config',
  },
}
