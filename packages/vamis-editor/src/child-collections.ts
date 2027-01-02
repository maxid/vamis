import {
  childCollections,
  joinPath,
  type SchemaNode,
  type SchemaObject,
} from '@maxid-open/vamis-core'

export interface EditorChildCollection {
  key: string
  nodes: SchemaNode[]
}

export type ChildCollectionResolver = (schema: SchemaObject) => EditorChildCollection[]
export type ExtraChildCollectionsSource =
  | ((schema: SchemaObject) => EditorChildCollection[] | undefined | void)
  | undefined

/**
 * 合并 core 默认 `childCollections` 与插件/宿主补充的扩展子集合：
 * - 以默认集合为先，同 key 去重不重复索引；
 * - `nodes` 保持调用方给出的原始数组顺序与下标（不在此处过滤非对象元素），保证 `key.index` 路径可被 core `getNodeAt` 精确还原。
 */
export function mergeExtraChildCollections(
  schema: SchemaObject,
  sources: readonly ExtraChildCollectionsSource[],
): EditorChildCollection[] {
  const base = childCollections(schema)
  if (!schema || typeof schema !== 'object') return base
  const seen = new Set(base.map((item) => item.key))
  const out: EditorChildCollection[] = [...base]
  for (const source of sources) {
    if (!source) continue
    const extra = source(schema)
    if (!Array.isArray(extra)) continue
    for (const item of extra) {
      if (!item || typeof item.key !== 'string' || !item.key || seen.has(item.key)) continue
      if (!Array.isArray(item.nodes)) continue
      seen.add(item.key)
      out.push({ key: item.key, nodes: item.nodes })
    }
  }
  return out
}

/**
 * 组件契约 `slots` 声明的子插槽集合（含轨道 A 已声明 `slots` 的内建组件，如 `tabs.toolbar`）：
 * 只产出 schema 上实际存在的非空集合；数组保留原始元素下标，单对象包装成单元素节点列表以便 `getNodeAt` 按 `key.0` 还原。
 */
export function slotsChildCollections(
  schema: SchemaObject,
  slots?: readonly { key: string }[],
): EditorChildCollection[] | undefined {
  if (!schema || typeof schema !== 'object' || !Array.isArray(slots) || !slots.length) return undefined
  const out: EditorChildCollection[] = []
  const seen = new Set<string>()
  for (const slot of slots) {
    const key = slot && typeof slot.key === 'string' ? slot.key : ''
    if (!key || seen.has(key)) continue
    const raw = schema[key]
    if (Array.isArray(raw)) {
      out.push({ key, nodes: raw as SchemaNode[] })
      seen.add(key)
    } else if (raw && typeof raw === 'object') {
      out.push({ key, nodes: [raw as SchemaNode] })
      seen.add(key)
    }
  }
  return out.length ? out : undefined
}

/**
 * 按编辑器扩展后的子集合标注 `__editorPath`（语义与 core `annotateEditorPaths` 一致：所有对象均写路径）。
 * 只作用于预览克隆体，不回写 `manager.state.schema`。
 */
export function annotateEditorChildPaths(
  root: SchemaObject,
  resolveCollections: ChildCollectionResolver,
  path = '',
): SchemaObject {
  root.__editorPath = path
  for (const { key, nodes } of resolveCollections(root)) {
    nodes.forEach((node, index) => {
      if (!node || typeof node !== 'object') return
      annotateEditorChildPaths(node as SchemaObject, resolveCollections, joinPath(path, key, index))
    })
  }
  return root
}
