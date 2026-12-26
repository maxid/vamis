import type { TranslateFn } from '@maxid-open/vamis-core'
export type BorderSide = 'top' | 'right' | 'bottom' | 'left'

export const BORDER_SIDES: readonly BorderSide[] = ['top', 'right', 'bottom', 'left']

export interface BorderSideStyle {
  width: string
  style: string
  color: string
}

export interface BorderModel {
  sides: Record<BorderSide, BorderSideStyle>
}

export type RadiusKey =
  | 'top-left-border-radius'
  | 'top-right-border-radius'
  | 'bottom-right-border-radius'
  | 'bottom-left-border-radius'

export const RADIUS_KEYS: readonly RadiusKey[] = [
  'top-left-border-radius',
  'top-right-border-radius',
  'bottom-right-border-radius',
  'bottom-left-border-radius',
]

export type RadiusValues = Record<RadiusKey, string>

export type SpacingKey =
  | 'marginTop'
  | 'marginRight'
  | 'marginBottom'
  | 'marginLeft'
  | 'paddingTop'
  | 'paddingRight'
  | 'paddingBottom'
  | 'paddingLeft'

export const SPACING_KEYS: readonly SpacingKey[] = [
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
]

export type SpacingModel = Partial<Record<SpacingKey, string>>

export const DEFAULT_BORDER_SIDE: BorderSideStyle = {
  width: '1px',
  style: 'solid',
  color: '#2468f2',
}

export const BORDER_STYLE_OPTIONS = [
  { label: '实线', value: 'solid' },
  { label: '虚线', value: 'dashed' },
  { label: '点线', value: 'dotted' },
  { label: '无', value: 'none' },
]

export function pxValue(input: unknown): string | undefined {
  if (input === '' || input == null) return undefined
  if (typeof input === 'number') return Number.isFinite(input) ? `${input}px` : undefined
  const text = String(input).trim()
  if (!text) return undefined
  if (/^-?\d+(?:\.\d+)?$/.test(text)) return `${Number(text)}px`
  return text
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

export function readBorderModel(value: unknown): BorderModel {
  const source = recordOf(value) || {}
  const sides = {} as Record<BorderSide, BorderSideStyle>
  for (const side of BORDER_SIDES) {
    sides[side] = {
      width: pxValue(source[`${side}-border-width`]) ?? DEFAULT_BORDER_SIDE.width,
      style: typeof source[`${side}-border-style`] === 'string' && source[`${side}-border-style`]
        ? String(source[`${side}-border-style`])
        : DEFAULT_BORDER_SIDE.style,
      color: typeof source[`${side}-border-color`] === 'string' && source[`${side}-border-color`]
        ? String(source[`${side}-border-color`])
        : DEFAULT_BORDER_SIDE.color,
    }
  }
  return { sides }
}

/** 输出严格 valueMap 连字符键，不包含 border 套娃或 UI 辅助键。 */
export function buildBorderField(
  model: BorderModel,
  sides: readonly BorderSide[] = BORDER_SIDES,
): Record<string, string> | undefined {
  if (!sides.length) return undefined
  const result: Record<string, string> = {}
  for (const side of sides) {
    const item = model.sides[side] || DEFAULT_BORDER_SIDE
    result[`${side}-border-width`] = pxValue(item.width) || '0px'
    result[`${side}-border-style`] = item.style || 'solid'
    if (item.color) result[`${side}-border-color`] = item.color
  }
  return result
}

export function readRadiusModel(value: unknown): RadiusValues {
  const source = recordOf(value) || {}
  const out = {} as RadiusValues
  for (const key of RADIUS_KEYS) out[key] = pxValue(source[key]) ?? '0px'
  return out
}

export function buildRadiusField(values: Partial<RadiusValues>): Record<string, string> | undefined {
  const hasAny = RADIUS_KEYS.some((key) => values[key] !== undefined && values[key] !== '')
  if (!hasAny) return undefined
  const out = {} as Record<string, string>
  for (const key of RADIUS_KEYS) out[key] = pxValue(values[key]) ?? '0px'
  return out
}

export function readSpacingModel(value: unknown): SpacingModel {
  const source = recordOf(value) || {}
  const out: SpacingModel = {}
  for (const key of SPACING_KEYS) {
    const v = pxValue(source[key])
    if (v !== undefined) out[key] = v
  }
  return out
}

export function setSpacingValue(
  model: SpacingModel,
  target: SpacingKey | 'margin-all' | 'padding-all',
  raw: unknown,
): SpacingModel {
  const next: SpacingModel = { ...model }
  const value = pxValue(raw)
  const keys: SpacingKey[] =
    target === 'margin-all'
      ? ['marginTop', 'marginRight', 'marginBottom', 'marginLeft']
      : target === 'padding-all'
        ? ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft']
        : [target]
  for (const key of keys) {
    if (value === undefined) delete next[key]
    else next[key] = value
  }
  return next
}

/** 只输出 marginTop/paddingLeft 等 8 个真实方向键；全空返回 undefined 供删键。 */
export function buildSpacingField(model: SpacingModel): Record<string, string> | undefined {
  const out: Record<string, string> = {}
  for (const key of SPACING_KEYS) {
    const v = pxValue(model[key])
    if (v !== undefined) out[key] = v
  }
  return Object.keys(out).length ? out : undefined
}

export function buildBoxModelField(
  kind: 'border' | 'radius' | 'padding-and-margin',
  model: unknown,
): Record<string, string> | undefined {
  if (kind === 'border') return buildBorderField(model as BorderModel)
  if (kind === 'radius') return buildRadiusField((model || {}) as Partial<RadiusValues>)
  return buildSpacingField((model || {}) as SpacingModel)
}

const BORDER_STYLE_LABEL_KEYS: Record<string, string> = {
  none: 'Editor.box.styleNone',
  solid: 'Editor.box.styleSolid',
  dashed: 'Editor.box.styleDashed',
  dotted: 'Editor.box.styleDotted',
}

export function localizeBorderStyleOptions(
  translate: TranslateFn,
  source: ReadonlyArray<{ label: string; value: string }> = BORDER_STYLE_OPTIONS,
): Array<{ label: string; value: string }> {
  return source.map((opt) => ({ label: translate(BORDER_STYLE_LABEL_KEYS[opt.value]), value: opt.value }))
}

export function localizeBorderWidthOptions(translate: TranslateFn): Array<{ label: string; value: string }> {
  return [
    { label: translate('Editor.box.widthNone'), value: '0px' },
    { label: translate('Editor.box.widthRegular'), value: '1px' },
    { label: translate('Editor.box.widthMedium'), value: '2px' },
    { label: translate('Editor.box.widthThick'), value: '4px' },
  ]
}

export function localizeRadiusOptions(translate: TranslateFn): Array<{ label: string; value: string }> {
  return [
    { label: translate('Editor.box.widthNone'), value: '0px' },
    ...[
      [1, '2px'],
      [2, '4px'],
      [3, '6px'],
      [4, '8px'],
      [5, '10px'],
    ].map(([n, size]) => ({ label: translate('Editor.box.radiusOption', { n, size }), value: String(size) })),
    { label: translate('Editor.box.radiusOption', { n: 6, size: '50%' }), value: '50%' },
  ]
}
