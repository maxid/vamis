<script setup lang="ts">
import { computed, ref } from 'vue'
import { Checkbox, Input, VamisIcon } from '@maxid-open/vamis-ui'
import { useEnv } from '@maxid-open/vamis-core'
import { translateComponentRuntime } from '../../../component-runtime-locale'
import ObjectEditor from './ObjectEditor.vue'
import SchemaEditorAdvancedDialog from './SchemaEditorAdvancedDialog.vue'

interface TypeOption {
  label: string
  value: string
}
interface Definition {
  title: string
  type: string
  [key: string]: unknown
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
    value: Record<string, any>
    keyName?: string
    showKeyTitle?: boolean
    required?: boolean
    showRequired?: boolean
    removable?: boolean
    showHeader?: boolean
    typeMutable?: boolean
    disabled?: boolean
    keyError?: boolean
    mini?: boolean
    enableAdvancedSetting?: boolean
    advancedSettings?: Record<string, unknown>
    placeholder?: Placeholders
    expandMembers?: boolean
    siblingKeys?: string[]
    types: TypeOption[]
    definitions?: Record<string, Definition>
  }>(),
  {
    showKeyTitle: false,
    required: false,
    showRequired: false,
    removable: false,
    showHeader: true,
    typeMutable: true,
  },
)
const emit = defineEmits<{
  'update:value': [value: Record<string, any>]
  'update:key': [key: string]
  'update:required': [required: boolean]
  remove: []
}>()
const env = useEnv()

function runtimeText(suffix: string): string {
  return translateComponentRuntime(env, `JsonSchemaEditor.runtime.${suffix}`)
}

const placeholders = computed<Placeholders>(() => {
  const custom = props.placeholder
  return {
    key: custom?.key ?? runtimeText('keyPlaceholder'),
    title: custom?.title ?? runtimeText('titlePlaceholder'),
    description: custom?.description ?? runtimeText('descriptionPlaceholder'),
    default: custom?.default ?? runtimeText('defaultPlaceholder'),
    empty: custom?.empty ?? env.translate('placeholder.empty'),
  }
})

const currentType = computed(() => String(props.value?.$ref || props.value?.type || 'string'))
const headerVisible = computed(() => props.showHeader)
const typeLocked = computed(() => props.disabled === true || !props.typeMutable)
const advancedOpen = ref(false)

function patch(next: Record<string, any>) {
  emit('update:value', next)
}

function setTitle(value: string | number) {
  const title = String(value ?? '')
  const next = { ...props.value }
  if (title) next.title = title
  else delete next.title
  patch(next)
}

function onTypeChange(event: Event) {
  const type = (event.target as HTMLSelectElement).value
  if (!type || type === currentType.value) return
  const definitions = props.definitions || {}
  const definition = definitions[type]
  if (definition) {
    const next: Record<string, any> = {
      ...props.value,
      ...definition,
      type: definition.type,
      $ref: type,
    }
    if (definition.type === 'array' && !next.items) next.items = { type: 'string' }
    patch(next)
    return
  }
  const next: Record<string, any> = {
    type,
    ...(props.value?.title ? { title: props.value.title } : {}),
  }
  if (type === 'array') next.items = { type: 'string' }
  patch(next)
}

function patchItems(items: Record<string, any>) {
  patch({ ...props.value, type: 'array', items })
}

function openAdvanced() {
  if (props.disabled || props.value?.$ref) return
  advancedOpen.value = true
}

function onAdvancedConfirm(payload: {
  keyName: string
  required: boolean
  schema: Record<string, any>
}) {
  if (props.showKeyTitle && payload.keyName !== String(props.keyName || '')) {
    emit('update:key', payload.keyName)
  }
  if (props.showRequired && payload.required !== (props.required === true)) {
    emit('update:required', payload.required)
  }
  patch(payload.schema)
}

const objectValue = computed(() => props.value || {})
const miniLabel = computed(() => {
  const title = props.value?.title != null ? String(props.value.title) : ''
  if (title) return title
  return props.showKeyTitle ? String(props.keyName || '') : ''
})
const typeLabel = computed(
  () => props.types.find((item) => item.value === currentType.value)?.label || '',
)
const showObjectChildren = computed(
  () => props.value?.type === 'object' && (!props.mini || props.expandMembers === true),
)
const showArrayChildren = computed(() => props.value?.type === 'array' && !props.mini)
</script>

