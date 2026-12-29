<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Textarea,
} from '@maxid-open/vamis-ui'
import { SchemaRenderer, useEnv, type SchemaObject } from '@maxid-open/vamis-core'
import { provideQuickEditDraft } from '../../../formContext'
import { translateComponentRuntime } from '../../../component-runtime-locale'

interface TypeOption {
  label: string
  value: string
}
interface Placeholders {
  key: string
  title: string
  description: string
  default: string
  empty: string
}

const props = withDefaults(
  defineProps<{
    open: boolean
    mode?: 'edit' | 'add'
    value: Record<string, any>
    keyName?: string
    required?: boolean
    showKeyAndRequired?: boolean
    showTypeSelect?: boolean
    types: TypeOption[]
    definitions?: Record<string, any>
    advancedSettings?: Record<string, unknown>
    placeholder: Placeholders
    existingKeys?: string[]
    disabled?: boolean
  }>(),
  { mode: 'edit', showKeyAndRequired: false, showTypeSelect: false },
)
const emit = defineEmits<{
  'update:open': [open: boolean]
  confirm: [payload: { keyName: string; required: boolean; schema: Record<string, any> }]
}>()
const env = useEnv()

function runtimeText(suffix: string): string {
  return translateComponentRuntime(env, `JsonSchemaEditor.runtime.${suffix}`)
}

const keyText = ref('')
const requiredValue = ref(false)
const titleText = ref('')
const descriptionText = ref('')
const defaultText = ref('')
const originalDefault = ref<unknown>(undefined)
const typeValue = ref('string')
const schemaBase = ref<Record<string, any>>({})
const error = ref('')
const customDraft = reactive<Record<string, any>>({})
provideQuickEditDraft(customDraft)

const currentType = computed(() => String(schemaBase.value?.type || typeValue.value || 'string'))

const advancedFields = computed<SchemaObject[]>(() => {
  const all = props.advancedSettings || {}
  const list = all[currentType.value]
  return Array.isArray(list)
    ? (list.filter((item) => item && typeof item === 'object' && !Array.isArray(item)) as SchemaObject[])
    : []
})

function normalizeDefaultText(value: unknown): string {
  if (value === undefined || value === null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    return JSON.stringify(value)
  } catch {
    return ''
  }
}

function syncCustomDraft(source: Record<string, any>) {
  const names = new Set(
    advancedFields.value.map((field) => String(field.name || '')).filter(Boolean),
  )
  for (const key of Object.keys(customDraft)) {
    if (!names.has(key)) delete customDraft[key]
  }
  for (const name of names) {
    customDraft[name] =
      source && Object.prototype.hasOwnProperty.call(source, name) ? source[name] : undefined
  }
}

function resetFromProps() {
  const value = props.value || {}
  keyText.value = props.keyName || ''
  requiredValue.value = props.required === true
  titleText.value = value.title != null ? String(value.title) : ''
  descriptionText.value = value.description != null ? String(value.description) : ''
  originalDefault.value = value.default
  defaultText.value = normalizeDefaultText(value.default)
  typeValue.value = String(value.$ref || value.type || 'string')
  schemaBase.value = { ...value }
  error.value = ''
  syncCustomDraft(value)
}

watch(
  () => props.open,
  (open) => {
    if (open) resetFromProps()
  },
  { immediate: true },
)

function buildSchemaForType(type: string): Record<string, any> {
  const definition = props.definitions?.[type]
  if (definition && typeof definition === 'object') {
    const next: Record<string, any> = { ...(definition as Record<string, any>), $ref: type }
    if (next.type === 'array' && !next.items) next.items = { type: 'string' }
    return next
  }
  const next: Record<string, any> = { type }
  if (type === 'array') next.items = { type: 'string' }
  return next
}

function onTypeSelect(event: Event) {
  const nextType = (event.target as HTMLSelectElement).value
  if (!nextType || nextType === typeValue.value) return
  typeValue.value = nextType
  const nextBase = buildSchemaForType(nextType)
  schemaBase.value = nextBase
  error.value = ''
  syncCustomDraft(nextBase)
}

function close() {
  emit('update:open', false)
}

