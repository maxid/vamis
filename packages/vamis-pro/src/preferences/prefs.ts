import type { SchemaObject, ThemeChrome } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'
import type { AdminAppearance, AdminStyleConfig } from '../layouts/admin'

export type ProPreferences = AdminAppearance &
  Pick<
    AdminStyleConfig,
    'layout' | 'brandPlacement' | 'breadcrumbPlacement' | 'asideDark' | 'sidebarFolded'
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