<template>
  <div class="vamis-schema-editor-field" :class="{ 'vamis-schema-editor-field--mini': mini }">
    <div
      v-if="showKeyTitle || headerVisible || removable"
      class="vamis-schema-editor__item"
      :class="{ 'is-mini': mini }"
    >
      <template v-if="mini">
        <span class="vamis-schema-editor-info">
          <span class="vamis-schema-editor__mini-label">
            <span v-if="showRequired && required" class="vamis-form-item__star">*</span>
            {{ miniLabel }}
          </span>
          <span class="vamis-schema-editor__mini-type">{{ typeLabel }}</span>
        </span>
        <button
          type="button"
          class="vamis-schema-editor__advanced is-mini"
          :disabled="disabled || !!value?.$ref"
          :aria-label="runtimeText('editDetail')"
          @click="openAdvanced"
        >
          <VamisIcon name="edit" />
        </button>
        <button
          v-if="removable"
          type="button"
          class="vamis-schema-editor__remove is-mini"
          :disabled="disabled"
          :aria-label="translateComponentRuntime(env, 'delete')"
          @click="emit('remove')"
        >
          <VamisIcon name="remove" />
        </button>
      </template>
      <template v-else>
        <template v-if="showKeyTitle">
          <Input
            class="vamis-schema-editor__key"
            :class="{ 'is-error': keyError }"
            :model-value="keyName || ''"
            :disabled="disabled"
            :placeholder="placeholders.key"
            @update:model-value="(value: string | number) => emit('update:key', String(value))"
          />
          <Input
            class="vamis-schema-editor__title"
            :model-value="String(value?.title || '')"
            :disabled="disabled"
            :placeholder="placeholders.title"
            @update:model-value="setTitle"
          />
        </template>
        <template v-if="headerVisible">
          <select
            class="vamis-native-select vamis-schema-editor__type"
            :value="currentType"
            :disabled="typeLocked"
            @change="onTypeChange"
          >
            <option v-for="item in types" :key="item.value" :value="item.value">{{ item.label }}</option>
          </select>
          <label v-if="showRequired" class="vamis-schema-editor__required">
            <Checkbox
              :model-value="required === true"
              :disabled="disabled"
              @update:model-value="(checked: boolean | 'indeterminate') => emit('update:required', checked === true)"
            />
            <span>{{ runtimeText('required') }}</span>
          </label>
          <button
            v-if="enableAdvancedSetting"
            type="button"
            class="vamis-schema-editor__advanced"
            :disabled="disabled || !!value?.$ref"
            :aria-label="runtimeText('editDetail')"
            @click="openAdvanced"
          >
            <VamisIcon name="setting" />
          </button>
          <button
            v-if="removable"
            type="button"
            class="vamis-schema-editor__remove"
            :disabled="disabled"
            :aria-label="translateComponentRuntime(env, 'delete')"
            @click="emit('remove')"
          >
            <VamisIcon name="remove" />
          </button>
        </template>
      </template>
    </div>

    <div
      v-if="showObjectChildren"
      class="vamis-schema-editor__props"
      :class="{ 'vamis-schema-editor__props--depth': showHeader }"
    >
      <ObjectEditor
        :value="objectValue"
        :types="types"
        :definitions="definitions"
        :disabled="disabled"
        :mini="mini"
        :enable-advanced-setting="enableAdvancedSetting"
        :advanced-settings="advancedSettings"
        :placeholder="placeholders"
        @update:value="patch"
      />
    </div>
    <div
      v-else-if="showArrayChildren"
      class="vamis-schema-editor__props vamis-schema-editor__array-props"
      :class="{ 'vamis-schema-editor__props--depth': showHeader }"
    >
      <div class="vamis-schema-editor__items-label">{{ runtimeText('itemsLabel') }}</div>
      <Field
        :value="value.items || { type: 'string' }"
        :types="types"
        :definitions="definitions"
        :disabled="disabled"
        :enable-advanced-setting="enableAdvancedSetting"
        :advanced-settings="advancedSettings"
        :placeholder="placeholders"
        :show-header="true"
        @update:value="patchItems"
      />
    </div>

    <SchemaEditorAdvancedDialog
      v-model:open="advancedOpen"
      mode="edit"
      :value="value"
      :key-name="keyName"
      :required="required"
      :show-key-and-required="showKeyTitle && showRequired"
      :show-type-select="mini === true"
      :types="types"
      :definitions="definitions"
      :advanced-settings="advancedSettings"
      :placeholder="placeholders"
      :existing-keys="siblingKeys"
      :disabled="disabled"
      @confirm="onAdvancedConfirm"
    />
  </div>
</template>
