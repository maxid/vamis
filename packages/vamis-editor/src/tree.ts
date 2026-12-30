import type { SchemaNode, SchemaObject } from '@maxid-open/vamis-core'
import { childCollections } from '@maxid-open/vamis-core'
import type { ChildCollectionResolver } from './child-collections'
import type { EditorNode } from './manager'

export interface SchemaTreeNode {
  id: string
  type: string
  label: string
  path: string
  schema: SchemaObject
  children: SchemaTreeNode[]
}

function labelOf(schema: SchemaObject): string {
  if (typeof schema.title === 'string' && schema.title) return schema.title
  if (typeof schema.label === 'string' && schema.label) return schema.label
  return schema.name || schema.type || 'node'
}

function objectId(schema: SchemaNode): string {
  return schema && typeof schema === 'object' ? String(schema.$$id || '') : ''
}

function walk(schema: SchemaNode, path: string, resolveCollections: ChildCollectionResolver): SchemaTreeNode | null {
  if (schema == null) return null
  if (typeof schema === 'string') {
    return {
      id: path || 'root',
      type: 'tpl',
      label: schema.slice(0, 24),
      path,
      schema: { type: 'tpl', tpl: schema },
      children: [],
    }
  }
  const object = schema as SchemaObject
  const node: SchemaTreeNode = {
    id: objectId(object) || path || 'root',
    type: object.type || 'object',
    label: /(^|\.)tds\.\d+$/.test(path)
      ? '单元格'
      : /(^|\.)trs\.\d+$/.test(path)
        ? '行'
        : labelOf(object),
    path,
    schema: object,
    children: [],
  }
  for (const { key, nodes } of resolveCollections(object)) {
    nodes.forEach((child, index) => {
      const childPath = path ? `${path}.${key}.${index}` : `${key}.${index}`
      const childNode = walk(child, childPath, resolveCollections)
      if (childNode) node.children.push(childNode)
    })
  }
  return node
}

export function buildSchemaTree(
  schema: SchemaNode,
  resolveCollections: ChildCollectionResolver = childCollections,
): SchemaTreeNode[] {
  const root = walk(schema, '', resolveCollections)
  return root ? [root] : []
}

export function findTreeNode(nodes: SchemaTreeNode[], path: string): SchemaTreeNode | undefined {
  for (const node of nodes) {
    if (node.path === path) return node
    const child = findTreeNode(node.children, path)
    if (child) return child
  }
}

export interface OutlineNode {
  id: string
  path: string
  label: string
  type: string
  searchText?: string
  isRegion?: boolean
  regionKey?: string
  parentPath?: string
  parentId?: string
  children: OutlineNode[]
}

export const REGION_LABELS: Record<string, string> = {
  body: '内容区',
  aside: '边栏',
  toolbar: '工具栏',
  actions: '操作区',
  header: '标题区',
  columns: '列',
  items: '子节点集合',
  tabs: '选项卡',
  steps: '步骤',
  filter: '筛选区',
}

const REGION_KEY_ALIASES: Record<string, string[]> = {
  body: ['controls'],
}

function defaultOutlineLabel(node: EditorNode): string {
  return node.info?.name || node.label || node.type || String(node.schema?.type || '组件')
}

function belongsToRegion(child: EditorNode, regionKey: string, primaryRegionKey: string): boolean {
  const childRegion = child.region || ''
  if (childRegion) {
    return childRegion === regionKey || (REGION_KEY_ALIASES[regionKey] || []).includes(childRegion)
  }
  return regionKey === primaryRegionKey
}

