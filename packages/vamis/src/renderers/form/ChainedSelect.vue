<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { VamisCaret, VamisClose, VamisIcon, VamisSpinnerMark } from '@maxid-open/vamis-ui'
import {
  CALENDAR_PICKER_VISIBLE,
  createVamisEvent,
  eventEvalData,
  isEffectiveApi,
  normalizeOptions,
  optionsSetDataValue,
  overlayContainerFrom,
  overlayIsMobile,
  requestApi,
  runOnEvent,
  SELECT_PICKER_ITEM_HEIGHT,
  selectPopupHeight,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type CalendarPickerOption,
  type OptionItem,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue } from '../../formContext'
import FormItem from '../FormItem.vue'
import Spinner from '../Spinner.vue'
import VamisOverlay from '../../overlay/VamisOverlay.vue'
import VamisPopUp from '../../overlay/VamisPopUp.vue'
import CalendarWheel from '../display/CalendarWheel.vue'
import PickerFade from '../calendar/PickerFade.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const fieldApi = useFieldValue(() => props.schema)
const env = useEnv()
const data = useData()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()

const fieldName = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const delimiter = computed(() => (props.schema.delimiter != null ? String(props.schema.delimiter) : ','))
const joinValues = computed(() => props.schema.joinValues !== false)
const placeholder = computed(() => (props.schema.placeholder != null ? String(props.schema.placeholder) : env.translate('Select.placeholder')))

interface Level {
  options: OptionItem[]
  parentId: unknown
}

const levels = ref<Level[]>([])
const loading = ref(false)
const reloadLoading = ref(false)
const openIndex = ref(-1)
const triggers = ref<Array<HTMLElement | null>>([])
const searchInputEl = ref<HTMLInputElement | HTMLInputElement[] | null>(null)

/** ref 在 v-for 层内会收成数组（即使只有一层），focus 时取首个元素。 */
function focusSearchInput() {
  const raw = searchInputEl.value
  const el = Array.isArray(raw) ? raw.find((item): item is HTMLInputElement => !!item) : raw
  el?.focus?.()
}
const searchKeyword = ref('')
const searchHits = ref<OptionItem[] | null>(null)
const pristine = ref<unknown>('')
const viewportTick = ref(0)
const mobileWheelIndex = ref(0)
let requestSeq = 0
let searchSeq = 0
let searchTimer: ReturnType<typeof setTimeout> | undefined
let searchFocusTimer: ReturnType<typeof setTimeout> | undefined
let media: MediaQueryList | undefined
let onMedia: (() => void) | undefined

const isMobile = computed(() => {
  viewportTick.value
  return overlayIsMobile(props.schema, env)
})
const overlayContainer = computed(() => overlayContainerFrom(props.schema, env))
const popupHeight = computed(() => selectPopupHeight(props.schema.overlay))
const pickerHeight = SELECT_PICKER_ITEM_HEIGHT * CALENDAR_PICKER_VISIBLE
const reloadSpinnerSchema = computed(() => ({
  type: 'spinner',
  show: reloadLoading.value,
  icon: 'reload',
  size: 'sm',
  spinnerClassName: 'vamis-select__spinner',
}))

const canSearch = computed(
  () => props.schema.searchable === true || isEffectiveApi(props.schema.autoComplete as never, data.value),
)
const searchPlaceholder = computed(() =>
  props.schema.searchPlaceholder != null ? String(props.schema.searchPlaceholder) : env.translate('Select.searchPromptText'),
)

const stored = computed(() => (fieldName.value ? fieldApi.getValue(fieldName.value) : props.schema.value))

function valuesOf(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((item) => String(item))
  if (raw == null || raw === '') return []
  return String(raw).split(delimiter.value).filter((item) => item !== '')
}

const values = computed(() => valuesOf(stored.value))

function listFrom(payload: unknown): OptionItem[] {
  const raw = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object'
      ? ((payload as { options?: unknown; items?: unknown; rows?: unknown }).options
        ?? (payload as { items?: unknown }).items
        ?? (payload as { rows?: unknown }).rows)
      : undefined
  return Array.isArray(raw) ? normalizeOptions(raw) : []
}

