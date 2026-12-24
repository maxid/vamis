<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { VamisClose } from '@maxid-open/vamis-ui'
import {
  countVisibleTagsByWidth,
  createVamisEvent,
  dumpOptionsValue,
  eventEvalData,
  filterTpl,
  flattenOptions,
  getSelectedOptions,
  parseOptionsValue,
  resolveClassName,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type OptionItem,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue } from '../../formContext'
import { useOptionsControl } from '../../optionsControl'
import { optionValuesEqual } from '../../options'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const data = useData()
const env = useEnv()
const fieldApi = useFieldValue(() => props.schema)
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()
const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const pristine = ref<unknown>(name.value ? fieldApi.getValue(name.value) : props.schema.value)
const locked = computed(() => props.disabled || props.schema.readOnly === true)
const controlSchema = computed<SchemaObject>(() => ({
  ...props.schema,
  multiple: true,
}))
const ctl = useOptionsControl(controlSchema, locked)
const valueField = computed(() => ctl.config.value.valueField || 'value')
const labelField = computed(() => ctl.config.value.labelField || 'label')
const valueConfig = computed(() => ({ ...ctl.config.value, multiple: true }))
const selected = ctl.selected
const hasValue = computed(() => selected.value.length > 0)
const max = computed(() => {
  const raw = Number(props.schema.max)
  return Number.isInteger(raw) && raw >= 0 ? raw : null
})
const maxTagLength = computed(() => {
  const raw = Number(props.schema.maxTagLength)
  return Number.isInteger(raw) && raw >= 0 ? raw : null
})
const maxTagCount = computed(() => {
  const raw = Number(props.schema.maxTagCount)
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0
})
const placeholderText = computed(() =>
  props.schema.placeholder != null && props.schema.placeholder !== ''
    ? String(props.schema.placeholder)
    : env.translate('Tag.placeholder'),
)
const dropdown = computed(() => props.schema.dropdown !== false)
const rootEl = ref<HTMLElement | null>(null)
const controlEl = ref<HTMLElement | null>(null)
const inputEl = ref<HTMLInputElement | null>(null)
const valueWrapEl = ref<HTMLElement | null>(null)
const valueMeasureEl = ref<HTMLElement | null>(null)
const draft = ref('')
const focused = ref(false)
const overflowOpen = ref(false)
const visibleByWidth = ref(Number.POSITIVE_INFINITY)
const foldTags = computed(() => maxTagCount.value > 0)
const visibleCount = computed(() => {
  const total = selected.value.length
  if (!foldTags.value) return total
  const cap = Math.min(maxTagCount.value, total)
  if (!Number.isFinite(visibleByWidth.value)) return cap
  return Math.max(0, Math.min(cap, visibleByWidth.value))
})
const folded = computed(() => {
  const items = selected.value
  if (!foldTags.value || !items.length) return { visible: items, rest: [] as OptionItem[] }
  const count = visibleCount.value
  return { visible: items.slice(0, count), rest: items.slice(count) }
})

function measureTags() {
  const wrap = valueWrapEl.value
  const measure = valueMeasureEl.value
  if (!foldTags.value || !wrap || !measure) {
    visibleByWidth.value = Number.POSITIVE_INFINITY
    return
  }
  const width = wrap.clientWidth || wrap.getBoundingClientRect().width
  if (!(width > 0)) return
  const chips = Array.from(measure.querySelectorAll<HTMLElement>('[data-fold-chip]'))
  const more = measure.querySelector<HTMLElement>('[data-fold-more]')
  const itemWidths = chips.map((el) => el.offsetWidth || el.getBoundingClientRect().width)
  const moreWidth = Math.max(more?.offsetWidth || more?.getBoundingClientRect().width || 30, 30)
  const gap = 4
  // Amis ResultBox 的特性输入框弹性增长：折叠后实测约占可用宽 28%（上限 200px）。
  const inputReserve = Math.min(200, Math.max(30, width * 0.281))
  visibleByWidth.value = countVisibleTagsByWidth({
    containerWidth: width - inputReserve - gap,
    itemWidths,
    moreWidth,
    gap,
    chipGap: gap,
    maxVisibleCount: maxTagCount.value,
  })
}

