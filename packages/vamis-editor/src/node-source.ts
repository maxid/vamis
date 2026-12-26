import { cloneSchema, formatSchemaAs, parseYaml, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import { guid } from './util'

export type NodeSourceFormat = 'yaml' | 'json'

export interface NodeSourcePatchResult {
  ok: boolean
  value?: SchemaObject
  error?: string
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function isInternalSourceKey(key: string): boolean {
  return key.startsWith('$$') || key.startsWith('__editor')
}

export function cleanNodeSourceValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(cleanNodeSourceValue)
  if (!isPlainObject(value)) return value
  const out: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value)) {
    if (isInternalSourceKey(key)) continue
    out[key] = cleanNodeSourceValue(child)
  }
  return out
}

export function nodeSourceText(schema: SchemaObject, format: NodeSourceFormat = 'yaml'): string {
  return formatSchemaAs(cleanNodeSourceValue(schema), format)
}

export function nodeSourceTexts(schema: SchemaObject): Record<NodeSourceFormat, string> {
  return {
    yaml: nodeSourceText(schema, 'yaml'),
    json: nodeSourceText(schema, 'json'),
  }
}

function isNodeObject(value: unknown): value is Record<string, unknown> & { type: string } {
  return isPlainObject(value) && typeof value.type === 'string' && value.type.trim().length > 0
}

function attachNodeInternalIds(
  cleaned: unknown,
  original: unknown,
  isRoot: boolean,
  usedIds: Set<string>,
): unknown {
  if (Array.isArray(cleaned)) {
    const originalList = Array.isArray(original) ? original : []
    return cleaned.map((item, index) => attachNodeInternalIds(item, originalList[index], false, usedIds))
  }
  if (!isPlainObject(cleaned)) return cleaned

  const originalObj = isPlainObject(original) ? original : {}
  const nodeLike = isRoot || isNodeObject(cleaned)
  const out: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(cleaned)) {
    out[key] = attachNodeInternalIds(child, originalObj[key], false, usedIds)
  }
  if (nodeLike) {
    let id = String(originalObj.$$id || '')
    if (!id || usedIds.has(id)) id = guid()
    usedIds.add(id)
    out.$$id = id
  }
  return out
}

export function parseNodeSourcePatch(
  text: string,
  currentSchema: SchemaObject,
  format: NodeSourceFormat = 'yaml',
  translate?: TranslateFn,
): NodeSourcePatchResult {
  const label = format === 'yaml' ? 'YAML' : 'JSON'
  let parsed: unknown
  try {
    parsed = format === 'yaml' ? parseYaml(text) : JSON.parse(text)
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return {
      ok: false,
      error: translate
        ? translate('Editor.source.parseFailed', { format: label, detail })
        : `${label} 解析失败：${detail}`,
    }
  }
  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      error: translate ? translate('Editor.source.notObject', { format: label }) : `节点源码必须是 ${label} 对象`,
    }
  }
  if (typeof parsed.type !== 'string' || !parsed.type.trim()) {
    return { ok: false, error: translate ? translate('Editor.source.missingType') : '缺少 type 字段' }
  }
  const cleaned = cleanNodeSourceValue(cloneSchema(parsed))
  const value = attachNodeInternalIds(cleaned, currentSchema, true, new Set()) as SchemaObject
  return { ok: true, value }
}
