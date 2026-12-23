<script setup lang="ts">
import { computed, toRef } from 'vue'
import { VamisIcon } from '@vamis/ui'
import {
  evalExpression,
  isAllSelected,
  optionValuesEqual,
  resolveClassName,
  useData,
  useEnv,
  type OptionItem,
  type SchemaObject,
} from '@vamis/core'
import { useOptionsControl } from '../../optionsControl'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()

const env = useEnv()
const data = useData()
const schemaRef = toRef(props, 'schema')
const locked = computed(() => {
  if (props.disabled || props.schema.readOnly === true) return true
  if (typeof props.schema.readOnlyOn === 'string') return evalExpression(props.schema.readOnlyOn, data.value)
  return false
})
const ctl = useOptionsControl(schemaRef, locked)
const buttonMode = computed(() => props.schema.optionType === 'button')
const inline = computed(() => props.schema.inline !== false)
const checkAllLabel = computed(() =>
  props.schema.checkAllText != null
    ? String(props.schema.checkAllText)
    : env.translate('Checkboxes.selectAll'),
)
const showCheckAll = computed(
  () => props.schema.checkAll === true && !buttonMode.value && ctl.options.value.length > 0,
)
const allOn = computed(() =>
  isAllSelected(ctl.selected.value, ctl.options.value, ctl.config.value.valueField),
)
const anyChecked = computed(() => ctl.selected.value.length > 0)
const allPartial = computed(() => anyChecked.value && !allOn.value)

type Cell = { key: string; kind: 'all' } | { key: string; kind: 'option'; option: OptionItem }

const cells = computed<Cell[]>(() => {
  const list: Cell[] = []
  if (showCheckAll.value) list.push({ key: 'checkall', kind: 'all' })
  for (const option of ctl.options.value) {
    if (Array.isArray(option.children)) continue
    list.push({ key: `opt-${String(option.value)}`, kind: 'option', option })
  }
  return list
})

const rows = computed(() => {
  const count = props.schema.columnsCount
  if (Array.isArray(count) && count.length) {
    const slots = Math.max(...count.map((item) => Number(item)).filter((item) => Number.isFinite(item) && item > 0), 1)
    const out: Cell[][] = []
    let index = 0
    for (const raw of count) {
      const size = Number(raw)
      if (!Number.isFinite(size) || size <= 0) continue
      const row = cells.value.slice(index, index + size)
      if (row.length) out.push(row)
      index += size
    }
    if (index < cells.value.length) out.push(cells.value.slice(index))
    return { slots, rows: out.length ? out : [cells.value] }
  }
  const columns = Number(count)
  if (Number.isFinite(columns) && columns > 1) {
    const out: Cell[][] = []
    for (let index = 0; index < cells.value.length; index += columns) {
      out.push(cells.value.slice(index, index + columns))
    }
    return { slots: columns, rows: out }
  }
  return { slots: 0, rows: [cells.value] }
})

function rowStyle(slots: number) {
  return slots > 1 ? { gridTemplateColumns: `repeat(${slots}, minmax(0, 1fr))` } : undefined
}

function picked(option: OptionItem) {
  const field = ctl.config.value.valueField
  return ctl.selected.value.some((item) => optionValuesEqual(item.value, option.value, field))
}

function onOption(option: OptionItem) {
  if (option.disabled || locked.value) return
  void ctl.toggle(option)
}

function onCheckAll() {
  if (locked.value) return
  void ctl.toggleAll()
}
</script>

<template>
  <FormItem :schema="schema">
    <div
      class="vamis-checkboxes"
      :class="{ 'is-inline': inline, 'is-button': buttonMode, 'is-columns': rows.slots > 1 }"
    >
      <span v-if="!cells.length && !ctl.loading.value" class="vamis-checkboxes__empty">
        {{ env.translate('placeholder.noOption') }}
      </span>
      <div
        v-for="(row, index) in rows.rows"
        :key="index"
        :class="rows.slots > 1 ? 'vamis-checkboxes__row' : 'vamis-checkboxes__flow'"
        :style="rowStyle(rows.slots)"
      >
        <template v-for="cell in row" :key="cell.key">
          <label
            v-if="cell.kind === 'all'"
            class="vamis-checkbox-option"
            :class="[
              { 'is-disabled': locked, 'is-checked': anyChecked, 'is-partial': allPartial },
              resolveClassName(schema.itemClassName, data),
            ]"
            @click.prevent="onCheckAll"
          >
            <input
              class="vamis-checkbox__native"
              type="checkbox"
              :checked="anyChecked"
              :disabled="locked"
              tabindex="-1"
            />
            <i
              class="vamis-checkbox__mark"
              data-slot="checkbox"
              :class="{ 'is-checked': anyChecked, 'is-partial': allPartial, 'is-disabled': locked }"
              aria-hidden="true"
            >
              <VamisIcon name="checkbox-check" class="vamis-checkbox__icon vamis-checkbox__icon--check" />
              <VamisIcon name="checkbox-partial" class="vamis-checkbox__icon vamis-checkbox__icon--partial" />
            </i>
            <span :class="resolveClassName(schema.labelClassName, data)">{{ checkAllLabel }}</span>
          </label>
          <label
            v-else-if="buttonMode"
            class="vamis-checkbox--button"
            :class="[
              { 'is-checked': picked(cell.option), 'is-disabled': locked || cell.option.disabled === true },
              resolveClassName(schema.itemClassName, data),
            ]"
            @click.prevent="onOption(cell.option)"
          >
            <input
              class="vamis-checkbox__native"
              type="checkbox"
              :checked="picked(cell.option)"
              :disabled="locked || cell.option.disabled === true"
              tabindex="-1"
            />
            <i class="vamis-checkbox__corner" aria-hidden="true">
              <VamisIcon name="checkbox-check" class="vamis-checkbox__icon" />
            </i>
            <span :class="resolveClassName(schema.labelClassName, data)">{{ cell.option.label }}</span>
          </label>
          <label
            v-else
            class="vamis-checkbox-option"
            :class="[
              {
                'is-checked': picked(cell.option),
                'is-disabled': locked || cell.option.disabled === true,
              },
              resolveClassName(schema.itemClassName, data),
            ]"
            @click.prevent="onOption(cell.option)"
          >
            <input
              class="vamis-checkbox__native"
              type="checkbox"
              :checked="picked(cell.option)"
              :disabled="locked || cell.option.disabled === true"
              tabindex="-1"
            />
            <i
              class="vamis-checkbox__mark"
              data-slot="checkbox"
              :class="{
                'is-checked': picked(cell.option),
                'is-disabled': locked || cell.option.disabled === true,
              }"
              aria-hidden="true"
            >
              <VamisIcon name="checkbox-check" class="vamis-checkbox__icon vamis-checkbox__icon--check" />
              <VamisIcon name="checkbox-partial" class="vamis-checkbox__icon vamis-checkbox__icon--partial" />
            </i>
            <span :class="resolveClassName(schema.labelClassName, data)">{{ cell.option.label }}</span>
          </label>
        </template>
      </div>
    </div>
  </FormItem>
</template>
