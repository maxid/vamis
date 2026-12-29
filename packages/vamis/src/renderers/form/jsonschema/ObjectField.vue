<script setup lang="ts">
import { computed, inject, onBeforeUnmount, reactive, ref, watch, watchEffect } from 'vue'
import { Input, VamisIcon } from '@maxid-open/vamis-ui'
import { useEnv } from '@maxid-open/vamis-core'
import { translateComponentRuntime } from '../../../component-runtime-locale'
import Field from './Field.vue'
import { JsonSchemaValidationKey } from './context'

interface Member {
  id: number
  name: string
  value: unknown
  nameMutable: boolean
  required: boolean
  invalid?: 'key'
  schema: Record<string, any>
}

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

let nextId = 1
const collapsed = ref(props.collapsable === true)
const focusedKeyId = ref<number | null>(null)
const members = reactive<Member[]>([])
const validationContext = inject(JsonSchemaValidationKey, null)
const validationHandle = validationContext?.register()
watchEffect(() => {
  validationHandle?.update(members.filter((member) => member.invalid === 'key').length)
})
onBeforeUnmount(() => validationHandle?.dispose())

function asObject(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, any>) : {}
}

function buildMembers(schema: Record<string, any>, value: unknown): Member[] {
  const obj = asObject(value)
  const required = Array.isArray(schema?.required) ? schema.required.map(String) : []
  const properties = schema?.properties && typeof schema.properties === 'object' ? schema.properties : {}
  const out: Member[] = Object.keys(properties).map((key) => {
    const child = (properties as Record<string, any>)[key] || { type: 'string' }
    return {
      id: nextId++,
      name: key,
      value: obj[key] !== undefined ? obj[key] : child.default,
      nameMutable: !required.includes(key),
      required: required.includes(key),
      schema: child,
    }
  })
  if (schema?.additionalProperties !== false) {
    for (const key of Object.keys(obj)) {
      if (!out.some((item) => item.name === key)) {
        out.push({
          id: nextId++,
          name: key,
          value: obj[key],
          nameMutable: true,
          required: false,
          schema: { type: 'string', default: '' },
        })
      }
    }
    if (!out.length) {
      out.push({
        id: nextId++,
        name: '',
        value: '',
        nameMutable: true,
        required: false,
        schema: { type: 'string', default: '' },
      })
    }
  }
  return out
}

function replaceMembers(next: Member[]) {
  members.splice(0, members.length, ...next)
}
replaceMembers(buildMembers(props.schema, props.modelValue))

function emitChange() {
  const out: Record<string, unknown> = {}
  const previous = asObject(props.modelValue)
  for (const member of members) {
    if (member.invalid || !member.name) continue
    if (member.value !== undefined || previous[member.name] !== undefined) {
      out[member.name] = member.value
    }
  }
  const prevKeys = Object.keys(previous)
  const nextKeys = Object.keys(out)
  const same =
    prevKeys.length === nextKeys.length &&
    nextKeys.every((key) => key in previous && JSON.stringify(previous[key]) === JSON.stringify(out[key]))
  if (!same) emit('update:modelValue', out)
}

watch(
  () => [JSON.stringify(props.schema), props.modelValue] as const,
  ([schemaJson], prev) => {
    if (!prev || prev[0] !== schemaJson) {
      replaceMembers(buildMembers(props.schema, props.modelValue))
      return
    }
    const obj = asObject(props.modelValue)
    for (const key of Object.keys(obj)) {
      let member = members.find((item) => item.name === key)
      if (!member && props.schema?.additionalProperties !== false) {
        member = {
          id: nextId++,
          name: key,
          value: obj[key],
          nameMutable: true,
          required: false,
          schema: { type: 'string', default: '' },
        }
        members.push(member)
      }
      if (member && member.value !== obj[key]) member.value = obj[key]
    }
    for (const member of members) {
      if (member.name && !(member.name in obj) && member.value !== undefined) member.value = undefined
    }
  },
  { deep: true },
)

function updateMemberValue(member: Member, value: unknown) {
  member.value = value
  emitChange()
}
function renameMember(member: Member, raw: string) {
  const name = String(raw ?? '').trim()
  const duplicate = !name || members.some((item) => item !== member && item.name === name)
  member.invalid = duplicate ? 'key' : undefined
  if (duplicate) {
    member.name = name
    return
  }
  member.name = name
  const properties = props.schema?.properties && typeof props.schema.properties === 'object'
    ? (props.schema.properties as Record<string, any>)
    : {}
  member.schema = properties[name] || { type: 'string', default: '' }
  emitChange()
}
function removeMember(member: Member) {
  const idx = members.indexOf(member)
  if (idx < 0) return
  members.splice(idx, 1)
  emitChange()
}
function addMember() {
  members.push({
    id: nextId++,
    name: '',
    value: '',
    nameMutable: true,
    required: false,
    invalid: 'key',
    schema: { type: 'string', default: '' },
  })
}
function toggleCollapsed() {
  collapsed.value = !collapsed.value
}

