<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { primaryRegionKey, type EditorManager, type EditorNode } from './manager'
import type { ToolbarItem } from './plugin'
import { computeToolbarPlacement, findEditorNodeElement, toolbarNodeLabel } from './interactions'
import EditorRendererIcon from './EditorRendererIcon.vue'
import { useEditorTranslate } from './editor-i18n'

const translator = useEditorTranslate()

const props = defineProps<{
  node?: EditorNode
  manager: EditorManager
  readonly?: boolean
  stage?: HTMLElement | null
  canvas?: HTMLElement | null
  insertRegion?: string
  revision?: string | number
}>()

defineEmits<{
  'update:insertRegion': [value: string]
}>()

const toolbarRef = ref<HTMLElement | null>(null)
const moreButtonRef = ref<HTMLElement | null>(null)
const visible = ref(false)
const position = reactive({
  left: 0,
  top: 0,
  maxWidth: 400,
  placement: 'top' as 'top' | 'bottom',
})

const iconToolbars = computed(() =>
  props.manager.state.toolbars.filter((item) => item.icon || item.iconSvg),
)

const rootStyle = computed<Record<string, string>>(() => ({
  left: `${position.left}px`,
  top: `${position.top}px`,
  maxWidth: `${Math.max(0, position.maxWidth)}px`,
  visibility: visible.value ? 'visible' : 'hidden',
}))

let rafId = 0
let observer: ResizeObserver | null = null
const observedElements = new Set<Element>()
let frameWindow: Window | null = null

function scheduleMeasure() {
  if (typeof window === 'undefined' || rafId) return
  rafId = window.requestAnimationFrame(() => {
    rafId = 0
    measure()
  })
}

function syncObserved(elements: Array<Element | null | undefined>) {
  if (!observer) return
  const next = new Set(elements.filter((item): item is Element => !!item))
  for (const previous of Array.from(observedElements)) {
    if (!next.has(previous)) {
      observer.unobserve(previous)
      observedElements.delete(previous)
    }
  }
  for (const element of next) {
    if (!observedElements.has(element)) {
      observer.observe(element)
      observedElements.add(element)
    }
  }
}

function bindFrameWindow(win: Window | null) {
  if (frameWindow === win) return
  if (frameWindow) frameWindow.removeEventListener('scroll', onFrameScroll, true)
  frameWindow = win
  if (frameWindow) frameWindow.addEventListener('scroll', onFrameScroll, true)
}

function onFrameScroll() {
  scheduleMeasure()
}

function measure() {
  const node = props.node
  const canvas = props.canvas
  if (!node || props.readonly || !canvas) {
    visible.value = false
    return
  }

  let targetRect: { top: number; right: number; bottom: number; left: number } | null = null
  let iframeRect: DOMRect | null = null
  let targetElement: Element | null = null
  const iframe = canvas.querySelector('iframe')

  if (iframe) {
    iframeRect = iframe.getBoundingClientRect()
    const doc = iframe.contentDocument
    targetElement = doc ? findEditorNodeElement(doc, node.id, node.path) : null
    bindFrameWindow(iframe.contentWindow)
    if (targetElement && iframeRect) {
      const local = targetElement.getBoundingClientRect()
      const scaleX = iframeRect.width / (iframe.clientWidth || iframeRect.width || 1) || 1
      const scaleY = iframeRect.height / (iframe.clientHeight || iframeRect.height || 1) || 1
      targetRect = {
        top: iframeRect.top + local.top * scaleY,
        bottom: iframeRect.top + local.bottom * scaleY,
        left: iframeRect.left + local.left * scaleX,
        right: iframeRect.left + local.right * scaleX,
      }
    }
  } else {
    bindFrameWindow(null)
    targetElement = findEditorNodeElement(canvas, node.id, node.path)
    if (targetElement) {
      const rect = targetElement.getBoundingClientRect()
      targetRect = { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left }
    }
  }

  syncObserved([targetElement, canvas, iframe?.contentDocument?.body])
  if (!targetRect) {
    visible.value = false
    return
  }

  const canvasRect = canvas.getBoundingClientRect()
  const viewportElement = props.stage?.closest('[data-slot="scroll-area-viewport"]')
  const viewRect = viewportElement
    ? viewportElement.getBoundingClientRect()
    : { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth }

  const rawLeft = iframeRect ? iframeRect.left : canvasRect.left
  const rawRight = iframeRect ? iframeRect.right : canvasRect.right
  const rawTop = iframeRect ? iframeRect.top : canvasRect.top
  const rawBottom = iframeRect ? iframeRect.bottom : canvasRect.bottom
  const bounds = {
    left: Math.max(rawLeft, viewRect.left, 0) + 2,
    right: Math.min(rawRight, viewRect.right, window.innerWidth) - 2,
    top: Math.max(iframeRect ? rawTop : viewRect.top, 0) + 2,
    bottom: Math.min(rawBottom, viewRect.bottom, window.innerHeight) - 2,
  }

  const toolbar = toolbarRef.value
  const placement = computeToolbarPlacement({
    rect: targetRect,
    toolbar: { width: toolbar?.offsetWidth || 280, height: toolbar?.offsetHeight || 24 },
    bounds,
  })
  visible.value = placement.visible
  position.left = placement.left
  position.top = placement.top
  position.maxWidth = placement.maxWidth
  position.placement = placement.placement
}

