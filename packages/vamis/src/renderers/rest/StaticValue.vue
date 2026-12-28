<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  displayDate,
  filterTpl,
  numberDisplay,
  resolveClassName,
  resolveInlineStyle,
  useEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { formatDate, readValue } from './format'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const env = useEnv()
const type = computed(() => {
  const kind = String(props.schema.type || 'date')
  if (kind.startsWith('static-')) return kind.slice(7) || 'date'
  return kind
})
const raw = computed(() => readValue(props.schema, props.data))
const value = computed(() => raw.value)

const isDateType = computed(() => ['date', 'datetime', 'time', 'month'].includes(type.value))

/** fromNow 的 updateFrequency 定时刷新（对齐 Amis DateField.componentDidMount）。 */
const tick = ref(0)
let timer: ReturnType<typeof setInterval> | undefined
function syncTimer() {
  if (timer) clearInterval(timer)
  timer = undefined
  if (!isDateType.value || props.schema.fromNow !== true) return
  const frequency = Number(props.schema.updateFrequency ?? 60000)
  if (!Number.isFinite(frequency) || frequency <= 0) return
  timer = setInterval(() => {
    tick.value += 1
  }, frequency)
}
onMounted(syncTimer)
watch(
  () => [isDateType.value, props.schema.fromNow, props.schema.updateFrequency],
  syncTimer,
)
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

const dateValue = computed(() => {
  void tick.value
  return displayDate(value.value, {
    type: type.value,
    format: props.schema.format,
    displayFormat: props.schema.displayFormat,
    valueFormat: props.schema.valueFormat,
    fromNow: props.schema.fromNow,
    placeholder: props.schema.placeholder,
    displayTimeZone: props.schema.displayTimeZone,
    locale: env.locale,
  })
})

const numberValue = computed(() =>
  numberDisplay(value.value, {
    precision: props.schema.precision,
    prefix: props.schema.prefix,
    suffix: props.schema.suffix,
    affix: props.schema.affix,
    percent: props.schema.percent,
    kilobitSeparator: props.schema.kilobitSeparator,
    unitOptions: props.schema.unitOptions,
    placeholder: props.schema.placeholder,
  }),
)
const numberInvalidText = computed(() => env.translate('Number.invalid'))

const dateText = computed(() =>
  dateValue.value.invalid ? env.translate('Date.invalid') : dateValue.value.text,
)

const text = computed(() => {
  if (type.value === 'password') {
    const str = value.value == null ? '' : String(value.value)
    return str ? '•'.repeat(Math.min(str.length, 8)) : ''
  }
  if (type.value === 'multiline-text') {
    return filterTpl(value.value ?? props.schema.tpl ?? '', props.data)
  }
  if (type.value === 'date-range') {
    const v = value.value
    const start = Array.isArray(v) ? v[0] : (v as any)?.start || (v as any)?.from
    const end = Array.isArray(v) ? v[1] : (v as any)?.end || (v as any)?.to
    const pattern = props.schema.format || 'YYYY-MM-DD'
    return [formatDate(start, pattern), formatDate(end, pattern)].filter(Boolean).join(' ~ ')
  }
  return value.value == null ? '' : String(value.value)
})

const rootClass = computed(() => resolveClassName(props.schema.className, props.data))
const rootStyle = computed(() => resolveInlineStyle(props.schema.style, props.data))
</script>

<template>
  <span v-if="isDateType" class="vamis-static-value vamis-date-field" :class="rootClass" :style="rootStyle">
    <span
      v-if="dateValue.placeholder"
      class="vamis-text-muted"
      :title="dateValue.title"
    >{{ dateText }}</span>
    <span
      v-else-if="dateValue.invalid"
      class="text-danger"
      :title="dateValue.title"
    >{{ dateText }}</span>
    <span v-else :title="dateValue.title">{{ dateText }}</span>
  </span>
  <span v-else-if="type === 'number'" class="vamis-static-value vamis-number-field" :class="rootClass" :style="rootStyle">
    <span v-if="numberValue.kind === 'placeholder'" class="vamis-text-muted">{{ numberValue.text }}</span>
    <span v-else-if="numberValue.kind === 'invalid'" class="text-danger">{{ numberInvalidText }}</span>
    <template v-else>{{ numberValue.prefix }}<span>{{ numberValue.text }}</span>{{ numberValue.suffix }}</template>
  </span>
  <span v-else-if="type === 'color'" class="vamis-static-value vamis-color-field" :class="rootClass" :style="rootStyle">
    <template v-if="raw || schema.defaultColor">
      <i class="vamis-color-field__preview" :style="{ backgroundColor: String(raw || schema.defaultColor || '') }" />
      <span v-if="schema.showValue !== false && (raw || schema.defaultColor)" class="vamis-color-field__value">{{ raw || schema.defaultColor }}</span>
    </template>
    <i v-else class="vamis-color-field__preview" />
  </span>
  <pre v-else-if="type === 'multiline-text'" class="vamis-static-value vamis-static-value--pre" :class="rootClass" :style="rootStyle">{{ text }}</pre>
  <span v-else-if="type === 'password'" class="vamis-static-value" :class="rootClass" :style="rootStyle">{{ text || '未设置' }}</span>
  <span v-else class="vamis-static-value" :class="rootClass" :style="rootStyle">{{ text }}</span>
</template>
