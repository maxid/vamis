<script setup lang="ts">
import { computed } from 'vue'
import {
  SchemaRenderer,
  drawerActions,
  drawerBody,
  drawerSizeClass,
  drawerTitle,
  overlayFrameStyle,
  resolveClassName,
  useEnv,
  useData,
  type SchemaObject,
} from '@maxid-open/vamis-core'

const props = defineProps<{ schema: SchemaObject }>()
const env = useEnv()
const data = useData()
const title = computed(() => drawerTitle(props.schema))
const body = computed(() => drawerBody(props.schema))
const actions = computed(() => drawerActions(props.schema, env.translate))
</script>

<template>
  <div
    data-vamis-drawer-inline
    class="border p-5 shadow-sm"
    :class="drawerSizeClass(schema)"
    :style="overlayFrameStyle(schema, 'drawer')"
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