function runToolbar(item: ToolbarItem, event: MouseEvent) {
  event.stopPropagation()
  event.preventDefault()
  if (item.disabled) return
  if (item.id === 'insert-before' || item.id === 'insert-after') {
    const node = props.node
    const parent = node?.parent
    if (!node || !parent || props.readonly) return
    const region = node.region || primaryRegionKey(parent)
    const siblings = Array.isArray(parent.schema[region])
      ? (parent.schema[region] as Array<{ $$id?: string }>)
      : []
    const index = siblings.findIndex((entry) => entry?.$$id === node.id)
    const nextSibling = index >= 0 ? siblings[index + 1] : undefined
    props.manager.openSubRendererPanel({
      mode: 'insert',
      targetId: parent.id,
      region,
      beforeId: item.id === 'insert-before' ? node.id : nextSibling?.$$id,
    })
    return
  }
  item.onClick?.(event)
  nextTick(scheduleMeasure)
}

function openFullMenu() {
  const node = props.node
  const button = moreButtonRef.value
  if (!node || !button) return
  const rect = button.getBoundingClientRect()
  props.manager.openContextMenu(node.id, '', {
    x: Math.max(8, rect.right - 158),
    y: rect.bottom + 4,
    clientX: rect.left + rect.width / 2,
    clientY: rect.bottom,
    target: button,
  })
}

watch(
  () => props.node?.id,
  () => {
    nextTick(scheduleMeasure)
  },
)
watch(
  () => [
    props.manager.state.version,
    props.manager.state.toolbars,
    props.canvas,
    props.stage,
    props.insertRegion,
    props.readonly,
    props.revision,
  ],
  () => nextTick(scheduleMeasure),
  { deep: true },
)

onMounted(() => {
  observer =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => scheduleMeasure()) : null
  if (observer) {
    if (toolbarRef.value) observer.observe(toolbarRef.value)
    if (props.canvas) observer.observe(props.canvas)
  }
  window.addEventListener('resize', scheduleMeasure)
  window.addEventListener('scroll', scheduleMeasure, true)
  scheduleMeasure()
})

onBeforeUnmount(() => {
  if (rafId) window.cancelAnimationFrame(rafId)
  rafId = 0
  observer?.disconnect()
  observer = null
  observedElements.clear()
  bindFrameWindow(null)
  window.removeEventListener('resize', scheduleMeasure)
  window.removeEventListener('scroll', scheduleMeasure, true)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="node && !readonly"
      ref="toolbarRef"
      class="vamis-editor-toolbar-popover"
      data-editor-toolbar
      :style="rootStyle"
      @click.stop
      @pointerdown.stop
      @mousedown.stop
      @contextmenu.stop.prevent
    >
      <div class="vamis-editor-toolbar-nav">
        <span class="vamis-editor-toolbar-current" data-nav="current">{{ toolbarNodeLabel(node) }}</span>
      </div>

      <div class="vamis-editor-toolbar-actions">
        <button
          v-for="item in iconToolbars"
          :key="item.id || item.tooltip"
          type="button"
          class="vamis-editor-toolbar-button"
          :data-id="item.id"
          :disabled="item.disabled"
          :data-tooltip="item.tooltip || item.label || item.id"
          data-position="bottom"
          data-editor-tip
          :aria-label="item.tooltip || item.label || item.id"
          @click.stop="runToolbar(item, $event)"
        >
          <EditorRendererIcon :icon="item.icon || item.iconSvg" :svg="item.iconSvg" :size="14" />
        </button>

        <button
          ref="moreButtonRef"
          type="button"
          class="vamis-editor-toolbar-button vamis-editor-toolbar-more"
          data-id="more"
          :data-tooltip="translator('Editor.toolbar.more')"
          data-position="bottom"
          data-editor-tip
          :aria-label="translator('Editor.toolbar.more')"
          :aria-expanded="!!manager.state.contextMenu"
          @click.stop="openFullMenu"
        >
          <EditorRendererIcon icon="toolbar/more-btn" :size="14" />
        </button>
      </div>
    </div>
  </Teleport>
</template>
