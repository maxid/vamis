import {
  CHILD_COLLECTION_KEYS,
  asArray,
  getByPath,
  setByPathCopy,
  type SchemaNode,
  type SchemaObject,
} from '@maxid-open/vamis-core'

export interface PanelWriteResult {
  ok: boolean
  value?: unknown
}

const NON_FIELD_TYPES = new Set([
  'collapse',
  'collapse-group',
  'tabs',
  'tab',
  'steps',
  'step',
  'wizard',
  'form',
  'group',
  'panel',
  'fieldset',
  'page',
  'container',
  'wrapper',
  'grid',
  'row',
  'col',
  'service',
  'dialog',
  'drawer',
  'actions',
])

export function isPanelFieldNode(node: SchemaObject): boolean {
  if (!node || typeof node !== 'object') return false
  if (node.panelCustomControl === true) return false
  if (typeof node.name !== 'string' || !node.name) return false
  const type = String(node.type || '').toLowerCase()
  if (type === 'event-editor' || NON_FIELD_TYPES.has(type)) return false
  return true
}

function visitPanelNodes(
  nodes: SchemaNode | SchemaNode[] | undefined,
  callback: (node: SchemaObject) => void,
  isTabDescriptor = false,
) {
  for (const item of asArray(nodes)) {
    if (!item || typeof item !== 'object') continue
    const node = item as SchemaObject
    if (!isTabDescriptor) callback(node)
    for (const key of CHILD_COLLECTION_KEYS) {
      const value = node[key]
      if (value == null) continue
      visitPanelNodes(
        value as SchemaNode[],
        callback,
        !isTabDescriptor && (key === 'tabs' || key === 'steps'),
      )
    }
  }
}

export function collectPanelFields(
  nodes: SchemaNode | SchemaNode[] | undefined,
): Map<string, SchemaObject> {
  const result = new Map<string, SchemaObject>()
  visitPanelNodes(nodes, (node) => {
    if (!isPanelFieldNode(node)) return
    const name = String(node.name)
    result.set(name, node.type === 'json' ? { ...node, __editorJson: true } : node)
  })
  return result
}

export function buildPanelData(
  fields: Map<string, SchemaObject>,
  value?: SchemaObject,
): SchemaObject {
  const source: SchemaObject = value && typeof value === 'object' ? value : {}
  let data = source
  for (const [name, node] of fields) {
    let fieldValue = getByPath(source, name)
    if (fieldValue === undefined && node.value !== undefined) fieldValue = node.value
    if (typeof node.pipeIn === 'function') fieldValue = node.pipeIn(fieldValue, source)
    if (node.__editorJson && fieldValue != null && typeof fieldValue !== 'string') {
      fieldValue = JSON.stringify(fieldValue, null, 2)
    }
    if (fieldValue !== undefined || getByPath(data, name) !== undefined) {
      data = setByPathCopy(data, name, fieldValue)
    }
  }
  return data
}

export function convertPanelWriteValue(
  node: SchemaObject | undefined,
  raw: unknown,
  data: SchemaObject = {},
): PanelWriteResult {
  if (node?.type === 'event-editor' || node?.panelCustomControl === true) return { ok: true, value: raw }
  let value = raw
  if (node?.__editorJson && typeof raw === 'string') {
    if (!raw.trim()) return { ok: true, value: undefined }
    try {
      value = JSON.parse(raw)
    } catch {
      return { ok: false }
    }
  }
  if (node && typeof node.pipeOut === 'function') value = node.pipeOut(value, data)
  if ((value === '' && node?.__editorKeepEmptyString !== true) || (typeof value === 'number' && Number.isNaN(value))) {
    value = undefined
  }
  return { ok: true, value }
}

function normalizePanelChild(raw: unknown, readonly: boolean | undefined, tabList: boolean): unknown {
  if (!tabList) return normalizePanelNodes(raw as SchemaNode | SchemaNode[] | undefined, readonly)
  const items = asArray(raw as SchemaNode).map((item) => {
    if (!item || typeof item !== 'object') return item
    const next = { ...(item as SchemaObject) }
    for (const key of CHILD_COLLECTION_KEYS) {
      if (next[key] == null || key === 'tabs' || key === 'steps') continue
      next[key] = normalizePanelNodes(next[key] as SchemaNode | SchemaNode[], readonly)
    }
    return next
  })
  return Array.isArray(raw) ? items : items[0]
}

export function normalizePanelNodes(
  nodes: SchemaNode | SchemaNode[] | undefined,
  readonly?: boolean,
): SchemaNode[] {
  return asArray(nodes).map((child) => {
    if (!child || typeof child !== 'object') return child
    const next: SchemaObject = { ...child }
    if (next.type === 'json') {
      next.type = 'textarea'
      next.__editorJson = true
    }
    if (next.panelCustomControl === true) {
      if (readonly) next.disabled = true
    } else if (next.name && next.type !== 'event-editor') {
      next.mode = next.mode || 'horizontal'
      if (readonly) next.disabled = true
      delete next.pipeIn
      delete next.pipeOut
    }
    for (const key of CHILD_COLLECTION_KEYS) {
      if (next[key] == null) continue
      next[key] = normalizePanelChild(next[key], readonly, key === 'tabs' || key === 'steps')
    }
    return next
  })
}
