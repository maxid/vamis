<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { VamisIcon } from '@maxid-open/vamis-ui'
import {
  createVamisEvent,
  eventEvalData,
  filterTpl,
  formItemStatic,
  formItemStaticSchema,
  resolveClassName,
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
const pristine = ref<unknown>(name.value ? fieldApi.getValue(name.value) : props.schema.value)

function pickNumber(raw: unknown, fallback: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (typeof raw === 'string') {
    const text = raw.includes('${') ? filterTpl(raw, data.value) : raw
    const num = Number(text)
    return Number.isFinite(num) ? num : fallback
  }
  return fallback
}

const count = computed(() => {
  const n = Math.floor(pickNumber(props.schema.count, 5))
  if (!Number.isFinite(n) || n < 1) return 5
  return Math.min(100, n)
})
const half = computed(() => props.schema.half === true)
const allowClear = computed(() => props.schema.allowClear !== false)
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
const readOnly = computed(
  () => props.schema.readOnly === true || props.schema.readonly === true,
)
const locked = computed(() => props.disabled || readOnly.value || isStatic.value)

const actual = computed(() => {
  const raw = name.value ? fieldApi.getValue(name.value) : props.schema.value
  return Number.isFinite(Number(raw)) ? Math.max(0, Number(raw)) : 0
})
const hover = ref<number | null>(null)
const shown = computed(() => (hover.value == null ? actual.value : hover.value))

function numericKeys(map: unknown): string[] {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return []
  return Object.keys(map as Record<string, unknown>)
    .filter((key) => key.trim() !== '' && Number.isFinite(Number(key)))
    .sort((a, b) => Number(a) - Number(b))
}

const DEFAULT_COLORS: Record<string, string> = {
  '2': 'var(--vamis-rating-level-2)',
  '3': 'var(--vamis-rating-level-3)',
  '5': 'var(--vamis-rating-level-5)',
}

function colorFor(value: number): string | undefined {
  const raw = props.schema.colors
  if (typeof raw === 'string') return raw
  const map =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, string>)
      : DEFAULT_COLORS
  const keys = numericKeys(map)
  if (!keys.length) return undefined
  const rounded = half.value ? Math.floor(value * 2) / 2 : Math.floor(value)
  const less = keys.filter((key) => Number(key) < rounded)
  const key = keys[less.length] ?? keys[keys.length - 1]
  return key != null ? map[key] : undefined
}

function textFor(value: number): string {
  const raw = props.schema.texts
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return ''
  const map = raw as Record<string, string>
  const keys = numericKeys(map)
  if (!keys.length || !value) return ''
  const rounded = half.value ? Math.floor(value * 2) / 2 : Math.floor(value)
  const less = keys.filter((key) => Number(key) < rounded)
  return String(map[keys[less.length]] ?? '')
}

const shownColor = computed(() => colorFor(shown.value))
const shownText = computed(() => (hover.value == null || hover.value !== actual.value ? textFor(shown.value) : textFor(actual.value)))
const activeCount = computed(() =>
  half.value ? Math.floor(shown.value) : Math.round(shown.value),
)
const halfIndex = computed(() => {
  if (!half.value) return -1
  const delta = shown.value - Math.floor(shown.value)
  return delta >= 0.5 - 1e-9 ? Math.floor(shown.value) : -1
})
const charText = computed(() =>
  props.schema.char != null && props.schema.char !== '' ? String(props.schema.char) : '',
)
const textPosition = computed(() => (props.schema.textPosition === 'left' ? 'left' : 'right'))
const inactiveColor = computed(() =>
  props.schema.inactiveColor != null && props.schema.inactiveColor !== ''
    ? String(props.schema.inactiveColor)
    : undefined,
)

const starEls = ref<HTMLElement[]>([])

function write(next: unknown) {
  if (name.value) fieldApi.setValue(name.value, next)
}

async function commit(next: number | string) {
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
  write(next)
}

function valueAtIndex(index: number, clientX?: number): number {
  if (!half.value) return index + 1
  if (clientX == null) return index + 0.5
  const el = starEls.value[index]
  if (!el) return index + 0.5
  const rect = el.getBoundingClientRect()
  return clientX - rect.left > rect.width / 2 ? index + 1 : index + 0.5
}

function onHover(index: number, event: MouseEvent) {
  if (locked.value) return
  hover.value = valueAtIndex(index, event.clientX)
}

function onLeave() {
  hover.value = null
}

async function onPick(index: number, event: MouseEvent) {
  if (locked.value) return
  let next = valueAtIndex(index, event.clientX)
  if (allowClear.value && next === actual.value) next = 0
  hover.value = null
  await commit(next)
}

