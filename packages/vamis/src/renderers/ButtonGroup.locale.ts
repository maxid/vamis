import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from './host-mouse-events'

const hostPair = hostMouseEventLocalePair('ButtonGroup')

const LEVEL_TEXTS: Record<string, [string, string]> = {
  default: ['默认', 'Default'],
  link: ['链接', 'Link'],
  primary: ['主要', 'Primary'],
  light: ['浅色', 'Light'],
  dark: ['深色', 'Dark'],
  info: ['信息', 'Info'],
  success: ['成功', 'Success'],
  warning: ['警告', 'Warning'],
  danger: ['危险', 'Danger'],
  secondary: ['次要', 'Secondary'],
  enhance: ['增强', 'Enhance'],
}

const SIZE_TEXTS: Record<string, [string, string]> = {
  xs: ['超小', 'Extra small'],
  sm: ['小', 'Small'],
  md: ['中', 'Medium'],
  lg: ['大', 'Large'],
}

function enumTexts(map: Record<string, [string, string]>, index: 0 | 1): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, pair] of Object.entries(map)) out[`option.${key}`] = pair[index]
  return out
}

function buildSide(index: 0 | 1): LocaleConfig {
  const labels = index === 0
    ? {
        buttons: '按钮列表',
        body: '按钮内容别名',
        vertical: '纵向排列',
        tiled: '平铺模式',
        btnLevel: '统一按钮样式',
        size: '统一按钮尺寸',
        disabled: '禁用全部按钮',
      }
    : {
        buttons: 'Buttons',
        body: 'Body alias for buttons',
        vertical: 'Vertical',
        tiled: 'Tiled',
        btnLevel: 'Button level',
        size: 'Button size',
        disabled: 'Disable all buttons',
      }
  const propLabels: LocaleConfig = {}
  for (const [key, text] of Object.entries(labels)) propLabels[`ButtonGroup.property.${key}`] = text
  const levelOpts: LocaleConfig = {}
  for (const [suffix, text] of Object.entries(enumTexts(LEVEL_TEXTS, index))) {
    levelOpts[`ButtonGroup.property.btnLevel.${suffix}`] = text
  }
  const sizeOpts: LocaleConfig = {}
  for (const [suffix, text] of Object.entries(enumTexts(SIZE_TEXTS, index))) {
    sizeOpts[`ButtonGroup.property.size.${suffix}`] = text
  }
  return {
    ...(index === 0 ? hostPair.zh : hostPair.en),
    'ButtonGroup.group.options': index === 0 ? '按钮组' : 'Button group',
    'ButtonGroup.group.items': index === 0 ? '按钮集合' : 'Buttons',
    ...propLabels,
    ...levelOpts,
    ...sizeOpts,
  }
}

export const BUTTON_GROUP_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': buildSide(0),
  'en-US': buildSide(1),
}