let resizeObserver: ResizeObserver | undefined
onMounted(() => {
  if (typeof ResizeObserver !== 'undefined' && controlEl.value) {
    resizeObserver = new ResizeObserver(() => measureTags())
    resizeObserver.observe(controlEl.value)
  }
})
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = undefined
})
watch(
  () => [selected.value, maxTagCount.value] as const,
  () => {
    void nextTick(measureTags)
    setTimeout(measureTags, 0)
  },
  { deep: true, immediate: true },
)

const allLeaves = computed(() => flattenOptions(ctl.options.value))
const suggestions = computed(() => {
  const term = draft.value.trim().toLowerCase()
  return allLeaves.value.filter((item) => {
    if (selected.value.some((cur) => optionValuesEqual(cur.value, item.value, valueField.value))) return false
    if (item.disabled) return true
    if (!term) return true
    return (
      String(item.label ?? '').toLowerCase().includes(term) ||
      String(item.value ?? '').toLowerCase().includes(term)
    )
  })
})
const showPopover = computed(
  () => dropdown.value && focused.value && suggestions.value.length > 0,
)
const showStaticSuggestions = computed(() => !dropdown.value && allLeaves.value.length > 0)
const optionsTip = computed(() => {
  const raw = props.schema.optionsTip
  if (raw === false || raw == null) return raw === false ? '' : env.translate('Tag.tip')
  return env.translate(String(raw))
})

function reachMax(items = selected.value): boolean {
  return max.value != null && items.length >= max.value
}

function normalizeInputValue(input: string): OptionItem[] {
  const enableBatch = props.schema.enableBatchAdd === true
  const separator = props.schema.separator != null ? String(props.schema.separator) : '-'
  let parts: string[]
  if (enableBatch && separator) {
    parts = input.split(separator)
  } else {
    const delim = String(props.schema.delimiter || ',')
    parts = Array.from(new Set(input.split(delim).filter(Boolean)))
  }
  return parts
    .map((piece) => piece.trim())
    .filter(Boolean)
    .map((piece) => ({
      label: piece,
      value: piece,
      [labelField.value]: piece,
      [valueField.value]: piece,
    }))
}

function mergedWithInput(input: string): OptionItem[] {
  const next = selected.value.slice()
  for (const item of normalizeInputValue(input)) {
    if (!next.some((cur) => optionValuesEqual(cur.value, item.value, valueField.value))) next.push(item)
  }
  return next
}

function validateInput(input: string): boolean {
  if (!input.trim()) return true
  const merged = mergedWithInput(input)
  if (max.value != null && merged.length > max.value) return false
  if (maxTagLength.value != null) {
    const added = normalizeInputValue(input)
    if (added.some((item) => String(item[valueField.value] ?? item.value ?? '').length > maxTagLength.value!)) {
      return false
    }
  }
  return true
}

function hasHandler(eventName: string): boolean {
  const onEvent = props.schema.onEvent
  return !!onEvent && typeof onEvent === 'object' && !Array.isArray(onEvent) && !!(onEvent as Record<string, unknown>)[eventName]
}

