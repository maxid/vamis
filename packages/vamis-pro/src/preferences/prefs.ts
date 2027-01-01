import type { SchemaObject, ThemeChrome } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'
import type { AdminAppearance, AdminStyleConfig } from '../layouts/admin'

export type ProPreferences = AdminAppearance &
  Pick<
    AdminStyleConfig,
    | 'layout' | 'brandPlacement' | 'breadcrumbPlacement' | 'asideDark' | 'sidebarFolded'
    | 'sidebarWidth' | 'headerHeight'
    | 'contentWidth' | 'contentMaxWidth' | 'showHeader' | 'showMenu' | 'menuHeader' | 'fixedHeader'
  > & {
    locale?: string
    progressBar?: boolean
    motion?: boolean
    menuStyle?: 'solid' | 'indicator'
  } & Record<string, unknown>

export interface ProPreferenceExtensionField {
  name: string
  label: string
  type: string
  options?: Array<{ label: string; value: unknown }>
  min?: number
  max?: number
  step?: number
  required?: boolean
  placeholder?: string
  validations?: Record<string, unknown>
}

export interface ProPreferencesFormOptions {
  name?: string
  defaults?: ProPreferences
  extensionFields?: ProPreferenceExtensionField[]
  withC9?: boolean
  /** 是否包含壳布局/区域显隐/辅助模式扩展项（S1/S2 字段），默认 true。 */
  withShellExtras?: boolean
  persistKeys?: readonly string[]
}

export const DEFAULT_PRO_PERSIST_KEYS: readonly string[] = Object.freeze([
  'theme',
  'dark',
  'density',
  'chromeRadius',
  'brandColor',
  'layout',
  'brandPlacement',
  'breadcrumbPlacement',
  'asideDark',
  'sidebarFolded',
])

const SENSITIVE_KEY_RE = /token|password|secret/i
const FORBIDDEN_VALUE = Symbol('pro-preference-forbidden-value')

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function toPlainJson(value: unknown, stripSensitive: boolean): unknown {
  if (value === undefined || typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') {
    return FORBIDDEN_VALUE
  }
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (Array.isArray(value)) {
    return value.map((item) => {
      const next = toPlainJson(item, stripSensitive)
      return next === FORBIDDEN_VALUE ? null : next
    })
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {}
    for (const [key, child] of Object.entries(value)) {
      if (stripSensitive && SENSITIVE_KEY_RE.test(key)) continue
      const next = toPlainJson(child, stripSensitive)
      if (next !== FORBIDDEN_VALUE) out[key] = next
    }
    return out
  }
  return FORBIDDEN_VALUE
}

export function mergeProPreferences(
  ...sources: Array<Partial<ProPreferences> | undefined>
): ProPreferences {
  const out: Record<string, unknown> = {}
  for (const source of sources) {
    if (!isPlainObject(source)) continue
    for (const [key, raw] of Object.entries(source)) {
      if (raw === undefined) continue
      const next = toPlainJson(raw, false)
      if (next !== FORBIDDEN_VALUE) out[key] = next
    }
  }
  return out as ProPreferences
}

export function pickPersistablePreferences(
  prefs: Partial<ProPreferences> & Record<string, unknown>,
  persistKeys?: readonly string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (!prefs || typeof prefs !== 'object') return out
  for (const key of persistKeys ?? DEFAULT_PRO_PERSIST_KEYS) {
    if (typeof key !== 'string' || !key || SENSITIVE_KEY_RE.test(key)) continue
    const raw = prefs[key]
    if (raw === undefined || typeof raw === 'function' || typeof raw === 'symbol') continue
    const next = toPlainJson(raw, true)
    if (next !== FORBIDDEN_VALUE) out[key] = next
  }
  return out
}

const THEME_TO_PACK: Record<NonNullable<AdminAppearance['theme']>, ThemeChrome['pack']> = {
  cxd: 'cxd',
  antd: 'antd',
  ang: 'ang',
  green: 'green',
  amber: 'amber',
  gold: 'gold',
}

export function toThemeChrome(prefs: ProPreferences): ThemeChrome {
  const theme = prefs?.theme
  if (
    theme !== undefined &&
    (typeof theme !== 'string' || !Object.prototype.hasOwnProperty.call(THEME_TO_PACK, theme))
  ) {
    throw new ProCompileError('INVALID_PREFERENCE', 'theme', `不支持的偏好主题: ${String(theme)}`)
  }
  const pack = theme === undefined
    ? 'cxd'
    : THEME_TO_PACK[theme as NonNullable<AdminAppearance['theme']>]
  return {
    dark: prefs?.dark === true,
    density: prefs?.density === 'comfortable' ? 'comfortable' : 'compact',
    pack,
  }
}

