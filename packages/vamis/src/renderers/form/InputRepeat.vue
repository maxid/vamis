<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { VamisIcon } from '@maxid-open/vamis-ui'
import {
  createVamisEvent,
  eventEvalData,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue } from '../../formContext'
import FormItem from '../FormItem.vue'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { INPUT_REPEAT_RUNTIME_LOCALES } from './InputRepeat.locale'
import RangeSlider from './RangeSlider.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const data = useData()
const env = useEnv()
registerComponentRuntimeLocales(INPUT_REPEAT_RUNTIME_LOCALES)
const fieldApi = useFieldValue(() => props.schema)
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()
const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const pristine = ref<unknown>(name.value ? fieldApi.getValue(name.value) : props.schema.value)

const UNIT_LABEL_KEYS: Record<string, string> = {
  secondly: 'Repeat.unit.secondly',
  minutely: 'Repeat.unit.minutely',
  hourly: 'Repeat.unit.hourly',
  daily: 'Repeat.unit.daily',
  weekdays: 'Repeat.unit.weekdays',
  weekly: 'Repeat.unit.weekly',
  monthly: 'Repeat.unit.monthly',
  yearly: 'Repeat.unit.yearly',
}

const RANGES: Record<string, { min: number; max: number; step: number }> = {
  secondly: { min: 1, max: 60, step: 5 },
  minutely: { min: 1, max: 60, step: 5 },
  hourly: { min: 1, max: 24, step: 1 },
  daily: { min: 1, max: 30, step: 1 },
  weekly: { min: 1, max: 12, step: 1 },
  monthly: { min: 1, max: 12, step: 1 },
  yearly: { min: 1, max: 20, step: 1 },
}

const placeholder = computed(() =>
  props.schema.placeholder != null ? String(props.schema.placeholder) : translateComponentRuntime(env, 'Repeat.placeholder'),
)
const optionKeys = computed(() => {
  const raw = props.schema.options
  if (Array.isArray(raw)) return raw.map((item) => String(item))
  const source = raw != null ? String(raw) : 'hourly,daily,weekly,monthly'
  return source
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
})
const preLabel = computed(() => translateComponentRuntime(env, 'Repeat.pre'))
const selectOptions = computed(() => [
  { label: placeholder.value, value: '' },
  ...optionKeys.value.map((key) => ({ label: UNIT_LABEL_KEYS[key] ? translateComponentRuntime(env, UNIT_LABEL_KEYS[key]) : translateComponentRuntime(env, 'Repeat.unsupported'), value: key })),
])

const value = computed(() => {
  const raw = name.value ? fieldApi.getValue(name.value) : props.schema.value
  return raw == null ? '' : String(raw)
})
const parts = computed(() => (value.value ? value.value.split(':') : []))
const frequency = computed(() => parts.value[0] || '')
const count = computed(() => {
  const parsed = parseInt(parts.value[1] ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1
})
const range = computed(() => RANGES[frequency.value] || null)

async function emitChange(next: string) {
  const payload = {
    ...data.value,
    value: next,
    ...(name.value ? { [name.value]: next } : {}),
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
  if (name.value) fieldApi.setValue(name.value, next)
}

function onOptionChange(event: Event) {
  if (props.disabled) return
  const next = (event.target as HTMLSelectElement).value
  void emitChange(next)
}

function onCountChange(next: number | { min: number; max: number }) {
  if (props.disabled) return
  const base = parts.value[0] || ''
  if (!base) return
  const num = typeof next === 'number' ? next : next.max
  void emitChange(`${base}:${num}`)
}

async function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  const type = action?.actionType
  if (type === 'clear') await emitChange('')
  else if (type === 'reset') {
    const base = pristine.value !== undefined ? pristine.value : props.schema.resetValue
    await emitChange(base == null ? '' : String(base))
  } else if (type === 'setValue') {
    const raw = action.args && 'value' in action.args ? action.args.value : action.value
    await emitChange(raw == null ? '' : String(raw))
  }
}

const scopedApi = {
  get name() {
    return String(props.schema.id || props.schema.name || '')
  },
  type: 'input-repeat',
  getData: () => ({ value: value.value, ...(name.value ? { [name.value]: value.value } : {}) }),
  setData(values: Record<string, unknown>) {
    if (!values || typeof values !== 'object') return
    const next = Object.prototype.hasOwnProperty.call(values, 'value')
      ? values.value
      : name.value
        ? values[name.value]
        : undefined
    if (next !== undefined) void emitChange(String(next))
  },
  doAction,
}
scoped?.register(scopedApi)
onBeforeUnmount(() => scoped?.unregister(scopedApi))
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-repeat" :class="{ 'is-disabled': disabled }">
      <template v-if="range">
        <div class="vamis-repeat__pre">{{ preLabel }}</div>
        <div class="vamis-repeat__range">
          <RangeSlider
            :value="count"
            :min="range.min"
            :max="range.max"
            :step="range.step"
            :disabled="disabled"
            compact
            @change="onCountChange"
          />
        </div>
      </template>
      <div class="vamis-repeat__select-wrap">
        <select
          class="vamis-repeat__select"
          :class="{ 'is-placeholder': !frequency }"
          :value="frequency"
          :disabled="disabled"
          @change="onOptionChange"
        >
          <option v-for="opt in selectOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
        <VamisIcon name="chevron-down" class="vamis-repeat__select-caret" />
      </div>
    </div>
  </FormItem>
</template>
