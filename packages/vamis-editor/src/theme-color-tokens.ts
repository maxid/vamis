import type { TranslateFn } from '@maxid-open/vamis-core'

export interface ThemeColorToken {
  group: string
  label: string
  value: string
  realValue: string
  clear?: boolean
}

export interface ThemeColorGroup {
  label: string
  value: string
  tokens: ThemeColorToken[]
}

function tokenGroup(
  group: string,
  groupValue: string,
  tokenPrefix: string,
  defs: Array<[label: string, suffix: number, hex: string]>,
): ThemeColorGroup {
  return {
    label: group,
    value: groupValue,
    tokens: defs.map(([label, suffix, realValue]) => ({
      group,
      label,
      value: `var(${tokenPrefix}-${suffix})`,
      realValue,
    })),
  }
}

export const THEME_COLOR_GROUPS: ThemeColorGroup[] = [
  {
    label: '通用',
    value: 'general',
    tokens: [
      { group: '通用', label: '透明', value: 'transparent', realValue: 'transparent' },
      { group: '通用', label: '无', value: '', realValue: '', clear: true },
    ],
  },
  tokenGroup('品牌色', 'brand', '--colors-brand', [
    ['常规', 5, '#2468f2'],
    ['点击', 4, '#144bcc'],
    ['悬浮', 6, '#528eff'],
    ['背景', 10, '#e6f0ff'],
  ]),
  tokenGroup('文字', 'text', '--colors-neutral-text', [
    ['强调/正文标题', 2, '#151b26'],
    ['次强调/正文标题', 4, '#5c5f66'],
    ['辅助说明', 5, '#84878c'],
    ['禁用', 6, '#b8babf'],
    ['纯白文字', 11, '#ffffff'],
  ]),
  tokenGroup('填充', 'fill', '--colors-neutral-fill', [
    ['纯白填充', 11, '#ffffff'],
    ['浅/禁用背景', 10, '#f7f8fa'],
    ['分割线', 8, '#e8e9eb'],
    ['深/灰底悬浮', 7, '#d4d6d9'],
  ]),
  tokenGroup('线条', 'line', '--colors-neutral-line', [
    ['浅', 10, '#f7f8fa'],
    ['常规', 8, '#e8e9eb'],
    ['深', 6, '#b8babf'],
    ['重', 4, '#5c5f66'],
  ]),
  tokenGroup('失败色', 'error', '--colors-error', [
    ['常规', 5, '#f23d3d'],
    ['点击', 4, '#cc292e'],
    ['悬浮', 6, '#ff6966'],
    ['背景', 10, '#ffe8e6'],
  ]),
  tokenGroup('警告色', 'warning', '--colors-warning', [
    ['常规', 5, '#ff9326'],
    ['点击', 4, '#d97116'],
    ['悬浮', 6, '#ffab52'],
    ['背景', 10, '#fff4e6'],
  ]),
  tokenGroup('成功色', 'success', '--colors-success', [
    ['常规', 5, '#30bf13'],
    ['点击', 4, '#1b9908'],
    ['悬浮', 6, '#54cc39'],
    ['背景', 10, '#ecffe6'],
  ]),
  tokenGroup('链接色', 'link', '--colors-info', [
    ['常规', 5, '#2468f2'],
    ['点击', 4, '#144bcc'],
    ['悬浮', 6, '#528eff'],
    ['背景', 10, '#e6f0ff'],
  ]),
  tokenGroup('提示色', 'info', '--colors-info', [
    ['常规', 5, '#2468f2'],
    ['点击', 4, '#144bcc'],
    ['悬浮', 6, '#528eff'],
    ['背景', 10, '#e6f0ff'],
  ]),
  tokenGroup('其他色', 'other', '--colors-info', [
    ['深蓝', 2, '#001e80'],
    ['浅蓝', 7, '#7dadff'],
    ['极浅蓝', 9, '#d4e5ff'],
    ['中蓝', 8, '#a8caff'],
  ]),
]

export function findThemeToken(value: unknown): ThemeColorToken | undefined {
  if (typeof value !== 'string' || !value.startsWith('var(')) return undefined
  for (const group of THEME_COLOR_GROUPS) {
    const hit = group.tokens.find((token) => token.value === value)
    if (hit) return hit
  }
  return undefined
}

const GROUP_LABEL_KEY: Record<string, string> = {
  '通用': 'Editor.themeToken.groupGeneral',
  '品牌色': 'Editor.themeToken.groupBrand',
  '文字': 'Editor.themeToken.groupText',
  '填充': 'Editor.themeToken.groupFill',
  '线条': 'Editor.themeToken.groupLine',
  '失败色': 'Editor.themeToken.groupError',
  '警告色': 'Editor.themeToken.groupWarning',
  '成功色': 'Editor.themeToken.groupSuccess',
  '链接色': 'Editor.themeToken.groupLink',
  '提示色': 'Editor.themeToken.groupInfo',
  '其他色': 'Editor.themeToken.groupOther',
}

const TOKEN_LABEL_KEY: Record<string, string> = {
  '透明': 'Editor.themeToken.transparent',
  '无': 'Editor.themeToken.none',
  '常规': 'Editor.themeToken.regular',
  '点击': 'Editor.themeToken.active',
  '悬浮': 'Editor.themeToken.hover',
  '背景': 'Editor.themeToken.background',
  '强调/正文标题': 'Editor.themeToken.textStrong',
  '次强调/正文标题': 'Editor.themeToken.textSecondary',
  '辅助说明': 'Editor.themeToken.textCaption',
  '禁用': 'Editor.themeToken.disabled',
  '纯白文字': 'Editor.themeToken.whiteText',
  '纯白填充': 'Editor.themeToken.whiteFill',
  '浅/禁用背景': 'Editor.themeToken.lightFill',
  '分割线': 'Editor.themeToken.divider',
  '深/灰底悬浮': 'Editor.themeToken.darkHover',
  '浅': 'Editor.themeToken.light',
  '深': 'Editor.themeToken.dark',
  '重': 'Editor.themeToken.heavy',
  '深蓝': 'Editor.themeToken.deepBlue',
  '浅蓝': 'Editor.themeToken.lightBlue',
  '极浅蓝': 'Editor.themeToken.lighterBlue',
  '中蓝': 'Editor.themeToken.mediumBlue',
}

export function localizeThemeTokenLabel(label: string, translate?: TranslateFn): string {
  const key = TOKEN_LABEL_KEY[label]
  return key && translate ? translate(key) : label
}

export function localizeThemeColorGroups(groups: ThemeColorGroup[], translate: TranslateFn): ThemeColorGroup[] {
  return groups.map((group) => {
    const groupKey = GROUP_LABEL_KEY[group.label]
    return {
      ...group,
      label: groupKey ? translate(groupKey) : group.label,
      tokens: group.tokens.map((token) => ({
        ...token,
        label: localizeThemeTokenLabel(token.label, translate),
      })),
    }
  })
}

export function themeColorTriggerLabel(
  value: unknown,
  placeholder = '请选择颜色',
  translate?: TranslateFn,
): string {
  if (typeof value !== 'string' || !value) return placeholder
  if (value === 'transparent' || value === 'none') {
    return translate ? translate('Editor.themeColor.transparent') : '透明'
  }
  const token = findThemeToken(value)
  if (token) return `${localizeThemeTokenLabel(token.label, translate)}-${token.realValue}`
  if (value.startsWith('var(') && !value.includes('--colors-')) {
    const prefix = translate ? translate('Editor.themeColor.inheritRegular') : '继承常规'
    return `${prefix}-${value}`
  }
  return value
}