function baseField(name: string, type: string, labelKey: string, extra: SchemaObject = {}): SchemaObject {
  return { type, name, label: labelKey, ...extra }
}

export function createProPreferencesForm(options: ProPreferencesFormOptions = {}): SchemaObject {
  const body: SchemaObject[] = [
    baseField('theme', 'select', 'Pro.preferences.theme', {
      options: [
        { label: 'cxd', value: 'cxd' },
        { label: 'Ant Design', value: 'antd' },
        { label: 'Angular', value: 'ang' },
        { label: 'Green', value: 'green' },
        { label: 'Amber', value: 'amber' },
        { label: 'Gold', value: 'gold' },
      ],
    }),
    baseField('dark', 'switch', 'Pro.preferences.dark'),
    baseField('density', 'select', 'Pro.preferences.density', {
      options: [
        { label: 'Pro.preferences.densityCompact', value: 'compact' },
        { label: 'Pro.preferences.densityComfortable', value: 'comfortable' },
      ],
    }),
    baseField('chromeRadius', 'select', 'Pro.preferences.chromeRadius', {
      options: [
        { label: 'Pro.preferences.radiusDefault', value: 'default' },
        { label: 'Pro.preferences.radiusRound', value: 'round' },
      ],
    }),
    baseField('brandColor', 'input-color', 'Pro.preferences.brandColor'),
  ]

  if (options.withC9 !== false) {
    body.push(
      baseField('progressBar', 'switch', 'Pro.preferences.progressBar'),
      baseField('motion', 'switch', 'Pro.preferences.motion'),
      baseField('menuStyle', 'select', 'Pro.preferences.menuStyle', {
        options: [
          { label: 'Pro.preferences.menuStyleSolid', value: 'solid' },
          { label: 'Pro.preferences.menuStyleIndicator', value: 'indicator' },
        ],
      }),
    )
  }

  if (options.withShellExtras !== false) {
    body.push(
      baseField('contentWidth', 'select', 'Pro.preferences.contentWidth', {
        options: [
          { label: 'Pro.preferences.contentWidthFluid', value: 'fluid' },
          { label: 'Pro.preferences.contentWidthFixed', value: 'fixed' },
        ],
      }),
      baseField('contentMaxWidth', 'input-number', 'Pro.preferences.contentMaxWidth', {
        min: 960,
        max: 1920,
        step: 20,
        validations: { minimum: 960, maximum: 1920 },
      }),
      baseField('showHeader', 'switch', 'Pro.preferences.showHeader'),
      baseField('showMenu', 'switch', 'Pro.preferences.showMenu'),
      baseField('menuHeader', 'switch', 'Pro.preferences.menuHeader'),
      baseField('fixedHeader', 'switch', 'Pro.preferences.fixedHeader'),
      baseField('colorWeak', 'switch', 'Pro.preferences.colorWeak'),
      baseField('grayMode', 'switch', 'Pro.preferences.grayMode'),
    )
  }

  for (const field of options.extensionFields || []) {
    if (!field || typeof field.name !== 'string' || !field.name) continue
    const type = typeof field.type === 'string' && field.type ? field.type : 'input-text'
    const node = baseField(field.name, type, field.label)
    if (field.options !== undefined) {
      node.options = toPlainJson(field.options, false) as SchemaObject['options']
    }
    if (field.min !== undefined) node.min = field.min
    if (field.max !== undefined) node.max = field.max
    if (field.step !== undefined) node.step = field.step
    if (field.required !== undefined) node.required = field.required
    if (field.placeholder !== undefined) node.placeholder = field.placeholder
    const customValidations = field.validations !== undefined
      ? (toPlainJson(field.validations, false) as Record<string, unknown>)
      : undefined
    if (type === 'input-number') {
      const validations: Record<string, unknown> = {
        ...(field.min !== undefined ? { minimum: field.min } : {}),
        ...(field.max !== undefined ? { maximum: field.max } : {}),
        ...(customValidations || {}),
      }
      if (Object.keys(validations).length) node.validations = validations
    } else if (customValidations !== undefined) {
      node.validations = customValidations
    }
    body.push(node)
  }

  return {
    type: 'form',
    name: options.name || 'proPreferencesForm',
    mode: 'normal',
    wrapWithPanel: false,
    actions: [],
    body,
    data: mergeProPreferences(options.defaults),
  }
}

