<script setup lang="ts">
import type { HoverCardContentProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { HoverCardContent, HoverCardPortal, useForwardProps } from "reka-ui"
import { cn } from "@maxid-open/vamis-ui/lib/utils"
import { useModalPortalTarget } from "../../lib/portal-target"

defineOptions({
  inheritAttrs: false,
})

const props = defineProps<HoverCardContentProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = reactiveOmit(props, "class")
const forwarded = useForwardProps(delegatedProps)
const portalTarget = useModalPortalTarget()
</script>

<template>
  <HoverCardPortal :to="portalTarget || undefined">
    <HoverCardContent
      data-slot="hover-card-content"
      v-bind="{ ...$attrs, ...forwarded }"
      :class="cn('z-50 outline-none', props.class)"
    >
      <slot />
    </HoverCardContent>
  </HoverCardPortal>
</template>
