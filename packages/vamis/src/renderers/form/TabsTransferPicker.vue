<script setup lang="ts">
import type { SchemaObject } from '@maxid-open/vamis-core'
import TransferPicker from './TransferPicker.vue'

defineProps<{ schema: SchemaObject; disabled?: boolean }>()
</script>

<template>
  <TransferPicker :schema="schema" :disabled="disabled" tabs />
</template>
