<script setup lang="ts">
import { computed } from 'vue'
import {
  SchemaRenderer,
  createDefaultEnv,
  getByPath,
  isVisible,
  provideData,
  provideEnv,
  provideValueHost,
  setByPathCopy,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { registerEventControls } from './event-controls'
import { setActionValue } from './event-actions'

registerEventControls()

const props = withDefaults(
  defineProps<{
    nodes: SchemaObject[]
    modelValue?: Record<string, any>
    labelWidth?: number | string
    labelAlign?: 'left' | 'right'
    disabled?: boolean
  }>(),
  { modelValue: () => ({}), labelWidth: 100, labelAlign: 'right', disabled: false },
)
const emit = defineEmits<{
  'update:modelValue': [value: Record<string, any>]
}>()

provideEnv(createDefaultEnv({ parseLocation: false }))

const fieldMap = computed(() => {
  const map = new Map<string, SchemaObject>()
  for (const node of props.nodes) {
    if (node && typeof node.name === 'string' && node.name) map.set(node.name, node)
  }
  return map
})

const formData = computed(() => {
  const source = props.modelValue || {}
  let data: SchemaObject = { ...source }
  for (const [name, node] of fieldMap.value) {
    let fieldValue = getByPath(source, name)
    if (typeof node.pipeIn === 'function') fieldValue = node.pipeIn(fieldValue, source)
    if (fieldValue !== undefined || getByPath(data, name) !== undefined) {
      data = setByPathCopy(data, name, fieldValue)
    }
  }
  return data
})

provideData(formData)

provideValueHost({
  setValue(name, raw) {
    if (props.disabled || !name) return
    const node = fieldMap.value.get(name)
    let value = raw
    if (node && typeof node.pipeOut === 'function') value = node.pipeOut(value, formData.value)
    if (value === '' || (typeof value === 'number' && Number.isNaN(value))) value = undefined
    emit('update:modelValue', setActionValue(props.modelValue || {}, name, value))
  },
})

const normalizedNodes = computed(() =>
  props.nodes
    .filter((node) => node && isVisible(node, formData.value))
    .map((node) => {
      const next: SchemaObject = {
        ...node,
        mode: 'horizontal',
        labelWidth: props.labelWidth,
        labelAlign: props.labelAlign,
      }
      if (props.disabled) next.disabled = true
      delete next.pipeIn
      delete next.pipeOut
      return next
    }),
)
</script>

<template>
  <div
    class="vamis-event-schema-form"
    :class="`is-label-${labelAlign}`"
    :style="{ '--event-label-width': typeof labelWidth === 'number' ? `${labelWidth}px` : labelWidth }"
  >
    <SchemaRenderer
      v-for="(node, index) in normalizedNodes"
      :key="`${String(node.name || index)}.${index}`"
      :schema="node"
    />
  </div>
</template>