async function emitChange(nextSelected: OptionItem[]) {
  const value = dumpOptionsValue(nextSelected, valueConfig.value)
  if (!hasHandler('change')) {
    if (name.value) fieldApi.setValue(name.value, value)
    return true
  }
  const payload = {
    ...data.value,
    value,
    options: ctl.options.value,
    items: ctl.options.value,
    selectedItems: nextSelected,
    ...(name.value ? { [name.value]: value } : {}),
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
  if (event.prevented) return false
  if (name.value) fieldApi.setValue(name.value, value)
  return true
}

async function emitRawChange(value: unknown) {
  const nextSelected = getSelectedOptions(value, ctl.options.value, valueConfig.value)
  const payload = {
    ...data.value,
    value,
    options: ctl.options.value,
    items: ctl.options.value,
    selectedItems: nextSelected,
    ...(name.value ? { [name.value]: value } : {}),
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
  if (name.value) fieldApi.setValue(name.value, value)
}

async function emitNamed(eventName: 'focus' | 'blur', nextSelected: OptionItem[], value = dumpOptionsValue(nextSelected, valueConfig.value)) {
  const payload = {
    ...data.value,
    value,
    options: ctl.options.value,
    items: ctl.options.value,
    selectedItems: nextSelected,
    ...(name.value ? { [name.value]: value } : {}),
  }
  const event = createVamisEvent(eventName, payload)
  await runOnEvent(props.schema, eventName, {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
}

async function addOption(option: OptionItem) {
  if (locked.value || option.disabled) return
  if (reachMax()) return
  if (selected.value.some((cur) => optionValuesEqual(cur.value, option.value, valueField.value))) return
  await emitChange([...selected.value, option])
}

async function removeAt(index: number) {
  if (locked.value) return
  const next = selected.value.filter((_, i) => i !== index)
  await emitChange(next)
}

async function clearAll() {
  if (locked.value) return
  await emitChange([])
}

async function onInputFocus() {
  if (locked.value) return
  focused.value = true
  await emitNamed('focus', selected.value)
}

async function onInputBlur() {
  if (!focused.value && !draft.value) return
  const text = draft.value.trim()
  let nextSelected = selected.value
  let value = dumpOptionsValue(selected.value, valueConfig.value)
  if (text) {
    if (validateInput(text)) {
      nextSelected = mergedWithInput(text)
      value = dumpOptionsValue(nextSelected, valueConfig.value)
    }
    draft.value = ''
  }
  focused.value = false
  await emitNamed('blur', nextSelected, value)
  if (text && validateInput(text) && nextSelected.length !== selected.value.length) {
    await emitChange(nextSelected)
  }
}

async function onKeydown(event: KeyboardEvent) {
  if (locked.value) return
  const value = draft.value.trim()
  if (event.key === 'Escape') {
    focused.value = false
    return
  }
  if (event.key === 'Backspace' && !value && selected.value.length) {
    event.preventDefault()
    await emitChange(selected.value.slice(0, -1))
    return
  }
  if (event.key === 'Enter' && !value) {
    inputEl.value?.blur()
    return
  }
  const delimiter = String(props.schema.delimiter || ',')
  if (value && (event.key === 'Enter' || event.key === delimiter)) {
    event.preventDefault()
    event.stopPropagation()
    if (!validateInput(value)) {
      focused.value = false
      inputEl.value?.blur()
      return
    }
    const next = mergedWithInput(value)
    draft.value = ''
    if (next.length !== selected.value.length) await emitChange(next)
  }
}

function onDocumentPointerDown(event: PointerEvent) {
  if (!focused.value) return
  const node = rootEl.value
  const target = event.target as Node | null
  if (node && target && node.contains(target)) return
  if (inputEl.value && document.activeElement === inputEl.value) inputEl.value.blur()
  else focused.value = false
}

onMounted(() => document.addEventListener('pointerdown', onDocumentPointerDown, true))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocumentPointerDown, true))

function setData(values: Record<string, unknown>) {
  if (!values || typeof values !== 'object') return
  const next = Object.prototype.hasOwnProperty.call(values, 'value')
    ? values.value
    : name.value
      ? values[name.value]
      : undefined
  if (next !== undefined) void emitRawChange(next)
}

async function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  const type = action?.actionType
  if (type === 'clear') {
    await emitRawChange('')
  } else if (type === 'reset') {
    const base =
      pristine.value !== undefined
        ? pristine.value
        : props.schema.resetValue !== undefined
          ? props.schema.resetValue
          : ''
    await emitRawChange(base)
  } else if (type === 'reload') {
    await ctl.loadOptionsFromSource()
  } else if (type === 'setValue') {
    const raw = action.args && 'value' in action.args ? action.args.value : action.value
    const parsed = parseOptionsValue(raw, valueConfig.value)
    void parsed
    const nextSelected = getSelectedOptions(raw, ctl.options.value, valueConfig.value)
    await emitChange(nextSelected)
  }
}

const scopedApi = {
  get name() {
    return String(props.schema.id || props.schema.name || '')
  },
  type: 'input-tag',
  reload: () => ctl.loadOptionsFromSource(),
  getData: () => {
    const value = dumpOptionsValue(selected.value, valueConfig.value)
    return { value, ...(name.value ? { [name.value]: value } : {}) }
  },
  setData,
  doAction,
}
scoped?.register(scopedApi)
onBeforeUnmount(() => scoped?.unregister(scopedApi))

function optionLabel(item: OptionItem): string {
  return filterTpl(String(item[labelField.value] ?? item.label ?? item.value ?? ''), data.value)
}

</script>

<template>
  <FormItem :schema="schema">
    <div
      ref="rootEl"
      class="vamis-input-tag"
      :class="{ 'is-disabled': locked, 'is-focused': focused, 'is-open': showPopover }"
    >
      <div
        ref="controlEl"
        class="vamis-input-tag__control"
        :class="[resolveClassName(schema.className, data), { 'is-fold': foldTags && selected.length > 0 }]"
        @click="inputEl?.focus()"
      >
        <div ref="valueWrapEl" class="vamis-input-tag__value-wrap">
          <span
            v-for="(tag, i) in folded.visible"
            :key="String(tag.value) + i"
            class="vamis-select__chip vamis-input-tag__chip"
            :title="optionLabel(tag)"
          >
            <span class="vamis-select__chip-label">{{ optionLabel(tag) }}</span>
            <button
              type="button"
              class="vamis-select__chip-close"
              :disabled="locked"
              :aria-label="env.translate('remove')"
              @mousedown.prevent
              @click.stop="removeAt(i)"
            >
              <VamisClose />
            </button>
          </span>
          <span
            v-if="folded.rest.length"
            class="vamis-select__chip vamis-input-tag__chip vamis-input-tag__more"
            tabindex="0"
            @mouseenter="overflowOpen = true"
            @mouseleave="overflowOpen = false"
            @focus="overflowOpen = true"
            @blur="overflowOpen = false"
          >
            + {{ folded.rest.length }} ...
            <div v-if="overflowOpen" class="vamis-input-tag__overflow" role="tooltip">
              <span
                v-for="tag in folded.rest"
                :key="String(tag.value)"
                class="vamis-select__chip vamis-input-tag__chip"
              >{{ optionLabel(tag) }}</span>
            </div>
          </span>
          <input
            ref="inputEl"
            class="vamis-input-tag__input"
            :value="draft"
            :placeholder="selected.length ? '' : placeholderText"
            :disabled="locked"
            @input="draft = ($event.target as HTMLInputElement).value"
            @keydown="onKeydown"
            @focus="onInputFocus"
            @blur="onInputBlur"
          />
        </div>
        <button
          v-if="schema.clearable === true && hasValue && !locked"
          type="button"
          class="vamis-select__clear vamis-input-tag__clear"
          :aria-label="env.translate('clear')"
          @mousedown.prevent
          @click.stop="clearAll"
        >
          <VamisClose />
        </button>
        <div v-if="foldTags" ref="valueMeasureEl" class="vamis-input-tag__measure" aria-hidden="true">
          <span
            v-for="tag in selected"
            :key="`measure-${String(tag.value)}`"
            class="vamis-select__chip vamis-input-tag__chip"
            data-fold-chip
          >
            <span class="vamis-select__chip-label">{{ optionLabel(tag) }}</span>
            <button type="button" class="vamis-select__chip-close"><VamisClose /></button>
          </span>
          <span class="vamis-select__chip vamis-input-tag__chip" data-fold-more>+ 00 ...</span>
        </div>
      </div>
      <div v-if="showPopover" class="vamis-input-tag__popover" role="listbox">
        <button
          v-for="item in suggestions"
          :key="String(item.value)"
          type="button"
          class="vamis-input-tag__option"
          :class="{ 'is-disabled': !!item.disabled || reachMax() }"
          :disabled="!!item.disabled || reachMax()"
          role="option"
          @mousedown.prevent
          @click="addOption(item)"
        >
          {{ optionLabel(item) }}
        </button>
      </div>
      <div v-if="showStaticSuggestions" class="vamis-input-tag__sug">
        <div v-if="optionsTip" class="vamis-input-tag__sug-tip">{{ optionsTip }}</div>
        <button
          v-for="item in allLeaves"
          :key="String(item.value)"
          type="button"
          class="vamis-input-tag__sug-item"
          :class="{
            'is-disabled':
              locked ||
              !!item.disabled ||
              reachMax() ||
              selected.some((cur) => optionValuesEqual(cur.value, item.value, valueField)),
          }"
          :disabled="locked || !!item.disabled || reachMax()"
          @click="addOption(item)"
        >
          {{ optionLabel(item) }}
        </button>
      </div>
    </div>
  </FormItem>
</template>
