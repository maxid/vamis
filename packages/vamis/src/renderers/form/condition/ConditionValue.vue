<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Input, VamisSwitch } from '@maxid-open/vamis-ui'
import {
  filterTpl,
  isEffectiveApi,
  reportDiagnostic,
  requestApi,
  resolveValue,
  useData,
  useEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import ConditionCustomValue from './ConditionCustomValue.vue'
import ConditionFormulaValue from './ConditionFormulaValue.vue'
import ConditionPicker from './ConditionPicker.vue'

const props = defineProps<{
  field: Record<string, any>
  op: string
  value: unknown
  disabled?: boolean
  formula?: SchemaObject | null
  inputSettings?: Record<string, unknown> | null
}>()
const emit = defineEmits<{ 'update:value': [value: unknown] }>()
const env = useEnv()
const data = useData()
const remoteOptions = ref<any[] | null>(null)
const PURE_VARIABLE = /^\s*\$\{[^{}]+\}\s*$/

const needsValue = computed(() => !['is_empty', 'is_not_empty'].includes(props.op))
const isRange = computed(() => ['between', 'not_between'].includes(props.op))
const isMulti = computed(() => ['select_any_in', 'select_not_any_in'].includes(props.op))
const fieldType = computed(() => String(props.field?.type || 'text'))

const sourceKey = computed(() => {
  if (fieldType.value !== 'select') return ''
  const src = props.field?.source
  if (!src) return ''
  if (typeof src === 'string' && PURE_VARIABLE.test(src)) {
    return `var:${JSON.stringify(resolveValue(src, data.value) ?? null)}`
  }
  if (typeof src === 'string') return `url:${filterTpl(src, data.value)}`
  if (src && typeof src === 'object') {
    if ((src as Record<string, any>).autoRefresh === false) return `static:${JSON.stringify(src)}`
    return `url:${filterTpl(String((src as Record<string, any>).url ?? ''), data.value)}`
  }
  return ''
})

let sourceSeq = 0
watch(
  sourceKey,
  async (key) => {
    const seq = ++sourceSeq
    const src = props.field?.source
    if (fieldType.value !== 'select' || !src) {
      remoteOptions.value = null
      return
    }
    let resolved: unknown = src
    if (typeof src === 'string' && PURE_VARIABLE.test(src)) resolved = resolveValue(src, data.value)
    if (Array.isArray(resolved)) {
      remoteOptions.value = resolved
      return
    }
    if (resolved && typeof resolved === 'object' && Array.isArray((resolved as Record<string, any>).options)) {
      remoteOptions.value = (resolved as Record<string, any>).options
      return
    }
    if (!isEffectiveApi(resolved as never, data.value)) {
      remoteOptions.value = null
      return
    }
    try {
      const result = await requestApi(resolved as never, { env, data: data.value, reason: 'init' })
      if (seq !== sourceSeq) return
      if (!result.ok || result.skipped) return
      const payload = result.data as any
      const list = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.options)
          ? payload.options
          : Array.isArray(payload?.items)
            ? payload.items
            : []
      remoteOptions.value = list
    } catch (error) {
      if (seq === sourceSeq) {
        reportDiagnostic(env, {
          type: 'api',
          message: 'condition-builder field source 加载失败',
          detail: { field: props.field?.name, source: src, key },
          error,
        })
      }
    }
  },
  { immediate: true },
)

const customOperatorValues = computed<any[] | null>(() => {
  if (fieldType.value !== 'custom') return null
  const raw = props.field?.operators
  if (!Array.isArray(raw)) return null
  const match = raw.find(
    (item: any) => item && typeof item === 'object' && String(item.value) === String(props.op),
  )
  return match && Array.isArray(match.values) ? match.values : null
})

function customSubValue(schema: any): unknown {
  const key = schema && typeof schema === 'object' ? String(schema.name ?? '') : ''
  if (!key) return undefined
  const current = props.value
  if (current && typeof current === 'object' && !Array.isArray(current)) {
    return (current as Record<string, unknown>)[key]
  }
  return undefined
}

function updateCustomSubValue(schema: any, next: unknown) {
  const key = schema && typeof schema === 'object' ? String(schema.name ?? '') : ''
  if (!key) return
  const current = props.value
  const base =
    current && typeof current === 'object' && !Array.isArray(current)
      ? { ...(current as Record<string, unknown>) }
      : {}
  base[key] = next
  update(base)
}

