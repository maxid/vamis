<script setup lang="ts">
import { computed, toRef } from 'vue'
import { Button, levelToVariant, sizeToButtonSize } from '@vamis/ui'
import {
  evalExpression,
  optionValuesEqual,
  resolveClassName,
  useData,
  type OptionItem,
  type SchemaObject,
} from '@vamis/core'
import { useOptionsControl } from '../../optionsControl'
import FormItem from '../FormItem.vue'
import BadgeHost from '../BadgeHost.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()

const data = useData()
const schemaRef = toRef(props, 'schema')
const locked = computed(() => {
  if (props.disabled || props.schema.readOnly === true) return true
  if (typeof props.schema.readOnlyOn === 'string') return evalExpression(props.schema.readOnlyOn, data.value)
  return false
})
const ctl = useOptionsControl(schemaRef, locked)
const options = ctl.options
const selected = ctl.selected
const multiple = computed(() => ctl.config.value.multiple)
const vertical = computed(() => props.schema.vertical === true)
const tiled = computed(() => props.schema.tiled === true)
const fill = computed(() => vertical.value || tiled.value || props.schema.block === true)
const btnLevel = computed(() => String(props.schema.btnLevel || 'default'))
const btnActiveLevel = computed(() => String(props.schema.btnActiveLevel || 'primary'))
const placeholder = computed(() =>
  props.schema.placeholder != null ? String(props.schema.placeholder) : '',
)

function isActive(option: OptionItem): boolean {
  return selected.value.some((item) => optionValuesEqual(item.value, option.value))
}

function optionVariant(option: OptionItem) {
  const level = isActive(option) ? btnActiveLevel.value : String(option.level || btnLevel.value)
  return levelToVariant(level)
}

function optionSize(option: OptionItem) {
  return sizeToButtonSize(option.size || props.schema.size)
}

function optionLabel(option: OptionItem): string {
  return option.label == null ? '' : String(option.label)
}

function badgeSchema(option: OptionItem): SchemaObject {
  const config = props.schema.badge
  const item = (option as OptionItem & { badge?: unknown }).badge
  if (config && typeof config === 'object' && !Array.isArray(config)) {
    if (typeof item === 'string' || typeof item === 'number') {
      return { badge: { ...(config as Record<string, unknown>), text: item } }
    }
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      return { badge: { ...(config as Record<string, unknown>), ...(item as Record<string, unknown>) } }
    }
    return {}
  }
  if (item && typeof item === 'object' && !Array.isArray(item)) return { badge: item }
  if (typeof item === 'string' || typeof item === 'number') return { badge: { text: item } }
  return {}
}
</script>

<template>
  <FormItem :schema="schema">
    <div
      data-vamis-button-group
      :class="{ 'is-vertical': vertical, 'is-tiled': tiled }"
    >
      <span v-for="option in options" :key="String(option.value)" class="vamis-node">
        <BadgeHost :schema="badgeSchema(option)" :data="data">
          <Button
            type="button"
            :size="optionSize(option)"
            :variant="optionVariant(option)"
            :disabled="locked || option.disabled"
            :class="[
              fill ? 'w-full' : undefined,
              resolveClassName(schema.btnClassName, data),
              isActive(option) ? resolveClassName(schema.btnActiveClassName, data) : undefined,
            ]"
            :aria-pressed="multiple ? isActive(option) : undefined"
            @click="ctl.toggle(option)"
          >
            {{ optionLabel(option) }}
          </Button>
        </BadgeHost>
      </span>
      <span v-if="!options.length" class="vamis-button-group__placeholder">{{ placeholder }}</span>
    </div>
  </FormItem>
</template>
