<script setup lang="ts">
import { computed, toRef } from 'vue'
import {
  SchemaRenderer,
  evalExpression,
  filterTpl,
  formItemStatic,
  statusStaticOf,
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
const isStatic = computed(() =>
  formItemStatic(
    props.schema,
    data.value,
    form?.isStatic?.() === true,
    statusStaticOf(props.schema, data.value),
  ),
)
const cards = computed(() => (isStatic.value ? ctl.selected.value : ctl.options.value))
const staticPlaceholder = computed(() =>
  props.schema.staticPlaceholder != null && props.schema.staticPlaceholder !== ''
    ? String(props.schema.staticPlaceholder)
    : '-',
)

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

function schemaItem(option: OptionItem): SchemaObject | null {
  const active = isActive(option) && !isStatic.value
  const custom = active
    ? props.schema.activeItemSchema ?? props.schema.itemSchema
    : props.schema.itemSchema
  if (custom && typeof custom === 'object' && !Array.isArray(custom)) return custom as SchemaObject
  return null
}

function cardNode(option: OptionItem): SchemaObject | null {
  const custom = schemaItem(option)
  if (custom) return custom
  const body = option.body
  if (typeof body === 'string' && body) return { type: 'tpl', tpl: body }
  if (body && typeof body === 'object' && !Array.isArray(body)) return body as SchemaObject
  return null
}

function cardLabel(option: OptionItem, index: number) {
  const label = labelOf(option)
  if (label) return label
  return isStatic.value ? `选项${index + 1}` : ''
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
      <div
        v-if="cards.length"
        class="vamis-list-select__items"
        :class="[listClassName, { 'is-static': isStatic }]"
      >
        <div
          v-for="(option, index) in cards"
          :key="`${index}-${String(option.value)}`"
          class="vamis-list-select__item"
          :class="{
            'is-active': !isStatic && isActive(option),
            'is-disabled': !isStatic && (!!option.disabled || locked),
            'is-custom': !!schemaItem(option),
            'is-static': isStatic,
          }"
          @click="isStatic ? undefined : onClick($event, option)"
          @dblclick="isStatic ? undefined : onDblClick(option)"
        >
          <SchemaRenderer
            v-if="cardNode(option)"
            :schema="cardNode(option)!"
            :extra-data="option"
            :disabled="isStatic || locked || !!option.disabled"
          />
          <template v-else>
            <div v-if="imageOf(option)" class="vamis-list-select__image" :class="imageClassName">
              <img :src="imageOf(option)" :alt="cardLabel(option, index)" />
            </div>
            <div v-if="cardLabel(option, index)" class="vamis-list-select__label">{{ cardLabel(option, index) }}</div>
          </template>
        </div>
      </div>
      <span v-else-if="isStatic" class="vamis-list-select__placeholder">{{ staticPlaceholder }}</span>
      <span v-else-if="placeholder" class="vamis-list-select__placeholder">{{ placeholder }}</span>
    </div>
  </FormItem>
</template>
