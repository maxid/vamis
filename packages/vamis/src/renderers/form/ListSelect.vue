<script setup lang="ts">
import { computed, toRef } from 'vue'
import {
  SchemaRenderer,
  evalExpression,
  filterTpl,
  useData,
  type OptionItem,
  type SchemaObject,
} from '@vamis/core'
import { useOptionsControl } from '../../optionsControl'
import { useForm } from '../../formContext'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()

const data = useData()
const form = useForm()
const schemaRef = toRef(props, 'schema')
const locked = computed(() => {
  if (props.disabled || props.schema.readOnly === true) return true
  if (typeof props.schema.readOnlyOn === 'string') return evalExpression(props.schema.readOnlyOn, data.value)
  return false
})
const ctl = useOptionsControl(schemaRef, locked)
const listClassName = computed(() => (props.schema.listClassName != null ? String(props.schema.listClassName) : ''))
const imageClassName = computed(() => (props.schema.imageClassName != null ? String(props.schema.imageClassName) : ''))
const placeholder = computed(() => (props.schema.placeholder != null ? String(props.schema.placeholder) : ''))

function isActive(option: OptionItem) {
  return ctl.selected.value.some((item) => String(item.value) === String(option.value))
}

function labelOf(option: OptionItem) {
  const label = option.label == null ? '' : String(option.label)
  return filterTpl(label, { ...data.value, ...option })
}

function imageOf(option: OptionItem) {
  const image = option.image
  return typeof image === 'string' && image ? image : ''
}

function itemSchema(option: OptionItem): SchemaObject | null {
  const active = isActive(option)
  const custom = active ? props.schema.activeItemSchema ?? props.schema.itemSchema : props.schema.itemSchema
  if (custom && typeof custom === 'object') return custom as SchemaObject
  const body = option.body
  if (body && typeof body === 'object') return body as SchemaObject
  return null
}

function onClick(event: MouseEvent, option: OptionItem) {
  const target = event.target
  if (target instanceof Element && target.closest('a,button')) return
  if (option.disabled || locked.value) return
  void ctl.toggle(option)
}

function onDblClick(option: OptionItem) {
  if (props.schema.submitOnDBClick !== true || option.disabled || locked.value) return
  void ctl.toggle(option).then(() => form?.submit())
}
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-list-select">
      <div v-if="ctl.options.value.length" class="vamis-list-select__items" :class="listClassName">
        <div
          v-for="(option, index) in ctl.options.value"
          :key="`${index}-${String(option.value)}`"
          class="vamis-list-select__item"
          :class="{
            'is-active': isActive(option),
            'is-disabled': !!option.disabled || locked,
          }"
          @click="onClick($event, option)"
          @dblclick="onDblClick(option)"
        >
          <SchemaRenderer
            v-if="itemSchema(option)"
            :schema="itemSchema(option)!"
            :extra-data="option"
            :disabled="locked || !!option.disabled"
          />
          <template v-else>
            <div v-if="imageOf(option)" class="vamis-list-select__image" :class="imageClassName">
              <img :src="imageOf(option)" :alt="labelOf(option)" />
            </div>
            <div v-if="labelOf(option)" class="vamis-list-select__label">{{ labelOf(option) }}</div>
          </template>
        </div>
      </div>
      <span v-else-if="placeholder" class="vamis-list-select__placeholder">{{ placeholder }}</span>
    </div>
  </FormItem>
</template>
