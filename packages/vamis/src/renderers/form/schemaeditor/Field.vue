<script setup lang="ts">
import { computed } from 'vue'
import { Checkbox, Input, VamisIcon } from '@maxid-open/vamis-ui'
import { useEnv } from '@maxid-open/vamis-core'
import { translateComponentRuntime } from '../../../component-runtime-locale'
import ObjectEditor from './ObjectEditor.vue'

interface TypeOption {
  label: string
  value: string
}
interface Definition {
  title: string
  type: string
  [key: string]: unknown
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

const currentType = computed(() => String(props.value?.$ref || props.value?.type || 'string'))
const headerVisible = computed(() => props.showHeader)
const typeLocked = computed(() => props.disabled === true || !props.typeMutable)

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

const objectValue = computed(() => props.value || {})
</script>

<template>
  <div class="vamis-schema-editor-field">
    <div v-if="showKeyTitle || headerVisible || removable" class="vamis-schema-editor__item">
      <template v-if="showKeyTitle">
        <Input
          class="vamis-schema-editor__key"
          :class="{ 'is-error': keyError }"
          :model-value="keyName || ''"
          :disabled="disabled"
          :placeholder="runtimeText('keyPlaceholder')"
          @update:model-value="(value: string | number) => emit('update:key', String(value))"
        />
        <Input
          class="vamis-schema-editor__title"
          :model-value="String(value?.title || '')"
          :disabled="disabled"
          :placeholder="runtimeText('titlePlaceholder')"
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
    </div>

    <div v-if="value?.type === 'object'" class="vamis-schema-editor__props" :class="{ 'vamis-schema-editor__props--depth': showHeader }">
      <ObjectEditor
        :value="objectValue"
        :types="types"
        :definitions="definitions"
        :disabled="disabled"
        :type-mutable="typeMutable"
        @update:value="patch"
      />
    </div>
    <div v-else-if="value?.type === 'array'" class="vamis-schema-editor__props vamis-schema-editor__array-props" :class="{ 'vamis-schema-editor__props--depth': showHeader }">
      <div class="vamis-schema-editor__items-label">{{ runtimeText('itemsLabel') }}</div>
      <Field
        :value="value.items || { type: 'string' }"
        :types="types"
        :definitions="definitions"
        :disabled="disabled"
        :type-mutable="typeMutable"
        :show-header="true"
        @update:value="patchItems"
      />
    </div>
  </div>
</template>
