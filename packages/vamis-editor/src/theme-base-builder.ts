import type { SchemaObject, TranslateFn } from '@maxid-open/vamis-core'
import { themeStateOptions, stripThemeStateSuffix, type ThemeStatus } from './theme-css-keys'
import { stablePanelGroupId } from './panel-ids'
import { registerEditorLocales } from './editor-i18n'

export type ThemeControlKind =
  | 'font'
  | 'background'
  | 'border'
  | 'padding-and-margin'
  | 'radius'
  | 'boxShadow'
  | 'custom'

export interface ThemeBaseFieldConfig {
  kind: ThemeControlKind
  label: string
  __editorLabelKey?: string
  prop: string
  baseName: string
  name: string
  hideMargin?: boolean
  hidePadding?: boolean
  hasSenior?: boolean
  customSchema?: SchemaObject
}

export interface ThemeBaseGroupOptions {
  classname?: string
  title?: string
  state?: unknown
  states?: unknown
  extra?: SchemaObject[]
  hiddenOn?: string
  visibleOn?: string
  collapsed?: boolean
  needState?: boolean
  hideBorder?: boolean
  hideRadius?: boolean
  hidePaddingAndMargin?: boolean
  hideBackground?: boolean
  hideShadow?: boolean
  hideMargin?: boolean
  hidePadding?: boolean
  fieldOrder?: ThemeControlKind[]
  labelOverrides?: Partial<Record<ThemeControlKind, string>>
  stateLabelOverrides?: Partial<Record<ThemeStatus, string>>
}

export const APPEARANCE_HEADING_CLASS = 'vamis-theme-group-heading'
export const APPEARANCE_BODY_CLASS = 'vamis-theme-group-body'

export const THEME_SIZE_OPTIONS: Array<{ label: string; value: string }> = [
  { label: '无(0rem)', value: '0rem' },
  { label: 'auto', value: 'auto' },
  { label: '特小(0.125rem)', value: '0.125rem' },
  { label: '极小(0.25rem)', value: '0.25rem' },
  { label: '小(0.375rem)', value: '0.375rem' },
  { label: '正常(0.5rem)', value: '0.5rem' },
  { label: '中(0.625rem)', value: '0.625rem' },
  { label: '大(0.75rem)', value: '0.75rem' },
  { label: '较大(0.875rem)', value: '0.875rem' },
  { label: '特大(1rem)', value: '1rem' },
  { label: '1px', value: '1px' },
  { label: '2px', value: '2px' },
  { label: '4px', value: '4px' },
  { label: '6px', value: '6px' },
  { label: '8px', value: '8px' },
  { label: '12px', value: '12px' },
  { label: '16px', value: '16px' },
  { label: '20px', value: '20px' },
  { label: '24px', value: '24px' },
]

const DEFAULT_BASE_ORDER: ThemeControlKind[] = [
  'border',
  'radius',
  'padding-and-margin',
  'background',
  'boxShadow',
]

const DEFAULT_LABELS: Record<ThemeControlKind, string> = {
  font: '文字',
  background: '背景',
  border: '边框',
  'padding-and-margin': '边距',
  radius: '圆角',
  boxShadow: '阴影',
  custom: '样式',
}

export function regionsHiddenOn(regionKey: string): string {
  return `regions && !ARRAYINCLUDES(regions, '${regionKey}')`
}

export function themeColorField(
  name: string,
  label = '背景',
  extra?: Record<string, unknown>,
): SchemaObject {
  return {
    type: 'theme-color-control',
    name,
    label,
    labelMode: 'input',
    needGradient: true,
    needImage: true,
    placeholder: '',
    panelCustomControl: true,
    ...extra,
  }
}

export function themeBorderField(
  baseName: string,
  label = '边框',
  extra?: Record<string, unknown>,
): SchemaObject {
  return {
    type: 'theme-border-control',
    name: baseName,
    label,
    boxKind: 'border',
    panelCustomControl: true,
    ...extra,
  }
}

