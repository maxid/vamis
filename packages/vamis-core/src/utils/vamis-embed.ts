/** type: vamis（Amis 兼容别名 amis）。对齐 Amis：getPropValue(value/name/defaultValue) || schema；JSON 字符串；props 盖到内层。 */

import { getByPath } from '../scope'
import { resolveValue } from '../expr'
import type { PlainObject, SchemaNode, SchemaObject } from '../types'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function readNamed(schema: Record<string, unknown>, data: PlainObject): unknown {
  const name = schema.name
  if (typeof name !== 'string' || !name) return undefined
  // Amis resolveVariableByName：纯变量走表达式，普通名字按路径取值（`a.b`）。
  if (name.includes('${')) return resolveValue(name, data)
  return getByPath(data, name)
}

export type VamisEmbedResolution = {
  inner: SchemaObject | null
  raw: unknown
  invalid: boolean
  error?: string
}

function buildInner(parsed: unknown, rec: Record<string, unknown>): SchemaObject | null {
  if (!parsed || typeof parsed !== 'object') return null
  const extra =
    rec.props && typeof rec.props === 'object' && !Array.isArray(rec.props)
      ? (rec.props as Record<string, unknown>)
      : {}
  if (Array.isArray(parsed)) {
    return {
      type: 'container',
      body: parsed.map((item) =>
        item && typeof item === 'object' && !Array.isArray(item)
          ? { ...(item as SchemaObject), ...extra }
          : item,
      ) as SchemaNode[],
    }
  }
  return { ...(parsed as SchemaObject), ...extra }
}

/** 解析并返回诊断：与 Amis `getPropValue(props) || schema` 取值顺序一致。 */
export function resolveVamisEmbed(schema: unknown, data: PlainObject = {}): VamisEmbedResolution {
  const rec = asRecord(schema)
  const named = readNamed(rec, data)
  const rawValue =
    rec.value !== undefined && rec.value !== null
      ? rec.value
      : named !== undefined && named !== null
        ? named
        : rec.defaultValue !== undefined && rec.defaultValue !== null
          ? typeof rec.defaultValue === 'string'
            ? resolveValue(rec.defaultValue, data)
            : rec.defaultValue
          : undefined
  // Amis: getPropValue(...) || schema，falsy 值落到 schema 字段。
  const raw = rawValue || rec.schema || rec.body
  if (raw == null || raw === false || raw === '') {
    return { inner: null, raw, invalid: false }
  }
  if (typeof raw === 'string') {
    const text = raw.trim()
    if (!text) return { inner: null, raw, invalid: false }
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch (error) {
      return {
        inner: null,
        raw,
        invalid: true,
        error: error instanceof Error ? error.message : String(error),
      }
    }
    if (!parsed || typeof parsed !== 'object') {
      return {
        inner: null,
        raw,
        invalid: true,
        error: 'amis value must be a JSON object or array',
      }
    }
    return { inner: buildInner(parsed, rec), raw, invalid: false }
  }
  if (typeof raw !== 'object') {
    return { inner: null, raw, invalid: true, error: 'amis value must be a JSON object or array' }
  }
  return { inner: buildInner(raw, rec), raw, invalid: false }
}

export function vamisEmbedInner(schema: unknown, data: PlainObject = {}): SchemaObject | null {
  return resolveVamisEmbed(schema, data).inner
}
