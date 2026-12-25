<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { primaryRegionKey, type EditorManager, type EditorNode } from './manager'
import type { RegionConfig } from './plugin'
import {
  filterRegionHighlightCandidates,
  shouldShowRegionBox,
  unionRects,
  type PlainRect,
  type RegionHighlightHit,
} from './region-highlight'
import { findOverlayNodeElement } from './selection-overlay'

const props = defineProps<{
  manager: EditorManager
  canvas?: HTMLElement | null
  selected?: EditorNode | null
  readonly?: boolean
  disabled?: boolean
  activeRegion?: RegionHighlightHit | null
  hoverRegion?: RegionHighlightHit | null
  dropRegion?: RegionHighlightHit | null
}>()

const emit = defineEmits<{
  selectRegion: [payload: { path: string; region: string }]
}>()

interface RegionTarget {
  owner: EditorNode
  region: RegionConfig
  candidateCount: number
  hostActive: boolean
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
const tipHoveredKey = ref<string | null>(null)
let rafId = 0
let observer: ResizeObserver | null = null
const observedElements = new Set<Element>()

function isMemberImmutable(owner: EditorNode, key: string): boolean {
  const info = owner.info
  if (!info) return false
  const flag = info.memberImmutable
  if (flag === true || (Array.isArray(flag) && flag.includes(key))) return true
  const region = (info.regions || []).find((item) => item.key === key)
  return region?.memberImmutable === true
}

function ownerCandidateRegions(owner: EditorNode): RegionConfig[] {
  return filterRegionHighlightCandidates(owner.info?.regions, owner.schema).filter(
    (region) => !isMemberImmutable(owner, region.key),
  )
}

function getOwnerByPath(path: string): EditorNode | undefined {
  try {
    return props.manager.getNodeByPath(path)
  } catch {
    return undefined
  }
}

const regionTargets = computed<RegionTarget[]>(() => {
  void props.manager.state.version
  void props.manager.state.activeId
  if (props.readonly || props.disabled) return []
  const owners = new Map<string, EditorNode>()
  if (props.selected) owners.set(props.selected.id, props.selected)
  for (const hit of [props.activeRegion, props.hoverRegion, props.dropRegion]) {
    if (!hit) continue
    const owner = getOwnerByPath(hit.path)
    if (owner && !owners.has(owner.id)) owners.set(owner.id, owner)
  }

  const result: RegionTarget[] = []
  for (const owner of owners.values()) {
    const candidates = ownerCandidateRegions(owner)
    if (!candidates.length) continue
    const hostActive = owner.id === props.manager.state.activeId
    for (const region of candidates) {
      if (
        !shouldShowRegionBox({
          regionKey: region.key,
          ownerPath: owner.path,
          hostActive,
          candidateCount: candidates.length,
          activeRegion: props.activeRegion,
          hoverRegion: props.hoverRegion,
          dropRegion: props.dropRegion,
          tipHovered: tipHoveredKey.value === `${owner.id}:${region.key}`,
        })
      ) {
        continue
      }
      result.push({ owner, region, candidateCount: candidates.length, hostActive })
    }
  }
  return result
})

function resolveCanvas(): HTMLElement | null {
  const canvas = props.canvas || document.querySelector<HTMLElement>('[data-editor-canvas]')
  return canvas && canvas.isConnected ? canvas : null
}

function toPlainRect(rect: DOMRect): PlainRect {
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
}

function measureTarget(canvas: HTMLElement, target: RegionTarget): RegionBox | null {
  const { owner, region } = target
  const ownerRoot = findOverlayNodeElement(canvas, owner.path, owner.id)
  if (!ownerRoot) return null

  const primaryKey = primaryRegionKey(owner)
  const regionChildren = (owner.children || []).filter(
    (child) => child.region === region.key || (!child.region && region.key === primaryKey),
  )
  const childRects: PlainRect[] = []
  for (const child of regionChildren) {
    const el = findOverlayNodeElement(ownerRoot, child.path, child.id)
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

  const rect = unionRects(childRects.length ? childRects : placeholderRects)
  if (!rect) return null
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

function refreshBoxes() {
  boxes.value = computeBoxes()
  syncObserved([
    props.canvas,
    ...targetsElementsForObserve(),
  ])
}

function targetsElementsForObserve(): Element[] {
  const canvas = resolveCanvas()
  if (!canvas) return []
  return boxes.value
    .map((b) => findOverlayNodeElement(canvas, b.ownerPath, b.ownerId))
    .filter((el): el is HTMLElement => !!el)
}

function scheduleMeasure() {
  if (typeof window === 'undefined' || rafId) return
  rafId = window.requestAnimationFrame(() => {
    rafId = 0
    refreshBoxes()
  })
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

function clearRegion(box: RegionBox) {
  if (!box.hasContent || props.readonly || props.disabled) return
  props.manager.emptyRegion(box.ownerId, box.regionKey)
  nextTick(refreshBoxes)
}

function onTipEnter(box: RegionBox) {
  tipHoveredKey.value = box.key
  refreshBoxes()
}

function onTipLeave(box: RegionBox) {
  if (tipHoveredKey.value === box.key) tipHoveredKey.value = null
  refreshBoxes()
}

watch(
  () => [
    props.selected?.id,
    props.manager.state.activeId,
    props.manager.state.version,
    props.canvas,
    props.disabled,
    props.readonly,
    props.activeRegion?.path,
    props.activeRegion?.region,
    props.hoverRegion?.path,
    props.hoverRegion?.region,
    props.dropRegion?.path,
    props.dropRegion?.region,
  ],
  () => {
    refreshBoxes()
    nextTick(() => {
      refreshBoxes()
      scheduleMeasure()
    })
  },
  { immediate: true, flush: 'post' },
)

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => scheduleMeasure())
  }
  refreshBoxes()
  window.addEventListener('resize', scheduleMeasure)
  window.addEventListener('scroll', scheduleMeasure, true)
  nextTick(scheduleMeasure)
})

onBeforeUnmount(() => {
  if (rafId && typeof window !== 'undefined') window.cancelAnimationFrame(rafId)
  rafId = 0
  observer?.disconnect()
  observer = null
  observedElements.clear()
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
          @mouseenter="onTipEnter(b)"
          @mouseleave="onTipLeave(b)"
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
            @mousedown.stop
          >
            ×
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
