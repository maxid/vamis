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
  useCustomStyle,
  useEnv,
  useData,
  type CustomStyleClassName,
  type SchemaObject,
} from '@maxid-open/vamis-core'

const props = defineProps<{ schema: SchemaObject }>()
const env = useEnv()
const data = useData()
const title = computed(() => dialogTitle(props.schema))
const body = computed(() => dialogBody(props.schema))
const actions = computed(() => dialogActions(props.schema, false, env.translate))
const DIALOG_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  { key: 'dialogClassName', weights: { default: { important: true } } },
  { key: 'dialogMaskClassName', weights: { default: { important: true } } },
  { key: 'dialogHeaderClassName', weights: { default: { important: true } } },
  { key: 'dialogTitleClassName', weights: { default: { important: true } } },
  { key: 'dialogBodyClassName', weights: { default: { important: true } } },
  { key: 'dialogFooterClassName', weights: { default: { important: true } } },
]
const { themeClass, wrapperClass } = useCustomStyle(() => props.schema, {
  classNames: DIALOG_CUSTOM_STYLE_CLASSES,
})
</script>

<template>
  <div
    data-vamis-dialog-inline
    class="border p-5 shadow-sm"
    :class="[dialogSizeClass(schema), themeClass('dialogClassName'), wrapperClass]"
    :style="overlayFrameStyle(schema, 'dialog')"
  >
    <div
      v-if="title"
      class="mb-3 font-medium"
      :class="[resolveClassName(schema.headerClassName, data), themeClass('dialogHeaderClassName'), themeClass('dialogTitleClassName')]"
    >{{ title }}</div>
    <div
      class="space-y-3"
      :class="[resolveClassName(schema.bodyClassName, data), themeClass('dialogBodyClassName')]"
    >
      <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" />
    </div>
    <div
      v-if="actions.length"
      class="mt-4 flex flex-wrap justify-end gap-2"
      :class="[resolveClassName(schema.footerClassName, data), themeClass('dialogFooterClassName')]"
    >
      <SchemaRenderer v-for="(node, i) in actions" :key="i" :schema="node" />
    </div>
  </div>
</template>
