<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Button, VamisCaret } from '@vamis/ui'
import { disableComboUniqueOptions, resolveClassName, useData, type SchemaObject } from '@vamis/core'
import { useComboUnique, useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import { dumpJoined, normalizeOptions, optionValuesEqual, parseJoined, type OptionItem } from '../../options'
import VamisOverlay from '../../overlay/VamisOverlay.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const data = useData()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const comboUnique = useComboUnique()
const rootEl = ref<HTMLElement | null>(null)
const open = ref(false)
const path = ref<OptionItem[]>([])
const tree = computed(() => {
  const nodes = normalizeOptions(props.schema.options)
  const name = props.schema.name ? String(props.schema.name) : ''
  if (props.schema.unique !== true || !comboUnique || !name) return nodes
  return disableComboUniqueOptions(nodes, comboUnique.usedValues(name))
})
const columns = computed(() => {
  const cols: OptionItem[][] = [tree.value]
  let nodes = tree.value
  for (const node of path.value) {
    const hit = nodes.find((item) => optionValuesEqual(item.value, node.value))
    if (!hit?.children?.length) break
    cols.push(hit.children)
    nodes = hit.children
  }
  return cols.filter((col) => col.length)
})
const selected = computed({
  get: () => parseJoined(props.schema.name ? fieldApi.getValue(props.schema.name) : '', false, true),
  set: (values: unknown[]) => props.schema.name && fieldApi.setValue(props.schema.name, dumpJoined(values, false, true)),
})
const label = computed(() => {
  if (path.value.length) return path.value.map((item) => item.label).join(' / ')
  const value = selected.value[0]
  return value == null || value === '' ? props.schema.placeholder || '请选择' : String(value)
})

function pick(item: OptionItem, depth: number) {
  if (item.disabled && !item.children?.length) return
  path.value = [...path.value.slice(0, depth), item]
  if (item.children?.length) return
  if (item.disabled) return
  selected.value = [item.value]
  open.value = false
}

function isActive(item: OptionItem, depth: number) {
  return path.value[depth] ? optionValuesEqual(path.value[depth].value, item.value) : optionValuesEqual(selected.value[0], item.value)
}

function toggle() {
  open.value = !open.value
  if (!open.value) return
  path.value = []
}

watch(
  () => [
    props.schema.unique === true,
    props.schema.name ? String(props.schema.name) : '',
    tree.value,
    selected.value.length,
  ] as const,
  ([unique, field, opts, count], prev) => {
    if (prev?.[1] && prev[1] !== field) comboUnique?.unbindOptions(prev[1])
    if (!comboUnique || unique !== true || !field) {
      if (field) comboUnique?.unbindOptions(field)
      return
    }
    comboUnique.bindOptions(field, opts, count)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  const name = props.schema.name ? String(props.schema.name) : ''
  if (name) comboUnique?.unbindOptions(name)
})
</script>

<template>
  <FormItem :schema="schema">
    <div ref="rootEl" class="relative">
      <Button type="button" variant="outline" class="w-full justify-between" :disabled="disabled" @click="toggle">
        <span class="truncate">{{ label }}</span>
        <span class="vamis-nested-select__hint">级联</span>
      </Button>
      <VamisOverlay
        :show="open"
        :target="rootEl"
        :gap="4"
        layer-class="vamis-overlay--popover"
        @outside="open = false"
      >
        <div class="vamis-nested-select__menu" :class="resolveClassName(schema.menuClassName, data)">
          <ul v-for="(col, depth) in columns" :key="depth" class="vamis-nested-select__col">
            <li v-for="item in col" :key="String(item.value)">
              <button
                type="button"
                class="vamis-nested-select__option"
                :class="{
                  'is-active': isActive(item, depth),
                  'is-disabled': item.disabled,
                }"
                :disabled="item.disabled && !item.children?.length"
                @click="pick(item, depth)"
              >
                <span>{{ item.label }}</span>
                <VamisCaret v-if="item.children?.length" variant="tree" class="vamis-nested-select__caret" />
              </button>
            </li>
          </ul>
        </div>
      </VamisOverlay>
    </div>
  </FormItem>
</template>
