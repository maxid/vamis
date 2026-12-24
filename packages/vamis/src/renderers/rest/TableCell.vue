<script setup lang="ts">
import { computed } from 'vue'
import { filterTpl, SchemaRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import CopyableHost from '../CopyableHost.vue'
import PopOverHost from '../PopOverHost.vue'
import QuickEditHost from '../QuickEditHost.vue'
import { useRowQuickEdit } from '../rowQuickEdit'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const rowQuickEdit = useRowQuickEdit()
const text = computed(() => {
  if (props.schema.tpl) return filterTpl(props.schema.tpl, props.data)
  const name = props.schema.name
  if (name) return String(props.data?.[name] ?? '')
  return String(props.schema.value ?? '')
})
const fieldValue = computed(() => {
  const name = props.schema.name
  return name ? props.data?.[String(name)] : text.value
})
function onQuickEdit(values: Record<string, unknown>, saveImmediately?: boolean | { api?: unknown }) {
  rowQuickEdit?.(values, saveImmediately)
}
</script>

<template>
  <QuickEditHost
    v-if="schema.quickEdit"
    :schema="schema"
    :data="data"
    :value="fieldValue"
    @change="onQuickEdit"
  >
    <CopyableHost
      :copyable="schema.copyable"
      :name="schema.name != null ? String(schema.name) : ''"
      :data="data"
    >
      <PopOverHost :schema="schema" :data="data">
        <SchemaRenderer v-if="schema.body" :schema="schema.body" />
        <span v-else>{{ text }}</span>
      </PopOverHost>
    </CopyableHost>
  </QuickEditHost>
  <CopyableHost
    v-else
    :copyable="schema.copyable"
    :name="schema.name != null ? String(schema.name) : ''"
    :data="data"
  >
    <PopOverHost :schema="schema" :data="data">
      <SchemaRenderer v-if="schema.body" :schema="schema.body" />
      <span v-else>{{ text }}</span>
    </PopOverHost>
  </CopyableHost>
</template>
