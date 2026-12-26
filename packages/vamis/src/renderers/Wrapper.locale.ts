import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from './host-mouse-events'

const hostPair = hostMouseEventLocalePair('Wrapper')

export const WRAPPER_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...hostPair.zh,
    'Wrapper.property.size': '内边距档位',
    'Wrapper.property.size.option.xs': '极小',
    'Wrapper.property.size.option.sm': '小',
    'Wrapper.property.size.option.md': '中',
    'Wrapper.property.size.option.lg': '大',
    'Wrapper.property.size.option.xl': '特大',
    'Wrapper.property.size.option.none': '无',
    'Wrapper.property.body': '包裹内容',
    'Wrapper.property.innerClassName': '内部 CSS 类名',
    'Wrapper.property.wrap': '包裹容器层',
  },
  'en-US': {
    ...hostPair.en,
    'Wrapper.property.size': 'Padding size',
    'Wrapper.property.size.option.xs': 'Extra small',
    'Wrapper.property.size.option.sm': 'Small',
    'Wrapper.property.size.option.md': 'Medium',
    'Wrapper.property.size.option.lg': 'Large',
    'Wrapper.property.size.option.xl': 'Extra large',
    'Wrapper.property.size.option.none': 'None',
    'Wrapper.property.body': 'Wrapper body',
    'Wrapper.property.innerClassName': 'Inner class name',
    'Wrapper.property.wrap': 'Wrap layer',
  },
}
