<script setup lang="ts">
import { computed } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject } from '@maxid-open/vamis-core'
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@maxid-open/vamis-ui'
import type { ListItemFieldConfig, ListItemsLayout, ListItemsRowActions } from './list-items-control'

const props = defineProps<{
  schema: SchemaObject
}>()

const data = useData()
const host = useValueHost()

const fieldName = computed(() => String(props.schema.name || ''))
const label = computed(() =>
  props.schema.label === false || props.schema.label == null ? '' : String(props.schema.label),
)
const addText = computed(() => String(props.schema.addText || '新增'))
const addPrefix = computed(() =>
  props.schema.addPrefix !== undefined ? String(props.schema.addPrefix) : '+ ',
)
const emptyText = computed(() => String(props.schema.emptyText || '暂无项目'))
const showMove = computed(() => props.schema.showMove !== false)
const locked = computed(() => props.schema.disabled === true)
const layout = computed<ListItemsLayout>(() =>
  props.schema.layout === 'table' || props.schema.layout === 'inline'
    ? props.schema.layout
    : 'stacked',
)
const rowActions = computed<ListItemsRowActions>(() => {
  const raw = props.schema.rowActions
  if (raw === 'full' || raw === 'add-remove' || raw === 'remove' || raw === 'none') return raw
  return 'full'
})
const showHeader = computed(() =>
  props.schema.showHeader !== undefined ? props.schema.showHeader === true : layout.value === 'table',
)
const addButtonPrimary = computed(() => props.schema.addButtonPrimary === true)
const horizontalLabel = computed(() => props.schema.horizontalLabel === true)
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

function selectValue(row: unknown, field: ListItemFieldConfig): string {
  const value = inputValue(row, field.key)
  if (value !== '') return value
  return field.defaultValue ?? field.options?.[0]?.value ?? ''
}

function hasSelectOption(field: ListItemFieldConfig, value: string): boolean {
  return (field.options || []).some((opt) => opt.value === value)
}

function commit(next: unknown[]) {
  if (!fieldName.value || locked.value) return
  host?.setValue(fieldName.value, next)
}

function onInput(index: number, field: ListItemFieldConfig, raw: string | number) {
  const text = String(raw ?? '')
  const value = field.type === 'number' && text !== '' ? Number(text) : text
  const next = items.value.slice()
  next[index] = { ...rowRecord(items.value[index]), [field.key]: value }
  commit(next)
}

function onSelect(index: number, field: ListItemFieldConfig, value: unknown) {
  const next = items.value.slice()
  next[index] = { ...rowRecord(items.value[index]), [field.key]: String(value ?? '') }
  commit(next)
}

function buildNewItem(): Record<string, unknown> {
  const defaults = props.schema.itemDefaults
  const clone = defaults && typeof defaults === 'object'
    ? (JSON.parse(JSON.stringify(defaults)) as Record<string, unknown>)
    : {}
  for (const field of fields.value) {
    if (clone[field.key] === undefined && field.defaultValue !== undefined) {
      clone[field.key] = field.defaultValue
    }
  }
  return clone
}

function addItem() {
  commit([...items.value.map(rowRecord), buildNewItem()])
}

