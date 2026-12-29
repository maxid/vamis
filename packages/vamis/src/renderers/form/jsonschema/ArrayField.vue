<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VamisIcon } from '@maxid-open/vamis-ui'
import { useEnv } from '@maxid-open/vamis-core'
import { translateComponentRuntime } from '../../../component-runtime-locale'
import Field from './Field.vue'

interface ArrayMember {
  id: number
  value: unknown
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
const members = ref<ArrayMember[]>([])

const minContains = computed(() => (typeof props.schema?.minContains === 'number' ? props.schema.minContains : 0))
const maxContains = computed(() => (typeof props.schema?.maxContains === 'number' ? props.schema.maxContains : 0))

function build(value: unknown): ArrayMember[] {
  let length = Array.isArray(value) ? value.length : 1
  if (minContains.value) length = Math.max(length, minContains.value)
  if (maxContains.value && length > maxContains.value) length = maxContains.value
  return Array.from({ length }, (_, index) => ({
    id: nextId++,
    value: Array.isArray(value) ? value[index] : undefined,
  }))
}

function syncFromValue() {
  const value = props.modelValue
  let length = Array.isArray(value) ? value.length : 1
  if (minContains.value) length = Math.max(length, minContains.value)
  if (maxContains.value && length > maxContains.value) length = maxContains.value
  if (members.value.length !== length) {
    const next = members.value.slice(0, length)
    while (next.length < length) next.push({ id: nextId++, value: undefined })
    members.value = next
  }
  members.value.forEach((member, index) => {
    member.value = Array.isArray(value) ? value[index] : undefined
  })
}

members.value = build(props.modelValue)

watch(
  () => [JSON.stringify(props.schema), props.modelValue] as const,
  ([schemaJson], prev) => {
    if (!prev || prev[0] !== schemaJson) {
      members.value = build(props.modelValue)
      return
    }
    syncFromValue()
  },
  { deep: true },
)

function emitArray() {
  emit('update:modelValue', members.value.map((member) => member.value))
}
function updateMember(member: ArrayMember, value: unknown) {
  member.value = value
  emitArray()
}
function addMember() {
  if (maxContains.value && members.value.length >= maxContains.value) return
  members.value = [...members.value, { id: nextId++, value: undefined }]
  emitArray()
}
function removeMember(index: number) {
  if (minContains.value && members.value.length <= minContains.value) return
  const next = members.value.slice()
  next.splice(index, 1)
  members.value = next
  emitArray()
}
function toggleCollapsed() {
  collapsed.value = !collapsed.value
}

const expanded = computed(() => props.collapsable !== true || !collapsed.value)
const itemsSchema = computed(() => props.schema?.items || { type: 'string' })
const allowAdd = computed(() => !maxContains.value || members.value.length < maxContains.value)
const allowDelete = computed(() => !minContains.value || members.value.length > minContains.value)
const title = computed(() => String(props.schema?.title || props.schema?.description || ''))
</script>

<template>
  <div class="vamis-json-schema-array-wrap">
    <a
      v-if="collapsable"
      class="vamis-json-schema-object__caret"
      :class="{ 'is-collapsed': collapsed }"
      role="button"
      tabindex="0"
      :aria-label="title || runtimeText('array')"
      @click="toggleCollapsed"
      @keydown.enter.prevent="toggleCollapsed"
    ><VamisIcon name="right-arrow-bold" /></a>
    <div
      class="vamis-json-schema-array"
      :class="{ 'is-collapsable': collapsable, 'is-collapsed': !expanded }"
    >
      <template v-if="expanded">
        <div v-for="(member, index) in members" :key="member.id" class="vamis-json-schema-array__member">
          <Field
            :schema="itemsSchema"
            :model-value="member.value"
            :disabled="disabled"
            :formula="formula"
            @update:model-value="(value: unknown) => updateMember(member, value)"
          />
          <button
            v-if="allowDelete"
            type="button"
            class="vamis-json-schema-member__remove"
            :disabled="disabled"
            :aria-label="translateComponentRuntime(env, 'delete')"
            @click="removeMember(index)"
          >
            <VamisIcon name="remove" />
          </button>
        </div>
        <button
          v-if="allowAdd"
          type="button"
          class="vamis-json-schema-object__add"
          :disabled="disabled"
          @click="addMember"
        >{{ runtimeText('addItem') }}</button>
      </template>
    </div>
  </div>
</template>
