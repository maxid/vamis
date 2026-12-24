<script setup lang="ts">
import { computed, toRef } from 'vue'
import { Button, levelToVariant, sizeToButtonSize } from '@maxid-open/vamis-ui'
import {
  SchemaRenderer,
  evalExpression,
  filterTpl,
  iconVendor,
  levelFromClassName,
  optionValuesEqual,
  resolveClassName,
  resolveIcon,
  useData,
  type OptionItem,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useOptionsControl } from '../../optionsControl'
import FormItem from '../FormItem.vue'
import BadgeHost from '../BadgeHost.vue'
import IconMark from '../IconMark.vue'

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
const btnLevel = computed(() => {
  if (props.schema.btnClassName) return levelFromClassName(props.schema.btnClassName)
  return String(props.schema.btnLevel || 'default')
})
const btnActiveLevel = computed(() => {
  if (props.schema.btnActiveClassName) return levelFromClassName(props.schema.btnActiveClassName)
  return String(props.schema.btnActiveLevel || 'primary')
})
const placeholder = computed(() =>
  props.schema.placeholder != null ? String(props.schema.placeholder) : '',
)
const buttonList = computed<SchemaObject[]>(() => {
  const raw = props.schema.buttons
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (item): item is SchemaObject => !!item && typeof item === 'object' && !Array.isArray(item),
  )
})
const showPlaceholder = computed(() => !options.value.length && !buttonList.value.length)

function isActive(option: OptionItem): boolean {
  return selected.value.some((item) => optionValuesEqual(item.value, option.value))
}

function activeVariant(option: OptionItem) {
  const active = isActive(option)
  const optionLevel = option.level ? String(option.level) : ''
  const level = active
    ? (btnActiveLevel.value || optionLevel || btnLevel.value)
    : (optionLevel || btnLevel.value)
  return levelToVariant(level)
}

function optionSize(option: OptionItem) {
  return sizeToButtonSize(option.size || props.schema.size)
}

function optionLabel(option: OptionItem): string {
  const raw = option.label == null ? '' : String(option.label)
  return filterTpl(raw, data.value)
}

function resolveOptionIcon(option: OptionItem) {
  const raw = option.icon
  const value = typeof raw === 'string' ? filterTpl(raw, data.value) : raw
  return resolveIcon(value, { vendor: iconVendor(props.schema) })
}

function badgeSchema(option: OptionItem | SchemaObject): SchemaObject {
  const config = props.schema.badge
  const item = (option as Record<string, unknown>).badge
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

function buttonSchema(button: SchemaObject): SchemaObject {
  const className = [
    resolveClassName(button.className, data.value),
    resolveClassName(props.schema.btnClassName, data.value),
  ].filter(Boolean).join(' ')
  return {
    ...button,
    type: button.type || 'button',
    size: button.size ?? props.schema.size,
    block: button.block ?? (fill.value ? true : undefined),
    level: button.level ?? btnLevel.value,
    activeLevel: button.activeLevel ?? btnActiveLevel.value,
    disabled: locked.value || button.disabled === true,
    className: className || undefined,
    ...badgeSchema(button),
  }
}
</script>

<template>
  <FormItem :schema="schema">
    <div
      data-vamis-button-group
      :class="{ 'is-vertical': vertical, 'is-tiled': tiled }"
    >
      <template v-if="options.length">
        <span v-for="option in options" :key="String(option.value)" class="vamis-node">
          <BadgeHost :schema="badgeSchema(option)" :data="data">
            <Button
              type="button"
              :size="optionSize(option)"
              :variant="activeVariant(option)"
              :disabled="locked || option.disabled"
              :class="[
                fill ? 'w-full' : undefined,
                resolveClassName(option.className, data),
                resolveClassName(schema.btnClassName, data),
                isActive(option) ? 'ButtonGroup-button--active' : undefined,
              ]"
              :aria-pressed="multiple ? isActive(option) : undefined"
              @click="ctl.toggle(option)"
            >
              <IconMark
                v-if="resolveOptionIcon(option).kind !== 'empty'"
                :icon="resolveOptionIcon(option)"
                img-class="size-4"
              />
              {{ optionLabel(option) }}
            </Button>
          </BadgeHost>
        </span>
      </template>
      <template v-else-if="buttonList.length">
        <span v-for="(button, index) in buttonList" :key="index" class="vamis-node">
          <SchemaRenderer :schema="buttonSchema(button)" :data="data" />
        </span>
      </template>
      <span v-if="showPlaceholder" class="vamis-button-group__placeholder">{{ placeholder }}</span>
    </div>
  </FormItem>
</template>
