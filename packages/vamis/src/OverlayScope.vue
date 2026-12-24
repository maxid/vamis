<script setup lang="ts">
import { provideScoped, useScoped, type ScopedContext } from '@maxid-open/vamis-core'

const props = defineProps<{
  scoped?: ScopedContext
}>()

provideScoped(props.scoped || useScoped())
</script>

<template>
  <slot />
</template>
