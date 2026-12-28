export interface JsonSchemaSubsetOptions {
  /** 为 true 时 required 缺失报在子字段指针（如 /params/title），默认报在容器指针（与 E2 propsSchema 口径一致）。 */
  requiredAtChild?: boolean
}

export function isPlainJsonObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function escapeJsonPointerToken(token: string | number): string {
  return String(token).replace(/~/g, '~0').replace(/\//g, '~1')
}

export function joinJsonPointer(base: string, token: string | number): string {
  return `${base}/${escapeJsonPointerToken(token)}`
}

const FORBIDDEN_POINTER_TOKENS = new Set(['__proto__', 'constructor', 'prototype'])

/** 严格解析 RFC 6901 JSON Pointer；非法指针或原型污染段返回 null。 */
export function parseJsonPointer(pointer: unknown): string[] | null {
  if (typeof pointer !== 'string') return null
  if (pointer === '') return []
  if (!pointer.startsWith('/')) return null
  const raw = pointer.slice(1).split('/')
  const tokens: string[] = []
  for (const part of raw) {
    if (/~(?![01])/.test(part)) return null
    const token = part.replace(/~1/g, '/').replace(/~0/g, '~')
    if (FORBIDDEN_POINTER_TOKENS.has(token)) return null
    tokens.push(token)
  }
  return tokens
}

export function formatJsonPointerTokens(tokens: readonly string[]): string {
  if (!tokens.length) return ''
  return `/${tokens.map(escapeJsonPointerToken).join('/')}`
}

export function deepEqualJson(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => deepEqualJson(item, b[i]))
  }
  if (isPlainJsonObject(a) && isPlainJsonObject(b)) {
    const ka = Object.keys(a)
    const kb = Object.keys(b)
    if (ka.length !== kb.length) return false
    return ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqualJson(a[k], b[k]))
  }
  return false
}

/**
 * 纯 JSON 深拷贝：去除对象中值为 undefined 的键与函数/Symbol，数组中 undefined 归一为 null，
 * 非有限数字抛错（与 JSON.stringify 语义对齐且拒绝原型污染键），保证产物可直接 JSON 序列化。
 */
export function cloneJsonValue<T>(value: T): T {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('Non-finite number is not valid JSON data')
    return value
  }
  if (Array.isArray(value)) {
    return value.map((item) => (item === undefined ? null : cloneJsonValue(item))) as unknown as T
  }
  if (isPlainJsonObject(value)) {
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(value).sort()) {
      if (FORBIDDEN_POINTER_TOKENS.has(key)) continue
      const child = value[key]
      if (child === undefined || typeof child === 'function' || typeof child === 'symbol') continue
      out[key] = cloneJsonValue(child)
    }
    return out as unknown as T
  }
  throw new Error(`Unsupported non-JSON value type: ${Object.prototype.toString.call(value)}`)
}

export function matchesJsonType(value: unknown, type: string): boolean {
  switch (type) {
    case 'object': return isPlainJsonObject(value)
    case 'array': return Array.isArray(value)
    case 'string': return typeof value === 'string'
    case 'number': return typeof value === 'number' && Number.isFinite(value)
    case 'integer': return typeof value === 'number' && Number.isInteger(value)
    case 'boolean': return typeof value === 'boolean'
    case 'null': return value === null
    default: return true
  }
}

