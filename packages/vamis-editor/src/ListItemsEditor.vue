<script setup lang="ts">
import { computed } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject } from '@maxid-open/vamis-core'
import type { ListItemFieldConfig } from './list-items-control'

const props = defineProps<{
  schema: SchemaObject
}>()

const data = useData()
const host = useValueHost()

const fieldName = computed(() => String(props.schema.name || ''))
const label = computed(() => (props.schema.label == null ? '' : String(props.schema.label)))
const addText = computed(() => String(props.schema.addText || '新增'))
const emptyText = computed(() => String(props.schema.emptyText || '暂无项目'))
const showMove = computed(() => props.schema.showMove !== false)
const locked = computed(() => props.schema.disabled === true)
const fields = computed<ListItemFieldConfig[]>(() =>
  Array.isArray(props.schema.fields) ? (props.schema.fields as ListItemFieldConfig[]) : [],
)
const items = computed<unknown[]>(() => {
  const raw = fieldName.value ? getByPath(data.value, fieldName.value) : undefined
  return Array.isArray(raw) ? raw : []
})

function rowRecord(row: unknown): Record<string, unknown> {
  if (row && typeof row === 'object' && !Array.isArray(row)) return { ...(row as Record<string, unknown>) }
  return { label: row == null ? '' : String(row), value: row ?? '' }
}

function inputValue(row: unknown, key: string): string {
  const value = row && typeof row === 'object' ? (row as Record<string, unknown>)[key] : undefined
  if (value !== undefined) return value == null ? '' : String(value)
  if (row != null && typeof row !== 'object' && (key === 'label' || key === 'value')) return String(row)
  return ''
}

function commit(next: unknown[]) {
  if (!fieldName.value || locked.value) return
  host?.setValue(fieldName.value, next)
}

function onInput(index: number, field: ListItemFieldConfig, event: Event) {
  const raw = (event.target as HTMLInputElement | null)?.value ?? ''
  const value = field.type === 'number' && raw !== '' ? Number(raw) : raw
  const next = items.value.slice()
  next[index] = { ...rowRecord(items.value[index]), [field.key]: value }
  commit(next)
}

function addItem() {
  const defaults = props.schema.itemDefaults
  const clone = defaults && typeof defaults === 'object'
    ? (JSON.parse(JSON.stringify(defaults)) as Record<string, unknown>)
    : {}
  commit([...items.value.map(rowRecord), clone])
}

function removeItem(index: number) {
  commit(items.value.filter((_, i) => i !== index))
}

function moveItem(index: number, offset: number) {
  const target = index + offset
  if (target < 0 || target >= items.value.length) return
  const next = items.value.slice()
  const current = next[index]
  next[index] = next[target]
  next[target] = current
  commit(next)
}
</script>

<template>
  <div
    class="vamis-form-item vamis-form-item--normal vamis-list-items-editor"
    data-panel-control="list-items-editor"
    :data-name="fieldName || undefined"
  >
    <div v-if="label" class="vamis-form-item__label">
      <span class="vamis-form-item__label-inner">{{ label }}</span>
    </div>
    <div class="vamis-list-items-editor__body">
      <div class="vamis-list-items-editor__list">
        <div
          v-for="(row, index) in items"
          :key="index"
          class="vamis-list-items-editor__row"
          :data-index="index"
        >
          <div class="vamis-list-items-editor__fields">
            <label
              v-for="field in fields"
              :key="field.key"
              class="vamis-list-items-editor__field"
            >
              <span class="vamis-list-items-editor__field-label">{{ field.label }}</span>
              <input
                class="vamis-list-items-editor__input"
                :class="`vamis-list-items-editor__input--${field.key}`"
                :data-key="field.key"
                :type="field.type === 'number' ? 'number' : 'text'"
                :value="inputValue(row, field.key)"
                :placeholder="field.placeholder || field.label"
                :disabled="locked"
                @input="onInput(index, field, $event)"
              />
            </label>
          </div>
          <div class="vamis-list-items-editor__actions">
            <button
              v-if="showMove"
              type="button"
              class="vamis-list-items-editor__action vamis-list-items-editor__move-up"
              data-action="move-up"
              title="上移"
              aria-label="上移"
              :disabled="locked || index === 0"
              @click="moveItem(index, -1)"
            >
              ↑
            </button>
            <button
              v-if="showMove"
              type="button"
              class="vamis-list-items-editor__action vamis-list-items-editor__move-down"
              data-action="move-down"
              title="下移"
              aria-label="下移"
              :disabled="locked || index === items.length - 1"
              @click="moveItem(index, 1)"
            >
              ↓
            </button>
            <button
              type="button"
              class="vamis-list-items-editor__action vamis-list-items-editor__delete"
              data-action="remove"
              title="删除"
              aria-label="删除"
              :disabled="locked"
              @click="removeItem(index)"
            >
              删除
            </button>
          </div>
        </div>
      </div>
      <div v-if="!items.length" class="vamis-list-items-editor__empty">{{ emptyText }}</div>
      <button
        type="button"
        class="vamis-list-items-editor__add"
        data-action="add"
        :disabled="locked"
        @click="addItem"
      >
        + {{ addText }}
      </button>
    </div>
  </div>
</template>
