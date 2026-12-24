<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import type { EditorManager } from './manager'
import type { ContextMenuEntry, ContextMenuItem } from './plugin'
import { computeMenuPosition } from './interactions'
import EditorContextMenuList from './EditorContextMenuList.vue'

const props = defineProps<{
  menu: { id: string; region: string; x: number; y: number; menus: ContextMenuEntry[] } | null
  manager: EditorManager
}>()

const rootRef = ref<HTMLElement | null>(null)
const openPath = reactive<number[]>([])
const submenuPositions = reactive<Record<string, { left: number; top: number }>>({})
const position = reactive({ x: 0, y: 0 })
let observer: ResizeObserver | null = null
let listening = false

const rootStyle = computed(() => ({ left: `${position.x}px`, top: `${position.y}px` }))

function updatePosition() {
  const menu = props.menu
  if (!menu) return
  const root = rootRef.value
  const width = root?.offsetWidth || 158
  const height = root?.offsetHeight || Math.min(window.innerHeight - 16, menu.menus.length * 30 + 12)
  const next = computeMenuPosition(
    { x: menu.x, y: menu.y },
    { width, height },
    { width: window.innerWidth, height: window.innerHeight },
  )
  position.x = next.x
  position.y = next.y
}

function resetSubmenus() {
  openPath.splice(0, openPath.length)
  for (const key of Object.keys(submenuPositions)) delete submenuPositions[key]
}

function close() {
  props.manager.closeContextMenu()
}

function onOutsidePointer(event: PointerEvent) {
  const root = rootRef.value
  if (root && event.target && root.contains(event.target as Node)) return
  close()
}

function onWindowKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    close()
  }
}

function onWindowScroll(event: Event) {
  const root = rootRef.value
  if (root && event.target && root.contains(event.target as Node)) return
  close()
}

function attachListeners() {
  if (listening) return
  listening = true
  window.addEventListener('pointerdown', onOutsidePointer, true)
  window.addEventListener('keydown', onWindowKeydown, true)
  window.addEventListener('resize', close)
  window.addEventListener('scroll', onWindowScroll, true)
}

function detachListeners() {
  if (!listening) return
  listening = false
  window.removeEventListener('pointerdown', onOutsidePointer, true)
  window.removeEventListener('keydown', onWindowKeydown, true)
  window.removeEventListener('resize', close)
  window.removeEventListener('scroll', onWindowScroll, true)
}

function onSelect(item: ContextMenuItem) {
  if (item.disabled) return
  item.onSelect?.(item.id)
  close()
}

watch(
  () => props.menu,
  (menu) => {
    resetSubmenus()
    if (menu) {
      attachListeners()
      nextTick(() => {
        observer?.disconnect()
        observer = null
        if (rootRef.value && typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(() => updatePosition())
          observer.observe(rootRef.value)
        }
        updatePosition()
      })
    } else {
      detachListeners()
      observer?.disconnect()
      observer = null
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  detachListeners()
  observer?.disconnect()
  observer = null
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="menu"
      ref="rootRef"
      class="vamis-editor-context-menu"
      role="menu"
      :style="rootStyle"
      @click.stop
      @pointerdown.stop
      @mousedown.stop
      @contextmenu.prevent.stop
      @mouseleave="resetSubmenus"
    >
      <EditorContextMenuList
        :entries="menu.menus"
        :open-path="openPath"
        :submenu-positions="submenuPositions"
        @select="onSelect"
      />
    </div>
  </Teleport>
</template>
