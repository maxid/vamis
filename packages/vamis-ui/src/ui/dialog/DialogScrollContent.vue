<script setup lang="ts">
import type { DialogContentEmits, DialogContentProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { X } from "@lucide/vue"
import { reactiveOmit } from "@vueuse/core"
import {
  DialogClose,
  DialogContent,
  DialogOverlay,
  DialogPortal,
  useForwardPropsEmits,
} from "reka-ui"
import { cn } from "@maxid-open/vamis-ui/lib/utils"
import { useModalPortalTarget } from "../../lib/portal-target"

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<DialogContentProps & { class?: HTMLAttributes["class"], closeLabel?: string }>(), {
  closeLabel: "关闭",
})
const emits = defineEmits<DialogContentEmits>()

const delegatedProps = reactiveOmit(props, "class", "closeLabel")

const forwarded = useForwardPropsEmits(delegatedProps, emits)
const portalTarget = useModalPortalTarget()

function onOpenAutoFocus(event: Event) {
  event.preventDefault()
  const root = event.target
  if (!(root instanceof HTMLElement)) return
  if (!root.hasAttribute("tabindex")) root.tabIndex = -1
  root.focus()
}
</script>

<template>
  <DialogPortal :to="portalTarget || undefined">
    <DialogOverlay
      class="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/80  data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
    >
      <DialogContent
        tabindex="-1"
        :class="
          cn(
            'relative z-50 grid w-full max-w-lg my-8 gap-4 border border-border bg-background p-6 shadow-lg duration-200 sm:rounded-lg md:w-full',
            props.class,
          )
        "
        v-bind="{ ...$attrs, ...forwarded }"
        @open-auto-focus="onOpenAutoFocus"
        @pointer-down-outside="(event) => {
          const originalEvent = event.detail.originalEvent;
          const target = originalEvent.target as HTMLElement;
          if (originalEvent.offsetX > target.clientWidth || originalEvent.offsetY > target.clientHeight) {
            event.preventDefault();
          }
        }"
      >
        <slot />

        <DialogClose
          data-slot="dialog-close"
          :data-tooltip="props.closeLabel"
          data-position="left"
          class="absolute top-4 end-4 p-0.5 transition-colors rounded hover:bg-secondary"
          :aria-label="props.closeLabel"
        >
          <X class="w-4 h-4" />
          <span class="sr-only">{{ props.closeLabel }}</span>
        </DialogClose>
      </DialogContent>
    </DialogOverlay>
  </DialogPortal>
</template>