export function themeRadiusField(
  baseName: string,
  label = '圆角',
  extra?: Record<string, unknown>,
): SchemaObject {
  return {
    type: 'theme-radius-control',
    name: baseName,
    label,
    boxKind: 'radius',
    panelCustomControl: true,
    ...extra,
  }
}

export function themePaddingField(
  baseName: string,
  label = '边距',
  extra?: Record<string, unknown>,
): SchemaObject {
  return {
    type: 'theme-padding-control',
    name: baseName,
    label,
    boxKind: 'padding-and-margin',
    panelCustomControl: true,
    ...extra,
  }
}

export function themeShadowField(
  baseName: string,
  label = '阴影',
  extra?: Record<string, unknown>,
): SchemaObject {
  return {
    type: 'theme-shadow-control',
    name: baseName,
    label,
    panelCustomControl: true,
    ...extra,
  }
}

export function themeFontField(
  label = '文字',
  baseName = 'themeCss.titleControlClassName.font',
  extra?: Record<string, unknown>,
): SchemaObject {
  return {
    type: 'theme-font-control',
    name: baseName,
    label,
    panelCustomControl: true,
    ...extra,
  }
}

export function cssCodeField(
  name = 'css',
  label = '自定义样式',
  extra?: Record<string, unknown>,
): SchemaObject {
  const wrapperMode = name === 'wrapperCustomStyle' || name.startsWith('wrapperCustomStyle')
  return {
    type: 'css-code-editor',
    name,
    label,
    language: 'css',
    height: 180,
    valueMode: wrapperMode ? 'wrapperCustomStyle' : 'string',
    panelCustomControl: true,
    ...extra,
  }
}

export function themeInlineSelectSchema(
  name: string,
  options: Array<{ label: string; value: string }>,
  placeholder = '',
  extra?: Record<string, unknown>,
): SchemaObject {
  return {
    type: 'select',
    name,
    label: false,
    mode: 'normal',
    options: options.map((opt) => ({ label: opt.label, value: opt.value })),
    placeholder,
    clearable: false,
    ...extra,
  }
}

export function themeSwatchColorSchema(name: string): SchemaObject {
  return {
    type: 'theme-color-control',
    name,
    label: false,
    mode: 'normal',
    inline: true,
    swatchOnly: true,
    needCustom: true,
    needGradient: false,
    needImage: false,
    panelCustomControl: true,
  }
}

export function themeColorSwatchSchema(
  name: string,
  format?: string,
): SchemaObject {
  return {
    type: 'input-color',
    name,
    label: false,
    mode: 'normal',
    clearable: false,
    ...(format ? { format } : {}),
  }
}

function kindForExtra(node: SchemaObject): ThemeControlKind {
  const explicit = node.themeKind as ThemeControlKind | undefined
  if (explicit) return explicit
  switch (node.type) {
    case 'theme-font-control':
      return 'font'
    case 'theme-color-control':
      return 'background'
    case 'theme-border-control':
      return 'border'
    case 'theme-radius-control':
      return 'radius'
    case 'theme-padding-control':
      return 'padding-and-margin'
    case 'theme-shadow-control':
      return 'boxShadow'
    case 'theme-custom-item':
      return 'custom'
    default:
      return node.panelCustomControl ? 'custom' : 'font'
  }
}

function baseNameOfNode(node: SchemaObject, fallback: string): string {
  const raw = typeof node.themeBaseName === 'string' && node.themeBaseName
    ? node.themeBaseName
    : typeof node.name === 'string' && node.name
      ? node.name
      : fallback
  return raw.replace(/:(default|hover|active|focused|disabled)$/, '')
}

