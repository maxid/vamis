<script setup lang="ts">
import { computed, reactive } from 'vue'
import {
  SchemaRenderer,
  provideData,
  provideScoped,
  provideValueHost,
  quickEditBodyItems,
  quickEditFieldNames,
  quickEditPickValues,
  useScoped,
  type PlainObject,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { provideQuickEditDraft } from '../formContext'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  schema: SchemaObject
  data?: PlainObject
}>()

const emit = defineEmits<{
  change: [values: PlainObject]
}>()

const fieldName = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const items = computed(() => quickEditBodyItems(props.schema, fieldName.value))
const names = computed(() => quickEditFieldNames(items.value, fieldName.value))
const draft = reactive<PlainObject>({ ...(props.data || {}) })
const draftRef = computed(() => draft)

function writeDraft(name: string, value: unknown) {
  draft[name] = value
  emit('change', { [name]: value })
}

provideQuickEditDraft(draft, writeDraft)
provideData(draftRef)
provideScoped(useScoped())
provideValueHost({
  setValue(name, value) {
    writeDraft(name, value)
  },
})

function snapshot(): PlainObject {
  return quickEditPickValues(draft, names.value)
}

defineExpose({ snapshot })
</script>

<template>
  <SchemaRenderer
    v-for="(item, index) in items"
    :key="index"
    :schema="item"
    :extra-data="draftRef"
  />
</template>