const rawOptions = computed(() => {
  if (props.field?.source && remoteOptions.value !== null) return remoteOptions.value
  const raw = props.field?.options
  return Array.isArray(raw) ? raw : []
})
const options = computed(() => {
  const raw = rawOptions.value
  if (!Array.isArray(raw)) return []
  return raw.map((item: any, index: number) => {
    if (item && typeof item === 'object') {
      return {
        label: String(item.label ?? item.value ?? ''),
        value: item.value !== undefined ? item.value : item.label,
      }
    }
    return { label: String(item), value: item }
  })
})
const singleOptions = computed(() => {
  const list = options.value
  const text = props.value == null ? '' : String(props.value)
  if (list.some((item: any) => String(item.value) === text)) return list
  if (text === '') return [{ label: env.translate('Select.placeholder'), value: '' }, ...list]
  return [{ label: text, value: props.value }, ...list]
})
const singleIndex = computed(() => {
  const idx = singleOptions.value.findIndex((item: any) => String(item.value) === String(props.value))
  return idx > -1 ? idx : 0
})
const multiValues = computed(() => {
  const list = Array.isArray(props.value) ? props.value.map(String) : []
  return options.value.map((item: any, idx: number) => ({ ...item, idx, selected: list.includes(String(item.value)) }))
})
const range = computed<[unknown, unknown]>(() => {
  const raw = Array.isArray(props.value) ? props.value : []
  return [raw[0] ?? '', raw[1] ?? '']
})
const placeholder = computed(() => {
  const raw = props.field?.placeholder
  if (raw) return env.translate(String(raw))
  if (fieldType.value === 'date') return env.translate('Date.placeholder')
  if (fieldType.value === 'time') return env.translate('Time.placeholder')
  if (fieldType.value === 'datetime') return env.translate('DateTime.placeholder')
  return env.translate('Condition.placeholder')
})

function update(next: unknown) {
  emit('update:value', next)
}

function textInput(value: string | number) {
  update(String(value))
}

function numberInput(value: string | number) {
  const raw = String(value ?? '').trim()
  if (!raw) {
    update('')
    return
  }
  const num = Number(raw)
  update(Number.isFinite(num) ? num : raw)
}

function dateInput(value: string | number) {
  const raw = String(value ?? '')
  update(fieldType.value === 'datetime' ? raw.replace('T', ' ') : raw)
}

function nativeDateValue(value: unknown): string {
  const raw = value == null ? '' : String(value)
  if (fieldType.value === 'datetime') return raw.replace(' ', 'T')
  return raw
}

function dateType(): string {
  if (fieldType.value === 'time') return 'time'
  if (fieldType.value === 'datetime') return 'datetime-local'
  return 'date'
}

function onSingleSelect(event: Event) {
  const idx = Number((event.target as HTMLSelectElement).value)
  update(singleOptions.value[idx]?.value ?? '')
}

function onMultiSelect(event: Event) {
  const selected = Array.from((event.target as HTMLSelectElement).selectedOptions).map((item) => Number(item.value))
  update(selected.map((idx) => options.value[idx]?.value).filter((item: unknown) => item !== undefined))
}

function updateRange(index: 0 | 1, value: unknown) {
  const next: [unknown, unknown] = [range.value[0], range.value[1]]
  next[index] = value
  update(next)
}
function rangeDateInput(index: 0 | 1, value: string | number) {
  updateRange(index, fieldType.value === 'datetime' ? String(value).replace('T', ' ') : String(value))
}
function rangeNumberInput(index: 0 | 1, value: string | number) {
  const raw = String(value ?? '').trim()
  const num = Number(raw)
  updateRange(index, raw && Number.isFinite(num) ? num : raw)
}
</script>

