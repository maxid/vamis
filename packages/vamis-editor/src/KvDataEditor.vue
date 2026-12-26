<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import { useEditorTranslate } from './editor-i18n'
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

const translator = useEditorTranslate()
const t: TranslateFn = (key, params) => translator.value(key, params)
const headerLabel = computed(() =>
  !props.schema.label || props.schema.label === '组件静态数据'
    ? t('Editor.kv.defaultLabel')
    : String(props.schema.label),
)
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
    <div class="vamis-editor-kv-header">{{ headerLabel }}</div>
    <div class="vamis-editor-kv-body">
      <div v-if="rows.length === 0" class="vamis-editor-kv-empty">{{ t('Editor.kv.empty') }}</div>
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
            :placeholder="t('Editor.kv.keyPlaceholder')"
            data-field="key"
            :aria-label="t('Editor.kv.keyAria', { index: index + 1 })"
            @update:model-value="onKeyInput(row, $event)"
          />
          <Input
            :model-value="row.value"
            class="vamis-editor-kv-value"
            :placeholder="t('Editor.kv.valuePlaceholder')"
            data-field="value"
            :aria-label="t('Editor.kv.valueAria', { index: index + 1 })"
            @update:model-value="onValueInput(row, $event)"
          />
          <button
            type="button"
            class="vamis-editor-kv-remove"
            :aria-label="t('Editor.api.removeKvAria')"
            :title="t('Editor.common.remove')"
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
        :aria-label="t('Editor.kv.addAria')"
        @click="addRow"
      >{{ t('Editor.kv.addButton') }}</Button>
    </div>
  </div>
</template>
