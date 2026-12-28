<script setup lang="ts">
import { reactive, watch } from 'vue'
import { useEnv } from '@maxid-open/vamis-core'
import { translateComponentRuntime } from '../../../component-runtime-locale'
import Field from './Field.vue'

interface TypeOption { label: string; value: string }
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
}>()
const emit = defineEmits<{ 'update:value': [value: Record<string, any>] }>()
const env = useEnv()

function runtimeText(suffix: string): string {
  return translateComponentRuntime(env, `JsonSchemaEditor.runtime.${suffix}`)
}

let nextId = 1
const members = reactive<Member[]>([])
let lastEmitted = ''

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
function updateTitle(member: Member, title: string) {
  member.schema = { ...member.schema, title }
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
</script>

<template>
  <div class="vamis-schema-editor-object">
    <div v-if="!members.length" class="vamis-schema-editor__placeholder">{{ translateComponentRuntime(env, 'placeholder.empty') }}</div>
    <div v-for="member in members" :key="member.id" class="vamis-schema-editor__member">
      <Field
        :value="member.schema"
        :key-name="member.key"
        :key-error="hasError(member)"
        :types="types"
        :definitions="definitions"
        :disabled="disabled"
        :type-mutable="typeMutable"
        :show-key-title="true"
        :show-required="true"
        :required="member.required"
        :removable="true"
        @update:key="(key: string) => updateKey(member, key)"
        @update:required="(required: boolean) => updateRequired(member, required)"
        @update:value="(schema: Record<string, any>) => updateSchema(member, schema)"
        @remove="removeMember(member)"
      />
    </div>
    <button
      type="button"
      class="vamis-schema-editor__add"
      :disabled="disabled"
      @click="addMember"
    >{{ runtimeText('addProperty') }}</button>
  </div>
</template>
