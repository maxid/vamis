/** QuickEdit HOC helpers. 对齐 Amis `packages/amis/src/renderers/QuickEdit.tsx`。 */

import type { PlainObject, SchemaApi, SchemaObject } from '../types'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

export type QuickEditMode = 'inline' | 'dialog' | 'popOver' | 'append'

export interface QuickEditConfig extends PlainObject {
  saveImmediately?: boolean | { api?: SchemaApi }
  resetOnFailed?: boolean
  reload?: string
  mode?: QuickEditMode
  type?: string
  body?: unknown
  name?: string
  focusable?: boolean
  popOverClassName?: string
  isFormMode?: boolean
  icon?: string
}

/** Amis QuickEdit Overlay `placement`。 */
export const QUICK_EDIT_OVERLAY_PLACEMENT =
  'left-top right-top left-bottom right-bottom left-top-right-top left-bottom-right-bottom left-top'

const FORM_TYPE_ALIAS: Record<string, string> = {
  number: 'input-number',
  text: 'input-text',
  date: 'input-date',
  datetime: 'input-datetime',
  time: 'input-time',
  month: 'input-month',
  year: 'input-year',
  quarter: 'input-quarter',
}

const SKIP_BODY_WRAP = new Set(['combo', 'group', 'panel', 'fieldSet', 'fieldset'])
const HOC_KEYS = new Set([
  'saveImmediately',
  'resetOnFailed',
  'reload',
  'isFormMode',
  'isQuickEditFormMode',
  'icon',
  'popOverClassName',
  'formClassName',
  'body',
  'mode',
  'focusable',
  'className',
])

let currentOpened: (() => void) | null = null

export function quickEditExclusiveOpen(close: () => void) {
  if (currentOpened && currentOpened !== close) currentOpened()
  currentOpened = close
}

export function quickEditExclusiveClear(close: () => void) {
  if (currentOpened === close) currentOpened = null
}

export function quickEditRaw(schema: unknown): unknown {
  return asRecord(schema).quickEdit
}

export function quickEditEnabled(schema: unknown): boolean {
  const rec = asRecord(schema)
  if (rec.quickEditEnabled === false) return false
  const raw = rec.quickEdit
  if (raw === true) return true
  return raw != null && typeof raw === 'object' && !Array.isArray(raw)
}

export function quickEditConfig(schema: unknown): QuickEditConfig | null {
  const raw = quickEditRaw(schema)
  if (raw === true) return {}
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as QuickEditConfig
  return null
}

export function quickEditMode(schema: unknown): QuickEditMode {
  const conf = quickEditConfig(schema)
  if (!conf) return 'popOver'
  if (conf.isFormMode) return 'inline'
  const mode = String(conf.mode || '')
  if (mode === 'inline' || mode === 'dialog' || mode === 'append') return mode
  return 'popOver'
}

export function quickEditIsInline(schema: unknown): boolean {
  const mode = quickEditMode(schema)
  return mode === 'inline'
}

export function quickEditFormItemType(type?: string): string {
  const key = String(type || 'input-text').toLowerCase()
  return FORM_TYPE_ALIAS[key] || key
}

function asSchemaItems(body: unknown): SchemaObject[] {
  if (Array.isArray(body)) return body.filter(item => item && typeof item === 'object') as SchemaObject[]
  if (body && typeof body === 'object') return [body as SchemaObject]
  return []
}

export function quickEditBodyItems(schema: unknown, name: string): SchemaObject[] {
  const conf = quickEditConfig(schema)
  if (!conf) {
    return [{ type: 'input-text', name, label: false } as SchemaObject]
  }
  if (conf.body && !SKIP_BODY_WRAP.has(String(conf.type || ''))) {
    return asSchemaItems(conf.body)
  }
  const rest: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(conf)) {
    if (!HOC_KEYS.has(key)) rest[key] = value
  }
  const fieldName = typeof conf.name === 'string' && conf.name ? conf.name : name
  return [
    {
      ...rest,
      type: quickEditFormItemType(conf.type),
      name: fieldName,
      label: false,
      mode: undefined,
    } as SchemaObject,
  ]
}

export function quickEditFieldNames(items: SchemaObject[], fallback: string): string[] {
  const names = items.map(item => (item.name != null ? String(item.name) : '')).filter(Boolean)
  return names.length ? names : fallback ? [fallback] : []
}

export function quickEditPickValues(data: PlainObject, names: string[]): PlainObject {
  const out: PlainObject = {}
  for (const name of names) {
    if (name in data) out[name] = data[name]
  }
  return out
}

export function getQuickEditApi(
  saveImmediately?: boolean | { api?: unknown },
  quickSaveItemApi?: SchemaApi,
): SchemaApi | undefined {
  if (saveImmediately === true) return quickSaveItemApi
  if (saveImmediately && typeof saveImmediately === 'object' && saveImmediately.api != null) {
    return saveImmediately.api as SchemaApi
  }
  return undefined
}