/** 对齐 Amis `loadMore`：已有值才请求下一级；请求中不画空下拉，只在旁边转圈。 */
async function loadMore(fromLevel = 0) {
  const seq = ++requestSeq
  reloadLoading.value = false
  const selected = values.value
  if (!props.schema.source) {
    levels.value = staticLevels(selected)
    loading.value = false
    return
  }
  levels.value = levels.value.slice(0, fromLevel)
  let parentId: unknown = fromLevel === 0 ? '' : selected[fromLevel - 1]
  for (let level = fromLevel; level < 8; level += 1) {
    if (level > 0 && (selected[level - 1] == null || selected[level - 1] === '')) break
    // 第一列是 source 自己的选项；spinner 只表示「下一级还在飞」。
    loading.value = level > 0
    const result = await requestApi(props.schema.source as never, {
      env,
      data: {
        ...data.value,
        value: selected,
        level,
        parentId,
        parent: level ? selected[level - 1] : undefined,
      },
    })
    if (seq !== requestSeq) return
    const options = listFrom(result.data)
    loading.value = false
    if (!options.length) break
    levels.value = [...levels.value, { options, parentId }]
    if (selected[level] == null || selected[level] === '') break
    parentId = selected[level]
  }
  if (seq === requestSeq) loading.value = false
}

function staticLevels(selected: string[]): Level[] {
  const built: Level[] = []
  let nodes = normalizeOptions(props.schema.options)
  let parentId: unknown = ''
  for (let level = 0; level < 8 && nodes.length; level += 1) {
    built.push({ options: nodes, parentId })
    const picked = nodes.find((item) => String(item.value) === selected[level])
    if (!picked) break
    parentId = picked.value
    nodes = Array.isArray(picked.children) ? normalizeOptions(picked.children) : []
  }
  return built
}

function labelAt(level: number) {
  const value = values.value[level]
  return levels.value[level]?.options.find((item) => String(item.value) === value)?.label ?? ''
}

async function write(next: string[]) {
  const storedValue = joinValues.value ? next.join(delimiter.value) : next
  const payload = {
    ...data.value,
    value: storedValue,
    ...(fieldName.value ? { [fieldName.value]: storedValue } : {}),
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
  if (fieldName.value) fieldApi.setValue(fieldName.value, storedValue)
  closeMenu()
}

function optionsAt(index: number): OptionItem[] {
  if (openIndex.value === index && searchHits.value) return searchHits.value
  const options = levels.value[index]?.options ?? []
  if (openIndex.value !== index || !canSearch.value || isEffectiveApi(props.schema.autoComplete as never, data.value)) {
    return options
  }
  const term = searchKeyword.value.trim().toLowerCase()
  if (!term) return options
  return options.filter((item) => {
    return String(item.label ?? '').toLowerCase().includes(term) || String(item.value ?? '').toLowerCase().includes(term)
  })
}

const openOptions = computed(() => (openIndex.value >= 0 ? optionsAt(openIndex.value) : []))
const mobileWheelOptions = computed((): CalendarPickerOption[] =>
  openOptions.value.map((item, i) => ({
    value: i,
    text: String(item.label ?? item.value ?? ''),
  })),
)

function syncMobileWheel(index: number) {
  const opts = optionsAt(index)
  const cur = values.value[index]
  const idx = opts.findIndex((item) => String(item.value) === String(cur))
  mobileWheelIndex.value = idx < 0 ? 0 : idx
}

function onWheelIndex(index: number) {
  mobileWheelIndex.value = index
}

function confirmMobile() {
  const index = openIndex.value
  if (index < 0) {
    closeMenu()
    return
  }
  const opts = optionsAt(index)
  const item = opts[mobileWheelIndex.value] ?? opts[0]
  if (item) pick(index, item)
  else closeMenu()
}

async function loadAutoComplete(term: string, index: number) {
  const api = props.schema.autoComplete
  const ctx = { ...data.value, term, value: term }
  if (!isEffectiveApi(api as never, ctx)) {
    searchHits.value = null
    return
  }
  const seq = ++searchSeq
  try {
    const result = await requestApi(api as never, { env, data: ctx, reason: 'init' })
    if (seq !== searchSeq || openIndex.value !== index) return
    if (result.skipped || !result.ok) return
    searchHits.value = listFrom(result.data)
  } catch (error) {
    if (seq !== searchSeq) return
    env.notify('error', error instanceof Error ? error.message : '自动补全失败')
  }
}

function onSearchInput(index: number, event: Event) {
  searchKeyword.value = (event.target as HTMLInputElement).value
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    if (isEffectiveApi(props.schema.autoComplete as never, data.value)) void loadAutoComplete(searchKeyword.value, index)
    else searchHits.value = null
  }, 250)
}

