<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { VamisClose } from '@maxid-open/vamis-ui'
import {
  createVamisEvent,
  eventEvalData,
  formItemStatic,
  formItemStaticSchema,
  readRangeValue,
  runOnEvent,
  statusStaticOf,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import RangeSlider from './RangeSlider.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const data = useData()
const env = useEnv()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()
const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))

function resolveNum(raw: unknown, fallback: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (typeof raw === 'string') {
    let text = raw
    if (text.includes('${')) {
      const match = text.match(/^\$\{([^}]+)\}$/)
      if (match) {
        const value = match[1].split('.').reduce<unknown>((acc, key) => {
          if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[key]
          return undefined
        }, data.value as unknown)
        if (value != null) text = String(value)
      } else {
        text = text.replace(/\$\{([^}]+)\}/g, (_, expr: string) => {
          const value = expr.split('.').reduce<unknown>((acc, key) => {
            if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[key]
            return undefined
          }, data.value as unknown)
          return value == null ? '' : String(value)
        })
      }
    }
    const num = parseFloat(text)
    return Number.isFinite(num) ? num : fallback
  }
  return fallback
}

const min = computed(() => resolveNum(props.schema.min, 0))
const max = computed(() => resolveNum(props.schema.max, 100))
const step = computed(() => {
  const value = resolveNum(props.schema.step, 1)
  return value > 0 ? value : 1
})
const multiple = computed(() => props.schema.multiple === true)
const delimiter = computed(() => String(props.schema.delimiter ?? ','))
const joinValues = computed(() => props.schema.joinValues !== false)
const extraName = computed(() => (props.schema.extraName ? String(props.schema.extraName) : ''))
const showInput = computed(() => props.schema.showInput === true)
const showInputUnit = computed(() => props.schema.showInputUnit === true && !!props.schema.unit)
const clearable = computed(() => props.schema.clearable !== false)
const unit = computed(() => (props.schema.unit != null ? String(props.schema.unit) : ''))
const tooltipVisible = computed(() => {
  const raw = props.schema.tooltipVisible
  if (raw === undefined) return undefined
  return raw === true || raw === 'true'
})
const isStatic = computed(() =>
  formItemStatic(
    props.schema,
    data.value,
    form?.isStatic?.() === true,
    statusStaticOf(props.schema, data.value),
  ),
)
const staticSchema = computed(() => formItemStaticSchema(props.schema))
const formItemSchema = computed(() =>
  isStatic.value && staticSchema.value ? props.schema : { ...props.schema, static: false },
)
const locked = computed(
  () =>
    props.disabled ||
    props.schema.disabled === true ||
    props.schema.readOnly === true ||
    isStatic.value,
)
const pristine = ref<unknown>(name.value ? fieldApi.getValue(name.value) : props.schema.value)
const currentRaw = computed(() => {
  if (!name.value) return undefined
  const raw = fieldApi.getValue(name.value)
  if (extraName.value && multiple.value) {
    const begin = raw
    const end = fieldApi.getValue(extraName.value)
    if (begin !== undefined || end !== undefined) return [begin, end]
  }
  return raw
})

function precisionOf(rawStep: number): number {
  const text = String(rawStep)
  if (/^\d+\.\d+$/.test(text)) return text.split('.')[1].length
  return 0
}
function strip(num: number): number {
  return Number(num.toFixed(precisionOf(step.value)))
}

function formatInitial(raw: unknown): number | { min: number; max: number } {
  if (multiple.value) {
    let low = min.value
    let high = max.value
    const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null
    if (typeof raw === 'string' && raw !== '') {
      const parts = raw.split(delimiter.value || ',')
      low = Number(parts[0])
      high = Number(parts[1])
    } else if (Array.isArray(raw)) {
      low = Number(raw[0])
      high = Number(raw[1])
    } else if (rec) {
      low = Number(rec.min)
      high = Number(rec.max)
    }
    if (raw === undefined || raw === null || raw === '') {
      low = min.value
      high = max.value
    }
    if (!Number.isFinite(low) || low < min.value) low = min.value
    if (!Number.isFinite(high) || high > max.value) high = max.value
    return { min: strip(low), max: strip(high) }
  }
  const pair = readRangeValue(raw)
  let value = Number(raw)
  if (raw && typeof raw === 'object') value = Number(pair.start)
  if (!Number.isFinite(value)) value = min.value
  if (value < min.value) value = min.value
  value = Math.min(value, max.value)
  return strip(value)
}

