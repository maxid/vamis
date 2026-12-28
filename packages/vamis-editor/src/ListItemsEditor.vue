<script setup lang="ts">
import { computed } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import { useEditorTranslate } from './editor-i18n'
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

const translator = useEditorTranslate()
const t: TranslateFn = (key, params) => translator.value(key, params)
const fieldName = computed(() => String(props.schema.name || ''))
const label = computed(() =>
  props.schema.label === false || props.schema.label == null ? '' : String(props.schema.label),
)
const addText = computed(() => (!props.schema.addText || props.schema.addText === '新增' ? t('Editor.common.add') : String(props.schema.addText)))
const addPrefix = computed(() =>
  props.schema.addPrefix !== undefined ? String(props.schema.addPrefix) : '+ ',
)
const emptyText = computed(() => (!props.schema.emptyText || props.schema.emptyText === '暂无项目' ? t('Editor.list.empty') : String(props.schema.emptyText)))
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
function fieldLabel(field: ListItemFieldConfig): string {
  if (typeof field.labelKey === 'string' && field.labelKey) {
    const translated = t(field.labelKey)
    if (translated && translated !== field.labelKey) return translated
  }
  return field.label
}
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
        >{{ fieldLabel(field) }}</span>
        <span v-if="rowActions !== 'none'" class="vamis-list-items-editor__header-cell">{{ t('Editor.list.actionsHeader') }}</span>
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
              >{{ fieldLabel(field) }}</span>
              <Input
                v-if="field.type !== 'select'"
                :model-value="inputValue(row, field.key)"
                class="vamis-list-items-editor__input"
                :class="`vamis-list-items-editor__input--${field.key}`"
                :data-key="field.key"
                :type="field.type === 'number' ? 'number' : 'text'"
                :placeholder="field.placeholder || fieldLabel(field)"
                :aria-label="field.ariaLabel || fieldLabel(field)"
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
                  :aria-label="field.ariaLabel || fieldLabel(field)"
                >
                  <SelectValue :placeholder="field.placeholder || fieldLabel(field)" />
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
                :title="t('Editor.list.moveUp')"
                :aria-label="t('Editor.list.moveUp')"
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
                :title="t('Editor.list.moveDown')"
                :aria-label="t('Editor.list.moveDown')"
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
                :title="t('Editor.common.remove')"
                :aria-label="t('Editor.common.remove')"
                :disabled="locked"
                @click="removeItem(index)"
              >
                {{ t('Editor.common.remove') }}
              </Button>
            </template>
            <template v-else-if="rowActions === 'add-remove'">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                class="vamis-list-items-editor__action vamis-list-items-editor__row-add"
                data-action="insert-after"
                :title="t('Editor.common.add')"
                :aria-label="t('Editor.list.addRow')"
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
                :title="t('Editor.common.remove')"
                :aria-label="t('Editor.list.removeRow')"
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
                :title="t('Editor.common.remove')"
                :aria-label="t('Editor.list.removeRow')"
                :disabled="locked"
                @click="removeItem(index)"
              >
                {{ t('Editor.common.remove') }}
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