function clearSearch(index: number) {
  searchKeyword.value = ''
  searchHits.value = null
  if (isEffectiveApi(props.schema.autoComplete as never, data.value)) void loadAutoComplete('', index)
  focusSearchInput()
}

function closeMenu() {
  openIndex.value = -1
  searchKeyword.value = ''
  searchHits.value = null
  searchSeq += 1
  if (searchTimer) clearTimeout(searchTimer)
  if (searchFocusTimer) clearTimeout(searchFocusTimer)
}

function openLevel(index: number) {
  if (openIndex.value === index) {
    closeMenu()
    return
  }
  openIndex.value = index
  searchKeyword.value = ''
  searchHits.value = null
  if (searchFocusTimer) clearTimeout(searchFocusTimer)
  if (isMobile.value) syncMobileWheel(index)
  if (!canSearch.value) return
  if (isEffectiveApi(props.schema.autoComplete as never, data.value)) void loadAutoComplete('', index)
  searchFocusTimer = setTimeout(() => {
    focusSearchInput()
  }, 500)
}

function pick(level: number, option: OptionItem) {
  const next = values.value.slice(0, level)
  next.push(String(option.value ?? ''))
  void write(next)
}

function setTrigger(el: unknown, index: number) {
  triggers.value[index] = el instanceof HTMLElement ? el : null
}

function writeField(next: unknown) {
  if (next === undefined || !fieldName.value) return
  fieldApi.setValue(fieldName.value, next)
}

/** 对齐 Amis `ChainedSelect.reload` → `reloadOptions`：只重拉第一级 `source`，清掉后续 stack，不改当前值。加载中在第一级触发器里转默认 Spinner。 */
async function reload() {
  const seq = ++requestSeq
  if (levels.value.length > 1) levels.value = levels.value.slice(0, 1)
  if (!props.schema.source) {
    const first = staticLevels(values.value)[0]
    levels.value = first ? [first] : []
    reloadLoading.value = false
    loading.value = false
    return
  }
  loading.value = false
  reloadLoading.value = true
  const selected = values.value
  try {
    const result = await requestApi(props.schema.source as never, {
      env,
      data: {
        ...data.value,
        value: selected,
        level: 0,
        parentId: '',
        parent: undefined,
      },
      reason: 'reload',
    })
    if (seq !== requestSeq) return
    const options = listFrom(result.data)
    levels.value = options.length ? [{ options, parentId: '' }] : []
  } catch (error) {
    if (seq !== requestSeq) return
    env.notify('error', error instanceof Error ? error.message : '重新加载失败')
  } finally {
    if (seq === requestSeq) reloadLoading.value = false
  }
}

function setData(values: unknown) {
  if (values != null && typeof values === 'object' && !Array.isArray(values)) {
    const next = optionsSetDataValue(values as Record<string, unknown>, fieldName.value)
    if (next !== undefined) writeField(next)
    return
  }
  writeField(values)
}

function doAction(action: { actionType?: string; args?: { value?: unknown }; value?: unknown }) {
  if (action.actionType === 'clear') {
    writeField('')
    return
  }
  if (action.actionType === 'reset') {
    writeField(pristine.value ?? '')
    return
  }
  if (action.actionType === 'reload') return reload()
  if (action.actionType === 'setValue') setData({ value: action.args?.value ?? action.value })
}

function makeApi(name: string) {
  return {
    id: String(props.schema.id || ''),
    name,
    doAction,
    reload,
    setData,
    getValue: () => stored.value,
    getData: () => (fieldName.value ? { value: stored.value, [fieldName.value]: stored.value } : { value: stored.value }),
  }
}

const apis = [
  props.schema.id ? makeApi(String(props.schema.id)) : null,
  fieldName.value && fieldName.value !== String(props.schema.id || '') ? makeApi(fieldName.value) : null,
].filter(Boolean) as ReturnType<typeof makeApi>[]
for (const api of apis) scoped?.register(api)
onBeforeUnmount(() => {
  for (const api of apis) scoped?.unregister(api)
  requestSeq += 1
  searchSeq += 1
  if (searchTimer) clearTimeout(searchTimer)
  if (searchFocusTimer) clearTimeout(searchFocusTimer)
  if (media && onMedia) media.removeEventListener('change', onMedia)
})

onMounted(() => {
  pristine.value = stored.value ?? props.schema.value ?? ''
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    media = window.matchMedia('(max-width: 768px)')
    onMedia = () => {
      viewportTick.value += 1
    }
    media.addEventListener('change', onMedia)
  }
})