async function setByKeyboard(next: number) {
  if (locked.value) return
  const max = count.value
  const step = half.value ? 0.5 : 1
  let value = Math.min(max, Math.max(0, Math.round(next / step) * step))
  if (allowClear.value && value === actual.value) value = 0
  hover.value = null
  await commit(value)
}

function onKeydown(index: number, event: KeyboardEvent) {
  if (locked.value) return
  const step = half.value ? 0.5 : 1
  if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
    event.preventDefault()
    void setByKeyboard(actual.value + step)
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
    event.preventDefault()
    void setByKeyboard(actual.value - step)
  } else if (event.key === 'Home') {
    event.preventDefault()
    void setByKeyboard(0)
  } else if (event.key === 'End') {
    event.preventDefault()
    void setByKeyboard(count.value)
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    void setByKeyboard(half.value ? index + 0.5 : index + 1)
  }
}

function setData(values: Record<string, unknown>) {
  if (!name.value || !values || typeof values !== 'object') return
  if (Object.prototype.hasOwnProperty.call(values, 'value')) write(values.value)
  else if (Object.prototype.hasOwnProperty.call(values, name.value)) write(values[name.value])
}

async function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  const type = action?.actionType
  if (type === 'clear') await commit('')
  else if (type === 'reset') {
    const target = pristine.value !== undefined ? pristine.value : props.schema.resetValue
    await commit(target === undefined || target === null ? '' : (target as number | string))
  } else if (type === 'setValue') {
    const raw = action.args && 'value' in action.args ? action.args.value : action.value
    const num = Number(raw)
    if (Number.isFinite(num)) await commit(Math.min(count.value, Math.max(0, num)))
  }
}

const scopedApi = {
  get name() {
    return String(props.schema.id || props.schema.name || '')
  },
  type: 'input-rating',
  getData: () => ({ value: actual.value, ...(name.value ? { [name.value]: actual.value } : {}) }),
  setData,
  doAction,
}
scoped?.register(scopedApi)
onBeforeUnmount(() => scoped?.unregister(scopedApi))
</script>

<template>
  <FormItem :schema="formItemSchema">
    <div
      class="vamis-rating"
      :class="[
        resolveClassName(schema.className, data),
        { 'is-readonly': readOnly || isStatic, 'is-disabled': disabled || isStatic },
      ]"
      role="radiogroup"
      :aria-label="schema.label ? String(schema.label) : undefined"
      :aria-valuenow="actual"
      :aria-valuemin="0"
      :aria-valuemax="count"
      :aria-readonly="readOnly || isStatic ? 'true' : undefined"
    >
      <span
        v-if="shownText && textPosition === 'left'"
        class="vamis-rating__text vamis-rating__text--left"
        :class="resolveClassName(schema.textClassName, data)"
      >{{ shownText }}</span>
      <ul class="vamis-rating__stars" @mouseleave="onLeave">
        <li
          v-for="i in count"
          :key="i"
          :ref="(el) => { if (el) starEls[i - 1] = el as HTMLElement }"
          class="vamis-rating__star"
          :class="[
            resolveClassName(schema.charClassName, data),
            {
              'is-active': i - 1 < activeCount,
              'is-half': half && halfIndex === i - 1,
              'is-disabled': locked || isStatic,
            },
          ]"
          :style="{ color: i - 1 < activeCount ? shownColor : inactiveColor }"
          role="radio"
          :aria-checked="actual === i - 1 + (half ? 0.5 : 1)"
          :aria-label="`${i}`"
          :tabindex="locked || isStatic ? -1 : 0"
          @mouseover="onHover(i - 1, $event)"
          @mousemove="onHover(i - 1, $event)"
          @click="onPick(i - 1, $event)"
          @keydown="onKeydown(i - 1, $event)"
        >
          <span class="vamis-rating__glyph">
            <VamisIcon v-if="!charText" name="star" class="vamis-rating__icon" />
            <template v-else>{{ charText }}</template>
          </span>
          <div
            v-if="half && halfIndex === i - 1"
            class="vamis-rating__star-half"
            :style="{ color: shownColor }"
            aria-hidden="true"
          >
            <span class="vamis-rating__glyph">
              <VamisIcon v-if="!charText" name="star" class="vamis-rating__icon" />
              <template v-else>{{ charText }}</template>
            </span>
          </div>
        </li>
      </ul>
      <span
        v-if="shownText && textPosition === 'right'"
        class="vamis-rating__text vamis-rating__text--right"
        :class="resolveClassName(schema.textClassName, data)"
      >{{ shownText }}</span>
    </div>
  </FormItem>
</template>
