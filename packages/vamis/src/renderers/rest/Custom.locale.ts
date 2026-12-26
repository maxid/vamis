import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('Custom')

export const CUSTOM_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...hostPair.zh,
    'Custom.property.html': '自定义 HTML',
    'Custom.property.body': '子内容 Schema（无 html 时渲染）',
    'Custom.property.onMount': 'onMount 钩子（仅 trusted 编译字符串）',
    'Custom.property.onUpdate': 'onUpdate 钩子（仅 trusted 编译字符串）',
    'Custom.property.onUnmount': 'onUnmount 钩子（仅 trusted 编译字符串）',
    'Custom.property.name': '绑定字段名（name）',
    'Custom.property.value': '初始/回退值（value）',
    'Custom.property.id': '根元素 ID（id）',
    'Custom.property.wrapperComponent': '行内包裹标识（wrapperComponent）',
    'Custom.property.inline': '行内 span 包裹（inline）',
    'Custom.property.cssVars': '根元素 CSS 变量（cssVars）',
    'Custom.group.content': 'HTML 与内容',
    'Custom.group.hooks': '生命周期钩子',
    'Custom.group.data': '数据与标识',
  },
  'en-US': {
    ...hostPair.en,
    'Custom.property.html': 'Custom HTML',
    'Custom.property.body': 'Child schema (when no html)',
    'Custom.property.onMount': 'onMount hook (string compiled only when trusted)',
    'Custom.property.onUpdate': 'onUpdate hook (string compiled only when trusted)',
    'Custom.property.onUnmount': 'onUnmount hook (string compiled only when trusted)',
    'Custom.property.name': 'Field name (name)',
    'Custom.property.value': 'Initial/fallback value (value)',
    'Custom.property.id': 'Root element ID (id)',
    'Custom.property.wrapperComponent': 'Inline wrapper flag (wrapperComponent)',
    'Custom.property.inline': 'Inline span wrapper (inline)',
    'Custom.property.cssVars': 'Root CSS variables (cssVars)',
    'Custom.group.content': 'HTML & body',
    'Custom.group.hooks': 'Lifecycle hooks',
    'Custom.group.data': 'Data & identity',
  },
}