/** JSON Schema 2020-12 常用子集校验，收集所有错误指针。 */
export function validateJsonValue(
  value: unknown,
  schemaDef: Record<string, unknown>,
  pointer: string,
  onError: (pointer: string) => void,
  options?: JsonSchemaSubsetOptions,
): void {
  if (Array.isArray(schemaDef.enum) && !schemaDef.enum.some((item) => deepEqualJson(item, value))) {
    onError(pointer)
    return
  }
  if ('const' in schemaDef && !deepEqualJson(schemaDef.const, value)) {
    onError(pointer)
    return
  }
  const rawType = schemaDef.type
  if (rawType !== undefined) {
    const types = Array.isArray(rawType) ? rawType.map(String) : [String(rawType)]
    if (!types.some((t) => matchesJsonType(value, t))) {
      onError(pointer)
      return
    }
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (typeof schemaDef.minimum === 'number' && value < schemaDef.minimum) onError(pointer)
    if (typeof schemaDef.maximum === 'number' && value > schemaDef.maximum) onError(pointer)
    if (typeof schemaDef.exclusiveMinimum === 'number' && value <= schemaDef.exclusiveMinimum) onError(pointer)
    if (typeof schemaDef.exclusiveMaximum === 'number' && value >= schemaDef.exclusiveMaximum) onError(pointer)
  }
  if (typeof value === 'string') {
    if (typeof schemaDef.minLength === 'number' && value.length < schemaDef.minLength) onError(pointer)
    if (typeof schemaDef.maxLength === 'number' && value.length > schemaDef.maxLength) onError(pointer)
    if (typeof schemaDef.pattern === 'string') {
      try {
        if (!new RegExp(schemaDef.pattern, 'u').test(value)) onError(pointer)
      } catch {
        // 模板自身 pattern 非法由模板校验报告，值校验不抛异常
      }
    }
  }
  if (Array.isArray(value)) {
    if (typeof schemaDef.minItems === 'number' && value.length < schemaDef.minItems) onError(pointer)
    if (typeof schemaDef.maxItems === 'number' && value.length > schemaDef.maxItems) onError(pointer)
    if (isPlainJsonObject(schemaDef.items)) {
      value.forEach((item, i) =>
        validateJsonValue(item, schemaDef.items as Record<string, unknown>, joinJsonPointer(pointer, i), onError, options),
      )
    }
  }
  if (isPlainJsonObject(value)) {
    if (Array.isArray(schemaDef.required)) {
      for (const req of schemaDef.required) {
        const key = String(req)
        if (!Object.prototype.hasOwnProperty.call(value, key) || value[key] === undefined) {
          onError(options?.requiredAtChild ? joinJsonPointer(pointer, key) : pointer)
        }
      }
    }
    const props = isPlainJsonObject(schemaDef.properties) ? schemaDef.properties : {}
    for (const key of Object.keys(props)) {
      const subSchema = props[key]
      if (isPlainJsonObject(subSchema) && Object.prototype.hasOwnProperty.call(value, key) && value[key] !== undefined) {
        validateJsonValue(value[key], subSchema, joinJsonPointer(pointer, key), onError, options)
      }
    }
    if (schemaDef.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!Object.prototype.hasOwnProperty.call(props, key)) onError(joinJsonPointer(pointer, key))
      }
    }
  }
}

export function collectJsonSchemaErrorPointers(
  value: unknown,
  schemaDef: Record<string, unknown>,
  basePointer = '',
  options?: JsonSchemaSubsetOptions,
): string[] {
  const errors: string[] = []
  validateJsonValue(value, schemaDef, basePointer, (p) => errors.push(p), options)
  return errors.sort()
}

/** 读取相对根文档的 JSON Pointer；不存在返回 undefined。 */
export function readJsonPointer(doc: unknown, pointer: string): unknown {
  const tokens = parseJsonPointer(pointer)
  if (tokens === null) return undefined
  let cur: unknown = doc
  for (const token of tokens) {
    if (Array.isArray(cur)) {
      if (!/^(0|[1-9]\d*)$/.test(token) || Number(token) >= cur.length) return undefined
      cur = cur[Number(token)]
    } else if (isPlainJsonObject(cur)) {
      if (!Object.prototype.hasOwnProperty.call(cur, token)) return undefined
      cur = cur[token]
    } else {
      return undefined
    }
  }
  return cur
}

/** 判断 JSON Pointer 指向的位置在文档中是否存在（含 null）。 */
export function hasJsonPointer(doc: unknown, pointer: string): boolean {
  const tokens = parseJsonPointer(pointer)
  if (tokens === null) return false
  let cur: unknown = doc
  for (const token of tokens) {
    if (Array.isArray(cur)) {
      if (!/^(0|[1-9]\d*)$/.test(token) || Number(token) >= cur.length) return false
      cur = cur[Number(token)]
    } else if (isPlainJsonObject(cur)) {
      if (!Object.prototype.hasOwnProperty.call(cur, token)) return false
      cur = cur[token]
    } else {
      return false
    }
  }
  return true
}