const title = computed(() => String(props.schema?.title || props.schema?.description || ''))
const knownKeyOptions = computed(() => {
  const properties = props.schema?.properties && typeof props.schema.properties === 'object'
    ? (props.schema.properties as Record<string, any>)
    : {}
  return Object.keys(properties).map((key) => ({
    key,
    label: String(properties[key]?.title || key),
  }))
})
const allowKeyInput = computed(() => props.schema?.additionalProperties !== false)
const expanded = computed(() => props.collapsable !== true || !collapsed.value)
const allowAdd = computed(() => props.schema?.additionalProperties !== false)

function memberKeyOptions(member: Member) {
  return knownKeyOptions.value.filter(
    (item) => !members.some((other) => other !== member && other.name === item.key),
  )
}
function memberSuggestions(member: Member) {
  return memberKeyOptions(member).filter((item) => item.key !== member.name)
}
function keyInputValue(member: Member) {
  if (focusedKeyId.value === member.id) return member.name
  const matched = knownKeyOptions.value.find((item) => item.key === member.name)
  return matched ? matched.label : member.name
}
function onKeyFocus(member: Member) {
  if (props.disabled) return
  focusedKeyId.value = member.id
}
function onKeyBlur(member: Member) {
  if (focusedKeyId.value === member.id) focusedKeyId.value = null
}
function chooseSuggestion(member: Member, key: string) {
  focusedKeyId.value = null
  renameMember(member, key)
}
</script>

<template>
  <div class="vamis-json-schema-object-wrap">
    <a
      v-if="collapsable"
      class="vamis-json-schema-object__caret"
      :class="{ 'is-collapsed': collapsed }"
      role="button"
      tabindex="0"
      :aria-label="title || runtimeText('object')"
      @click="toggleCollapsed"
      @keydown.enter.prevent="toggleCollapsed"
    ><VamisIcon name="right-arrow-bold" /></a>
    <div
      class="vamis-json-schema-object"
      :class="{ 'is-collapsable': collapsable, 'is-collapsed': !expanded }"
    >
      <template v-if="expanded">
        <div v-for="member in members" :key="member.id" class="vamis-json-schema-member">
          <div class="vamis-json-schema-member__key">
            <span v-if="!member.nameMutable" class="vamis-json-schema-member__required">
              <span v-if="member.required" class="vamis-form-item__star">*</span>
              {{ member.schema?.title || member.name }}
            </span>
            <div
              v-else-if="knownKeyOptions.length && allowKeyInput"
              class="vamis-json-schema-member__suggest"
            >
              <Input
                :model-value="keyInputValue(member)"
                :disabled="disabled"
                :class="{ 'is-error': member.invalid === 'key' }"
                :placeholder="runtimeText('keyPlaceholder')"
                @focus="onKeyFocus(member)"
                @blur="onKeyBlur(member)"
                @update:model-value="(value: string | number) => renameMember(member, String(value))"
              />
              <div
                v-if="focusedKeyId === member.id && memberSuggestions(member).length"
                class="vamis-json-schema-member__suggestions"
                role="listbox"
              >
                <button
                  v-for="item in memberSuggestions(member)"
                  :key="item.key"
                  type="button"
                  class="vamis-json-schema-member__suggestion"
                  role="option"
                  @mousedown.prevent="chooseSuggestion(member, item.key)"
                >{{ item.label }}</button>
              </div>
            </div>
            <select
              v-else-if="knownKeyOptions.length && memberKeyOptions(member).length"
              class="vamis-native-select"
              :class="{ 'is-error': member.invalid === 'key' }"
              :value="member.name"
              :disabled="disabled"
              @change="renameMember(member, ($event.target as HTMLSelectElement).value)"
            >
              <option
                v-for="item in memberKeyOptions(member)"
                :key="item.key"
                :value="item.key"
              >{{ item.label }}</option>
            </select>
            <Input
              v-else
              :model-value="member.name"
              :disabled="disabled"
              :class="{ 'is-error': member.invalid === 'key' }"
              :placeholder="runtimeText('keyPlaceholder')"
              @update:model-value="(value: string | number) => renameMember(member, String(value))"
            />
          </div>
          <div class="vamis-json-schema-member__value">
            <Field
              :schema="member.schema"
              :model-value="member.value"
              :disabled="disabled"
              :formula="formula"
              collapsable
              @update:model-value="(value: unknown) => updateMemberValue(member, value)"
            />
            <button
              v-if="!member.required && member.name"
              type="button"
              class="vamis-json-schema-member__remove"
              :disabled="disabled"
              :aria-label="translateComponentRuntime(env, 'delete')"
              @click="removeMember(member)"
            >
              <VamisIcon name="remove" />
            </button>
          </div>
        </div>
        <button
          v-if="allowAdd"
          type="button"
          class="vamis-json-schema-object__add"
          :disabled="disabled"
          @click="addMember"
        >{{ runtimeText('addProperty') }}</button>
      </template>
    </div>
  </div>
</template>