watch([searchHits, searchKeyword], () => {
  if (!isMobile.value || openIndex.value < 0) return
  syncMobileWheel(openIndex.value)
})

watch(values, (next, prev) => {
  const previous = prev ?? []
  if (!next.length) {
    requestSeq += 1
    loading.value = false
    reloadLoading.value = false
    if (levels.value.length > 1) levels.value = levels.value.slice(0, 1)
    if (!levels.value.length) void loadMore(0)
    return
  }
  let index = 0
  while (index < next.length && index < previous.length && next[index] === previous[index]) index += 1
  const loadFrom = next[index] != null && index < levels.value.length ? index + 1 : index
  void loadMore(loadFrom)
}, { immediate: true })
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-chained-select">
      <div
        v-for="(_level, index) in levels"
        :key="index"
        class="vamis-select"
        :class="{ 'is-opened': openIndex === index, 'is-mobile': isMobile }"
      >
        <div
          :ref="(el) => setTrigger(el, index)"
          class="vamis-select__input"
          @click="openLevel(index)"
        >
          <div class="vamis-select__value">
            <span v-if="labelAt(index)" class="vamis-select__single">{{ labelAt(index) }}</span>
            <span v-else class="vamis-select__placeholder">{{ placeholder }}</span>
          </div>
          <span class="vamis-select__suffix">
            <Spinner v-if="index === 0" :schema="reloadSpinnerSchema" />
            <VamisCaret class="vamis-select__caret" :open="openIndex === index" />
          </span>
        </div>
        <VamisOverlay
          v-if="!isMobile"
          :show="openIndex === index && !disabled"
          :target="triggers[index]"
          layer-class="vamis-select__popover vamis-overlay--popover"
          @outside="closeMenu"
        >
          <div
            v-if="canSearch"
            class="vamis-select__search vamis-select__search--line"
            @mousedown.stop
          >
            <div class="vamis-select__search-inner">
              <VamisIcon name="search" class="vamis-select__search-icon" />
              <input
                ref="searchInputEl"
                :value="searchKeyword"
                class="vamis-select__search-input"
                :placeholder="searchPlaceholder"
                @input="onSearchInput(index, $event)"
              >
              <button
                v-if="searchKeyword"
                type="button"
                class="vamis-select__search-clear"
                aria-label="清除检索"
                @mousedown.prevent
                @click="clearSearch(index)"
              ><VamisClose /></button>
            </div>
          </div>
          <div class="vamis-select__list">
            <div
              v-for="option in optionsAt(index)"
              :key="String(option.value)"
              class="vamis-select__item"
              :class="{ 'is-active': String(option.value) === values[index] }"
              @click="pick(index, option)"
            >
              <span class="vamis-select__item-label">{{ option.label }}</span>
            </div>
          </div>
        </VamisOverlay>
      </div>
      <VamisPopUp
        v-if="isMobile"
        :show="openIndex >= 0 && !disabled"
        :height="popupHeight"
        :container="overlayContainer"
        @cancel="closeMenu"
        @confirm="confirmMobile"
      >
        <div
          v-if="canSearch"
          class="vamis-select__search vamis-select__search--line"
          @mousedown.stop
        >
          <div class="vamis-select__search-inner">
            <VamisIcon name="search" class="vamis-select__search-icon" />
            <input
              ref="searchInputEl"
              :value="searchKeyword"
              class="vamis-select__search-input"
              :placeholder="searchPlaceholder"
              @input="onSearchInput(openIndex, $event)"
            >
            <button
              v-if="searchKeyword"
              type="button"
              class="vamis-select__search-clear"
              aria-label="清除检索"
              @mousedown.prevent
              @click="clearSearch(openIndex)"
            ><VamisClose /></button>
          </div>
        </div>
        <div class="vamis-popup__picker" :style="{ height: `${pickerHeight}px` }">
          <CalendarWheel
            :model-value="mobileWheelIndex"
            :options="mobileWheelOptions"
            :item-height="SELECT_PICKER_ITEM_HEIGHT"
            @update:model-value="onWheelIndex"
          />
          <PickerFade class="vamis-picker-fade" />
          <div class="vamis-popup__frame" :style="{ height: `${SELECT_PICKER_ITEM_HEIGHT}px` }" />
        </div>
      </VamisPopUp>
      <span v-if="loading" class="vamis-chained-select__spinner" aria-hidden="true">
        <VamisSpinnerMark />
      </span>
    </div>
  </FormItem>
</template>
