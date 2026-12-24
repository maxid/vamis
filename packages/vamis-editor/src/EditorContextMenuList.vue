<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'
import type { ContextMenuEntry, ContextMenuItem } from './plugin'
import EditorRendererIcon from './EditorRendererIcon.vue'

const props = withDefaults(
  defineProps<{
    entries: ContextMenuEntry[]
    level?: number
    openPath: number[]
  }>(),
  { level: 0 },
)

const emit = defineEmits<{
  select: [item: ContextMenuItem]
}>()

const SUBMENU_WIDTH = 200
const entryElements = new Map<number, HTMLElement>()
const refCallbacks = new Map<number, (value: unknown) => void>()

function refFor(index: number): (value: unknown) => void {
  let callback = refCallbacks.get(index)
  if (!callback) {
    callback = (value: unknown) => {
      const candidate =
        value && typeof value === 'object' && '$el' in value
          ? (value as { $el?: unknown }).$el
          : value
      if (candidate && typeof (candidate as HTMLElement).getBoundingClientRect === 'function') {
        entryElements.set(index, candidate as HTMLElement)
      } else {
        entryElements.delete(index)
      }
    }
    refCallbacks.set(index, callback)
  }
  return callback
}

function isOpen(index: number): boolean {
  return props.openPath[props.level] === index
}

function positionFor(index: number, item: ContextMenuEntry) {
  const entry = entryElements.get(index)
  const rect = entry?.getBoundingClientRect()
  if (!rect) return { left: '8px', top: '8px' }
  const children = item !== '|' ? item.children || [] : []
  const estimatedHeight = Math.min(
    Math.min(440, window.innerHeight - 16),
    children.filter((child) => child !== '|').length * 30 + 10,
  )
  let left = rect.right + 2
  if (left + SUBMENU_WIDTH > window.innerWidth - 8) left = Math.max(8, rect.left - SUBMENU_WIDTH - 2)
  const top = Math.min(
    Math.max(8, rect.top - 4),
    Math.max(8, window.innerHeight - estimatedHeight - 8),
  )
  return { left: `${left}px`, top: `${top}px` }
}

let hoverTimer: ReturnType<typeof setTimeout> | null = null

function clearHoverTimer() {
  if (hoverTimer) {
    clearTimeout(hoverTimer)
    hoverTimer = null
  }
}

function openItem(index: number, item: ContextMenuEntry | undefined) {
  clearHoverTimer()
  if (!item || item === '|' || item.disabled) return
  if (!item.children?.length) {
    props.openPath.splice(props.level, props.openPath.length - props.level)
    return
  }
  props.openPath.splice(props.level, props.openPath.length - props.level, index)
}

function onItemEnter(index: number, item: ContextMenuEntry) {
  clearHoverTimer()
  if (item === '|' || item.disabled) return
  if (item.children?.length) {
    if (isOpen(index)) return
    hoverTimer = setTimeout(() => {
      hoverTimer = null
      openItem(index, item)
    }, 120)
  } else if (props.openPath.length > props.level) {
    hoverTimer = setTimeout(() => {
      hoverTimer = null
      openItem(index, item)
    }, 180)
  }
}

watch(
  () => props.openPath,
  () => clearHoverTimer(),
  { deep: true, flush: 'sync' },
)
onBeforeUnmount(clearHoverTimer)

function onClick(index: number, item: ContextMenuEntry, event: MouseEvent) {
  event.stopPropagation()
  if (item === '|' || item.disabled) return
  if (item.children?.length) {
    openItem(index, item)
    return
  }
  emit('select', item)
}

function onKeydown(index: number, item: ContextMenuEntry, event: KeyboardEvent) {
  if (item === '|' || item.disabled) return
  if (event.key === 'ArrowRight' && item.children?.length) {
    event.preventDefault()
    openItem(index, item)
  } else if (event.key === 'ArrowLeft' && props.level > 0) {
    event.preventDefault()
    props.openPath.splice(props.level - 1, props.openPath.length - (props.level - 1))
  }
}
</script>

<template>
  <div class="vamis-editor-context-items" role="menu">
    <template v-for="(item, index) in entries" :key="item === '|' ? `divider-${index}` : item.id || index">
      <div v-if="item === '|'" class="vamis-editor-context-divider" role="separator" />
      <div
        v-else
        :ref="refFor(index)"
        class="vamis-editor-context-entry"
        @mouseenter="onItemEnter(index, item)"
      >
        <button
          type="button"
          class="vamis-editor-context-item"
          :class="[item.className, { 'is-open': isOpen(index) }]"
          :disabled="item.disabled"
          role="menuitem"
          :aria-haspopup="item.children?.length ? 'menu' : undefined"
          :aria-expanded="item.children?.length ? isOpen(index) : undefined"
          @click.stop="onClick(index, item, $event)"
          @focus="openItem(index, item)"
          @keydown="onKeydown(index, item, $event)"
        >
          <span class="vamis-editor-context-label">
            <EditorRendererIcon v-if="item.icon" :icon="item.icon" :size="14" />
            <span class="truncate">{{ item.label }}</span>
          </span>
          <svg
            v-if="item.children?.length"
            class="vamis-editor-context-chevron"
            width="12"
            height="12"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path d="m6 3.5 4.5 4.5L6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>

        <div
          v-if="item.children?.length"
          v-show="isOpen(index)"
          class="vamis-editor-context-submenu"
          :style="positionFor(index, item)"
          @mouseenter.stop="clearHoverTimer"
          @click.stop
        >
          <EditorContextMenuList
            :entries="item.children"
            :level="level + 1"
            :open-path="openPath"
            @select="emit('select', $event)"
          />
        </div>
      </div>
    </template>
  </div>
</template>
