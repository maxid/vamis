<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { X } from "@lucide/vue"
import { cn } from "@maxid-open/vamis-ui/lib/utils"
import { DialogClose } from "reka-ui"

const props = withDefaults(defineProps<{
  class?: HTMLAttributes["class"]
  label?: string
}>(), {
  label: "关闭",
})
</script>

<template>
  <DialogClose
    data-slot="dialog-close"
    :data-tooltip="props.label"
    data-position="left"
    :class="cn('ring-offset-background focus-visible:ring-ring absolute rounded-xs opacity-70 transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:ring-offset-2 focus:outline-hidden disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=\'size-\'])]:size-4', props.class)"
    :aria-label="props.label"
  >
    <X />
    <span class="sr-only">{{ props.label }}</span>
  </DialogClose>
</template>
