<script setup lang="ts">
import { computed } from 'vue'
import {
  SchemaRenderer,
  eachItemNodes,
  eachList,
  eachRowData,
  useCustomStyle,
  useEnv,
  type CustomStyleClassName,
  type SchemaObject,
} from '@maxid-open/vamis-core'

const props = defineProps<{
  schema: SchemaObject
  data: Record<string, any>
}>()
const env = useEnv()

const list = computed(() => eachList(props.schema, props.data))
const placeholder = computed(() => {
  const raw = props.schema.placeholder
  if (raw == null || raw === '' || raw === 'placeholder.noData' || typeof raw === 'object') {
    return env.translate('placeholder.noData')
  }
  return env.translate(String(raw))
})
const EACH_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  { key: 'baseControlClassName' },
]
const { themeClass } = useCustomStyle(() => props.schema, {
  classNames: EACH_CUSTOM_STYLE_CLASSES,
})

function nodesFor(item: unknown, index: number) {
  return eachItemNodes(props.schema, item, index)
}

function rowData(item: unknown, index: number) {
  return eachRowData(props.schema, item, index)
}
</script>

<template>
  <div
    data-vamis-each
    class="vamis-each"
    :class="themeClass('baseControlClassName')"
  >
    <template v-if="list.length">
      <template v-for="(item, i) in list" :key="i">
        <SchemaRenderer
          v-for="(node, j) in nodesFor(item, i)"
          :key="`${i}-${j}`"
          :schema="node"
          :extra-data="rowData(item, i)"
        />
      </template>
    </template>
    <div v-else class="vamis-each__placeholder">{{ placeholder }}</div>
  </div>
</template>
