import type { SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'

export const IDENT_RE = /^[a-zA-Z][a-zA-Z0-9_]*$/

export function fail(path: string): never {
  throw new ProCompileError('INVALID_FIELDS', path)
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

export function requireObject(value: unknown, path: string): Record<string, unknown> {
  if (!isPlainObject(value)) fail(path)
  return value
}

export function optionalString(value: unknown, path: string): string | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'string') fail(path)
  return value
}

export function nonEmptyText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

/** 校验普通接口/跳转地址：站内单斜杠路径或 http(s) 绝对地址，拒绝脚本协议、协议相对与内嵌凭据。 */
export function assertSafeUrl(raw: unknown, path: string): string {
  if (typeof raw !== 'string' || raw.length === 0 || raw !== raw.trim()) fail(path)
  if (/[\x00-\x20\x7f]/.test(raw)) fail(path)
  for (const ch of ['\\', "'", '"', '`', '<', '>']) {
    if (raw.includes(ch)) fail(path)
  }
  const stripped = raw
    .replace(/\$\{[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z][a-zA-Z0-9_]*)*\}/g, 'tpl')
    .replace(/\{[a-zA-Z][a-zA-Z0-9_]*\}/g, 'p')
  if (stripped.includes('${') || stripped.includes('{') || stripped.includes('}')) fail(path)

  if (stripped.startsWith('/')) {
    if (stripped.startsWith('//') || stripped.includes('://')) fail(path)
    return raw
  }
  if (/^https?:\/\//i.test(stripped)) {
    let parsed: URL
    try {
      parsed = new URL(stripped)
    } catch {
      fail(path)
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') fail(path)
    if (!parsed.hostname || parsed.username || parsed.password) fail(path)
    return raw
  }
  fail(path)
}

export function assertPlainJson(value: unknown, path: string, seen = new WeakSet<object>()): void {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) fail(path)
    return
  }
  if (typeof value !== 'object') fail(path)
  if (seen.has(value)) fail(path)
  seen.add(value)
  if (Array.isArray(value)) {
    for (const item of value) assertPlainJson(item, path, seen)
  } else {
    if (!isPlainObject(value)) fail(path)
    for (const item of Object.values(value)) assertPlainJson(item, path, seen)
  }
  seen.delete(value)
}

export function clonePlainJson<T>(value: T, path: string): T {
  assertPlainJson(value, path)
  return JSON.parse(JSON.stringify(value)) as T
}

export function clonePanelSchema(value: unknown, path: string): SchemaObject {
  if (!isPlainObject(value) || typeof value.type !== 'string' || value.type.trim() === '') fail(path)
  return clonePlainJson(value as SchemaObject, path)
}

export function singleQuoted(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
}
