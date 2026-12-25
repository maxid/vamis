<script setup lang="ts">
import { computed } from 'vue'
import ContextJsonTreeNode from './ContextJsonTreeNode.vue'

const props = withDefaults(
  defineProps<{
    data: unknown
    collapsedDepth?: number
  }>(),
  { collapsedDepth: 2 },
)

const rootEntries = computed<Array<[string, unknown]>>(() => {
  if (Array.isArray(props.data)) return props.data.map((item, index) => [String(index), item])
  if (props.data && typeof props.data === 'object') return Object.entries(props.data as Record<string, unknown>)
  return []
})
const isRootContainer = computed(() => props.data !== null && typeof props.data === 'object')
</script>

<template>
  <div class="vamis-json-tree react-json-view" data-context-json-tree>
    <template v-if="isRootContainer">
      <ContextJsonTreeNode
        v-for="([key, value], index) in rootEntries"
        :key="`${index}:${key}`"
        :name="key"
        :value="value"
        :depth="1"
        :collapsed-depth="collapsedDepth"
      />
    </template>
    <span v-else class="vamis-json-tree-value">{{ String(data) }}</span>
  </div>
</template>
