<script lang="ts">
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
</script>

<script setup lang="ts">
import './panel-special-controls'
import { computed, reactive } from 'vue'
import {
  SchemaRenderer,
  createDefaultEnv,
  isVisible,
  provideData,
  provideEnv,
  provideValueHost,
} from '@maxid-open/vamis-core'
import './panel.css'

const props = withDefaults(
  defineProps<{
    nodes?: SchemaNode | SchemaNode[]
    value?: SchemaObject
    path?: string
    readonly?: boolean
    identity?: string | number
  }>(),
  { value: () => ({}), path: '' },
)
const emit = defineEmits<{
  patch: [field: string, value: unknown]
}>()

provideEnv(createDefaultEnv({ parseLocation: false }))

const fields = computed(() => collectPanelFields(props.nodes))
const panelData = computed(() => buildPanelData(fields.value, props.value))
provideData(panelData)

provideValueHost({
  setValue(name, raw) {
    if (props.readonly || !name) return
    const result = convertPanelWriteValue(fields.value.get(name), raw, props.value)
    if (!result.ok) return
    emit('patch', name, result.value)
  },
})

const stableGroupSchemas = new Map<string, SchemaObject>()

const normalizedNodes = computed(() => {
  const list = normalizePanelNodes(props.nodes, props.readonly)
  const nextCache = new Map<string, SchemaObject>()
  const scope = props.identity ?? props.path ?? ''
  const result = list.map((child) => {
    if (!child || typeof child !== 'object') return child
    const node = child as SchemaObject
    if (typeof node.__editorId !== 'string' || !node.__editorId) return child
    const key = `${scope}.${node.__editorId}`
    let target = stableGroupSchemas.get(key)
    if (!target || target.type !== node.type) {
      target = reactive({ ...node }) as SchemaObject
    } else {
      for (const existingKey of Object.keys(target)) {
        if (!(existingKey in node)) delete target[existingKey]
      }
      for (const [propKey, propValue] of Object.entries(node)) {
        if (target[propKey] !== propValue) target[propKey] = propValue
      }
    }
    nextCache.set(key, target)
    return target
  })
  stableGroupSchemas.clear()
  for (const [cacheKey, schema] of nextCache) stableGroupSchemas.set(cacheKey, schema)
  return result
})

function nodeRenderKey(child: SchemaNode, index: number): string {
  const editorId = child && typeof child === 'object' ? (child as SchemaObject).__editorId : undefined
  const segment = typeof editorId === 'string' && editorId ? editorId : index
  return `${props.identity ?? props.path ?? ''}.${segment}`
}
</script>

<template>
  <div class="vamis-editor-controls">
    <template v-for="(child, index) in normalizedNodes" :key="nodeRenderKey(child, index)">
      <SchemaRenderer
        v-if="child && typeof child === 'object' && isVisible(child, panelData)"
        :schema="child"
      />
    </template>
  </div>
</template>
