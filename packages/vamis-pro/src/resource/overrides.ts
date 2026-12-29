import type { SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError, type ProErrorCode } from '../error'

type Rec = Record<string, unknown>

const ALWAYS_FORBIDDEN_KEYS = new Set(['adaptor', 'onClick', '__proto__', 'constructor', 'prototype'])
const DANGEROUS_EXPR_RE = /\beval\s*\(|\bFunction\s*\(|\bimport\s*\(|\bconstructor\b|__proto__/i

export function isPlainRecord(value: unknown): value is Rec {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/**
 * 纯数据安全校验：拒绝函数/undefined/非有限数/非普通对象原型、adaptor/onClick 等脚本键、
 * js: 前缀与 <script / javascript: 字符串，以及 __proto__/constructor/prototype 污染键。
 * 校验通过后值可直接深克隆为纯 JSON。
 */
export function assertSafeData(
  value: unknown,
  path: string,
  code: ProErrorCode = 'INVALID_RESOURCE_SPEC',
  forbidOnEvent = false,
  seen: WeakSet<object> = new WeakSet(),
): void {
  if (value === null || typeof value === 'boolean') return
  if (typeof value === 'string') {
    if (/^\s*js:/i.test(value) || /<script/i.test(value) || /javascript:/i.test(value)) {
      throw new ProCompileError(code, path)
    }
    return
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new ProCompileError(code, path)
    return
  }
  if (typeof value !== 'object') throw new ProCompileError(code, path)
  if (seen.has(value)) throw new ProCompileError(code, path)
  seen.add(value)
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) assertSafeData(value[i], `${path}[${i}]`, code, forbidOnEvent, seen)
  } else {
    if (!isPlainRecord(value)) throw new ProCompileError(code, path)
    for (const key of Object.keys(value)) {
      if (ALWAYS_FORBIDDEN_KEYS.has(key) || (forbidOnEvent && key === 'onEvent')) {
        throw new ProCompileError(code, `${path}.${key}`)
      }
      assertSafeData(value[key], `${path}.${key}`, code, forbidOnEvent, seen)
    }
  }
  seen.delete(value)
}

/** 对已通过纯数据校验（或纯 JSON 字面量）的值做递归深拷贝，产出 Object.prototype 普通对象。 */
export function clonePlainData<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map((item) => clonePlainData(item)) as T
  const out: Rec = {}
  for (const key of Object.keys(value as Rec)) {
    out[key] = clonePlainData((value as Rec)[key])
  }
  return out as T
}

/**
 * 自底向上遍历 Schema 树（对象含字符串 type 视为节点），对命中 predicate 的节点调用 updater。
 * 返回全新深拷贝，不改入参，也不与入参或 updater 返回值共享可变引用。
 */
export function mapSchemaNodes<T>(
  schema: T,
  predicate: (node: SchemaObject) => boolean,
  updater: (node: SchemaObject) => SchemaObject,
): T {
  const visit = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map((item) => visit(item))
    if (!isPlainRecord(value)) return value
    const next: Rec = {}
    for (const key of Object.keys(value)) next[key] = visit(value[key])
    if (typeof next.type === 'string' && predicate(next as SchemaObject)) {
      const replaced = updater(next as SchemaObject)
      return clonePlainData(replaced)
    }
    return next
  }
  return visit(schema) as T
}

function mergePlain(base: Rec, patch: Rec): Rec {
  const out: Rec = clonePlainData(base)
  for (const key of Object.keys(patch)) {
    const pv = patch[key]
    const bv = out[key]
    out[key] = isPlainRecord(pv) && isPlainRecord(bv) ? mergePlain(bv, pv) : clonePlainData(pv)
  }
  return out
}

/**
 * 对动作绑定集合做局部纯数据覆写：仅覆盖 overrides 显式给出的动作键，普通对象递归合并
 * （如 api.data 白名单逐键合并），数组与标量整体替换；其余动作原样深拷贝保留。
 */
export function withResourceActionOverrides<T extends object>(
  base: T,
  overrides: Record<string, Record<string, unknown>> = {},
): T {
  if (!isPlainRecord(base)) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'base')
  if (overrides === undefined) return clonePlainData(base) as T
  if (!isPlainRecord(overrides)) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'overrides')
  assertSafeData(base, 'base', 'INVALID_RESOURCE_SPEC')
  assertSafeData(overrides, 'overrides', 'INVALID_RESOURCE_SPEC')
  const out: Rec = clonePlainData(base)
  for (const key of Object.keys(overrides)) {
    const patch = overrides[key]
    if (!isPlainRecord(patch)) throw new ProCompileError('INVALID_RESOURCE_SPEC', `overrides.${key}`)
    out[key] = isPlainRecord(out[key]) ? mergePlain(out[key] as Rec, patch) : clonePlainData(patch)
  }
  return out as T
}

/** 检查 accessExpr 文本是否含脚本危险标识（不做求值，求值交给原生表达式引擎）。 */
export function assertSafeAccessExprText(value: string, path: string): void {
  if (value.trim() === '' || value.length > 2000 || DANGEROUS_EXPR_RE.test(value)) {
    throw new ProCompileError('INVALID_ACCESS_RULE', path)
  }
}