export function themeBaseFieldConfigs(options: ThemeBaseGroupOptions = {}): ThemeBaseFieldConfig[] {
  const classname = options.classname || 'baseControlClassName'
  const root = `themeCss.${classname}`
  const order = options.fieldOrder || DEFAULT_BASE_ORDER
  const configs: ThemeBaseFieldConfig[] = []
  for (const kind of order) {
    if (kind === 'custom') continue
    if (kind === 'border' && options.hideBorder) continue
    if (kind === 'radius' && options.hideRadius) continue
    if (kind === 'padding-and-margin' && options.hidePaddingAndMargin) continue
    if (kind === 'background' && options.hideBackground) continue
    if (kind === 'boxShadow' && options.hideShadow) continue
    const prop =
      kind === 'padding-and-margin'
        ? 'padding-and-margin'
        : kind === 'boxShadow'
          ? 'boxShadow'
          : kind
    const label = options.labelOverrides?.[kind] || DEFAULT_LABELS[kind]
    const baseName = `${root}.${prop}`
    configs.push({
      kind,
      label,
      prop,
      baseName,
      name: `${baseName}:default`,
      hideMargin: options.hideMargin,
      hidePadding: options.hidePadding,
    })
  }
  for (const extra of options.extra || []) {
    if (!extra || typeof extra !== 'object') continue
    const kind = extra.type === 'theme-custom-item' ? 'custom' : kindForExtra(extra)
    const isCustom = kind === 'custom' || (typeof extra.type === 'string' && !extra.type.startsWith('theme-'))
    if (isCustom) {
      const baseName = typeof extra.name === 'string' ? stripThemeStateSuffix(extra.name) : ''
      configs.push({
        kind: 'custom',
        label: typeof extra.label === 'string' ? extra.label : DEFAULT_LABELS.custom,
        ...(typeof extra.__editorLabelKey === 'string' ? { __editorLabelKey: extra.__editorLabelKey } : {}),
        prop: baseName,
        baseName,
        name: options.needState !== false && baseName.startsWith('themeCss.') ? `${baseName}:default` : baseName,
        customSchema: { ...extra, type: extra.type === 'theme-custom-item' ? 'select' : extra.type },
      })
      continue
    }
    const baseName = baseNameOfNode(extra, `${root}.${kind === 'font' ? 'font' : kind}`)
    const label = typeof extra.label === 'string' && extra.label ? extra.label : DEFAULT_LABELS[kind]
    configs.push({
      kind,
      label,
      prop: stripThemeStateSuffix(baseName.split('.').pop() || kind),
      baseName,
      name: `${baseName}:default`,
      hideMargin: extra.hideMargin !== undefined ? Boolean(extra.hideMargin) : options.hideMargin,
      hidePadding: extra.hidePadding !== undefined ? Boolean(extra.hidePadding) : options.hidePadding,
      hasSenior: extra.hasSenior !== undefined ? Boolean(extra.hasSenior) : undefined,
    })
  }
  return configs
}

export function themeBaseFieldsSchema(options: ThemeBaseGroupOptions = {}): SchemaObject {
  const rawStates = options.states ?? options.state ?? ['default', 'hover', 'active']
  const stateOptions = themeStateOptions(rawStates).map((opt) => ({
    ...opt,
    label: options.stateLabelOverrides?.[opt.value] || opt.label,
  }))
  return {
    type: 'theme-base-fields',
    panelCustomControl: true,
    classname: options.classname || 'baseControlClassName',
    needState: options.needState !== false,
    stateOptions,
    fieldConfigs: themeBaseFieldConfigs(options),
  }
}

export function themeBaseGroup(options: ThemeBaseGroupOptions = {}): SchemaObject {
  const group: SchemaObject = {
    type: 'collapse',
    title: options.title || '基本样式',
    collapsed: options.collapsed ?? false,
    expandIconPosition: 'right',
    headingClassName: APPEARANCE_HEADING_CLASS,
    bodyClassName: APPEARANCE_BODY_CLASS,
    body: [themeBaseFieldsSchema(options)],
  }
  group.__editorId = stablePanelGroupId(String(group.title), String(options.classname || (options as { region?: string }).region || ''))
  if (options.hiddenOn) group.hiddenOn = options.hiddenOn
  if (options.visibleOn) group.visibleOn = options.visibleOn
  return group
}

