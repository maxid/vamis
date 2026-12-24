<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { cloneSchema } from '@maxid-open/vamis-core'
import { primaryRegionKey, type EditorManager, type EditorNode } from './manager'
import type { ContextMenuEntry, SubRendererInfo, ToolbarItem } from './plugin'
import { computeToolbarPlacement, findEditorNodeElement } from './interactions'
import EditorRendererIcon from './EditorRendererIcon.vue'

const props = defineProps<{
  node?: EditorNode
  manager: EditorManager
  readonly?: boolean
  stage?: HTMLElement | null
  canvas?: HTMLElement | null
  insertRegion?: string
}>()

const emit = defineEmits<{
  'update:insertRegion': [value: string]
}>()

const toolbarRef = ref<HTMLElement | null>(null)
const moreButtonRef = ref<HTMLElement | null>(null)
const visible = ref(false)
const insertMode = ref<'' | 'before' | 'after'>('')
const insertSearch = ref('')
const insertTarget = ref<{ parentId: string; region: string; beforeId?: string } | null>(null)
const position = reactive({
  left: 0,
  top: 0,
  maxWidth: 400,
  placement: 'top' as 'top' | 'bottom',
})

const selectedRegions = computed(() =>
  (props.node?.info?.regions || []).filter((region) => !region.hiddenOn?.(props.node?.schema || {})),
)
const iconToolbars = computed(() =>
  props.manager.state.toolbars.filter((item) => item.icon || item.iconSvg),
)
const extraToolbars = computed(() =>
  props.manager.state.toolbars.filter((item) => !item.icon && !item.iconSvg),
)
const showRegionPicker = computed(() => selectedRegions.value.length > 1)
const insertRenderers = computed(() => {
  const query = insertSearch.value.trim().toLowerCase()
  return props.manager.state.availableRenderers.filter((item) => {
    if (item.isBaseComponent === false) return false
    if (!query) return true
    return `${item.name} ${item.type || item.rendererName || ''} ${item.searchKeywords || ''}`
      .toLowerCase()
      .includes(query)
  })
})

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
let insertListening = false

function closeInsertPicker() {
  insertMode.value = ''
  insertTarget.value = null
}

function onInsertDocPointer(event: PointerEvent) {
  const root = toolbarRef.value
  if (root && event.target && root.contains(event.target as Node)) return
  closeInsertPicker()
}

function onInsertKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  closeInsertPicker()
}

function syncInsertListeners() {
  const active = !!insertMode.value
  if (active === insertListening) return
  insertListening = active
  if (active) {
    document.addEventListener('pointerdown', onInsertDocPointer, true)
    window.addEventListener('keydown', onInsertKeydown, true)
  } else {
    document.removeEventListener('pointerdown', onInsertDocPointer, true)
    window.removeEventListener('keydown', onInsertKeydown, true)
  }
}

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
    closeInsertPicker()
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
    closeInsertPicker()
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
  if (!placement.visible) closeInsertPicker()
  position.left = placement.left
  position.top = placement.top
  position.maxWidth = placement.maxWidth
  position.placement = placement.placement
}

function openInsertPicker(mode: 'before' | 'after') {
  const node = props.node
  const parent = node?.parent
  if (!node || !parent || props.readonly) return
  if (insertMode.value === mode) {
    closeInsertPicker()
    return
  }
  const region = node.region || primaryRegionKey(parent)
  const siblings = Array.isArray(parent.schema[region]) ? (parent.schema[region] as Array<{ $$id?: string }>) : []
  const index = siblings.findIndex((item) => item?.$$id === node.id)
  const nextSibling = index >= 0 ? siblings[index + 1] : undefined
  insertTarget.value = {
    parentId: parent.id,
    region,
    beforeId: mode === 'before' ? node.id : nextSibling?.$$id,
  }
  insertSearch.value = ''
  insertMode.value = mode
  props.manager.closeContextMenu()
}

function chooseInsertRenderer(renderer: SubRendererInfo) {
  const target = insertTarget.value
  closeInsertPicker()
  if (!target) return
  const schema = cloneSchema(renderer.scaffold || { type: renderer.type || renderer.rendererName })
  try {
    props.manager.addChild(target.parentId, target.region, schema, target.beforeId, renderer)
  } catch {
    // 插入被 hook / accept 拒绝或目标失效时保持画布原状
  }
  nextTick(scheduleMeasure)
}

function runToolbar(item: ToolbarItem, event: MouseEvent) {
  event.stopPropagation()
  event.preventDefault()
  if (item.disabled) return
  if (item.id === 'insert-before' || item.id === 'insert-after') {
    openInsertPicker(item.id === 'insert-before' ? 'before' : 'after')
    return
  }
  closeInsertPicker()
  item.onClick?.(event)
  nextTick(scheduleMeasure)
}

