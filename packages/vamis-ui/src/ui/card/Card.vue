<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@maxid-open/vamis-ui/lib/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <div
    data-slot="card"
    :class="
      cn(
        'bg-card text-card-foreground flex flex-col gap-0 rounded-lg border py-0 shadow-xs',
        props.class,
      )
    "
  >
    <slot />
  </div>
</template>
