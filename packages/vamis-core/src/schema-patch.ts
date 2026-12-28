import type { PlainObject, SchemaObject } from './types'

export type SchemaPatchOperation =
  | { op: 'add'; path: string; value: unknown }
  | { op: 'replace'; path: string; value: unknown }
  | { op: 'remove'; path: string }
  | { op: 'move'; from: string; path: string }
  | { op: 'copy'; from: string; path: string }

export interface ApplySchemaPatchOptions {
  operations: readonly SchemaPatchOperation[]
  baseRevision?: string
  currentRevision?: string
}

export type ApplySchemaPatchResult =
  | { ok: true; schema: SchemaObject; operations: SchemaPatchOperation[] }
  | { ok: false; schema: SchemaObject; code: string; jsonPointer: string; message: string; conflict?: boolean }

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

class PatchError extends Error {
  constructor(
    public readonly code: string,
    public readonly jsonPointer: string,
    message: string,
  ) {
    super(message)
  }
}

function cloneJson<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value)
  return JSON.parse(JSON.stringify(value)) as T
}

function isPlainRecord(value: unknown): value is PlainObject {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function isIndexToken(token: string): boolean {
  return /^(0|[1-9]\d*)$/.test(token)
}

function parsePointer(path: unknown): string[] {
  if (typeof path !== 'string') throw new PatchError('PATCH_INVALID_POINTER', '', 'JSON Pointer must be a string')
  if (path === '') return []
  if (!path.startsWith('/')) throw new PatchError('PATCH_INVALID_POINTER', path, `Invalid JSON Pointer: ${path}`)
  const rawTokens = path.slice(1).split('/')
  return rawTokens.map((raw) => {
    if (/~(?![01])/.test(raw)) throw new PatchError('PATCH_INVALID_POINTER', path, `Invalid escape in JSON Pointer: ${path}`)
    return raw.replace(/~1/g, '/').replace(/~0/g, '~')
  })
}

function checkForbidden(token: string, pointer: string): void {
  if (FORBIDDEN_KEYS.has(token)) {
    throw new PatchError('PATCH_FORBIDDEN_KEY', pointer, `Forbidden object key in patch path: ${token}`)
  }
}

interface ParentRef {
  parent: unknown
  key: string
  pointer: string
}

function getParentRef(root: unknown, tokens: string[], pointer: string): ParentRef {
  if (!tokens.length) throw new PatchError('PATCH_INVALID_ROOT', pointer, 'Operation does not accept root pointer')
  let cur: unknown = root
  for (let i = 0; i < tokens.length - 1; i++) {
    const token = tokens[i]
    if (Array.isArray(cur)) {
      if (!isIndexToken(token) || Number(token) >= cur.length) {
        throw new PatchError('PATCH_PATH_NOT_FOUND', pointer, `Path not found at segment ${token}`)
      }
      cur = cur[Number(token)]
    } else if (isPlainRecord(cur)) {
      checkForbidden(token, pointer)
      if (!Object.prototype.hasOwnProperty.call(cur, token)) {
        throw new PatchError('PATCH_PATH_NOT_FOUND', pointer, `Path not found at key ${token}`)
      }
      cur = cur[token]
    } else {
      throw new PatchError('PATCH_PATH_NOT_FOUND', pointer, `Cannot traverse non-container at ${token}`)
    }
  }
  const key = tokens[tokens.length - 1]
  if (Array.isArray(cur) && key !== '-' && !isIndexToken(key)) {
    throw new PatchError('PATCH_INVALID_POINTER', pointer, `Invalid array index token: ${key}`)
  }
  if (!Array.isArray(cur) && isPlainRecord(cur)) checkForbidden(key, pointer)
  return { parent: cur, key, pointer }
}

function readAt(doc: unknown, tokens: string[], pointer: string): unknown {
  let cur: unknown = doc
  for (const token of tokens) {
    if (Array.isArray(cur)) {
      if (!isIndexToken(token) || Number(token) >= cur.length) {
        throw new PatchError('PATCH_PATH_NOT_FOUND', pointer, `Array index out of range: ${token}`)
      }
      cur = cur[Number(token)]
    } else if (isPlainRecord(cur)) {
      checkForbidden(token, pointer)
      if (!Object.prototype.hasOwnProperty.call(cur, token)) {
        throw new PatchError('PATCH_PATH_NOT_FOUND', pointer, `Key not found: ${token}`)
      }
      cur = cur[token]
    } else {
      throw new PatchError('PATCH_PATH_NOT_FOUND', pointer, `Cannot read through non-container at ${token}`)
    }
  }
  return cur
}

function removeAt(doc: unknown, tokens: string[], pointer: string): unknown {
  const { parent, key } = getParentRef(doc, tokens, pointer)
  if (Array.isArray(parent)) {
    if (key === '-' || !isIndexToken(key) || Number(key) >= parent.length) {
      throw new PatchError('PATCH_PATH_NOT_FOUND', pointer, `Array index not found: ${key}`)
    }
    return parent.splice(Number(key), 1)[0]
  }
  if (isPlainRecord(parent)) {
    if (!Object.prototype.hasOwnProperty.call(parent, key)) {
      throw new PatchError('PATCH_PATH_NOT_FOUND', pointer, `Key not found: ${key}`)
    }
    const old = parent[key]
    delete parent[key]
    return old
  }
  throw new PatchError('PATCH_PATH_NOT_FOUND', pointer, 'Target container is not an object or array')
}

function addAt(doc: unknown, tokens: string[], pointer: string, value: unknown, replaceExisting: boolean): unknown {
  if (!tokens.length) {
    if (!isPlainRecord(value)) {
      throw new PatchError('PATCH_INVALID_ROOT', pointer, 'Root schema replacement must be a plain object')
    }
    return cloneJson(value)
  }
  const { parent, key } = getParentRef(doc, tokens, pointer)
  const cloned = cloneJson(value)
  if (Array.isArray(parent)) {
    if (key === '-' && !replaceExisting) {
      parent.push(cloned)
      return doc
    }
    if (!isIndexToken(key)) throw new PatchError('PATCH_INVALID_POINTER', pointer, `Invalid array index: ${key}`)
    const idx = Number(key)
    if (replaceExisting) {
      if (idx >= parent.length) throw new PatchError('PATCH_PATH_NOT_FOUND', pointer, `Array index out of range: ${idx}`)
      parent[idx] = cloned
    } else {
      if (idx > parent.length) throw new PatchError('PATCH_PATH_NOT_FOUND', pointer, `Array insert index out of range: ${idx}`)
      parent.splice(idx, 0, cloned)
    }
    return doc
  }
  if (isPlainRecord(parent)) {
    if (replaceExisting && !Object.prototype.hasOwnProperty.call(parent, key)) {
      throw new PatchError('PATCH_PATH_NOT_FOUND', pointer, `Key not found for replace: ${key}`)
    }
    parent[key] = cloned
    return doc
  }
  throw new PatchError('PATCH_PATH_NOT_FOUND', pointer, 'Target container is not an object or array')
}

function applyOne(doc: unknown, op: SchemaPatchOperation): unknown {
  if (!op || typeof op !== 'object' || typeof op.op !== 'string') {
    throw new PatchError('PATCH_INVALID_OP', '', 'Invalid patch operation entry')
  }
  const pointer = typeof op.path === 'string' ? op.path : ''
  switch (op.op) {
    case 'add':
      return addAt(doc, parsePointer(op.path), pointer, op.value, false)
    case 'replace':
      return addAt(doc, parsePointer(op.path), pointer, op.value, true)
    case 'remove':
      removeAt(doc, parsePointer(op.path), pointer)
      return doc
    case 'move': {
      const fromTokens = parsePointer(op.from)
      const toTokens = parsePointer(op.path)
      if (!fromTokens.length) throw new PatchError('PATCH_INVALID_ROOT', op.from, 'Cannot move root document')
      if (fromTokens.length === toTokens.length && fromTokens.every((t, i) => t === toTokens[i])) return doc
      if (fromTokens.length < toTokens.length && fromTokens.every((t, i) => t === toTokens[i])) {
        throw new PatchError('PATCH_MOVE_INTO_SELF', pointer, 'Cannot move a value into its own descendant')
      }
      const moved = removeAt(doc, fromTokens, op.from)
      return addAt(doc, toTokens, pointer, moved, false)
    }
    case 'copy': {
      const fromTokens = parsePointer(op.from)
      const toTokens = parsePointer(op.path)
      if (!fromTokens.length) throw new PatchError('PATCH_INVALID_ROOT', op.from, 'Cannot copy root document into itself')
      const source = readAt(doc, fromTokens, op.from)
      return addAt(doc, toTokens, pointer, cloneJson(source), false)
    }
    default:
      throw new PatchError('PATCH_INVALID_OP', pointer, 'Unsupported patch operation type')
  }
}

/**
 * 原子应用 RFC 6902 JSON 补丁（add / replace / remove / move / copy）：
 * - 整批在深拷贝副本上执行，任一操作失败整批放弃并返回原 `schema` 引用，输入与插入值均不被修改；
 * - 拒绝 `__proto__` / `constructor` / `prototype` 路径段防原型污染；
 * - `baseRevision` 与 `currentRevision` 同时给出且不一致时返回 `REVISION_CONFLICT`（`conflict: true`）。
 */
export function applySchemaPatch(
  schema: SchemaObject,
  options: ApplySchemaPatchOptions,
): ApplySchemaPatchResult {
  if (
    options?.baseRevision !== undefined &&
    options?.currentRevision !== undefined &&
    options.baseRevision !== options.currentRevision
  ) {
    return {
      ok: false,
      schema,
      code: 'REVISION_CONFLICT',
      jsonPointer: '',
      message: `Patch baseRevision (${options.baseRevision}) does not match currentRevision (${options.currentRevision})`,
      conflict: true,
    }
  }
  let working: unknown = cloneJson(schema)
  const ops = Array.isArray(options?.operations) ? options.operations : []
  try {
    for (const op of ops) working = applyOne(working, op)
  } catch (error) {
    if (error instanceof PatchError) {
      return { ok: false, schema, code: error.code, jsonPointer: error.jsonPointer, message: error.message }
    }
    return { ok: false, schema, code: 'PATCH_FAILED', jsonPointer: '', message: error instanceof Error ? error.message : String(error) }
  }
  if (!isPlainRecord(working)) {
    return { ok: false, schema, code: 'PATCH_INVALID_ROOT', jsonPointer: '', message: 'Patch result root must be a plain object' }
  }
  return { ok: true, schema: working as SchemaObject, operations: ops.map((op) => cloneJson(op)) }
}
