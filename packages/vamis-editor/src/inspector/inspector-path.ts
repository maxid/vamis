import { cloneSchema, type SchemaObject } from '@maxid-open/vamis-core'
import type { SchemaPatchOperation } from '@maxid-open/vamis-core'

const FORBIDDEN_TOKENS = new Set(['__proto__', 'constructor', 'prototype'])

function escapePointerToken(token: string): string {
  return token.replace(/~/g, '~0').replace(/\//g, '~1')
}

export function parseTargetPath(path?: string): string[] | null {
  if (path === undefined || path === '') return []
  if (typeof path !== 'string') return null
  let tokens: string[]
  if (path.startsWith('/')) {
    const raw = path.slice(1).split('/')
    for (const part of raw) {
      if (/~(?![01])/.test(part)) return null
    }
    tokens = raw.map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'))
  } else {
    tokens = path
      .replace(/\[(\d+)\]/g, '.$1')
      .split('.')
      .filter((part) => part.length > 0)
  }
  return tokens.some((t) => FORBIDDEN_TOKENS.has(t)) ? null : tokens
}

function readTokens(doc: unknown, tokens: string[]): unknown {
  let cur: unknown = doc
  for (const token of tokens) {
    if (Array.isArray(cur)) {
      if (!/^(0|[1-9]\d*)$/.test(token) || Number(token) >= cur.length) return undefined
      cur = cur[Number(token)]
    } else if (cur && typeof cur === 'object' && !Array.isArray(cur)) {
      if (!Object.prototype.hasOwnProperty.call(cur, token)) return undefined
      cur = (cur as Record<string, unknown>)[token]
    } else {
      return undefined
    }
  }
  return cur
}

function isPlainObject(value: unknown): value is SchemaObject {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function getNodeAtTargetPath(doc: SchemaObject, path?: string): SchemaObject | undefined {
  const tokens = parseTargetPath(path)
  if (tokens === null) return undefined
  const found = readTokens(doc, tokens)
  return isPlainObject(found) ? found : undefined
}

export function replaceNodeFieldAtPath(
  doc: SchemaObject,
  path: string | undefined,
  field: string,
  value: unknown,
): { schema: SchemaObject; operations: SchemaPatchOperation[] } | null {
  const tokens = parseTargetPath(path)
  if (tokens === null || !field || FORBIDDEN_TOKENS.has(field)) return null
  const next = cloneSchema(doc)
  const target = readTokens(next, tokens)
  if (!isPlainObject(target)) return null

  const basePointer = tokens.length ? `/${tokens.map(escapePointerToken).join('/')}` : ''
  const fieldPointer = `${basePointer}/${escapePointerToken(field)}`
  const operations: SchemaPatchOperation[] = []

  if (value === undefined) {
    if (Object.prototype.hasOwnProperty.call(target, field)) {
      delete target[field]
      operations.push({ op: 'remove', path: fieldPointer })
    }
  } else {
    const existed = Object.prototype.hasOwnProperty.call(target, field)
    const cleanValue = JSON.parse(JSON.stringify(value))
    target[field] = cleanValue
    operations.push({ op: existed ? 'replace' : 'add', path: fieldPointer, value: cleanValue })
  }
  return { schema: next, operations }
}
