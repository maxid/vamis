<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  createVamisEvent,
  eventEvalData,
  overlayIsMobile,
  resolveClassName,
  resolveInlineStyle,
  resolveValue,
  runOnEvent,
  useEnv,
  useOverlay,
  useScoped,
  type PlainObject,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisIcon } from '@maxid-open/vamis-ui'
import { useForm, useFieldValue } from '../formContext'
import { useCrudHost } from './data/crudHost'
import { useSearchQueryHost } from './data/queryHost'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any>; disabled?: boolean }>()
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()
const form = useForm()
const crudHost = useCrudHost()
const queryHost = useSearchQueryHost()
const fieldApi = props.schema.name && form ? useFieldValue(() => props.schema) : undefined
const inputRef = ref<HTMLInputElement | null>(null)

const name = computed(() => String(props.schema.name || 'keywords'))
const mini = computed(() => props.schema.mini === true)
const enhance = computed(() => props.schema.enhance === true)
const clearable = computed(() => props.schema.clearable === true)
const searchImediately = computed(() => props.schema.searchImediately === true)
const clearAndSubmit = computed(() => props.schema.clearAndSubmit === true)
const mobileUI = computed(() => overlayIsMobile(props.schema, env))

function initialValue(): string {
  const raw = props.schema.value != null ? props.schema.value : props.data?.[name.value]
  if (raw == null) return ''
  return typeof raw === 'string' ? raw : String(raw)
}

const localValue = ref(initialValue())
const isFocused = ref(false)
const active = ref(!!localValue.value)
const isHistoryOpened = ref(false)

const loading = computed(() => {
  if (props.schema.loading === true) return true
  const raw = props.schema.loadingOn
  if (typeof raw === 'string' && raw) {
    const value = raw.includes('${') ? resolveValue(raw, props.data) : props.data?.[raw]
    return !!value
  }
  return false
})
const disabled = computed(() => props.disabled === true || props.schema.disabled === true)

const historyOptions = computed(() => {
  const raw = props.schema.history
  const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const limitRaw = Number(rec.limit)
  return {
    enable: rec.enable === true,
    key: rec.key != null && rec.key !== '' ? String(rec.key) : 'amis:search_history',
    limit: Number.isInteger(limitRaw) && limitRaw > 0 ? limitRaw : 5,
    dropdownClassName: rec.dropdownClassName != null ? String(rec.dropdownClassName) : '',
  }
})

interface HistoryRecord {
  value: string
  timestamp?: number
}

function readHistory(): HistoryRecord[] {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(historyOptions.value.key)
    const list = raw ? JSON.parse(raw) : []
    if (!Array.isArray(list)) return []
    const seen = new Set<string>()
    return list
      .filter((item) => item && typeof item.value === 'string')
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .filter((item) => {
        if (seen.has(item.value)) return false
        seen.add(item.value)
        return true
      })
      .slice(0, historyOptions.value.limit)
  } catch {
    return []
  }
}
function writeHistory(list: HistoryRecord[]) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(historyOptions.value.key, JSON.stringify(list))
  } catch {
    /* ignore */
  }
}
const historyRecords = ref<HistoryRecord[]>(historyOptions.value.enable ? readHistory() : [])

const showHistoryDropdown = computed(
  () => historyOptions.value.enable && isHistoryOpened.value && !localValue.value && historyRecords.value.length > 0,
)

function setHistoryRecord() {
  if (!historyOptions.value.enable) return
  const value = localValue.value
  if (!value) return
  const existing = readHistory()
  if (existing.some((item) => item.value === value)) return
  const next = [...existing, { value, timestamp: Math.floor(Date.now() / 1000) }]
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
    .slice(0, historyOptions.value.limit)
  writeHistory(next)
  historyRecords.value = next
}
function clearHistoryRecords() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(historyOptions.value.key)
  } catch {
    /* ignore */
  }
  historyRecords.value = []
}
function removeHistoryRecord(record: HistoryRecord) {
  const next = readHistory().filter((item) => item.value !== record.value)
  writeHistory(next)
  historyRecords.value = next
}
function selectHistoryRecord(record: HistoryRecord) {
  localValue.value = record.value
  isHistoryOpened.value = false
  isFocused.value = false
  void performSearch(record.value)
}

const value = computed({
  get: () => localValue.value,
  set: (next: string) => {
    localValue.value = next
  },
})