/** 外观 URL 分享/解析允许的白名单参数键（不含会话、权限、业务数据或任何敏感键）。 */
export const PRO_STYLE_URL_PARAM_KEYS = [
  'theme', 'dark', 'density', 'chromeRadius', 'brandColor', 'colorWeak', 'grayMode',
  'layout', 'brandPlacement', 'breadcrumbPlacement', 'asideDark', 'sidebarFolded', 'sidebarWidth', 'headerHeight',
  'contentWidth', 'contentMaxWidth', 'showHeader', 'showMenu', 'menuHeader', 'fixedHeader',
] as const

export type ProStyleUrlParamKey = (typeof PRO_STYLE_URL_PARAM_KEYS)[number]

const URL_BOOL_KEYS = new Set<ProStyleUrlParamKey>([
  'dark', 'colorWeak', 'grayMode', 'asideDark', 'sidebarFolded', 'showHeader', 'showMenu', 'menuHeader', 'fixedHeader',
])
const URL_ENUMS: Partial<Record<ProStyleUrlParamKey, readonly string[]>> = {
  theme: ['cxd', 'antd', 'ang', 'green', 'amber', 'gold'],
  density: ['compact', 'comfortable'],
  chromeRadius: ['default', 'round'],
  layout: ['side', 'top', 'mix'],
  brandPlacement: ['header', 'aside'],
  breadcrumbPlacement: ['main', 'header'],
  contentWidth: ['fluid', 'fixed'],
}
const URL_INT_RANGES: Partial<Record<ProStyleUrlParamKey, readonly [number, number]>> = {
  sidebarWidth: [160, 480],
  headerHeight: [48, 96],
  contentMaxWidth: [960, 1920],
}

function normalizeUrlBrandColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`
  return /^#[\da-f]{6}$/i.test(withHash) ? withHash.toLowerCase() : undefined
}

/**
 * 从 URL query（`?layout=mix&theme=antd` 字符串、完整 URL 或键值对象）解析外观白名单参数。
 * 非法值与非白名单键一律静默忽略（不抛错），可安全用于公开分享链接。
 */
export function parseProStyleUrlParams(input: string | Record<string, unknown> | null | undefined): Partial<ProPreferences> {
  const rawPairs = new Map<string, unknown>()
  if (typeof input === 'string') {
    let q = input.trim()
    const qIdx = q.indexOf('?')
    if (qIdx >= 0) q = q.slice(qIdx + 1)
    const hashIdx = q.indexOf('#')
    // 注意 %23 编码的颜色不会变成 #，裸 # 在此才视为 fragment
    if (hashIdx >= 0) q = q.slice(0, hashIdx)
    try {
      for (const [k, v] of new URLSearchParams(q).entries()) {
        if (!rawPairs.has(k)) rawPairs.set(k, v)
      }
    } catch {
      return {}
    }
  } else if (input && typeof input === 'object' && !Array.isArray(input)) {
    for (const k of Object.keys(input)) rawPairs.set(k, input[k])
  }

  const out: Record<string, unknown> = {}
  for (const key of PRO_STYLE_URL_PARAM_KEYS) {
    if (!rawPairs.has(key)) continue
    const raw = rawPairs.get(key)
    if (URL_BOOL_KEYS.has(key)) {
      if (typeof raw === 'boolean') out[key] = raw
      else if (raw === 'true' || raw === '1') out[key] = true
      else if (raw === 'false' || raw === '0') out[key] = false
      continue
    }
    const enumValues = URL_ENUMS[key]
    if (enumValues) {
      if (typeof raw === 'string' && enumValues.includes(raw)) out[key] = raw
      continue
    }
    if (key === 'brandColor') {
      const color = normalizeUrlBrandColor(raw)
      if (color) out[key] = color
      continue
    }
    const range = URL_INT_RANGES[key]
    if (range) {
      const n = typeof raw === 'number' ? raw : (typeof raw === 'string' && /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : NaN)
      if (Number.isInteger(n) && n >= range[0] && n <= range[1]) out[key] = n
    }
  }
  return out as Partial<ProPreferences>
}

/** 把外观对象序列化为 URL query 字符串（只输出通过白名单校验的参数，非法项省略，空结果返回 ''）。 */
export function serializeProStyleUrlParams(prefs: Partial<ProPreferences> & Record<string, unknown>): string {
  const record: Record<string, unknown> = {}
  for (const key of PRO_STYLE_URL_PARAM_KEYS) {
    const value = prefs[key]
    if (typeof value === 'boolean') record[key] = value ? 'true' : 'false'
    else if (typeof value === 'number') record[key] = String(value)
    else if (typeof value === 'string') record[key] = value
  }
  const clean = parseProStyleUrlParams(record)
  const params = new URLSearchParams()
  for (const key of PRO_STYLE_URL_PARAM_KEYS) {
    const value = clean[key]
    if (value !== undefined) params.set(key, String(value))
  }
  return params.toString()
}
