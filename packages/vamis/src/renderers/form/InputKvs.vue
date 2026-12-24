<script setup lang="ts">
import { computed } from 'vue'
import { inputKvsComboSchema, type SchemaObject } from '@maxid-open/vamis-core'
import Combo from './Combo.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const comboSchema = computed(() => inputKvsComboSchema(props.schema))
</script>

<template>
  <Combo :schema="comboSchema" :disabled="disabled" />
</template>
