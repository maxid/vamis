<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { EditorManager, EditorNode } from './manager'
import type { PlainRect } from './region-highlight'
import {
  findOverlayNodeElement,
  resolveOverlayHoverPath,
  shouldRenderHoverOverlay,
  toHostViewportRect,
} from './selection-overlay'

const props = defineProps<{
  manager: EditorManager
  selectedPath?: string | null
  hoverPath?: string | null
  canvas?: HTMLElement | null
  readonly?: boolean
  revision?: string | number
}>()

interface KeyedRect {
  key: string
  rect: PlainRect
}

interface FrameRectInfo {
  left: number
  top: number
  width: number
  height: number
  clientWidth: number
  clientHeight: number
}

interface RootEntry {
  doc: Document
  root: ParentNode
  iframeEl?: HTMLIFrameElement
  iframeRect: FrameRectInfo | null
}

const selectedRect = ref<PlainRect | null>(null)
const hoverRect = ref<PlainRect | null>(null)
const multiRects = ref<KeyedRect[]>([])
const frameHoverPath = ref<string | null>(null)

let rafId = 0
let observer: ResizeObserver | null = null
const observedElements = new Set<Element>()
let frameDoc: Document | null = null
let frameWindow: Window | null = null

function getNodeByPathSafe(path: string): EditorNode | undefined {
  try {
    return props.manager.getNodeByPath(path)
  } catch {
    return undefined
  }
}

function resolveRoots(): RootEntry[] {
  const canvas =
    props.canvas && props.canvas.isConnected
      ? props.canvas
      : document.querySelector<HTMLElement>('[data-editor-canvas]')
  const iframe = canvas?.querySelector<HTMLIFrameElement>('iframe.vamis-editor-frame')
  const results: RootEntry[] = []
  if (iframe?.contentDocument) {
    const rect = iframe.getBoundingClientRect()
    results.push({
      doc: iframe.contentDocument,
      root: iframe.contentDocument,
      iframeEl: iframe,
      iframeRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        clientWidth: iframe.clientWidth,
        clientHeight: iframe.clientHeight,
      },
    })
  }
  if (canvas) results.push({ doc: document, root: canvas, iframeRect: null })
  return results
}

function findElementForNode(
  path: string,
): { el: HTMLElement; iframeRect: FrameRectInfo | null } | null {
  for (const entry of resolveRoots()) {
    const node = getNodeByPathSafe(path)
    const el = findOverlayNodeElement(entry.root, path, node?.id)
    if (el) {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) return { el, iframeRect: entry.iframeRect }
    }
  }
  return null
}

function syncObserved(elements: Array<Element | null | undefined>) {
  if (!observer) return
  const next = new Set(elements.filter((item): item is Element => !!item && item.isConnected))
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

function onFrameMouseOver(event: Event) {
  frameHoverPath.value = resolveOverlayHoverPath(event.target as Element | null)
}

function onFrameMouseLeave() {
  frameHoverPath.value = null
}

function bindFrameListeners(doc: Document | null) {
  if (frameDoc === doc) return
  if (frameDoc) {
    frameDoc.removeEventListener('mouseover', onFrameMouseOver)
    frameDoc.removeEventListener('mouseleave', onFrameMouseLeave)
    frameDoc.removeEventListener('scroll', scheduleMeasure, true)
  }
  if (frameWindow) frameWindow.removeEventListener('resize', scheduleMeasure)
  frameDoc = doc
  frameWindow = doc?.defaultView || null
  if (frameDoc) {
    frameDoc.addEventListener('mouseover', onFrameMouseOver)
    frameDoc.addEventListener('mouseleave', onFrameMouseLeave)
    frameDoc.addEventListener('scroll', scheduleMeasure, true)
  }
  if (frameWindow) frameWindow.addEventListener('resize', scheduleMeasure)
}

function computeBoxes() {
  const roots = resolveRoots()
  const iframeDoc = roots.find((entry) => entry.doc !== document)?.doc || null
  bindFrameListeners(iframeDoc)

  if (props.readonly) {
    selectedRect.value = null
    hoverRect.value = null
    multiRects.value = []
    syncObserved([])
    return
  }

  const observed: Array<Element | null | undefined> = []
  for (const entry of roots) observed.push(entry.iframeEl || (entry.root as Element))

  if (props.selectedPath != null) {
    const found = findElementForNode(props.selectedPath)
    if (found) {
      selectedRect.value = toHostViewportRect(found.el.getBoundingClientRect(), found.iframeRect)
      observed.push(found.el)
    } else {
      selectedRect.value = null
    }
  } else {
    selectedRect.value = null
  }

  const effectiveHover = frameHoverPath.value ?? props.hoverPath ?? null
  if (shouldRenderHoverOverlay(effectiveHover, props.selectedPath)) {
    const found = findElementForNode(effectiveHover!)
    if (found) {
      hoverRect.value = toHostViewportRect(found.el.getBoundingClientRect(), found.iframeRect)
      observed.push(found.el)
    } else {
      hoverRect.value = null
    }
  } else {
    hoverRect.value = null
  }

  const multi: KeyedRect[] = []
  for (const id of props.manager.state.selections || []) {
    const node = props.manager.getNodeById(id)
    if (!node || node.path === props.selectedPath) continue
    const found = findElementForNode(node.path)
    if (!found) continue
    observed.push(found.el)
    multi.push({ key: id, rect: toHostViewportRect(found.el.getBoundingClientRect(), found.iframeRect) })
  }
  multiRects.value = multi
  syncObserved(observed)
}

function scheduleMeasure() {
  if (typeof window === 'undefined' || rafId) return
  rafId = window.requestAnimationFrame(() => {
    rafId = 0
    computeBoxes()
  })
}

function rectStyle(rect: PlainRect): Record<string, string> {
  return {
    position: 'fixed',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  }
}

watch(
  () => [
    props.selectedPath,
    props.hoverPath,
    frameHoverPath.value,
    props.canvas,
    props.readonly,
    props.manager.state.activeId,
    props.manager.state.version,
    (props.manager.state.selections || []).join(','),
    props.revision,
  ],
  () => {
    computeBoxes()
    nextTick(() => {
      computeBoxes()
      scheduleMeasure()
    })
  },
  { flush: 'post' },
)

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => scheduleMeasure())
  }
  window.addEventListener('resize', scheduleMeasure)
  window.addEventListener('scroll', scheduleMeasure, true)
  computeBoxes()
  nextTick(scheduleMeasure)
})

onBeforeUnmount(() => {
  if (rafId && typeof window !== 'undefined') window.cancelAnimationFrame(rafId)
  rafId = 0
  observer?.disconnect()
  observer = null
  observedElements.clear()
  bindFrameListeners(null)
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', scheduleMeasure)
    window.removeEventListener('scroll', scheduleMeasure, true)
  }
})
</script>

<template>
  <Teleport to="body">
    <div class="vamis-editor-selection-overlay-layer" aria-hidden="true">
      <div
        v-if="selectedRect"
        class="vamis-editor-hlbox-selected"
        :style="rectStyle(selectedRect)"
      />
      <div
        v-for="item in multiRects"
        :key="item.key"
        class="vamis-editor-hlbox-multi"
        :style="rectStyle(item.rect)"
      />
      <div
        v-if="hoverRect"
        class="vamis-editor-hlbox-hover"
        :style="rectStyle(hoverRect)"
      />
    </div>
  </Teleport>
</template>
