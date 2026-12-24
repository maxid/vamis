<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { primaryRegionKey, type EditorManager, type EditorNode } from './manager'
import type { RegionConfig } from './plugin'
import { unionRects, type PlainRect } from './region-highlight'

const props = defineProps<{
  manager: EditorManager
  canvas?: HTMLElement | null
  selected?: EditorNode | null
  readonly?: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  selectRegion: [payload: { path: string; region: string }]
}>()

interface RegionTarget {
  owner: EditorNode
  region: RegionConfig
}

interface RegionBox {
  key: string
  ownerId: string
  ownerPath: string
  regionKey: string
  label: string
  hasContent: boolean
  left: number
  top: number
  width: number
  height: number
}

const boxes = ref<RegionBox[]>([])
let rafId = 0
let observer: ResizeObserver | null = null
let observedCanvas: HTMLElement | null = null

const regionTargets = computed<RegionTarget[]>(() => {
  if (props.readonly || props.disabled || !props.selected) return []
  const selected = props.selected
  const result: RegionTarget[] = []
  const seen = new Set<string>()

  const push = (owner: EditorNode, region: RegionConfig | undefined) => {
    if (!region || region.hiddenOn?.(owner.schema)) return
    const key = `${owner.id}:${region.key}`
    if (seen.has(key)) return
    seen.add(key)
    result.push({ owner, region })
  }

  for (const region of selected.info?.regions || []) {
    push(selected, region)
  }

  const parent = selected.parent
  if (parent && selected.region) {
    for (const region of parent.info?.regions || []) {
      if (region.key === selected.region) push(parent, region)
    }
  }

  return result
})

function resolveCanvas(): HTMLElement | null {
  const canvas = props.canvas || document.querySelector<HTMLElement>('[data-editor-canvas]')
  return canvas && canvas.isConnected ? canvas : null
}

function findNodeRoot(root: ParentNode, path: string): HTMLElement | null {
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-editor-path]'))) {
    if (el.getAttribute('data-editor-path') !== path) continue
    const rect = el.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) return el
  }
  return null
}

function toPlainRect(rect: DOMRect): PlainRect {
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
}

function measureTarget(canvas: HTMLElement, target: RegionTarget): RegionBox | null {
  const { owner, region } = target
  const ownerRoot = findNodeRoot(canvas, owner.path)
  if (!ownerRoot) return null

  const primaryKey = primaryRegionKey(owner)
  const regionChildren = (owner.children || []).filter(
    (child) => child.region === region.key || (!child.region && region.key === primaryKey),
  )
  const childRects: PlainRect[] = []
  for (const child of regionChildren) {
    const el = findNodeRoot(ownerRoot, child.path)
    if (!el) continue
    const rect = toPlainRect(el.getBoundingClientRect())
    if (rect.width > 0 && rect.height > 0) childRects.push(rect)
  }

  const placeholderRects: PlainRect[] = []
  if (!childRects.length) {
    for (const el of Array.from(ownerRoot.querySelectorAll<HTMLElement>('[data-editor-region]'))) {
      if (el.getAttribute('data-editor-region') !== region.key) continue
      if (el.closest('[data-editor-path]')?.getAttribute('data-editor-path') !== owner.path) continue
      const rect = toPlainRect(el.getBoundingClientRect())
      if (rect.width > 0 && rect.height > 0) placeholderRects.push(rect)
    }
  }

  const rect =
    unionRects(childRects.length ? childRects : placeholderRects) ||
    toPlainRect(ownerRoot.getBoundingClientRect())
  const content = owner.schema[region.key]
  return {
    key: `${owner.id}:${region.key}`,
    ownerId: owner.id,
    ownerPath: owner.path,
    regionKey: region.key,
    label: region.label,
    hasContent: Array.isArray(content) && content.length > 0,
    ...rect,
  }
}

function computeBoxes(): RegionBox[] {
  const targets = regionTargets.value
  if (!targets.length || props.readonly || props.disabled) return []
  const canvas = resolveCanvas()
  if (!canvas) return []
  const next: RegionBox[] = []
  for (const target of targets) {
    const box = measureTarget(canvas, target)
    if (box) next.push(box)
  }
  return next
}

function scheduleMeasure() {
  if (typeof window === 'undefined' || rafId) return
  rafId = window.requestAnimationFrame(() => {
    rafId = 0
    boxes.value = computeBoxes()
  })
}

function bindResizeObserver() {
  const canvas = props.canvas || null
  if (observedCanvas === canvas && (canvas ? !!observer : true)) return
  if (!observer && typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => scheduleMeasure())
  }
  if (observedCanvas && observer) observer.unobserve(observedCanvas)
  observedCanvas = canvas
  if (observedCanvas && observer) observer.observe(observedCanvas)
}

function clearRegion(box: RegionBox) {
  if (!box.hasContent || props.readonly || props.disabled) return
  props.manager.emptyRegion(box.ownerId, box.regionKey)
  nextTick(scheduleMeasure)
}

watch(
  () => [props.selected?.id, props.manager.state.version, props.canvas, props.disabled, props.readonly],
  () => {
    bindResizeObserver()
    nextTick(() => scheduleMeasure())
    scheduleMeasure()
  },
  { immediate: true },
)

onMounted(() => {
  bindResizeObserver()
  window.addEventListener('resize', scheduleMeasure)
  window.addEventListener('scroll', scheduleMeasure, true)
  nextTick(scheduleMeasure)
})

onBeforeUnmount(() => {
  if (rafId && typeof window !== 'undefined') window.cancelAnimationFrame(rafId)
  rafId = 0
  observer?.disconnect()
  observer = null
  observedCanvas = null
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', scheduleMeasure)
    window.removeEventListener('scroll', scheduleMeasure, true)
  }
})
</script>

<template>
  <Teleport to="body">
    <div v-if="boxes.length" class="vamis-editor-region-highlight-layer">
      <div
        v-for="b in boxes"
        :key="b.key"
        class="vamis-editor-region-box"
        :style="{
          position: 'fixed',
          left: `${b.left}px`,
          top: `${b.top}px`,
          width: `${b.width}px`,
          height: `${b.height}px`,
        }"
      >
        <div
          class="vamis-editor-region-tip"
          :data-owner-path="b.ownerPath"
          :data-region-tip="b.regionKey"
          @click.stop
          @mousedown.stop
          @pointerdown.stop
        >
          <button
            type="button"
            class="vamis-editor-region-tip-text region-text"
            :title="`选中区域：${b.label}`"
            @click.stop="emit('selectRegion', { path: b.ownerPath, region: b.regionKey })"
          >
            {{ b.label }}
          </button>
          <span class="vamis-editor-region-tip-sep margin-space">|</span>
          <button
            type="button"
            class="vamis-editor-region-clear clear-icon-btn"
            title="点击清空当前区域"
            aria-label="点击清空当前区域"
            :data-region-clear="b.regionKey"
            :data-owner-path="b.ownerPath"
            :disabled="!b.hasContent"
            @click.stop.prevent="clearRegion(b)"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
