<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { VamisCaret, VamisSpinnerMark } from '@vamis/ui'
import {
  createVamisEvent,
  eventEvalData,
  normalizeOptions,
  requestApi,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type OptionItem,
  type SchemaObject,
} from '@vamis/core'
import { useFieldValue } from '../../formContext'
import FormItem from '../FormItem.vue'
import VamisOverlay from '../../overlay/VamisOverlay.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const fieldApi = useFieldValue()
const env = useEnv()
const data = useData()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()

const fieldName = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const delimiter = computed(() => (props.schema.delimiter != null ? String(props.schema.delimiter) : ','))
const joinValues = computed(() => props.schema.joinValues !== false)
const placeholder = computed(() => (props.schema.placeholder != null ? String(props.schema.placeholder) : '请选择'))

interface Level {
  options: OptionItem[]
  parentId: unknown
}

const levels = ref<Level[]>([])
const loading = ref(false)
const openIndex = ref(-1)
const triggers = ref<Array<HTMLElement | null>>([])
const pristine = ref<unknown>('')
let requestSeq = 0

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
  openIndex.value = -1
}

function pick(level: number, option: OptionItem) {
  const next = values.value.slice(0, level)
  next.push(String(option.value ?? ''))
  void write(next)
}

function setTrigger(el: unknown, index: number) {
  triggers.value[index] = el instanceof HTMLElement ? el : null
}

function doAction(action: { actionType?: string; args?: { value?: unknown }; value?: unknown }) {
  if (action.actionType === 'clear') {
    if (fieldName.value) fieldApi.setValue(fieldName.value, '')
    return
  }
  if (action.actionType === 'reset') {
    if (fieldName.value) fieldApi.setValue(fieldName.value, pristine.value ?? '')
    return
  }
  if (action.actionType === 'reload') void loadMore(0)
  if (action.actionType === 'setValue') {
    const next = action.args?.value ?? action.value
    if (fieldName.value && next !== undefined) fieldApi.setValue(fieldName.value, next)
  }
}

function makeApi(name: string) {
  return {
    name,
    doAction,
    setData(values: Record<string, unknown>) {
      if (name in values && fieldName.value) fieldApi.setValue(fieldName.value, values[name])
    },
    getValue: () => stored.value,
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
})

onMounted(() => {
  pristine.value = stored.value ?? props.schema.value ?? ''
})

watch(values, (next, prev) => {
  const previous = prev ?? []
  if (!next.length) {
    requestSeq += 1
    loading.value = false
    if (levels.value.length) levels.value = levels.value.slice(0, 1)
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
      <div v-for="(level, index) in levels" :key="index" class="vamis-select" :class="{ 'is-opened': openIndex === index }">
        <div
          :ref="(el) => setTrigger(el, index)"
          class="vamis-select__input"
          @click="openIndex = openIndex === index ? -1 : index"
        >
          <div class="vamis-select__value">
            <span v-if="labelAt(index)" class="vamis-select__single">{{ labelAt(index) }}</span>
            <span v-else class="vamis-select__placeholder">{{ placeholder }}</span>
          </div>
          <span class="vamis-select__suffix">
            <VamisCaret class="vamis-select__caret" :open="openIndex === index" />
          </span>
        </div>
        <VamisOverlay
          :show="openIndex === index && !disabled"
          :target="triggers[index]"
          layer-class="vamis-select__popover"
          @outside="openIndex = -1"
        >
          <div class="vamis-select__list">
            <div
              v-for="option in level.options"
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
      <span v-if="loading" class="vamis-chained-select__spinner" aria-hidden="true">
        <VamisSpinnerMark />
      </span>
    </div>
  </FormItem>
</template>