const rootClass = computed(() => [
  'vamis-searchbox',
  enhance.value ? 'vamis-searchbox--enhance' : '',
  historyOptions.value.enable ? '' : resolveClassName(props.schema.className, props.data),
  {
    'is-disabled': disabled.value,
    'is-focused': isFocused.value,
    'is-active': !mini.value || active.value,
    'is-history': historyOptions.value.enable,
    'is-mobile': mobileUI.value,
  },
])
const rootStyle = computed(() => resolveInlineStyle(props.schema.style, props.data))

async function emitEvent(type: string, payload: PlainObject, native?: Event) {
  const event = createVamisEvent(type, payload, native)
  await runOnEvent(props.schema, type, {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: form as any,
    event,
  })
  return event
}

function setByPath(key: string, value: string): PlainObject {
  const parts = key.split('.').filter(Boolean)
  if (parts.length <= 1) return { [key]: value }
  const root: PlainObject = {}
  let node = root
  parts.forEach((part, index) => {
    if (index === parts.length - 1) node[part] = value
    else {
      node[part] = {}
      node = node[part] as PlainObject
    }
  })
  return root
}

async function runQuery(nextValue: string) {
  if (disabled.value) return
  if (fieldApi) fieldApi.setValue(name.value, nextValue, 'input')
  if (form) {
    form.submit()
    return
  }
  const extra = setByPath(name.value, nextValue)
  if (schemaTarget()) {
    await scoped?.reload(schemaTarget(), extra)
    return
  }
  if (crudHost?.reload) {
    await crudHost.reload(extra)
    return
  }
  if (queryHost) {
    await queryHost(extra)
    return
  }
}
function schemaTarget(): string | undefined {
  const target = props.schema.target
  return typeof target === 'string' && target ? target : undefined
}

let lazyTimer: ReturnType<typeof setTimeout> | undefined
function lazyEmitSearch() {
  if (lazyTimer) clearTimeout(lazyTimer)
  lazyTimer = setTimeout(() => {
    lazyTimer = undefined
    void performSearch(localValue.value)
  }, 250)
}

async function performSearch(text: string, native?: Event) {
  if (disabled.value) return
  const extra = setByPath(name.value, text)
  const payload: PlainObject = { ...props.data, ...extra }
  const event = createVamisEvent('search', payload, native)
  await runOnEvent(props.schema, 'search', {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: form as any,
    event,
  })
  if (event.prevented) return
  setHistoryRecord()
  if (historyOptions.value.enable) {
    isFocused.value = false
    isHistoryOpened.value = false
  }
  await runQuery(text)
}

async function handleChange(next: string, native?: Event) {
  localValue.value = next
  if (fieldApi) fieldApi.setValue(name.value, next, 'input')
  const payload: PlainObject = { ...props.data, value: next }
  const event = await emitEvent('change', payload, native)
  if (event.prevented) return
  if (searchImediately.value) lazyEmitSearch()
}

function handleInput(event: Event) {
  void handleChange((event.target as HTMLInputElement).value, event)
}

function handleSearch() {
  void performSearch(localValue.value || '')
}

function handleSearchBtn(event: MouseEvent) {
  event.preventDefault()
  handleSearch()
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    handleSearch()
  }
}

function handleClear(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  localValue.value = ''
  if (fieldApi) fieldApi.setValue(name.value, '', 'input')
  const payload: PlainObject = { ...props.data, value: '' }
  const event$ = createVamisEvent('change', payload, event)
  void runOnEvent(props.schema, 'change', {
    env,
    data: eventEvalData(payload, event$),
    scoped,
    overlay,
    form: form as any,
    event: event$,
  })
  if (clearAndSubmit.value || searchImediately.value) lazyEmitSearch()
}

function handleActive() {
  active.value = true
  void nextTick(() => inputRef.value?.focus())
}

async function handleCancel(event: MouseEvent) {
  event.preventDefault()
  active.value = false
  const hadValue = localValue.value !== ''
  localValue.value = ''
  if (hadValue) {
    const extra = setByPath(name.value, '')
    if (schemaTarget()) await scoped?.reload(schemaTarget(), extra)
    else if (crudHost?.reload) await crudHost.reload(extra)
    else if (queryHost) await queryHost(extra)
    else if (form && fieldApi) fieldApi.setValue(name.value, '', 'input')
  }
  void handleChange('', event)
}

function handleFocus(event: FocusEvent) {
  isFocused.value = true
  isHistoryOpened.value = historyOptions.value.enable
  void emitEvent('focus', { ...props.data, value: localValue.value }, event)
}
function handleBlur(event: FocusEvent) {
  isFocused.value = false
  isHistoryOpened.value = false
  void emitEvent('blur', { ...props.data, value: localValue.value }, event)
}

