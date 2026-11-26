<script setup lang="ts">
import { computed } from 'vue'
import {
  SchemaRenderer,
  applyFormItemDefaults,
  asArray,
  comboApplyRadio,
  comboChildSchema,
  comboItemMode,
  type SchemaObject,
} from '@vamis/core'
import { Button, VamisIcon } from '@vamis/ui'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import NestedFormScope from '../../NestedFormScope.vue'
import FormRow from './FormRow.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue()
const multiple = computed(() => props.schema.multiple === true)
const multiLine = computed(() => props.schema.multiLine === true)
const itemMode = computed(() => comboItemMode(props.schema))
const fields = computed(() => asArray(props.schema.items || props.schema.columns))
const rowNodes = computed(() => fields.value.map((node) => comboChildSchema(node, itemMode.value)))

const rows = computed<Record<string, any>[]>(() => {
  const value = props.schema.name ? fieldApi.getValue(props.schema.name) : undefined
  const withDefaults = (row: Record<string, any>) => applyFormItemDefaults(
    fields.value.filter((node): node is SchemaObject => !!node && typeof node === 'object'),
    row,
  )
  if (multiple.value) {
    const list = Array.isArray(value) && value.length ? (value as Record<string, any>[]) : [{}]
    return list.map(withDefaults)
  }
  return [withDefaults(value && typeof value === 'object' ? (value as Record<string, any>) : {})]
})

function persist(next: Record<string, any>[]) {
  if (!props.schema.name) return
  fieldApi.setValue(props.schema.name, multiple.value ? next : next[0] || {})
}

function add() {
  persist([...rows.value.map((row) => ({ ...row })), {}])
}

function remove(index: number) {
  const next = rows.value.filter((_, i) => i !== index)
  persist(next.length ? next : [{}])
}

function persistCurrent() {
  persist(rows.value.map((row) => ({ ...row })))
}

function handleRadioChange(ctx: {
  index: number
  name: string
  trueValue: unknown
  falseValue: unknown
}) {
  if (!multiple.value || props.disabled || !ctx.name) return
  const next = comboApplyRadio(rows.value, ctx.index, ctx.name, ctx.trueValue, ctx.falseValue)
  if (!next) return
  persist(next)
  return false
}
</script>

<template>
  <FormItem :schema="schema">
    <div
      class="vamis-combo"
      :class="multiLine ? 'vamis-combo--ver' : 'vamis-combo--hor'"
    >
      <div class="vamis-combo-items">
        <div
          v-for="(row, i) in rows"
          :key="i"
          class="vamis-combo-item"
        >
          <div class="vamis-combo-item-inner">
            <NestedFormScope
              :row="row"
              :index="i"
              :persist="persistCurrent"
              :mode="itemMode"
              :on-radio-change="handleRadioChange"
            >
              <FormRow
                v-if="itemMode === 'row'"
                :nodes="rowNodes"
                :extra-data="row"
              />
              <template v-else>
                <SchemaRenderer
                  v-for="(node, fi) in rowNodes"
                  :key="fi"
                  :schema="node"
                  :extra-data="row"
                />
              </template>
            </NestedFormScope>
          </div>
          <button
            v-if="multiple && rows.length > 1"
            type="button"
            class="vamis-combo-del"
            :disabled="disabled"
            aria-label="删除"
            title="删除"
            @click="remove(i)"
          >
            <VamisIcon name="status-close" />
          </button>
        </div>
      </div>
      <Button
        v-if="multiple"
        class="vamis-combo-add"
        type="button"
        size="default"
        variant="outline"
        :disabled="disabled"
        @click="add"
      >
        <VamisIcon name="plus-fine" />
        <span>新增</span>
      </Button>
    </div>
  </FormItem>
</template>
