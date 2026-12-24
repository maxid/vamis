<script setup lang="ts">
import { onMounted, watch } from 'vue'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { useFieldValue } from '../../formContext'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const fieldApi = useFieldValue(() => props.schema)

function uuidv4(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID()
  const hex = (len: number) =>
    Array.from({ length: len }, () => Math.floor(Math.random() * 16).toString(16)).join('')
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${['8', '9', 'a', 'b'][Math.floor(Math.random() * 4)]}${hex(3)}-${hex(12)}`
}

function nextId(): string {
  let uuid = uuidv4()
  const length = Number(props.schema.length)
  if (Number.isFinite(length) && length > 0) uuid = uuid.substring(0, Math.floor(length))
  return uuid
}

function ensureValue() {
  if (!props.schema.name) return
  if (fieldApi.getValue(props.schema.name)) return
  fieldApi.setValue(props.schema.name, nextId(), 'init')
}

let mounted = false
onMounted(() => {
  ensureValue()
  mounted = true
})

// Amis UUID.componentDidUpdate：值被清空后重新生成。
watch(
  () => (props.schema.name ? fieldApi.getValue(props.schema.name) : undefined),
  (value) => {
    if (!mounted || value) return
    ensureValue()
  },
)
</script>

<template>
  <span v-if="false" class="vamis-uuid" hidden />
</template>
