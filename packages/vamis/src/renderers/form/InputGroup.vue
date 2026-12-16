<script setup lang="ts">
import { computed } from 'vue'
import { SchemaRenderer, asArray, type SchemaObject } from '@vamis/core'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const ACTION_TYPES = new Set(['action', 'button', 'submit', 'reset'])
const body = computed(() =>
  asArray(props.schema.body || props.schema.controls).map((node) => {
    if (!node || typeof node === 'string') return { type: 'tpl', tpl: String(node), label: false as const }
    const item = node as SchemaObject
    if (ACTION_TYPES.has(String(item.type))) return item
    return { ...item, label: false as const }
  }),
)
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-input-group">
      <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" :disabled="disabled" />
    </div>
  </FormItem>
</template>
