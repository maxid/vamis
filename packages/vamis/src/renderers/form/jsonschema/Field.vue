<script setup lang="ts">
import { computed } from 'vue'
import { Input, VamisSwitch } from '@maxid-open/vamis-ui'
import { useEnv } from '@maxid-open/vamis-core'
import { translateComponentRuntime } from '../../../component-runtime-locale'
import ObjectField from './ObjectField.vue'
import ArrayField from './ArrayField.vue'
import JsonSchemaFormulaField from './JsonSchemaFormulaField.vue'

const props = defineProps<{
  schema: Record<string, any>
  modelValue: unknown
  disabled?: boolean
  collapsable?: boolean
  formula?: Record<string, any>
}>()
const emit = defineEmits<{ 'update:modelValue': [value: unknown] }>()
const env = useEnv()

function runtimeText(suffix: string): string {
  return translateComponentRuntime(env, `JsonSchema.runtime.${suffix}`)
}

const kind = computed(() => {
  const type = props.schema?.type
  if (Array.isArray(type)) {
    const nonNull = type.find((item: unknown) => item !== 'null')
    return String(nonNull || 'string')
  }
  if (
    Array.isArray(props.schema?.enum) &&
    props.schema.enum.length &&
    type !== 'object' &&
    type !== 'array' &&
    type !== 'boolean'
  ) {
    return 'enum'
  }
  return String(type || 'string')
})
const enumOptions = computed(() => {
  const list = Array.isArray(props.schema?.enum) ? props.schema.enum : []
  return list.map((item: unknown, index: number) => ({
    label: typeof item === 'object' && item !== null ? JSON.stringify(item) : String(item),
    value: item,
    key: `${index}-${String(item)}`,
  }))
})
const enumIndex = computed(() => {
  const idx = enumOptions.value.findIndex((item: any) => item.value === props.modelValue)
  return idx > -1 ? idx : enumOptions.value.findIndex((item: any) => String(item.value) === String(props.modelValue))
})
const valueText = computed(() => {
  if (props.modelValue == null) return ''
  if (typeof props.modelValue === 'object') {
    try {
      return JSON.stringify(props.modelValue)
    } catch {
      return ''
    }
  }
  return String(props.modelValue)
})

function update(next: unknown) {
  emit('update:modelValue', next)
}
function onString(next: string | number) {
  update(String(next))
}
function onNumber(next: string | number) {
  const raw = String(next ?? '').trim()
  if (!raw) {
    update(undefined)
    return
  }
  const num = Number(raw)
  if (!Number.isFinite(num)) return
  update(kind.value === 'integer' ? Math.trunc(num) : num)
}
function onEnum(event: Event) {
  const index = Number((event.target as HTMLSelectElement).value)
  update(enumOptions.value[index]?.value)
}
</script>

<template>
  <ObjectField
    v-if="kind === 'object'"
    :schema="schema"
    :model-value="modelValue"
    :disabled="disabled"
    :collapsable="collapsable"
    :formula="formula"
    @update:model-value="update"
  />
  <ArrayField
    v-else-if="kind === 'array'"
    :schema="schema"
    :model-value="modelValue"
    :disabled="disabled"
    :collapsable="collapsable"
    :formula="formula"
    @update:model-value="update"
  />
  <JsonSchemaFormulaField
    v-else-if="formula"
    :schema="schema"
    :formula="formula"
    :model-value="modelValue"
    :disabled="disabled"
    @update:model-value="update"
  />
  <VamisSwitch
    v-else-if="kind === 'boolean'"
    class="vamis-json-schema-field__switch"
    :model-value="modelValue === true"
    :disabled="disabled"
    :aria-label="String(schema.title || schema.description || runtimeText('boolean'))"
    @update:model-value="update"
  />
  <select
    v-else-if="kind === 'enum'"
    class="vamis-native-select vamis-json-schema-field__select"
    :value="enumIndex"
    :disabled="disabled"
    @change="onEnum"
  >
    <option v-if="enumIndex < 0" value="-1">{{ schema.title || translateComponentRuntime(env, 'Select.placeholder') }}</option>
    <option v-for="(item, index) in enumOptions" :key="item.key" :value="index">{{ item.label }}</option>
  </select>
  <Input
    v-else-if="kind === 'string'"
    class="vamis-json-schema-field__input"
    :model-value="valueText"
    :placeholder="schema.description || schema.title || ''"
    :disabled="disabled"
    @update:model-value="onString"
  />
  <Input
    v-else-if="kind === 'number' || kind === 'integer'"
    class="vamis-json-schema-field__input"
    type="number"
    :model-value="valueText"
    :placeholder="schema.description || schema.title || ''"
    :disabled="disabled"
    @update:model-value="onNumber"
  />
  <div v-else-if="kind === 'null'" class="vamis-json-schema-field__null">-</div>
  <Input
    v-else
    class="vamis-json-schema-field__input"
    :model-value="valueText"
    :placeholder="schema.description || schema.title || ''"
    :disabled="disabled"
    @update:model-value="onString"
  />
</template>
