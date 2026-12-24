<script setup lang="ts">
import { SchemaRenderer, formLayoutSkipCol, resolveClassName, type SchemaNode } from '@maxid-open/vamis-core'

const props = defineProps<{
  nodes: SchemaNode[]
  extraData?: Record<string, any>
  disabled?: boolean
}>()

function colClass(node: SchemaNode) {
  if (!node || typeof node !== 'object') return undefined
  return resolveClassName(node.columnClassName, props.extraData || {})
}
</script>

<template>
  <div class="vamis-form-row">
    <template v-for="(node, i) in nodes" :key="i">
      <SchemaRenderer
        v-if="formLayoutSkipCol(node)"
        :schema="node"
        :extra-data="extraData"
        :disabled="disabled"
      />
      <div v-else class="vamis-form-col" :class="colClass(node)">
        <SchemaRenderer :schema="node" :extra-data="extraData" :disabled="disabled" />
      </div>
    </template>
  </div>
</template>
