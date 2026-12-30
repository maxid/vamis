<script lang="ts">
export type { PanelWriteResult } from './panel-data'
export {
  buildPanelData,
  collectPanelFields,
  convertPanelWriteValue,
  isPanelFieldNode,
  normalizePanelNodes,
} from './panel-data'
</script>

<script setup lang="ts">
import './panel-special-controls'
import { computed, reactive } from 'vue'
import {
  SchemaRenderer,
  isVisible,
  provideData,
  provideValueHost,
  type SchemaNode,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { buildPanelData, collectPanelFields, convertPanelWriteValue, normalizePanelNodes } from './panel-data'
import { provideEditorPanelEnv } from './editor-i18n'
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

provideEditorPanelEnv()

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
