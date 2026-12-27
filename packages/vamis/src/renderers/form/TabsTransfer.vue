<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  createVamisEvent,
  eventEvalData,
  filterTpl,
  formItemStatic,
  formItemStaticSchema,
  runOnEvent,
  statusStaticOf,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type OptionItem,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import Transfer from './Transfer.vue'
import { normalizeOptions, optionValuesEqual, parseJoined } from '../../options'
import { registerComponentRuntimeLocales } from '../../component-runtime-locale'
import { TRANSFER_RUNTIME_LOCALES } from './transfer-properties'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean; embedded?: boolean }>()
const data = useData()
const env = useEnv()
registerComponentRuntimeLocales(TRANSFER_RUNTIME_LOCALES)
const form = useForm()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()
const activeIndex = ref(0)
const fieldApi = useFieldValue(() => props.schema)

const rawTabs = computed(() => {
  const raw = props.schema.options
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (item): item is SchemaObject =>
      !!item && typeof item === 'object' && !Array.isArray(item) && (item as SchemaObject).visible !== false,
  )
})

const tabs = computed(() => {
  const list = rawTabs.value
  if (!list.some((item) => Array.isArray(item.children))) {
    return [
      {
        key: 'all',
        title: env.translate('Transfer.runtime.all'),
        option: { label: env.translate('Transfer.runtime.all'), children: Array.isArray(props.schema.options) ? props.schema.options : [] } as SchemaObject,
      },
    ]
  }
  return list.map((option, index) => ({
    key: String(index),
    title: filterTpl(String(option.label ?? option.title ?? ''), { ...data.value, ...option }),
    option,
  }))
})

const currentTab = computed(() => tabs.value[activeIndex.value] || tabs.value[0])

const allOptions = computed(() => {
  const out: unknown[] = []
  for (const option of rawTabs.value) {
    if (Array.isArray(option.children)) out.push(...option.children)
    else if (!rawTabs.value.some((item) => Array.isArray(item.children))) out.push(option)
  }
  if (!out.length && Array.isArray(props.schema.options)) {
    for (const item of props.schema.options) {
      if (item && typeof item === 'object' && !Array.isArray(item) && Array.isArray((item as SchemaObject).children)) {
        out.push(...((item as SchemaObject).children as unknown[]))
      }
    }
  }
  return out
})

const labelField = computed(() => String(props.schema.labelField || 'label'))
const valueField = computed(() => String(props.schema.valueField || 'value'))
function flattenLeafOptions(list: OptionItem[]): OptionItem[] {
  const out: OptionItem[] = []
  for (const item of list) {
    if (item.children?.length) out.push(...flattenLeafOptions(item.children))
    else out.push(item)
  }
  return out
}
const flatOptions = computed(() =>
  flattenLeafOptions(normalizeOptions(allOptions.value, labelField.value, valueField.value)),
)
const staticText = computed(() => {
  const raw = props.schema.name ? undefined : props.schema.value
  const source = raw !== undefined ? raw : staticRawValue.value
  const values = parseJoined(source, true, props.schema.joinValues !== false, String(props.schema.delimiter ?? ','))
  return values
    .map((value) => {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const rec = value as Record<string, unknown>
        return String(rec[labelField.value] ?? rec.label ?? rec[valueField.value] ?? rec.value ?? '')
      }
      const hit = flatOptions.value.find((item) =>
        optionValuesEqual(item.value, value, valueField.value),
      )
      return hit ? String(hit.label) : String(value ?? '')
    })
    .filter(Boolean)
    .join('，')
})
const staticRawValue = computed(() => {
  const name = props.schema.name ? String(props.schema.name) : ''
  return name ? fieldApi.getValue(name) : undefined
})
const isStatic = computed(() =>
  formItemStatic(
    props.schema,
    data.value,
    form?.isStatic?.() === true,
    statusStaticOf(props.schema, data.value),
  ),
)
const customStaticSchema = computed(() => formItemStaticSchema(props.schema))
const outerSchema = computed(() => (isStatic.value && !customStaticSchema.value && !props.embedded ? { ...props.schema, static: false } : props.schema))

const transferSchema = computed<SchemaObject>(() => {
  const option = currentTab.value?.option || {}
  const searchable =
    option.searchable !== undefined ? option.searchable === true : props.schema.searchable === true
  return {
    ...props.schema,
    type: 'transfer',
    id: undefined,
    name: props.schema.name,
    label: props.schema.label,
    options: Array.isArray(option.children) ? option.children : [],
    selectMode: option.selectMode || props.schema.selectMode || 'list',
    searchable,
    columns: option.columns ?? props.schema.columns,
    onlyChildren: option.onlyChildren ?? props.schema.onlyChildren,
    autoCheckChildren: option.autoCheckChildren ?? props.schema.autoCheckChildren,
    initiallyOpen: option.initiallyOpen ?? props.schema.initiallyOpen,
    defaultSelectedIndex: option.defaultSelectedIndex,
    leftMode: option.leftMode ?? props.schema.leftMode,
    leftOptions: option.leftOptions ?? props.schema.leftOptions,
    leftDefaultValue: option.leftDefaultValue ?? props.schema.leftDefaultValue,
    source: undefined,
    statistics: false,
    embedded: true,
  }
})

async function onTabChange(index: number) {
  if (props.disabled || index === activeIndex.value) return
  if (index < 0 || index >= tabs.value.length) return
  const payload = { ...data.value, key: index }
  const event = createVamisEvent('tab-change', payload)
  await runOnEvent(props.schema, 'tab-change', {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  if (event.prevented) return
  activeIndex.value = index
}
</script>

<template>
  <component
    :is="embedded ? 'div' : FormItem"
    v-bind="embedded ? {} : { schema: outerSchema }"
    :class="embedded ? 'vamis-tabs-transfer-embedded' : undefined"
  >
    <div
      v-if="isStatic && !customStaticSchema && !embedded"
      class="vamis-tabs-transfer__static"
    >{{ staticText || '-' }}</div>
    <div v-else class="vamis-tabs-transfer">
      <Transfer
        :key="activeIndex"
        :schema="transferSchema"
        :all-options="allOptions"
        :disabled="disabled"
        embedded
      >
        <template #left-header>
          <div v-if="tabs.length" class="vamis-tabs-transfer__tabs" role="tablist">
            <button
              v-for="(tab, i) in tabs"
              :key="tab.key"
              type="button"
              role="tab"
              class="vamis-tabs-transfer__tab"
              :class="{ 'is-active': i === activeIndex }"
              :aria-selected="i === activeIndex"
              :disabled="disabled"
              @click="onTabChange(i)"
            >
              {{ tab.title }}
            </button>
          </div>
          <div v-else class="vamis-tabs-transfer__placeholder">
            {{ env.translate('placeholder.noOption') }}
          </div>
        </template>
      </Transfer>
    </div>
  </component>
</template>
