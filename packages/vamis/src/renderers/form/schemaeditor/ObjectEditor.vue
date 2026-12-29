<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { useEnv } from '@maxid-open/vamis-core'
import { translateComponentRuntime } from '../../../component-runtime-locale'
import Field from './Field.vue'
import SchemaEditorAdvancedDialog from './SchemaEditorAdvancedDialog.vue'

interface TypeOption { label: string; value: string }
interface Placeholders {
  key: string
  title: string
  description: string
  default: string
  empty: string
}
interface Member {
  id: number
  key: string
  required: boolean
  schema: Record<string, any>
}

const props = defineProps<{
  value: Record<string, any>
  types: TypeOption[]
  definitions?: Record<string, any>
  disabled?: boolean
  typeMutable?: boolean
  mini?: boolean
  enableAdvancedSetting?: boolean
  advancedSettings?: Record<string, unknown>
  placeholder?: Placeholders
}>()
const emit = defineEmits<{ 'update:value': [value: Record<string, any>] }>()
const env = useEnv()

function runtimeText(suffix: string): string {
  return translateComponentRuntime(env, `JsonSchemaEditor.runtime.${suffix}`)
}

function resolvePlaceholders(next?: Placeholders): Placeholders {
  return {
    key: next?.key ?? runtimeText('keyPlaceholder'),
    title: next?.title ?? runtimeText('titlePlaceholder'),
    description: next?.description ?? runtimeText('descriptionPlaceholder'),
    default: next?.default ?? runtimeText('defaultPlaceholder'),
    empty: next?.empty ?? env.translate('placeholder.empty'),
  }
}
const resolvedPlaceholders = ref<Placeholders>(resolvePlaceholders(props.placeholder))
watch(
  () => props.placeholder,
  (next) => {
    resolvedPlaceholders.value = resolvePlaceholders(next)
  },
  { deep: true },
)

let nextId = 1
const members = reactive<Member[]>([])
let lastEmitted = ''
const addOpen = ref(false)

function propertiesOf(value: Record<string, any>): Record<string, any> {
  return value && value.properties && typeof value.properties === 'object' && !Array.isArray(value.properties)
    ? value.properties
    : {}
}
function requiredOf(value: Record<string, any>): string[] {
  return Array.isArray(value?.required) ? value.required.map(String) : []
}
function propsToMembers(value: Record<string, any>): Member[] {
  const properties = propertiesOf(value)
  const required = requiredOf(value)
  return Object.keys(properties).map((key) => ({
    id: nextId++,
    key,
    required: required.includes(key),
    schema: properties[key] && typeof properties[key] === 'object' ? { ...properties[key] } : { type: 'string' },
  }))
}

function replace(next: Member[]) {
  members.splice(0, members.length, ...next)
}
replace(propsToMembers(props.value))

watch(
  () => props.value,
  (next) => {
    const json = JSON.stringify(next)
    if (json === lastEmitted) return
    replace(propsToMembers(next))
  },
  { deep: true },
)

function hasError(member: Member): boolean {
  const key = String(member.key || '').trim()
  return !key || members.some((item) => item !== member && item.key === key)
}

function pipeOut() {
  const properties: Record<string, any> = {}
  const required: string[] = []
  for (const member of members) {
    if (hasError(member)) continue
    properties[member.key] = member.schema
    if (member.required) required.push(member.key)
  }
  const next = { ...props.value, type: 'object', properties, required }
  lastEmitted = JSON.stringify(next)
  emit('update:value', next)
}

function updateKey(member: Member, key: string) {
  member.key = String(key ?? '').trim()
  pipeOut()
}
function updateRequired(member: Member, required: boolean) {
  member.required = required
  pipeOut()
}
function updateSchema(member: Member, schema: Record<string, any>) {
  member.schema = schema
  pipeOut()
}
function removeMember(member: Member) {
  const index = members.indexOf(member)
  if (index < 0) return
  members.splice(index, 1)
  pipeOut()
}
function addMember() {
  members.push({
    id: nextId++,
    key: '',
    required: false,
    schema: { type: 'string' },
  })
  pipeOut()
}
function onAddClick() {
  if (props.mini) addOpen.value = true
  else addMember()
}
function onAddConfirm(payload: { keyName: string; required: boolean; schema: Record<string, any> }) {
  members.push({
    id: nextId++,
    key: payload.keyName,
    required: payload.required,
    schema: payload.schema,
  })
  addOpen.value = false
  pipeOut()
}
</script>

<template>
  <div class="vamis-schema-editor-object">
    <div v-if="!members.length" class="vamis-schema-editor__placeholder">{{ resolvedPlaceholders.empty }}</div>
    <div v-for="member in members" :key="member.id" class="vamis-schema-editor__member">
      <Field
        :value="member.schema"
        :key-name="member.key"
        :key-error="hasError(member)"
        :types="types"
        :definitions="definitions"
        :disabled="disabled"
        :mini="mini"
        :enable-advanced-setting="enableAdvancedSetting"
        :advanced-settings="advancedSettings"
        :placeholder="resolvedPlaceholders"
        :show-key-title="true"
        :show-required="true"
        :required="member.required"
        :removable="true"
        :sibling-keys="members.filter((item) => item !== member).map((item) => item.key)"
        @update:key="(key: string) => updateKey(member, key)"
        @update:required="(required: boolean) => updateRequired(member, required)"
        @update:value="(schema: Record<string, any>) => updateSchema(member, schema)"
        @remove="removeMember(member)"
      />
    </div>
    <button
      type="button"
      class="vamis-schema-editor__add"
      :class="{ 'vamis-schema-editor__add--mini': mini }"
      :disabled="disabled"
      @click="onAddClick"
    >{{ runtimeText('addProperty') }}</button>
    <SchemaEditorAdvancedDialog
      v-model:open="addOpen"
      mode="add"
      :value="{ type: 'string' }"
      :show-key-and-required="true"
      :show-type-select="true"
      :types="types"
      :definitions="definitions"
      :advanced-settings="advancedSettings"
      :placeholder="resolvedPlaceholders"
      :existing-keys="members.map((item) => item.key)"
      :disabled="disabled"
      @confirm="onAddConfirm"
    />
  </div>
</template>