function insertAfter(index: number) {
  const next = items.value.map(rowRecord)
  next.splice(index + 1, 0, buildNewItem())
  commit(next)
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
    class="vamis-form-item vamis-list-items-editor"
    :class="[
      `vamis-list-items-editor--${layout}`,
      horizontalLabel ? 'vamis-form-item--horizontal' : 'vamis-form-item--normal',
    ]"
    data-panel-control="list-items-editor"
    :data-layout="layout"
    :data-name="fieldName || undefined"
  >
    <div v-if="label" class="vamis-form-item__label">
      <span class="vamis-form-item__label-inner">{{ label }}</span>
    </div>
    <div class="vamis-list-items-editor__body">
      <div
        v-if="showHeader && (fields.length || rowActions !== 'none')"
        class="vamis-list-items-editor__header"
        data-list-header
      >
        <span
          v-for="field in fields"
          :key="field.key"
          class="vamis-list-items-editor__header-cell"
          :data-key="field.key"
        >{{ field.label }}</span>
        <span v-if="rowActions !== 'none'" class="vamis-list-items-editor__header-cell">操作</span>
      </div>
      <div class="vamis-list-items-editor__list">
        <div
          v-for="(row, index) in items"
          :key="index"
          class="vamis-list-items-editor__row"
          :data-index="index"
        >
          <div class="vamis-list-items-editor__fields" :style="{ '--list-field-count': String(fields.length || 1) }">
            <div
              v-for="field in fields"
              :key="field.key"
              class="vamis-list-items-editor__field"
            >
              <span
                v-if="!showHeader && layout === 'stacked'"
                class="vamis-list-items-editor__field-label"
              >{{ field.label }}</span>
              <Input
                v-if="field.type !== 'select'"
                :model-value="inputValue(row, field.key)"
                class="vamis-list-items-editor__input"
                :class="`vamis-list-items-editor__input--${field.key}`"
                :data-key="field.key"
                :type="field.type === 'number' ? 'number' : 'text'"
                :placeholder="field.placeholder || field.label"
                :aria-label="field.ariaLabel || field.label"
                :disabled="locked"
                @update:model-value="onInput(index, field, $event)"
              />
              <Select
                v-else
                :model-value="selectValue(row, field) || undefined"
                :disabled="locked"
                @update:model-value="onSelect(index, field, $event)"
              >
                <SelectTrigger
                  class="vamis-list-items-editor__select"
                  :class="`vamis-list-items-editor__select--${field.key}`"
                  :data-key="field.key"
                  :aria-label="field.ariaLabel || field.label"
                >
                  <SelectValue :placeholder="field.placeholder || field.label" />
                </SelectTrigger>
                <SelectContent class="z-[2600]">
                  <SelectItem
                    v-if="selectValue(row, field) && !hasSelectOption(field, selectValue(row, field))"
                    :value="selectValue(row, field)"
                  >
                    {{ selectValue(row, field) }}
                  </SelectItem>
                  <SelectItem
                    v-for="opt in field.options || []"
                    :key="opt.value"
                    :value="opt.value"
                  >
                    {{ opt.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div v-if="rowActions !== 'none'" class="vamis-list-items-editor__actions">
            <template v-if="rowActions === 'full'">
              <Button
                v-if="showMove"
                type="button"
                variant="ghost"
                size="xs"
                class="vamis-list-items-editor__action vamis-list-items-editor__move-up"
                data-action="move-up"
                title="上移"
                aria-label="上移"
                :disabled="locked || index === 0"
                @click="moveItem(index, -1)"
              >
                ↑
              </Button>
              <Button
                v-if="showMove"
                type="button"
                variant="ghost"
                size="xs"
                class="vamis-list-items-editor__action vamis-list-items-editor__move-down"
                data-action="move-down"
                title="下移"
                aria-label="下移"
                :disabled="locked || index === items.length - 1"
                @click="moveItem(index, 1)"
              >
                ↓
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                class="vamis-list-items-editor__action vamis-list-items-editor__delete"
                data-action="remove"
                title="删除"
                aria-label="删除"
                :disabled="locked"
                @click="removeItem(index)"
              >
                删除
              </Button>
            </template>
            <template v-else-if="rowActions === 'add-remove'">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                class="vamis-list-items-editor__action vamis-list-items-editor__row-add"
                data-action="insert-after"
                title="新增"
                aria-label="新增一行"
                :disabled="locked"
                @click="insertAfter(index)"
              >
                +
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                class="vamis-list-items-editor__action vamis-list-items-editor__delete"
                data-action="remove"
                title="删除"
                aria-label="删除一行"
                :disabled="locked"
                @click="removeItem(index)"
              >
                -
              </Button>
            </template>
            <template v-else>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                class="vamis-list-items-editor__action vamis-list-items-editor__delete"
                data-action="remove"
                title="删除"
                aria-label="删除一行"
                :disabled="locked"
                @click="removeItem(index)"
              >
                删除
              </Button>
            </template>
          </div>
        </div>
      </div>
      <div v-if="!items.length" class="vamis-list-items-editor__empty">{{ emptyText }}</div>
      <div class="vamis-list-items-editor__footer">
        <Button
          type="button"
          :variant="addButtonPrimary ? 'default' : 'outline'"
          size="sm"
          class="vamis-list-items-editor__add"
          :class="props.schema.addClassName"
          data-action="add"
          :disabled="locked"
          @click="addItem"
        >
          {{ addPrefix }}{{ addText }}
        </Button>
      </div>
    </div>
  </div>
</template>
