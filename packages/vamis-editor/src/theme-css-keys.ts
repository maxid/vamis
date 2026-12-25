import { getByPath } from '@maxid-open/vamis-core'

export type ThemeStatus = 'default' | 'hover' | 'active' | 'focused' | 'disabled'

export interface ThemeStateOption {
  label: string
  value: ThemeStatus
}

export const THEME_STATUSES: readonly ThemeStatus[] = [
  'default',
  'hover',
  'active',
  'focused',
  'disabled',
]

export const DEFAULT_THEME_STATE_OPTIONS: ThemeStateOption[] = [
  { label: '常规', value: 'default' },
  { label: '悬浮', value: 'hover' },
  { label: '点击', value: 'active' },
  { label: '选中', value: 'focused' },
  { label: '禁用', value: 'disabled' },
]

const STATUS_SUFFIX_RE = /:(default|hover|active|focused|disabled)$/

export function isThemeStatus(value: unknown): value is ThemeStatus {
  return typeof value === 'string' && (THEME_STATUSES as readonly string[]).includes(value)
}

export function themeStateOptions(states?: unknown): ThemeStateOption[] {
  if (Array.isArray(states) && states.length > 0) {
    const custom: ThemeStateOption[] = []
    for (const item of states) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const rec = item as { label?: unknown; value?: unknown }
        if (isThemeStatus(rec.value) && typeof rec.label === 'string' && rec.label) {
          custom.push({ label: rec.label, value: rec.value })
        }
      } else if (isThemeStatus(item)) {
        const found = DEFAULT_THEME_STATE_OPTIONS.find((opt) => opt.value === item)
        if (found) custom.push(found)
      }
    }
    if (custom.length > 0) return custom
  }
  return DEFAULT_THEME_STATE_OPTIONS.map((item) => ({ ...item }))
}

export function stripThemeStateSuffix(prop: string): string {
  return prop.replace(STATUS_SUFFIX_RE, '')
}

export function themeStateKey(prop: string, status: ThemeStatus): string {
  return `${stripThemeStateSuffix(prop)}:${status}`
}

export interface ThemeFieldSplit {
  fieldName: string
  parentPath: string
  key: string
  prop: string
  status: ThemeStatus
}

export function splitThemeField(fieldName: string): ThemeFieldSplit {
  const lastDot = fieldName.lastIndexOf('.')
  const parentPath = lastDot >= 0 ? fieldName.slice(0, lastDot) : ''
  const key = lastDot >= 0 ? fieldName.slice(lastDot + 1) : fieldName
  const suffixMatch = key.match(STATUS_SUFFIX_RE)
  const status: ThemeStatus = suffixMatch && isThemeStatus(suffixMatch[1])
    ? suffixMatch[1]
    : 'default'
  return {
    fieldName,
    parentPath,
    key,
    prop: stripThemeStateSuffix(key),
    status,
  }
}

function plainRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

/** 读取带状态后缀字段；default 态兼容旧无后缀键回显。 */
export function readThemeFieldValue(data: unknown, fieldName: string): unknown {
  if (!fieldName) return undefined
  const { parentPath, key, prop, status } = splitThemeField(fieldName)
  if (!parentPath) return getByPath(data as Record<string, unknown>, fieldName)
  const parent = plainRecord(getByPath(data as Record<string, unknown>, parentPath))
  if (!parent) return undefined
  if (parent[key] !== undefined) return parent[key]
  if (status === 'default' && parent[prop] !== undefined) return parent[prop]
  return undefined
}

export interface ThemeFieldPatch {
  path: string
  value: unknown
}

/**
 * 通过「写回整个父对象」实现嵌套 undefined 真删键（不依赖 manager.updateField 对末段 undefined 的处理），
 * 并保留父对象其它键。default 态写入/清除时同时清掉同名无后缀旧键，避免 formatStyle 双键覆盖。
 */
export function buildThemeFieldPatch(
  data: unknown,
  fieldName: string,
  value: unknown,
): ThemeFieldPatch {
  const { parentPath, key, prop, status } = splitThemeField(fieldName)
  if (!parentPath) return { path: fieldName, value }
  const current = plainRecord(getByPath(data as Record<string, unknown>, parentPath))
  const next: Record<string, unknown> = current ? { ...current } : {}
  const remove = value === undefined || value === ''
  if (remove) {
    delete next[key]
    if (status === 'default' && prop !== key) delete next[prop]
  } else {
    next[key] = value
    if (status === 'default' && prop !== key && prop in next) delete next[prop]
  }
  return { path: parentPath, value: next }
}

const pendingParentPatches = new WeakMap<
  object,
  { path: string; dataRef: unknown; value: Record<string, unknown> }
>()

export function writeThemeFieldValue(
  host: { setValue: (name: string, value: unknown) => void } | undefined,
  data: unknown,
  fieldName: string,
  value: unknown,
): void {
  if (!host || !fieldName) return
  const { parentPath, key, prop, status } = splitThemeField(fieldName)
  if (!parentPath) {
    host.setValue(fieldName, value)
    return
  }
  const cached = pendingParentPatches.get(host)
  const current =
    cached && cached.path === parentPath && cached.dataRef === data
      ? cached.value
      : plainRecord(getByPath(data as Record<string, unknown>, parentPath))
  const next: Record<string, unknown> = current ? { ...current } : {}
  const remove = value === undefined || value === ''
  if (remove) {
    delete next[key]
    if (status === 'default' && prop !== key) delete next[prop]
  } else {
    next[key] = value
    if (status === 'default' && prop !== key && prop in next) delete next[prop]
  }
  pendingParentPatches.set(host, { path: parentPath, dataRef: data, value: next })
  host.setValue(parentPath, next)
}

/** 纯函数归一：把 ctrl 对象里的无后缀样式键迁到 `<prop>:default`（已有显式 :default 优先）。 */
export function normalizeThemeControlObject(
  ctrl: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  const source = plainRecord(ctrl) || {}
  const next: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(source)) {
    if (!key.startsWith('--') && !STATUS_SUFFIX_RE.test(key) && key !== '$$id') {
      const target = `${key}:default`
      if (next[target] === undefined && source[target] === undefined) next[target] = value
      continue
    }
    next[key] = value
  }
  return next
}
