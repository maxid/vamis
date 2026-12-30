import { cloneSchema, type SchemaObject } from '@maxid-open/vamis-core'

let seed = 0

export function guid(): string {
  seed += 1
  return `u:${Date.now().toString(36)}${seed.toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

export function camelize(value: string): string {
  return value.replace(/\W+(.)/g, (_match, char: string) => char.toUpperCase())
}

/**
 * 会参与编辑器节点树索引的子集合 / 单对象 Schema 插槽键。
 * `$$id` 只附加到根节点、带 `type` 的 Schema 节点以及这些键下的子项上；
 * 普通配置袋（如 `appearance` / `dicts` / `options` / `labels` / `style` / `data`）不注入 `$$id`，避免污染业务数据与严格白名单校验。
 */
const SCHEMA_NODE_COLLECTION_KEYS = new Set([
  'body',
  'columns',
  'tabs',
  'steps',
  'items',
  'actions',
  'controls',
  'buttons',
  'links',
  'filter',
  'trs',
  'tds',
  'pages',
  'children',
  'groups',
  'content',
  'schema',
  'header',
  'asideHeader',
  'asideBefore',
  'asideAfter',
  'asideFooter',
  'footer',
  'toolbar',
  'query',
  'pagination',
  'metrics',
  'charts',
  'left',
  'right',
  'tree',
  'table',
  'aside',
  'related',
  'back',
  'panel',
])

function pipeNodeIds(
  value: unknown,
  reGenerateId: boolean,
  idMap: Record<string, string>,
  assignId: boolean,
  inPropsBag = false,
): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => pipeNodeIds(item, reGenerateId, idMap, assignId, inPropsBag))
  }
  if (!value || typeof value !== 'object') return value

  const source = value as Record<string, unknown>
  const result: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(source)) {
    if (key === '__editorPath') continue
    const childInProps = inPropsBag || key === 'props'
    if (Array.isArray(child)) {
      const itemsInNodeCollection = !childInProps && SCHEMA_NODE_COLLECTION_KEYS.has(key)
      result[key] = child.map((item) => pipeNodeIds(item, reGenerateId, idMap, itemsInNodeCollection, childInProps))
    } else {
      const childIsObject = Boolean(child) && typeof child === 'object'
      // `props` 是自定义 Block 的参数袋而非 Schema 子树，内部对象（如 { type: 'line' }）不注入 $$id。
      result[key] = pipeNodeIds(
        child,
        reGenerateId,
        idMap,
        !childInProps && childIsObject && key === 'schema',
        childInProps,
      )
    }
  }

  const isTypedNode = !inPropsBag && typeof result.type === 'string' && result.type.length > 0
  if (!inPropsBag && (assignId || isTypedNode)) {
    if (reGenerateId || typeof result.$$id !== 'string' || !result.$$id) {
      const previous = typeof result.$$id === 'string' ? result.$$id : ''
      const next = guid()
      result.$$id = next
      if (previous) idMap[previous] = next
    }
  } else if ('$$id' in result) {
    delete result.$$id
  }
  return result
}

export function JSONPipeIn<T>(value: T, reGenerateId = false, idMap: Record<string, string> = {}): T {
  return pipeNodeIds(value, reGenerateId, idMap, true) as T
}

export function JSONPipeOut<T>(
  value: T,
  filterHiddenProps?: boolean | ((key: string, prop: unknown) => boolean),
): T {
  if (Array.isArray(value)) {
    return value.map((item) => JSONPipeOut(item, filterHiddenProps)) as T
  }
  if (!value || typeof value !== 'object') return value

  const result: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (key === '$$id') continue
    const hidden =
      typeof filterHiddenProps === 'function'
        ? filterHiddenProps(key, child)
        : filterHiddenProps !== false && key.startsWith('__')
    if (!hidden) result[key] = JSONPipeOut(child, filterHiddenProps)
  }
  return result as T
}

export function reGenerateID<T>(value: T): T {
  return JSONPipeIn(cloneSchema(value), true)
}

export function schemaLabel(schema: SchemaObject): string {
  if (typeof schema.title === 'string' && schema.title) return schema.title
  if (typeof schema.label === 'string' && schema.label) return schema.label
  return schema.name || schema.type || 'node'
}
