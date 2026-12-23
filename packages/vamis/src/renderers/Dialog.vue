<script setup lang="ts">
import { computed } from 'vue'
import {
  SchemaRenderer,
  dialogActions,
  dialogBody,
  dialogSizeClass,
  dialogTitle,
  overlayFrameStyle,
  resolveClassName,
  useEnv,
  useData,
  type SchemaObject,
} from '@vamis/core'

const props = defineProps<{ schema: SchemaObject }>()
const env = useEnv()
const data = useData()
const title = computed(() => dialogTitle(props.schema))
const body = computed(() => dialogBody(props.schema))
const actions = computed(() => dialogActions(props.schema, false, env.translate))
</script>

<template>
  <div
    data-vamis-dialog-inline
    class="rounded-lg border p-5 shadow-sm"
    :class="dialogSizeClass(schema)"
    :style="overlayFrameStyle(schema, 'dialog')"
  >
    <div
      v-if="title"
      class="mb-3 font-medium"
      :class="resolveClassName(schema.headerClassName, data)"
    >{{ title }}</div>
    <div class="space-y-3" :class="resolveClassName(schema.bodyClassName, data)">
      <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" />
    </div>
    <div
      v-if="actions.length"
      class="mt-4 flex flex-wrap justify-end gap-2"
      :class="resolveClassName(schema.footerClassName, data)"
    >
      <SchemaRenderer v-for="(node, i) in actions" :key="i" :schema="node" />
    </div>
  </div>
</template>
