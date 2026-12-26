<script setup lang="ts">
import { computed } from 'vue'
import type { TranslateFn } from '@maxid-open/vamis-core'
import { useEditorTranslate } from './editor-i18n'
import { Button, Input, Textarea, VamisSwitch } from '@maxid-open/vamis-ui'
import {
  kvRowsToObject,
  toggleKvGroupDraft,
  type ApiKvGroupDraft,
  type ApiKvRow,
  type KvGroupKey,
} from './api-config'

const props = withDefaults(
  defineProps<{
    label: string
    field: KvGroupKey
    group: ApiKvGroupDraft
    helpText?: string
    tip?: string
    suggestions?: string[]
    error?: string
  }>(),
  { helpText: '', tip: '', suggestions: () => [], error: '' },
)

const translator = useEditorTranslate()
const t: TranslateFn = (key, params) => translator.value(key, params)

let seq = 0
let groupSeq = 0
function nextId() {
  seq += 1
  return `api-kv-${props.field}-${seq}`
}

const groupUid = ++groupSeq
const datalistId = computed(() => `api-datalist-${props.field}-${groupUid}`)

function onSwitch(on: boolean) {
  toggleKvGroupDraft(props.group, props.field, on)
  for (const row of props.group.rows) {
    if (!row.id) row.id = nextId()
  }
}

function onKey(row: ApiKvRow, value: string | number) {
  row.key = String(value ?? '')
  props.group.touched = true
  props.group.jsonText = JSON.stringify(kvRowsToObject(props.group.rows), null, 2)
}

function onValue(row: ApiKvRow, value: string | number) {
  row.value = String(value ?? '')
  props.group.touched = true
  props.group.jsonText = JSON.stringify(kvRowsToObject(props.group.rows), null, 2)
}

function addRow() {
  props.group.rows.push({ id: nextId(), key: '', value: '' })
  props.group.touched = true
}

function removeRow(index: number) {
  props.group.rows.splice(index, 1)
  props.group.touched = true
  props.group.jsonText = JSON.stringify(kvRowsToObject(props.group.rows), null, 2)
}

function switchMode() {
  if (props.group.mode === 'kv') {
    const obj = kvRowsToObject(props.group.rows)
    props.group.jsonText = Object.keys(obj).length ? JSON.stringify(obj, null, 2) : ''
    props.group.mode = 'json'
  } else {
    try {
      const parsed = JSON.parse(props.group.jsonText || '{}')
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        props.group.rows = Object.entries(parsed as Record<string, unknown>).map(([key, value]) => ({
          id: nextId(),
          key,
          value: typeof value === 'string' ? value : JSON.stringify(value),
        }))
      }
    } catch {
      return
    }
    props.group.mode = 'kv'
  }
  props.group.touched = true
}

function onJsonText(value: string | number) {
  props.group.jsonText = String(value ?? '')
  props.group.touched = true
}
</script>

<template>
  <div class="vamis-api-group" :data-field-group="field">
    <div class="vamis-api-field" :data-api-field="field">
      <div class="vamis-api-field__label">
        <span :title="tip || undefined">{{ label }}</span>
      </div>
      <div class="vamis-api-field__control vamis-api-field__control--switch">
        <VamisSwitch
          :model-value="group.enabled"
          :aria-label="label"
          :data-switch-for="field"
          @update:model-value="onSwitch"
        />
      </div>
    </div>
    <div v-if="group.enabled" class="vamis-api-group__body" :data-kv-body="field">
      <div class="vamis-api-group__toolbar">
        <Button
          type="button"
          variant="link"
          size="sm"
          class="vamis-api-mode-btn"
          :data-mode-toggle="field"
          @click="switchMode"
        >
          {{ group.mode === 'json' ? t('Editor.api.kvMode') : t('Editor.api.jsonMode') }}
        </Button>
      </div>
      <template v-if="group.mode === 'kv'">
        <div v-if="group.rows.length === 0" class="vamis-api-kv__empty">{{ t('Editor.api.kvEmpty') }}</div>
        <div
          v-for="(row, index) in group.rows"
          :key="row.id ?? index"
          class="vamis-api-kv__row"
          :data-index="index"
        >
          <Input
            :model-value="row.key"
            data-field="key"
            placeholder="Key"
            aria-label="Key"
            :list="suggestions.length ? datalistId : undefined"
            class="vamis-api-kv__key"
            @update:model-value="onKey(row, $event)"
          />
          <Input
            :model-value="row.value"
            data-field="value"
            placeholder="Value"
            aria-label="Value"
            class="vamis-api-kv__value"
            @update:model-value="onValue(row, $event)"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            class="vamis-api-kv__remove"
            :aria-label="t('Editor.api.removeKvAria')"
            :title="t('Editor.common.remove')"
            @click="removeRow(index)"
          >
            ×
          </Button>
        </div>
        <datalist v-if="suggestions.length" :id="datalistId">
          <option v-for="item in suggestions" :key="item" :value="item" />
        </datalist>
        <div class="vamis-api-kv__footer">
          <Button
            type="button"
            variant="outline"
            size="sm"
            class="vamis-api-kv__add"
            :data-add-kv="field"
            @click="addRow"
          >
            {{ t('Editor.common.add') }}
          </Button>
        </div>
      </template>
      <template v-else>
        <Textarea
          :model-value="group.jsonText"
          rows="5"
          class="vamis-api-json-textarea font-mono text-xs"
          :data-field="`${field}-json`"
          :data-json-field="field"
          :aria-label="`${label} JSON`"
          placeholder="{ }"
          @update:model-value="onJsonText"
        />
      </template>
      <p v-if="error" class="vamis-api-field__error" :data-error-for="field">{{ error }}</p>
      <p v-if="helpText" class="vamis-api-help">{{ helpText }}</p>
    </div>
  </div>
</template>
