import type { SchemaNode, SchemaObject } from '@maxid-open/vamis-core'
import { childCollections } from '@maxid-open/vamis-core'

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

function walk(schema: SchemaNode, path: string): SchemaTreeNode | null {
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
  for (const { key, nodes } of childCollections(object)) {
    nodes.forEach((child, index) => {
      const childPath = path ? `${path}.${key}.${index}` : `${key}.${index}`
      const childNode = walk(child, childPath)
      if (childNode) node.children.push(childNode)
    })
  }
  return node
}

export function buildSchemaTree(schema: SchemaNode): SchemaTreeNode[] {
  const root = walk(schema, '')
  return root ? [root] : []
}

export function findTreeNode(nodes: SchemaTreeNode[], path: string): SchemaTreeNode | undefined {
  for (const node of nodes) {
    if (node.path === path) return node
    const child = findTreeNode(node.children, path)
    if (child) return child
  }
}