const value = computed(() => formatInitial(currentRaw.value ?? props.schema.value))

function toFormat(input: number | { min: number; max: number }): unknown {
  if (multiple.value) {
    const pair = input as { min: number; max: number }
    const low = strip(Math.min(pair.min, pair.max))
    const high = strip(Math.max(pair.min, pair.max))
    if (extraName.value) return [low, high]
    if (joinValues.value) return `${low}${delimiter.value}${high}`
    return { min: low, max: high }
  }
  return strip(Number(input))
}

function writeValue(next: number | { min: number; max: number }) {
  const formatted = toFormat(next)
  if (extraName.value && multiple.value && Array.isArray(formatted)) {
    if (name.value) fieldApi.setValue(name.value, formatted[0])
    if (extraName.value) fieldApi.setValue(extraName.value, formatted[1])
    return
  }
  if (name.value) fieldApi.setValue(name.value, formatted)
}

async function emitChange(next: number | { min: number; max: number }) {
  const formatted = toFormat(next)
  const payload = {
    ...data.value,
    value: formatted,
    ...(name.value ? { [name.value]: formatted } : {}),
    ...(extraName.value && Array.isArray(formatted) ? { [extraName.value]: formatted[1] } : {}),
  }
  const event = createVamisEvent('change', payload)
  await runOnEvent(props.schema, 'change', {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  if (event.prevented) return
  writeValue(next)
}

function onSlide(next: number | { min: number; max: number }) {
  if (locked.value) return
  void emitChange(next)
}

function onAfterChange() {
  // 对齐 Amis onAfterChange：仅拖拽结束回调，schema 层无事件。
}

function commitInput(type: 'min' | 'max' | 'single', raw: string) {
  if (locked.value) return
  const num = Number(raw)
  if (!Number.isFinite(num)) return
  if (multiple.value) {
    const current = value.value as { min: number; max: number }
    let target = strip(Math.round(num / step.value) * step.value)
    if (type === 'min' && target >= current.max) target = strip(current.max - step.value)
    if (type === 'max' && target <= current.min) target = strip(current.min + step.value)
    target = Math.min(max.value, Math.max(min.value, target))
    const pair = { ...current, [type]: target }
    const sorted = { min: Math.min(pair.min, pair.max), max: Math.max(pair.min, pair.max) }
    if (sorted.min === current.min && sorted.max === current.max) return
    void emitChange(sorted)
  } else {
    const clamped = Math.max(min.value, Math.min(max.value, num))
    void emitChange(clamped)
  }
}

async function emitFocusBlur(type: 'focus' | 'blur') {
  const formatted = toFormat(value.value)
  const payload = {
    ...data.value,
    value: formatted,
    ...(name.value ? { [name.value]: formatted } : {}),
  }
  const event = createVamisEvent(type, payload)
  await runOnEvent(props.schema, type, {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
}

const clearAriaLabel = computed(() => env.translate('clear'))
const isCleared = computed(() => {
  if (multiple.value) {
    const pair = value.value as { min: number; max: number }
    return pair.min === min.value && pair.max === max.value
  }
  return Number(value.value) === min.value
})

async function clearValue() {
  if (locked.value) return
  await emitChange(multiple.value ? { min: min.value, max: max.value } : min.value)
}

async function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  const type = action?.actionType
  if (type === 'clear') await clearValue()
  else if (type === 'reset') {
    const base =
      pristine.value !== undefined && pristine.value !== ''
        ? pristine.value
        : props.schema.resetValue !== undefined
          ? props.schema.resetValue
          : multiple.value
            ? { min: min.value, max: max.value }
            : min.value
    await emitChange(formatInitial(base))
  } else if (type === 'setValue') {
    const raw = action.args && 'value' in action.args ? action.args.value : action.value
    await emitChange(formatInitial(raw))
  }
}

function setData(values: Record<string, unknown>) {
  if (!values || typeof values !== 'object') return
  if (Object.prototype.hasOwnProperty.call(values, 'value')) void emitChange(formatInitial(values.value))
  else if (name.value && Object.prototype.hasOwnProperty.call(values, name.value)) {
    void emitChange(formatInitial(values[name.value]))
  }
}

const scopedApi = {
  get name() {
    return String(props.schema.id || props.schema.name || '')
  },
  type: 'input-range',
  getData: () => ({ value: toFormat(value.value), ...(name.value ? { [name.value]: toFormat(value.value) } : {}) }),
  setData,
  doAction,
}
scoped?.register(scopedApi)
onBeforeUnmount(() => scoped?.unregister(scopedApi))

const inputMinValue = computed(() =>
  multiple.value
    ? Math.min((value.value as { min: number; max: number }).min, (value.value as { min: number; max: number }).max)
    : Number(value.value),
)
const inputMaxValue = computed(() =>
  multiple.value
    ? Math.max((value.value as { min: number; max: number }).min, (value.value as { min: number; max: number }).max)
    : Number(value.value),
)
</script>

<template>
  <FormItem :schema="formItemSchema">
    <div
      class="vamis-range"
      :class="[{ 'is-disabled': locked, 'is-static': isStatic }, schema.className]"
    >
      <div v-if="showInput && multiple" class="vamis-range__input" :class="{ 'vamis-range__input--with-unit': showInputUnit }">
        <input
          class="vamis-range__input-el"
          type="number"
          :min="min"
          :max="max"
          :step="step"
          :value="inputMinValue"
          :disabled="locked"
          @change="commitInput(multiple ? 'min' : 'single', ($event.target as HTMLInputElement).value)"
          @focus="emitFocusBlur('focus')"
          @blur="emitFocusBlur('blur')"
        />
        <div v-if="showInputUnit" class="vamis-range__input-unit">{{ unit }}</div>
      </div>
      <RangeSlider
        :value="value"
        :multiple="multiple"
        :min="min"
        :max="max"
        :step="step"
        :disabled="locked"
        :show-steps="schema.showSteps === true"
        :parts="(schema.parts as number | number[] | undefined) ?? 1"
        :marks="(schema.marks as Record<string, unknown> | undefined)"
        :tooltip-visible="tooltipVisible"
        :tooltip-placement="String(schema.tooltipPlacement || 'auto')"
        :tip-formatter="(schema.tipFormatter as ((v: any) => boolean) | undefined)"
        :unit="unit"
        @change="onSlide"
        @after-change="onAfterChange"
      />
      <div v-if="showInput" class="vamis-range__input" :class="{ 'vamis-range__input--with-unit': showInputUnit }">
        <input
          class="vamis-range__input-el"
          type="number"
          :min="min"
          :max="max"
          :step="step"
          :value="inputMaxValue"
          :disabled="locked"
          @change="commitInput(multiple ? 'max' : 'single', ($event.target as HTMLInputElement).value)"
          @focus="emitFocusBlur('focus')"
          @blur="emitFocusBlur('blur')"
        />
        <div v-if="showInputUnit" class="vamis-range__input-unit">{{ unit }}</div>
      </div>
      <a
        v-if="clearable && showInput && !disabled && !isStatic"
        class="vamis-range__clear"
        :class="{ 'is-active': isCleared }"
        role="button"
        tabindex="0"
        :aria-label="clearAriaLabel"
        @click="clearValue"
        @keydown.enter.prevent="clearValue"
      >
        <VamisClose />
      </a>
    </div>
  </FormItem>
</template>
