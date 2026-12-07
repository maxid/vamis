<script setup lang="ts">
import type { FormHorizontal } from '@vamis/core'
import { provideForm, useForm } from '../formContext'

const props = defineProps<{
  mode?: string
  horizontal?: FormHorizontal
}>()

const parent = useForm()
if (parent && (props.mode || props.horizontal)) {
  provideForm({
    ...parent,
    get mode() {
      return props.mode || parent.mode
    },
    get horizontal() {
      return props.horizontal || parent.horizontal
    },
  })
}
</script>

<template>
  <slot />
</template>
