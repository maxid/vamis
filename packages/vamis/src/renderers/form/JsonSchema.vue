<script setup lang="ts">
import { computed, onBeforeUnmount, provide, reactive, ref, watch } from 'vue'
import { requestApi, resolveValue, useData, useEnv, useScoped, type SchemaApi, type SchemaObject } from '@maxid-open/vamis-core'
import { useFieldValue } from '../../formContext'
import { registerComponentRuntimeLocales } from '../../component-runtime-locale'
import FormItem from '../FormItem.vue'
import Field from './jsonschema/Field.vue'
import { JsonSchemaValidationKey } from './jsonschema/context'
import { JSON_SCHEMA_RUNTIME_LOCALES } from './JsonSchema.locale'

registerComponentRuntimeLocales(JSON_SCHEMA_RUNTIME_LOCALES)

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const fieldApi = useFieldValue(() => props.schema)
const data = useData()
const env = useEnv()
const scoped = useScoped()

const fieldName = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const rawJson = computed(() => props.schema.schema ?? props.schema.jsonSchema ?? { type: 'object', properties: {} })

function parseSchemaText(raw: unknown): Record<string, any> | null {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, any>
  return null
}

function tryParseJson(raw: unknown): Record<string, any> | null {
  if (typeof raw !== 'string') return null
  const text = raw.trim()
  if (!text || (text[0] !== '{' && text[0] !== '[')) return null
  try {
    const parsed = JSON.parse(text)
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, any>) : null
  } catch {
    return null
  }
}

/** schema 为字符串时：先按 `${...}` 表达式解析，其次尝试 JSON 文本；否则视为远程 schema（Amis withRemoteConfig）。 */
const resolvedRaw = computed<unknown>(() => {
  const raw = rawJson.value
  if (typeof raw !== 'string') return raw
  if (raw.includes('${')) {
    const resolved = resolveValue(raw, data.value)
    if (resolved && typeof resolved === 'object') return resolved
    if (typeof resolved === 'string') return resolved
  }
  return raw
})

const parsedSchema = computed<Record<string, any> | null>(() => {
  const direct = parseSchemaText(resolvedRaw.value)
  if (direct) return direct
  return tryParseJson(resolvedRaw.value)
})

const remoteSource = computed<SchemaApi | null>(() => {
  if (parsedSchema.value) return null
  const raw = resolvedRaw.value
  if (typeof raw !== 'string') return null
  const text = raw.trim()
  return text ? (text as SchemaApi) : null
})

const remoteSchema = ref<Record<string, any> | null>(null)
const loading = ref(false)
let requestSeq = 0

watch(
  remoteSource,
  async (source) => {
    const seq = ++requestSeq
    if (!source) {
      remoteSchema.value = null
      loading.value = false
      return
    }
    loading.value = true
    try {
      const result = await requestApi(source, { env, data: data.value, reason: 'init' }, { defaultMethod: 'get' })
      if (seq !== requestSeq) return
      if (result.ok) {
        const payload = result.data
        if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
          remoteSchema.value = payload as Record<string, any>
        } else if (typeof payload === 'string') {
          remoteSchema.value = tryParseJson(payload) || { type: 'object', properties: {} }
        } else {
          remoteSchema.value = null
        }
      } else {
        remoteSchema.value = null
      }
    } catch {
      if (seq === requestSeq) remoteSchema.value = null
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  },
  { immediate: true },
)

const jsonSchema = computed<Record<string, any>>(() => {
  return parsedSchema.value || remoteSchema.value || { type: 'object', properties: {} }
})

const value = computed(() => {
  return fieldName.value ? fieldApi.getValue(fieldName.value) : props.schema.value
})

const invalidKeyCounts = reactive(new Map<number, number>())
let nextValidationId = 1
const invalidKeyCount = computed(() => {
  let total = 0
  for (const count of invalidKeyCounts.values()) total += count
  return total
})
provide(JsonSchemaValidationKey, {
  register() {
    const id = nextValidationId++
    invalidKeyCounts.set(id, 0)
    return {
      update(count: number) {
        invalidKeyCounts.set(id, count)
      },
      dispose() {
        invalidKeyCounts.delete(id)
      },
    }
  },
})

function validateControl() {
  return invalidKeyCount.value > 0 ? env.translate('JSONSchema.key_invalid') : true
}

const api = {
  name: String(props.schema.id || props.schema.name || ''),
  getValue: () => value.value,
  getData: () => ({ value: value.value, ...(fieldName.value ? { [fieldName.value]: value.value } : {}) }),
  validateControl,
}
scoped?.register(api as never)
onBeforeUnmount(() => scoped?.unregister(api as never))

const formula = computed<Record<string, any> | null>(() => {
  const raw = props.schema.formula
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, any>) : null
})

function update(next: unknown) {
  if (fieldName.value) fieldApi.setValue(fieldName.value, next)
}
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-json-schema" :class="{ 'is-loading': loading }" :data-loading="loading ? 'true' : undefined">
      <Field
        :key="JSON.stringify(jsonSchema)"
        :schema="jsonSchema"
        :model-value="value"
        :disabled="locked"
        :formula="formula || undefined"
        @update:model-value="update"
      />
    </div>
  </FormItem>
</template>
