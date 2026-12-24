<script setup lang="ts">
import type { DialogContentEmits, DialogContentProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import {
  DialogContent,
  DialogPortal,
  useForwardPropsEmits,
} from "reka-ui"
import { cn } from "@maxid-open/vamis-ui/lib/utils"
import { useModalPortalTarget } from "../../lib/portal-target"
import DialogOverlay from "./DialogOverlay.vue"
import DialogCloseButton from "./DialogCloseButton.vue"

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<DialogContentProps & { class?: HTMLAttributes["class"], showCloseButton?: boolean, overlayClass?: HTMLAttributes["class"], closeLabel?: string }>(), {
  showCloseButton: true,
})
const emits = defineEmits<DialogContentEmits>()

const delegatedProps = reactiveOmit(props, "class", "showCloseButton", "overlayClass", "closeLabel")

const forwarded = useForwardPropsEmits(delegatedProps, emits)
const portalTarget = useModalPortalTarget()

function onOpenAutoFocus(event: Event) {
  // 关闭钮是弹层里第一个可聚焦控件。默认焦点落上去时，DataTooltipHost 会立刻弹出「关闭」。
  // 先拦住默认聚焦；Vue 转发后的 currentTarget 经常是 null，容器取 FocusScope 事件的 target。
  event.preventDefault()
  const root = event.target
  if (!(root instanceof HTMLElement)) return
  if (!root.hasAttribute("tabindex")) root.tabIndex = -1
  root.focus()
}
</script>

<template>
  <DialogPortal :to="portalTarget || undefined">
    <DialogOverlay :class="props.overlayClass" />
    <DialogContent
      data-slot="dialog-content"
      tabindex="-1"
      v-bind="{ ...$attrs, ...forwarded }"
      @open-auto-focus="onOpenAutoFocus"
      :class="
        cn(
          'bg-card text-card-foreground fixed top-[60px] left-[50%] z-50 flex w-full translate-x-[-50%] flex-col gap-0 overflow-visible rounded-[6px] border p-0 shadow-none',
          props.class,
        )"
    >
      <slot />

      <DialogCloseButton
        v-if="showCloseButton"
        :label="props.closeLabel"
        class="top-4 end-4"
      />
    </DialogContent>
  </DialogPortal>
</template>