function confirm() {
  if (props.disabled) return
  const key = keyText.value.trim()
  if (props.showKeyAndRequired) {
    if (!key) {
      error.value = runtimeText('keyRequired')
      return
    }
    if (props.existingKeys?.includes(key)) {
      error.value = runtimeText('keyDuplicated')
      return
    }
  }
  const initialType = String(props.value?.$ref || props.value?.type || 'string')
  const base =
    props.showTypeSelect && typeValue.value !== initialType
      ? buildSchemaForType(typeValue.value)
      : { ...(props.value || {}) }
  const next: Record<string, any> = { ...base }
  const title = titleText.value.trim()
  if (title) next.title = title
  else delete next.title
  const description = descriptionText.value.trim()
  if (description) next.description = description
  else delete next.description
  const defaultVal = defaultText.value
  if (defaultVal !== '') {
    if (defaultVal === normalizeDefaultText(originalDefault.value) && originalDefault.value !== undefined) {
      next.default = originalDefault.value
    } else {
      next.default = defaultVal
    }
  } else {
    delete next.default
  }
  for (const field of advancedFields.value) {
    const name = String(field.name || '')
    if (!name) continue
    const value = customDraft[name]
    if (value === undefined || value === '') delete next[name]
    else next[name] = value
  }
  error.value = ''
  emit('confirm', { keyName: key, required: requiredValue.value, schema: next })
  emit('update:open', false)
}
</script>

<template>
  <Dialog :open="open" @update:open="(next: boolean) => emit('update:open', next)">
    <DialogContent
      class="vamis-schema-editor-dialog"
      :close-label="env.translate('Dialog.close')"
    >
      <DialogHeader class="vamis-schema-editor-dialog__header">
        <DialogTitle>{{ runtimeText(mode === 'add' ? 'addProperty' : 'editDetail') }}</DialogTitle>
      </DialogHeader>
      <div class="vamis-schema-editor-dialog__body">
        <div v-if="showKeyAndRequired" class="vamis-schema-editor-dialog__field">
          <label>
            <span class="vamis-form-item__star">*</span>
            {{ runtimeText('keyLabel') }}
          </label>
          <Input
            :model-value="keyText"
            :disabled="disabled"
            :placeholder="placeholder.key"
            :class="{ 'is-error': !!error }"
            @update:model-value="(value: string | number) => (keyText = String(value))"
          />
        </div>
        <div v-if="showKeyAndRequired" class="vamis-schema-editor-dialog__field">
          <label>{{ runtimeText('requiredFieldLabel') }}</label>
          <label class="vamis-schema-editor-dialog__checkbox">
            <Checkbox
              :model-value="requiredValue"
              :disabled="disabled"
              @update:model-value="(checked: boolean | 'indeterminate') => (requiredValue = checked === true)"
            />
            <span>{{ runtimeText('required') }}</span>
          </label>
        </div>
        <div v-if="showTypeSelect" class="vamis-schema-editor-dialog__field">
          <label>
            <span class="vamis-form-item__star">*</span>
            {{ runtimeText('typeLabel') }}
          </label>
          <select
            class="vamis-native-select vamis-schema-editor__type"
            :value="typeValue"
            :disabled="disabled"
            @change="onTypeSelect"
          >
            <option v-for="item in types" :key="item.value" :value="item.value">{{ item.label }}</option>
          </select>
        </div>
        <div class="vamis-schema-editor-dialog__field">
          <label>{{ runtimeText('titleLabel') }}</label>
          <Input
            :model-value="titleText"
            :disabled="disabled"
            :placeholder="placeholder.title"
            @update:model-value="(value: string | number) => (titleText = String(value))"
          />
        </div>
        <div class="vamis-schema-editor-dialog__field">
          <label>{{ runtimeText('descriptionLabel') }}</label>
          <Textarea
            :model-value="descriptionText"
            :disabled="disabled"
            :placeholder="placeholder.description"
            @update:model-value="(value: string | number) => (descriptionText = String(value))"
          />
        </div>
        <div class="vamis-schema-editor-dialog__field">
          <label>{{ runtimeText('defaultLabel') }}</label>
          <Input
            :model-value="defaultText"
            :disabled="disabled"
            :placeholder="placeholder.default"
            @update:model-value="(value: string | number) => (defaultText = String(value))"
          />
        </div>
        <div v-if="advancedFields.length" class="vamis-schema-editor-dialog__advanced">
          <SchemaRenderer v-for="(field, index) in advancedFields" :key="index" :schema="field" />
        </div>
        <div v-if="error" class="vamis-schema-editor-dialog__error">{{ error }}</div>
      </div>
      <DialogFooter class="vamis-schema-editor-dialog__footer">
        <Button type="button" variant="outline" @click="close">{{ env.translate('cancel') }}</Button>
        <Button type="button" :disabled="disabled" @click="confirm">{{ env.translate('confirm') }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