function openFullMenu() {
  const node = props.node
  const button = moreButtonRef.value
  if (!node || !button) return
  closeInsertPicker()
  const rect = button.getBoundingClientRect()
  props.manager.openContextMenu(node.id, props.insertRegion || node.region || '', {
    x: Math.max(8, rect.right - 158),
    y: rect.bottom + 4,
    clientX: rect.left + rect.width / 2,
    clientY: rect.bottom,
    target: button,
  })
  const menu = props.manager.state.contextMenu
  if (!menu) return

  const prefix: ContextMenuEntry[] = []
  if (showRegionPicker.value) {
    prefix.push(
      {
        id: 'toolbar-insert-region',
        label: '插入区域',
        children: selectedRegions.value.map((region) => ({
          id: `toolbar-insert-region-${region.key}`,
          label: region.label,
          onSelect: () => {
            emit('update:insertRegion', region.key)
            props.manager.closeContextMenu()
          },
        })),
      },
      '|',
    )
  }

  const suffix: ContextMenuEntry[] = []
  const nonEmptyRegions = selectedRegions.value.filter((region) => {
    const value = node.schema[region.key]
    return Array.isArray(value) && value.length > 0
  })
  if (nonEmptyRegions.length) {
    suffix.push('|')
    for (const region of nonEmptyRegions) {
      suffix.push({
        id: `clear-region-${region.key}`,
        label: region.key === 'body' ? '清空容器' : `清空${region.label}`,
        onSelect: () => {
          props.manager.emptyRegion(node.id, region.key)
          props.manager.closeContextMenu()
        },
      })
    }
  }
  if (extraToolbars.value.length) {
    suffix.push('|')
    for (const item of extraToolbars.value) {
      suffix.push({
        id: item.id || `toolbar-extra-${item.label}`,
        label: item.label || item.tooltip || item.id,
        disabled: item.disabled,
        onSelect: () => {
          item.onClick?.(new MouseEvent('click'))
          props.manager.closeContextMenu()
        },
      })
    }
  }

  const menus = [...prefix, ...menu.menus, ...suffix]
  props.manager.state.contextMenu = { ...menu, menus }
}

watch(
  () => props.node?.id,
  () => {
    closeInsertPicker()
    nextTick(scheduleMeasure)
  },
)
watch(insertMode, syncInsertListeners)
watch(
  () => [
    props.manager.state.version,
    props.manager.state.toolbars,
    props.canvas,
    props.stage,
    props.insertRegion,
    props.readonly,
  ],
  () => nextTick(scheduleMeasure),
  { deep: true },
)
watch(visible, (value) => {
  if (!value) closeInsertPicker()
})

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
  insertListening = true
  syncInsertListeners()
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
        <button
          v-if="node.parent"
          type="button"
          class="vamis-editor-toolbar-parent"
          :title="`选中父级：${node.parent.info?.name || node.parent.label}`"
          @click.stop="manager.setActiveId(node.parent.id)"
        >
          {{ node.parent.info?.name || node.parent.label }}
        </button>
        <span class="vamis-editor-toolbar-current">{{ node.info?.name || node.label }}</span>
      </div>

      <div class="vamis-editor-toolbar-actions">
        <button
          v-for="item in iconToolbars"
          :key="item.id || item.tooltip"
          type="button"
          class="vamis-editor-toolbar-button"
          :data-id="item.id"
          :disabled="item.disabled"
          :title="item.tooltip || item.label"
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
          title="更多"
          aria-label="更多"
          :aria-expanded="!!manager.state.contextMenu"
          @click.stop="openFullMenu"
        >
          <EditorRendererIcon icon="toolbar/more-btn" :size="14" />
        </button>
      </div>

      <div
        v-if="insertMode"
        class="vamis-editor-toolbar-more-popover vamis-editor-insert-popover"
        :class="{ 'is-bottom': position.placement === 'bottom' }"
        @click.stop
        @pointerdown.stop
      >
        <div class="vamis-editor-toolbar-popover-title">
          {{ insertMode === 'before' ? '向前插入组件' : '向后插入组件' }}
        </div>
        <div class="vamis-editor-insert-search">
          <input
            v-model="insertSearch"
            type="text"
            placeholder="搜索组件"
            aria-label="搜索插入组件"
            @keydown.escape.stop="closeInsertPicker"
          />
        </div>
        <div class="vamis-editor-insert-grid">
          <button
            v-for="item in insertRenderers"
            :key="item.id"
            type="button"
            class="vamis-editor-insert-option"
            :title="item.name"
            :aria-label="`插入${item.name}`"
            @click.stop="chooseInsertRenderer(item)"
          >
            <EditorRendererIcon :icon="item.pluginIcon || item.icon" :size="14" />
            <span class="truncate">{{ item.name }}</span>
          </button>
          <p v-if="!insertRenderers.length" class="vamis-editor-insert-empty">没有匹配的组件</p>
        </div>
      </div>
    </div>
  </Teleport>
</template>
