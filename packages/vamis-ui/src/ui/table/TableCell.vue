<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@maxid-open/vamis-ui/lib/utils"

const props = defineProps<{
  class?: HTMLAttributes["class"]
}>()
</script>

<template>
  <td
    data-slot="table-cell"
    :class="
      cn(
        'h-[var(--table-row-h)] px-[var(--table-cell-px)] py-0 align-middle whitespace-nowrap tabular-nums [&:has([role=checkbox])]:pr-0',
        props.class,
      )
    "
  >
    <slot />
  </td>
</template>
