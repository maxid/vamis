<script setup lang="ts">
import { computed } from 'vue'
import { useData, useEnv, type SchemaObject } from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import FormItem from '../FormItem.vue'
import Field from './schemaeditor/Field.vue'
import { JSON_SCHEMA_EDITOR_RUNTIME_LOCALES } from './JsonSchemaEditor.locale'

registerComponentRuntimeLocales(JSON_SCHEMA_EDITOR_RUNTIME_LOCALES)

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const data = useData()
const env = useEnv()

function runtimeText(suffix: string): string {
  return translateComponentRuntime(env, `JsonSchemaEditor.runtime.${suffix}`)
}

const DEFAULT_TYPE_VALUES = ['string', 'number', 'integer', 'boolean', 'null', 'object', 'array'] as const

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const rawValue = computed(() => (name.value ? fieldApi.getValue(name.value) : props.schema.value))
const definitions = computed<Record<string, any>>(() =>
  props.schema.definitions && typeof props.schema.definitions === 'object'
    ? (props.schema.definitions as Record<string, any>)
    : {},
)
const types = computed(() => {
  const disabledTypes = Array.isArray(props.schema.disabledTypes)
    ? props.schema.disabledTypes.map(String)
    : ['null']
  const list: Array<{ label: string; value: string }> = DEFAULT_TYPE_VALUES.map((value) => ({
    label: runtimeText(`type.${value}`),
    value,
  }))
  for (const key of Object.keys(definitions.value)) {
    const def = definitions.value[key]
    if (def && typeof def === 'object' && def.title && def.type) {
      list.push({ label: String(def.title), value: key })
    }
  }
  return list.filter((item) => !disabledTypes.includes(item.value))
})
const value = computed<Record<string, any>>(() => {
  const raw = rawValue.value
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, any>
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
    } catch {
      // fall through
    }
  }
  return { type: 'object', properties: {}, required: [] }
})
const rootTypeMutable = computed(() => props.schema.rootTypeMutable === true)
const showRootInfo = computed(() => props.schema.showRootInfo === true)
const rootShowHeader = computed(() =>
  value.value.type === 'object' || value.value.type === 'array'
    ? !!showRootInfo.value
    : true,
)
const mini = computed(() => props.schema.mini === true)
const enableAdvancedSetting = computed(() => props.schema.enableAdvancedSetting === true)
const advancedSettings = computed<Record<string, unknown>>(() => {
  const raw = props.schema.advancedSettings
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
})
const placeholders = computed(() => {
  const raw = props.schema.placeholder
  const custom =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {}
  const pick = (key: string, fallback: string) => {
    if (!Object.prototype.hasOwnProperty.call(custom, key)) return fallback
    const value = custom[key]
    return value !== undefined && value !== null ? String(value) : fallback
  }
  return {
    key: pick('key', runtimeText('keyPlaceholder')),
    title: pick('title', runtimeText('titlePlaceholder')),
    description: pick('description', runtimeText('descriptionPlaceholder')),
    default: pick('default', runtimeText('defaultPlaceholder')),
    empty: pick('empty', env.translate('placeholder.empty')),
  }
})

function update(next: Record<string, any>) {
  if (name.value) fieldApi.setValue(name.value, next)
}
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-schema-editor">
      <Field
        :value="value"
        :types="types"
        :definitions="definitions"
        :disabled="locked"
        :type-mutable="rootTypeMutable"
        :show-header="rootShowHeader"
        :mini="mini"
        :enable-advanced-setting="enableAdvancedSetting"
        :advanced-settings="advancedSettings"
        :placeholder="placeholders"
        :expand-members="true"
        @update:value="update"
      />
    </div>
  </FormItem>
</template>
