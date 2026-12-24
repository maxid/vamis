<script setup lang="ts">
import type { FormHorizontal } from '@maxid-open/vamis-core'
import { provideForm, provideFormLayout, useForm, useFormLayout } from '../formContext'

const props = defineProps<{
  mode?: string
  horizontal?: FormHorizontal
}>()

const parent = useForm()
const parentLayout = useFormLayout()
function mergedMode() {
  return props.mode || parent?.mode || parentLayout?.mode
}
function mergedHorizontal() {
  return props.horizontal || parentLayout?.horizontal || parent?.horizontal
}
if (parent && (props.mode || props.horizontal)) {
  provideForm({
    ...parent,
    get mode() {
      return mergedMode()
    },
    get horizontal() {
      return mergedHorizontal()
    },
  })
}
if (props.mode || props.horizontal) {
  provideFormLayout({
    get mode() {
      return mergedMode()
    },
    get horizontal() {
      return mergedHorizontal()
    },
  })
}
</script>

<template>
  <slot />
</template>