export function appearanceGroup(
  title: string,
  body: SchemaObject[],
  extra: Partial<SchemaObject> = {},
): SchemaObject {
  return {
    type: 'collapse',
    title,
    collapsed: extra.collapsed ?? false,
    expandIconPosition: 'right',
    ...extra,
    __editorId: typeof extra.__editorId === 'string' && extra.__editorId ? extra.__editorId : stablePanelGroupId(title, String(extra.bodyClassName || '')),
    headingClassName: APPEARANCE_HEADING_CLASS,
    bodyClassName: bodyClassWith(extra.bodyClassName),
    body,
  }
}

function bodyClassWith(extra?: unknown): string {
  const custom = typeof extra === 'string' ? extra.trim() : ''
  return custom ? `${APPEARANCE_BODY_CLASS} ${custom}` : APPEARANCE_BODY_CLASS
}

export function regionAppearanceGroup(
  options: ThemeBaseGroupOptions & { region?: string } = {},
): SchemaObject {
  const hiddenOn =
    options.hiddenOn || (options.region ? regionsHiddenOn(options.region) : undefined)
  return themeBaseGroup({ ...options, ...(hiddenOn ? { hiddenOn } : {}) })
}

export function customCssGroup(field: SchemaObject): SchemaObject {
  return appearanceGroup('自定义样式', [field], {
    bodyClassName: 'vamis-theme-full-css-body',
  })
}

export function singleCssGroup(
  selectors: Array<{ label: string; selector: string; isRoot?: boolean }>,
): SchemaObject {
  return appearanceGroup(
    '自定义样式',
    selectors.map((item) => {
      const key = item.isRoot ? 'root' : item.selector
      return cssCodeField(`wrapperCustomStyle[${key}]`, item.label, {
        selector: key,
        valueMode: 'wrapperCustomStyle',
        height: 130,
      })
    }),
    { bodyClassName: 'vamis-theme-single-css-body' },
  )
}

const SIZE_LABEL_KEYS: Record<string, string> = {
  '0rem': 'Editor.box.sizeNone',
  '0.125rem': 'Editor.box.sizeXs',
  '0.25rem': 'Editor.box.size2xs',
  '0.375rem': 'Editor.box.sizeSm',
  '0.5rem': 'Editor.box.sizeNormal',
  '0.625rem': 'Editor.box.sizeMd',
  '0.75rem': 'Editor.box.sizeLg',
  '0.875rem': 'Editor.box.sizeXl',
  '1rem': 'Editor.box.size2xl',
}

export function localizeThemeSizeOptions(translate: TranslateFn): Array<{ label: string; value: string }> {
  registerEditorLocales()
  return THEME_SIZE_OPTIONS.map((opt) => ({
    label: SIZE_LABEL_KEYS[opt.value] ? translate(SIZE_LABEL_KEYS[opt.value]) : opt.label,
    value: opt.value,
  }))
}

export function themeSizeOptionContracts(): Array<{ label: string; value: string; __editorLabelKey?: string }> {
  return THEME_SIZE_OPTIONS.map((opt) => ({
    label: opt.label,
    value: opt.value,
    ...(SIZE_LABEL_KEYS[opt.value] ? { __editorLabelKey: SIZE_LABEL_KEYS[opt.value] } : {}),
  }))
}

const DEFAULT_FIELD_LABEL_KEYS: Record<string, string> = {
  '文字': 'Editor.styleContract.cap.font',
  '背景': 'Editor.styleContract.cap.background',
  '边框': 'Editor.styleContract.cap.border',
  '边距': 'Editor.styleContract.cap.paddingAndMargin',
  '圆角': 'Editor.styleContract.cap.radius',
  '阴影': 'Editor.styleContract.cap.shadow',
  '样式': 'Editor.theme.customFieldLabel',
  '颜色': 'Editor.theme.colorLabel',
  '自定义样式': 'Editor.cssCode.label',
}

export function localizeThemeDefaultLabel(label: string, translate: TranslateFn): string {
  registerEditorLocales()
  const key = DEFAULT_FIELD_LABEL_KEYS[label]
  return key ? translate(key) : label
}
