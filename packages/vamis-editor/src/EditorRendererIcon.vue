<script setup lang="ts">
import { computed } from 'vue'
import { resolveRendererIconSvg } from './renderer-icons'

const props = withDefaults(
  defineProps<{
    icon?: string
    pluginIcon?: string
    svg?: string
    size?: number
  }>(),
  { size: 16 },
)

const markup = computed(() =>
  resolveRendererIconSvg(
    props.icon || props.pluginIcon || (props.svg?.trim().startsWith('<svg') ? '' : props.svg),
    props.svg,
  ),
)
</script>

<template>
  <span
    v-if="markup"
    class="vamis-editor-icon"
    :style="{ width: `${size}px`, height: `${size}px` }"
    aria-hidden="true"
    v-html="markup"
  />
</template>
