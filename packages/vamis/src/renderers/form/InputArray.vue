<script setup lang="ts">
import { computed } from 'vue'
import { SchemaRenderer, asArray, flattenArrayRows, inflateArrayRows, type SchemaObject } from '@vamis/core'
import { Button } from '@vamis/ui'
import { useFieldValue } from '../../formContext'
import FormItem from '../FormItem.vue'
import NestedFormScope from '../../NestedFormScope.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const fieldApi = useFieldValue(() => props.schema)
const item = computed(() => {
  const raw = asArray(props.schema.items || props.schema.item)
  const first = (raw[0] && typeof raw[0] === 'object' ? raw[0] : { type: 'input-text', name: 'item' }) as SchemaObject
  return { ...first, name: first.name || 'item', label: false as const }
})
const fieldName = computed(() => String(item.value.name || 'item'))
const flat = computed(() => props.schema.flat !== false)
const addable = computed(() => props.schema.addable !== false)
const removable = computed(() => props.schema.removable !== false)
const minLength = computed(() => {
  const value = Number(props.schema.minLength)
  return Number.isFinite(value) && value > 0 ? value : 0
})
const maxLength = computed(() => {
  const value = Number(props.schema.maxLength)
  return Number.isFinite(value) && value >= 0 ? value : Number.POSITIVE_INFINITY
})
const addButtonText = computed(() =>
  props.schema.addButtonText != null ? String(props.schema.addButtonText) : '新增',
)

const rows = computed<Record<string, any>[]>(() =>
  inflateArrayRows(props.schema.name ? fieldApi.getValue(props.schema.name) : undefined, fieldName.value) as Record<string, any>[],
)

function persist(next: Record<string, any>[]) {
  if (!props.schema.name) return
  fieldApi.setValue(props.schema.name, flattenArrayRows(next, fieldName.value, flat.value))
}

function newRow(): Record<string, any> {
  const scaffold = props.schema.scaffold
  if (scaffold && typeof scaffold === 'object' && !Array.isArray(scaffold)) {
    return { ...(scaffold as Record<string, any>) }
  }
  if (scaffold === undefined) return {}
  return { [fieldName.value]: scaffold }
}

function add() {
  if (!addable.value || rows.value.length >= maxLength.value) return
  persist([...rows.value.map((row) => ({ ...row })), newRow()])
}

function remove(index: number) {
  if (!removable.value || rows.value.length <= minLength.value) return
  persist(rows.value.filter((_, i) => i !== index).map((row) => ({ ...row })))
}

function persistCurrent() {
  persist(rows.value.map((row) => ({ ...row })))
}
</script>

<template>
  <FormItem :schema="schema">
    <div data-vamis-input-array class="space-y-2">
      <div v-for="(row, i) in rows" :key="i" class="flex items-start gap-2">
        <div class="min-w-0 flex-1">
          <NestedFormScope :row="row" :persist="persistCurrent">
            <SchemaRenderer :schema="item" :disabled="disabled" />
          </NestedFormScope>
        </div>
        <Button
          v-if="removable && rows.length > minLength"
          type="button"
          size="sm"
          variant="ghost"
          :disabled="disabled"
          @click="remove(i)"
        >
          删
        </Button>
      </div>
      <Button
        v-if="addable && rows.length < maxLength"
        type="button"
        size="sm"
        variant="outline"
        :disabled="disabled"
        @click="add"
      >
        {{ addButtonText }}
      </Button>
    </div>
  </FormItem>
</template>
