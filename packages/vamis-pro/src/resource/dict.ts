import type { SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'
import type { ProDisplayText } from '../locale'
import { assertSafeData, clonePlainData, isPlainRecord } from './overrides'

type Rec = Record<string, unknown>

export type ProApiMethod = 'get' | 'post' | 'put' | 'patch' | 'delete'

export interface ProApiObject {
  url?: string
  operation?: string
  method?: ProApiMethod | string
  data?: Record<string, unknown>
  query?: Record<string, unknown>
  headers?: Record<string, unknown>
  dataType?: string
  cache?: number
  [key: string]: unknown
}

/**
 * 显式接口绑定：`url` 与 `operation` 二选一（二者同给或同缺抛错）。
 * 支持平铺 `{ url, method }` / `{ operation }` 或规划嵌套 `{ api: { url, method } }` 两种书写。
 */
export interface ProApiBinding {
  api?: ProApiObject
  url?: string
  operation?: string
  method?: ProApiMethod | string
  data?: Record<string, unknown>
  query?: Record<string, unknown>
  headers?: Record<string, unknown>
  dataType?: string
  cache?: number
}

const METHODS = new Set(['get', 'post', 'put', 'patch', 'delete'])
const DATA_TYPES = new Set(['json', 'form', 'form-data'])

function assertSafeUrlText(url: unknown, path: string): string {
  if (typeof url !== 'string' || url.length === 0 || url !== url.trim()) {
    throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
  }
  if (/[\x00-\x20\x7f]/.test(url)) throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
  for (const ch of ['\\', "'", '"', '`', '<', '>']) {
    if (url.includes(ch)) throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
  }
  const stripped = url.replace(/\$\{[^{}]+\}/g, 'param')
  if (/[{}]/.test(stripped)) throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
  if (stripped.startsWith('//')) throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
  if (stripped.startsWith('/')) return url
  if (/^https?:\/\//i.test(stripped)) {
    try {
      const u = new URL(stripped)
      if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('protocol')
      if (!u.hostname || u.username || u.password) throw new Error('host')
    } catch {
      throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
    }
    return url
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(stripped)) throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
  return url
}

/**
 * 把 ProApiBinding 编译为原生 ApiObject：
 * - url 形态 `{ method, url, ... }`；operation 形态 `{ method, operation, ... }`（绝不带 url 键，也不输出 undefined 键）。
 */
export function compileProApiBinding(
  binding: ProApiBinding | string | undefined,
  path: string,
  defaultMethod: ProApiMethod = 'get',
): SchemaObject {
  const raw: unknown = typeof binding === 'string' ? { url: binding } : binding
  if (!isPlainRecord(raw)) throw new ProCompileError('INVALID_RESOURCE_SPEC', path)

  let target: Rec = raw
  if (raw.api !== undefined) {
    if (!isPlainRecord(raw.api) || raw.url !== undefined || raw.operation !== undefined) {
      throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
    }
    target = raw.api
  }

  const hasUrl = target.url !== undefined
  const hasOp = target.operation !== undefined
  if (hasUrl === hasOp) throw new ProCompileError('INVALID_RESOURCE_SPEC', path)

  const methodRaw = target.method !== undefined ? target.method : (target === raw ? undefined : raw.method)
  let method = defaultMethod
  if (methodRaw !== undefined) {
    if (typeof methodRaw !== 'string' || !METHODS.has(methodRaw.toLowerCase())) {
      throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
    }
    method = methodRaw.toLowerCase() as ProApiMethod
  }

  const out: SchemaObject = { method }
  if (hasUrl) {
    out.url = assertSafeUrlText(target.url, path)
  } else {
    const op = target.operation
    if (typeof op !== 'string' || op.trim() === '' || op !== op.trim() || /\s/.test(op)) {
      throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
    }
    out.operation = op
  }

  if (target.data !== undefined) {
    if (!isPlainRecord(target.data)) throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
    assertSafeData(target.data, path, 'INVALID_RESOURCE_SPEC')
    out.data = clonePlainData(target.data)
  }
  if (target.query !== undefined) {
    if (!isPlainRecord(target.query)) throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
    assertSafeData(target.query, path, 'INVALID_RESOURCE_SPEC')
    out.query = clonePlainData(target.query)
  }
  if (target.headers !== undefined) {
    if (!isPlainRecord(target.headers)) throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
    assertSafeData(target.headers, path, 'INVALID_RESOURCE_SPEC')
    out.headers = clonePlainData(target.headers)
  }
  if (target.dataType !== undefined) {
    if (typeof target.dataType !== 'string' || !DATA_TYPES.has(target.dataType)) {
      throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
    }
    out.dataType = target.dataType
  }
  if (target.cache !== undefined) {
    if (typeof target.cache !== 'number' || !Number.isFinite(target.cache) || target.cache < 0) {
      throw new ProCompileError('INVALID_RESOURCE_SPEC', path)
    }
    out.cache = target.cache
  }
  return out
}

export interface ProDictOption {
  label: ProDisplayText
  value: string | number | boolean
  [key: string]: unknown
}

/** 字典同源声明：静态 options 或远程 source/api 二选一。 */
export interface ProDictSpec {
  options?: ProDictOption[]
  source?: ProApiBinding | string
  api?: ProApiBinding
  labelField?: string
  valueField?: string
  cacheKey?: string
}

export interface CompiledProDict {
  kind: 'static' | 'remote'
  options?: ProDictOption[]
  map?: Record<string, unknown>
  source?: SchemaObject
  labelField?: string
  valueField?: string
}

/** 静态字典项转原生 mapping map（value 字符串化为键，label 为值；防止 __proto__ 原型写入）。 */
export function dictOptionsToMap(options: ReadonlyArray<{ label: unknown; value: unknown }>): Record<string, unknown> {
  const map: Record<string, unknown> = {}
  for (const item of options) {
    Object.defineProperty(map, String(item.value), {
      value: item.label,
      enumerable: true,
      writable: true,
      configurable: true,
    })
  }
  return map
}

function invalidDict(path: string): never {
  throw new ProCompileError('INVALID_DICT', path)
}

/** 校验字典声明并派生静态 options/map 或远程原生 source ApiObject。 */
export function compileProDict(dict: ProDictSpec, path = 'dict'): CompiledProDict {
  if (!isPlainRecord(dict)) invalidDict(path)
  const spec = dict as ProDictSpec
  for (const key of ['labelField', 'valueField', 'cacheKey'] as const) {
    const v = spec[key]
    if (v !== undefined && (typeof v !== 'string' || v.trim() === '')) invalidDict(path)
  }
  const hasOptions = spec.options !== undefined
  const hasSource = spec.source !== undefined
  const hasApi = spec.api !== undefined
  if (hasSource && hasApi) invalidDict(path)
  if (hasOptions && (hasSource || hasApi)) invalidDict(path)
  if (!hasOptions && !hasSource && !hasApi) invalidDict(path)

  const common = {
    ...(spec.labelField !== undefined ? { labelField: spec.labelField } : {}),
    ...(spec.valueField !== undefined ? { valueField: spec.valueField } : {}),
  }

  if (hasOptions) {
    if (!Array.isArray(spec.options)) invalidDict(path)
    for (let i = 0; i < spec.options.length; i++) {
      const item = spec.options[i] as unknown
      if (!isPlainRecord(item)) invalidDict(path)
      if (typeof item.label !== 'string') invalidDict(path)
      const val = item.value
      if (!(typeof val === 'string' || typeof val === 'boolean' || (typeof val === 'number' && Number.isFinite(val)))) {
        invalidDict(path)
      }
      try {
        assertSafeData(item, `${path}.options[${i}]`, 'INVALID_DICT')
      } catch {
        invalidDict(path)
      }
    }
    const options = clonePlainData(spec.options)
    return { kind: 'static', options, map: dictOptionsToMap(options), ...common }
  }

  const remote = hasSource ? spec.source : spec.api
  try {
    const source = compileProApiBinding(remote, path, 'get')
    return { kind: 'remote', source, ...common }
  } catch (err) {
    if (err instanceof ProCompileError) invalidDict(path)
    throw err
  }
}