<template>
  <div v-if="needsValue" class="vamis-condition-value">
    <template v-if="formula">
      <template v-if="isRange">
        <ConditionFormulaValue
          :model-value="range[0]"
          :formula="formula"
          :input-settings="(field.inputSettings as Record<string, unknown> | undefined) || inputSettings || null"
          :disabled="disabled"
          :placeholder="placeholder"
          @update:model-value="(value: unknown) => updateRange(0, value)"
        />
        <span class="vamis-condition-value__sep">~</span>
        <ConditionFormulaValue
          :model-value="range[1]"
          :formula="formula"
          :input-settings="(field.inputSettings as Record<string, unknown> | undefined) || inputSettings || null"
          :disabled="disabled"
          :placeholder="placeholder"
          @update:model-value="(value: unknown) => updateRange(1, value)"
        />
      </template>
      <ConditionFormulaValue
        v-else
        :model-value="value"
        :formula="formula"
        :input-settings="(field.inputSettings as Record<string, unknown> | undefined) || inputSettings || null"
        :disabled="disabled"
        :placeholder="placeholder"
        @update:model-value="update"
      />
    </template>
    <template v-else-if="fieldType === 'custom'">
      <template v-if="customOperatorValues && customOperatorValues.length">
        <template v-for="(customSchema, customIndex) in customOperatorValues" :key="customIndex">
          <ConditionCustomValue
            v-if="customSchema && typeof customSchema === 'object'"
            :schema="customSchema as SchemaObject"
            :model-value="customSubValue(customSchema)"
            :disabled="disabled"
            @update:model-value="(next: unknown) => updateCustomSubValue(customSchema, next)"
          />
        </template>
      </template>
      <ConditionCustomValue
        v-else-if="field.value && typeof field.value === 'object'"
        :schema="field.value as SchemaObject"
        :model-value="value ?? field.defaultValue"
        :disabled="disabled"
        @update:model-value="update"
      />
    </template>
    <template v-else-if="fieldType === 'boolean'">
      <VamisSwitch
        :model-value="value === true || value === 'true'"
        :disabled="disabled"
        :aria-label="String(field?.label || '')"
        @update:model-value="update"
      />
    </template>
    <template v-else-if="fieldType === 'select'">
      <select
        v-if="isMulti"
        class="vamis-native-select vamis-condition-value__multi"
        multiple
        :disabled="disabled"
        :value="multiValues.filter((item: any) => item.selected).map((item: any) => String(item.idx))"
        @change="onMultiSelect"
      >
        <option v-for="item in multiValues" :key="item.idx" :value="String(item.idx)">{{ item.label }}</option>
      </select>
      <ConditionPicker
        v-else
        picker-class="vamis-condition-value__select"
        :model-value="String(singleIndex)"
        :options="singleOptions.map((item: any, idx: number) => ({ label: item.label, value: String(idx) }))"
        :placeholder="env.translate('Select.placeholder')"
        :disabled="disabled"
        @update:model-value="(value) => onSingleSelect({ target: { value } } as unknown as Event)"
      />
    </template>
    <template v-else-if="isRange">
      <template v-if="fieldType === 'number'">
        <Input type="number" :model-value="String(range[0] ?? '')" :disabled="disabled" :placeholder="placeholder" @update:model-value="(v: string | number) => rangeNumberInput(0, v)" />
        <span class="vamis-condition-value__sep">~</span>
        <Input type="number" :model-value="String(range[1] ?? '')" :disabled="disabled" :placeholder="placeholder" @update:model-value="(v: string | number) => rangeNumberInput(1, v)" />
      </template>
      <template v-else>
        <input
          class="vamis-condition-value__native-date"
          :type="dateType()"
          :value="nativeDateValue(range[0])"
          :disabled="disabled"
          @input="(event: Event) => rangeDateInput(0, (event.target as HTMLInputElement).value)"
        >
        <span class="vamis-condition-value__sep">~</span>
        <input
          class="vamis-condition-value__native-date"
          :type="dateType()"
          :value="nativeDateValue(range[1])"
          :disabled="disabled"
          @input="(event: Event) => rangeDateInput(1, (event.target as HTMLInputElement).value)"
        >
      </template>
    </template>
    <template v-else-if="fieldType === 'number'">
      <Input
        type="number"
        :model-value="value == null ? '' : String(value)"
        :disabled="disabled"
        :placeholder="placeholder"
        @update:model-value="numberInput"
      />
    </template>
    <template v-else-if="fieldType === 'date' || fieldType === 'time' || fieldType === 'datetime'">
      <input
        class="vamis-condition-value__native-date"
        :type="dateType()"
        :value="nativeDateValue(value)"
        :disabled="disabled"
        @input="(event: Event) => dateInput((event.target as HTMLInputElement).value)"
      >
    </template>
    <template v-else>
      <Input
        :model-value="value == null ? '' : String(value)"
        :disabled="disabled"
        :placeholder="placeholder"
        @update:model-value="textInput"
      />
    </template>
  </div>
</template>
