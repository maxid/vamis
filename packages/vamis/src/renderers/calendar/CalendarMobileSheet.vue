<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { resolveOverlayContainer, useEnv, useOverlayOwner } from '@maxid-open/vamis-core'
import { VamisClose } from '@maxid-open/vamis-ui'

const props = withDefaults(
  defineProps<{
    show: boolean
    title: string
    container?: string | HTMLElement | null
    panelClass?: string
    closeWithHeader?: boolean
  }>(),
  { closeWithHeader: true },
)

const emit = defineEmits<{ close: [] }>()
const env = useEnv()
const overlayOwner = useOverlayOwner()
const target = computed(() => resolveOverlayContainer(props.container))
const visible = ref(false)
const phase = ref<'in' | 'out' | ''>('')
let leaveTimer: ReturnType<typeof setTimeout> | undefined
let prevOverflow = ''

function clearLeaveTimer() {
  if (!leaveTimer) return
  clearTimeout(leaveTimer)
  leaveTimer = undefined
}

function lockScroll(lock: boolean) {
  if (typeof document === 'undefined') return
  if (lock) {
    prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return
  }
  document.body.style.overflow = prevOverflow
}

function hide() {
  clearLeaveTimer()
  visible.value = false
  phase.value = ''
  lockScroll(false)
}

function onPanelAnimEnd(event: AnimationEvent) {
  if (event.target !== event.currentTarget) return
  if (phase.value === 'out') hide()
  else if (phase.value === 'in') phase.value = ''
}

watch(
  () => props.show,
  (show) => {
    clearLeaveTimer()
    if (show) {
      visible.value = true
      phase.value = 'in'
      lockScroll(true)
      return
    }
    if (!visible.value) return
    phase.value = 'out'
    leaveTimer = setTimeout(hide, 500)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  clearLeaveTimer()
  if (visible.value) lockScroll(false)
})
</script>

<template>
  <Teleport :to="target">
    <div
      v-if="visible"
      class="vamis-cal-mobile-pop"
      :dir="env.direction"
      :class="[panelClass, { 'is-in': phase === 'in', 'is-out': phase === 'out' }]"
      :data-vamis-overlay-owner="overlayOwner || undefined"
      role="presentation"
    >
      <div class="vamis-cal-mobile-pop__mask" @click="emit('close')" />
      <div class="vamis-cal-mobile-pop__panel" role="dialog" aria-modal="true" @animationend="onPanelAnimEnd">
        <div v-if="closeWithHeader" class="vamis-cal-mobile-pop__header">
          <div class="vamis-cal-mobile-pop__title">{{ title }}</div>
          <button type="button" class="vamis-cal-mobile-pop__close" @click="emit('close')">
            <VamisClose />
          </button>
        </div>
        <div class="vamis-cal-mobile-pop__content">
          <slot />
        </div>
      </div>
    </div>
  </Teleport>
</template>
