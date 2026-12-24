<script setup lang="ts">
import { computed } from 'vue'
import { filterTpl, resolveClassName, resolveInlineStyle, type SchemaObject } from '@maxid-open/vamis-core'
import { encodeBarcode } from './barcode'
import { readText } from './prop'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const value = computed(() => readText(props.schema, props.data))
const options = computed(() => {
  const raw = props.schema.options
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {}
})
const encoded = computed(() => {
  if (!value.value) return null
  return encodeBarcode(value.value, { ...options.value })
})
const rootClass = computed(() => ['vamis-barcode', resolveClassName(props.schema.className, props.data)])
const rootStyle = computed(() => resolveInlineStyle(props.schema.style, props.data))
</script>

<template>
  <div data-slot="barcode" data-testid="barcode" :class="rootClass" :style="rootStyle">
    <img v-if="encoded" :src="encoded.src" alt="" />
  </div>
</template>
