<script setup lang="ts">
import { computed } from 'vue'
import { Input, VamisSwitch } from '@vamis/ui'
import type { SchemaObject } from '@vamis/core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const fields = computed(() => {
  const json = (props.schema.schema || props.schema.jsonSchema || {}) as Record<string, any>
  const properties = json.properties || {}
  return Object.entries(properties).map(([name, def]: [string, any]) => ({
    name,
    label: def.title || name,
    kind: def.type === 'boolean' ? 'boolean' : def.type === 'number' ? 'number' : 'string',
  }))
})
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-json-schema space-y-2">
      <div v-for="field in fields" :key="field.name" class="grid gap-1">
        <span class="vamis-json-schema__label">{{ field.label }}</span>
        <VamisSwitch
          v-if="field.kind === 'boolean'"
          class="vamis-json-schema__switch"
          :model-value="!!(schema.name ? (fieldApi.getValue(schema.name) as any)?.[field.name] : false)"
          :disabled="disabled"
          :aria-label="field.label"
          @update:model-value="schema.name && fieldApi.setValue(schema.name, { ...((fieldApi.getValue(schema.name) as object) || {}), [field.name]: $event })"
        />
        <Input
          v-else
          :type="field.kind === 'number' ? 'number' : 'text'"
          :model-value="schema.name ? String((fieldApi.getValue(schema.name) as any)?.[field.name] ?? '') : ''"
          :disabled="disabled"
          @update:model-value="schema.name && fieldApi.setValue(schema.name, { ...((fieldApi.getValue(schema.name) as object) || {}), [field.name]: $event })"
        />
      </div>
    </div>
  </FormItem>
</template>
