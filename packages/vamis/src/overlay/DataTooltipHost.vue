<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useOverlayOwner } from '@maxid-open/vamis-core'
import VamisTooltipLayer from './VamisTooltipLayer.vue'

const anchorEl = ref<HTMLElement | null>(null)
const rootEl = ref<HTMLElement | null>(null)
const activeEl = ref<HTMLElement | null>(null)
const show = ref(false)
const text = ref('')
const position = ref('right')
const theme = ref<'dark' | 'light'>('dark')
const arrow = ref(false)
const extraClass = ref('')
const overlayOwner = useOverlayOwner()
const container = computed(() => (typeof document === 'undefined' ? undefined : document.body))

const tooltip = computed(() => ({
  placement: position.value,
  tooltipTheme: theme.value,
  showArrow: arrow.value,
  enterable: false,
  tooltipClassName: [theme.value === 'dark' && !arrow.value ? 'vamis-tooltip-attr-host' : '', extraClass.value]
    .filter(Boolean)
    .join(' '),
}))

function triggerFrom(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null
  const trigger = target.closest<HTMLElement>('[data-tooltip]')
  if (!trigger) return null
  const teleportedOwner = trigger
    .closest<HTMLElement>('[data-vamis-overlay-owner]')
    ?.getAttribute('data-vamis-overlay-owner')
  if (!rootEl.value?.contains(trigger) && (!overlayOwner || teleportedOwner !== overlayOwner)) {
    return null
  }
  if (trigger.classList.contains('is-disabled')) return null
  if (!(trigger.getAttribute('data-tooltip') || '').trim()) return null
  return trigger
}

function showFor(trigger: HTMLElement) {
  activeEl.value = trigger
  text.value = trigger.getAttribute('data-tooltip') || ''
  position.value = trigger.getAttribute('data-position') || 'right'
  theme.value = trigger.getAttribute('data-tooltip-theme') === 'light' ? 'light' : 'dark'
  arrow.value = trigger.hasAttribute('data-tooltip-arrow')
  extraClass.value = trigger.getAttribute('data-tooltip-class') || ''
  show.value = true
}

function hide() {
  show.value = false
  activeEl.value = null
}

function onPointerOver(event: MouseEvent) {
  const trigger = triggerFrom(event.target)
  if (!trigger) return
  if (activeEl.value === trigger && show.value) return
  showFor(trigger)
}

function onPointerOut(event: MouseEvent) {
  const trigger = triggerFrom(event.target)
  if (!trigger || trigger !== activeEl.value) return
  const related = event.relatedTarget
  if (related instanceof Node && trigger.contains(related)) return
  hide()
}

function onFocusIn(event: FocusEvent) {
  const trigger = triggerFrom(event.target)
  if (trigger) showFor(trigger)
}

function onFocusOut(event: FocusEvent) {
  const trigger = triggerFrom(event.target)
  if (!trigger || trigger !== activeEl.value) return
  const related = event.relatedTarget
  if (related instanceof Node && trigger.contains(related)) return
  hide()
}

function onPointerDown() {
  if (show.value) hide()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && show.value) hide()
}

onMounted(() => {
  rootEl.value = anchorEl.value?.closest<HTMLElement>('.vamis-root') || null
  document.addEventListener('pointerover', onPointerOver, true)
  document.addEventListener('pointerout', onPointerOut, true)
  document.addEventListener('focusin', onFocusIn, true)
  document.addEventListener('focusout', onFocusOut, true)
  document.addEventListener('pointerdown', onPointerDown, true)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerover', onPointerOver, true)
  document.removeEventListener('pointerout', onPointerOut, true)
  document.removeEventListener('focusin', onFocusIn, true)
  document.removeEventListener('focusout', onFocusOut, true)
  document.removeEventListener('pointerdown', onPointerDown, true)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <span ref="anchorEl" hidden data-vamis-tooltip-attr-anchor />
  <VamisTooltipLayer
    :show="show"
    :target="activeEl"
    :container="container"
    :tooltip="tooltip"
  >
    <template #body>
      <span>{{ text }}</span>
    </template>
  </VamisTooltipLayer>
</template>
