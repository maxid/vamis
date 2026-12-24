<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject } from '@maxid-open/vamis-core'
import { Button, Input } from '@maxid-open/vamis-ui'
import {
  cleanKvSource,
  kvSourceToRows,
  rowsToKvObject,
  serializeKvValue,
  type KvRow,
} from './kv-data'

const props = defineProps<{
  schema: SchemaObject
}>()

const data = useData()
const host = useValueHost()

const value = computed(() =>
  props.schema.name ? getByPath(data.value, props.schema.name) : undefined,
)

let rowSeq = 0
function nextRowId(): string {
  rowSeq += 1
  return `kv-row-${rowSeq}`
}

let lastEmittedJson: string | null = null
const rows = ref<KvRow[]>(kvSourceToRows(value.value, nextRowId))

watch(value, (next) => {
  const serialized = serializeKvValue(cleanKvSource(next))
  if (lastEmittedJson !== null && serialized === lastEmittedJson) {
    lastEmittedJson = null
    return
  }
  lastEmittedJson = null
  rows.value = kvSourceToRows(next, nextRowId)
})

function emitRows() {
  const next = rowsToKvObject(rows.value)
  const serialized = serializeKvValue(next)
  if (serialized === serializeKvValue(cleanKvSource(value.value))) return
  lastEmittedJson = serialized
  if (props.schema.name) host?.setValue(props.schema.name, next)
}

function onKeyInput(row: KvRow, raw: string | number) {
  row.key = String(raw)
  emitRows()
}

function onValueInput(row: KvRow, raw: string | number) {
  row.value = String(raw)
  emitRows()
}

function addRow() {
  rows.value.push({ id: nextRowId(), key: '', value: '' })
  emitRows()
}

function removeRow(index: number) {
  rows.value.splice(index, 1)
  emitRows()
}
</script>

<template>
  <div
    class="vamis-editor-kv-editor"
    data-panel-control="kv-data-editor"
    :data-name="schema.name"
  >
    <div class="vamis-editor-kv-header">{{ schema.label || '组件静态数据' }}</div>
    <div class="vamis-editor-kv-body">
      <div v-if="rows.length === 0" class="vamis-editor-kv-empty">{{ '<空>' }}</div>
      <div v-else class="vamis-editor-kv-rows">
        <div
          v-for="(row, index) in rows"
          :key="row.id"
          class="vamis-editor-kv-row"
          :data-index="index"
        >
          <Input
            :model-value="row.key"
            class="vamis-editor-kv-key"
            placeholder="键"
            data-field="key"
            :aria-label="`键 ${index + 1}`"
            @update:model-value="onKeyInput(row, $event)"
          />
          <Input
            :model-value="row.value"
            class="vamis-editor-kv-value"
            placeholder="值"
            data-field="value"
            :aria-label="`值 ${index + 1}`"
            @update:model-value="onValueInput(row, $event)"
          />
          <button
            type="button"
            class="vamis-editor-kv-remove"
            aria-label="删除键值对"
            title="删除"
            @click="removeRow(index)"
          >
            ×
          </button>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        class="vamis-editor-kv-add w-full justify-center"
        aria-label="新增键值对"
        @click="addRow"
      >+ 新增</Button>
    </div>
  </div>
</template>
