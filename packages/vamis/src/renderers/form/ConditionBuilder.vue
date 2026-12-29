<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import {
  conditionIdsMissing,
  ensureConditionIds,
  normalizeConditionValue,
  useEnv,
  useScoped,
  type ConditionGroup as ConditionGroupValue,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import ConditionGroup from './condition/ConditionGroup.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const env = useEnv()
const scoped = useScoped()
const fieldApi = useFieldValue(() => props.schema)

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const pristine = name.value ? fieldApi.getValue(name.value) : props.schema.value
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const value = computed<ConditionGroupValue>(() =>
  ensureConditionIds(normalizeConditionValue(name.value ? fieldApi.getValue(name.value) : props.schema.value)),
)

watch(
  value,
  (next) => {
    if (!name.value || locked.value) return
    const current = normalizeConditionValue(fieldApi.getValue(name.value))
    if (!conditionIdsMissing(current)) return
    if (!next.children.length && !current.children.length) return
    fieldApi.setValue(name.value, next)
  },
  { immediate: true },
)
const fields = computed(() => (Array.isArray(props.schema.fields) ? props.schema.fields : []))

function update(next: ConditionGroupValue) {
  if (name.value) fieldApi.setValue(name.value, next)
}

function validateControl(): string | true {
  if (!props.schema.required) return true
  const empty = value.value.children.every((child: any) => {
    if (child && Array.isArray(child.children)) return child.children.length === 0
    const allowEmpty = ['is_empty', 'is_not_empty'].includes(String(child.op || ''))
    return !(child.op && (child.right || allowEmpty))
  })
  return empty ? env.translate('Condition.isRequired') : true
}

function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  if (locked.value) return
  const type = action?.actionType
  if (type === 'clear') {
    if (name.value) fieldApi.setValue(name.value, '')
    return
  }
  if (type === 'reset') {
    const resetValue = props.schema.resetValue !== undefined ? props.schema.resetValue : pristine
    if (name.value) fieldApi.setValue(name.value, resetValue ?? '')
    return
  }
  if (type === 'setValue' && name.value) {
    fieldApi.setValue(name.value, action.args?.value ?? action.value)
  }
}

const api = {
  name: String(props.schema.id || props.schema.name || ''),
  doAction,
  getValue: () => value.value,
  getData: () => ({ value: value.value, ...(name.value ? { [name.value]: value.value } : {}) }),
  validateControl,
}
scoped?.register(api as never)
onBeforeUnmount(() => scoped?.unregister(api as never))
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-condition-builder">
      <ConditionGroup
        :group="value"
        :fields="fields"
        :schema="schema"
        :depth="0"
        :disabled="locked"
        @update:group="update"
      />
    </div>
  </FormItem>
</template>