const componentApi = {
  name: name.value,
  id: props.schema.id ? String(props.schema.id) : undefined,
  getData: () => ({ [name.value]: localValue.value, value: localValue.value }),
  doAction: (action: Record<string, any>) => {
    if (action?.actionType === 'clear') {
      localValue.value = ''
      if (fieldApi) fieldApi.setValue(name.value, '', 'action')
    }
  },
  setData: (values: unknown) => {
    const next =
      typeof values === 'string'
        ? values
        : values && typeof values === 'object' && 'value' in (values as object)
          ? String((values as { value?: unknown }).value ?? '')
          : values && typeof values === 'object' && name.value in (values as object)
            ? String((values as PlainObject)[name.value] ?? '')
            : undefined
    if (next !== undefined) void handleChange(next)
  },
}
scoped?.register(componentApi as never)
onBeforeUnmount(() => {
  if (lazyTimer) clearTimeout(lazyTimer)
  scoped?.unregister(componentApi as never)
})
onMounted(() => {
  if (localValue.value) active.value = true
})
watch(
  () => props.schema.value,
  (next) => {
    if (next != null && String(next) !== localValue.value) localValue.value = String(next)
  },
)
</script>

<template>
  <div v-if="historyOptions.enable" id="searchbox-history" class="vamis-searchbox-history" :class="resolveClassName(schema.className, data)" :style="rootStyle">
    <div
      :class="rootClass"
      :style="rootStyle"
    >
      <input
        ref="inputRef"
        type="text"
        :name="name"
        :disabled="disabled"
        :placeholder="env.translate(String(schema.placeholder || 'placeholder.enter'))"
        :value="localValue"
        autocomplete="off"
        @input="handleInput"
        @keydown="handleKeyDown"
        @focus="handleFocus"
        @blur="handleBlur"
      />
      <a class="vamis-searchbox__search-btn" @click="handleSearchBtn">
        <VamisIcon v-if="loading" name="loading-outline" class="vamis-searchbox__spinner" />
        <VamisIcon v-else name="search" class="vamis-searchbox__icon" />
      </a>
    </div>
    <div
      class="vamis-searchbox-history__dropdown"
      :class="[historyOptions.dropdownClassName, { 'is-active': showHistoryDropdown }]"
    >
      <header>
        <h4>{{ env.translate('searchHistory') }}</h4>
        <a @mousedown.prevent="clearHistoryRecords">{{ env.translate('clear') }}</a>
      </header>
      <div class="vamis-searchbox-history__content">
        <span v-for="(item, index) in historyRecords" :key="index" class="vamis-searchbox-history__tag">
          <span class="vamis-searchbox-history__tag-text" @mousedown.prevent="selectHistoryRecord(item)">{{ item.value }}</span>
          <span class="vamis-searchbox-history__tag-close" @mousedown.prevent="removeHistoryRecord(item)">
            <VamisIcon name="close" class="vamis-searchbox__icon" />
          </span>
        </span>
      </div>
    </div>
  </div>
  <div v-else :class="rootClass" :style="rootStyle">
    <input
      ref="inputRef"
      type="text"
      :name="name"
      :disabled="disabled"
      :placeholder="env.translate(String(schema.placeholder || 'placeholder.enter'))"
      :value="localValue"
      autocomplete="off"
      @input="handleInput"
      @keydown="handleKeyDown"
      @focus="handleFocus"
      @blur="handleBlur"
    />
    <div
      v-if="!mini && clearable && localValue && !disabled"
      class="vamis-searchbox__clearable"
      @click="handleClear"
    >
      <VamisIcon name="input-clear" class="vamis-searchbox__icon" />
    </div>
    <a
      v-if="!mini"
      class="vamis-searchbox__search-btn"
      :class="{ 'vamis-searchbox__search-btn--loading': loading }"
      @click="handleSearchBtn"
    >
      <VamisIcon v-if="loading" name="loading-outline" class="vamis-searchbox__spinner" />
      <VamisIcon v-else name="search" class="vamis-searchbox__icon" />
    </a>
    <a v-else-if="active" class="vamis-searchbox__cancel-btn" @click="handleCancel">
      <VamisIcon name="close" class="vamis-searchbox__icon" />
    </a>
    <a v-else class="vamis-searchbox__active-btn" @click="handleActive">
      <VamisIcon name="search" class="vamis-searchbox__icon" />
    </a>
  </div>
</template>