export function buildOutlineNodes(
  nodes: EditorNode[],
  labelOf: (node: EditorNode) => string = defaultOutlineLabel,
): OutlineNode[] {
  return nodes.map((node) => {
    const regions = (node.info?.regions || []).filter(
      (region) => !region.hiddenOn || !region.hiddenOn(node.schema),
    )
    const item: OutlineNode = {
      id: node.id || node.path || 'root',
      path: node.path,
      label: labelOf(node),
      type: node.type || String(node.schema?.type || ''),
      searchText: [
        labelOf(node),
        node.label,
        String(node.schema?.label || ''),
        String(node.schema?.title || ''),
        String(node.schema?.name || ''),
        String(node.schema?.type || node.type || ''),
      ].filter(Boolean).join(' '),
      children: [],
    }
    if (!regions.length) {
      item.children = buildOutlineNodes(node.children || [], labelOf)
      return item
    }
    const primaryRegionKey = regions[0]?.key || 'body'
    const covered = new Set<EditorNode>()
    for (const region of regions) {
      const regionChildren = (node.children || []).filter((child) => {
        const match = belongsToRegion(child, region.key, primaryRegionKey)
        if (match) covered.add(child)
        return match
      })
      item.children.push({
        id: `${node.id || node.path || 'root'}::region:${region.key}`,
        path: `${node.path}::region:${region.key}`,
        label: region.label || REGION_LABELS[region.key] || region.key,
        type: '',
        isRegion: true,
        regionKey: region.key,
        parentPath: node.path,
        parentId: node.id,
        children: buildOutlineNodes(regionChildren, labelOf),
      })
    }
    const rest = (node.children || []).filter((child) => !covered.has(child))
    if (rest.length) item.children.push(...buildOutlineNodes(rest, labelOf))
    return item
  })
}

export function filterOutlineNodes(nodes: OutlineNode[], query: string): OutlineNode[] {
  const keyword = query.trim().toLowerCase()
  if (!keyword) return nodes
  const result: OutlineNode[] = []
  for (const node of nodes) {
    const selfMatch = !node.isRegion && (node.searchText || node.label).toLowerCase().includes(keyword)
    const matchedChildren = filterOutlineNodes(node.children, query)
    if (selfMatch || matchedChildren.length) {
      result.push({ ...node, children: selfMatch ? node.children : matchedChildren })
    }
  }
  return result
}

export interface DialogEntry {
  id: string
  path: string
  label: string
}

export function collectDialogEntries(root: EditorNode): DialogEntry[] {
  const entries: DialogEntry[] = []
  const seenIds = new Set<string>()
  const visited = new WeakSet<object>()
  const push = (entry: DialogEntry) => {
    if (seenIds.has(entry.id)) return
    seenIds.add(entry.id)
    entries.push(entry)
  }
  const walk = (node: EditorNode) => {
    if (!node || visited.has(node)) return
    visited.add(node)
    const schema = node.schema || ({} as SchemaObject)
    const ownerName = node.info?.name || node.label || '组件'
    if (schema.type === 'dialog' || schema.type === 'drawer') {
      push({
        id: `node:${node.id || node.path}`,
        path: node.path,
        label: String(schema.title || node.info?.name || (schema.type === 'drawer' ? '抽屉' : '弹窗')),
      })
    }
    for (const key of ['dialog', 'drawer'] as const) {
      const raw = schema[key]
      const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? [raw] : []
      list.forEach((item, index) => {
        const title =
          item && typeof item === 'object' && typeof (item as SchemaObject).title === 'string'
            ? String((item as SchemaObject).title)
            : ''
        push({
          id: `schema-${key}:${node.id || node.path}:${index}`,
          path: node.path,
          label: `${title || (key === 'drawer' ? '抽屉' : '对话框')}（来自 ${ownerName}）`,
        })
      })
    }
    const onEvent = schema.onEvent
    if (onEvent && typeof onEvent === 'object' && !Array.isArray(onEvent)) {
      let actionIndex = 0
      for (const eventValue of Object.values(onEvent as Record<string, unknown>)) {
        const actions = Array.isArray(eventValue)
          ? eventValue
          : eventValue && typeof eventValue === 'object' && Array.isArray((eventValue as { actions?: unknown[] }).actions)
            ? (eventValue as { actions: unknown[] }).actions
            : []
        for (const action of actions) {
          if (!action || typeof action !== 'object') continue
          const actionType = (action as { actionType?: string }).actionType
          if (actionType === 'dialog' || actionType === 'drawer') {
            push({
              id: `onEvent:${node.id || node.path}:${actionIndex++}`,
              path: node.path,
              label: '事件触发弹窗',
            })
          }
        }
      }
    }
    for (const child of node.children || []) walk(child)
  }
  walk(root)
  return entries
}
