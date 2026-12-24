<script setup lang="ts">
import type { ContextMenuEntry, ContextMenuItem } from './plugin'
import EditorRendererIcon from './EditorRendererIcon.vue'

const props = withDefaults(
  defineProps<{
    entries: ContextMenuEntry[]
    level?: number
    openPath: number[]
    submenuPositions: Record<string, { left: number; top: number }>
  }>(),
  { level: 0 },
)

const emit = defineEmits<{
  select: [item: ContextMenuItem]
}>()

const SUBMENU_WIDTH = 200

function keyFor(index: number): string {
  return `${props.level}:${index}`
}

function isOpen(index: number): boolean {
  return props.openPath[props.level] === index
}

function positionFor(index: number) {
  return props.submenuPositions[keyFor(index)] || { left: 0, top: 0 }
}

function openItem(index: number, item: ContextMenuEntry | undefined, event?: Event) {
  if (!item || item === '|' || item.disabled) return
  if (!item.children?.length) {
    props.openPath.splice(props.level, props.openPath.length - props.level)
    return
  }
  props.openPath.splice(props.level, props.openPath.length - props.level, index)

  const currentTarget = event?.currentTarget as HTMLElement | null
  const wrapper = currentTarget?.classList?.contains('vamis-editor-context-entry')
    ? currentTarget
    : (currentTarget?.closest?.('.vamis-editor-context-entry') as HTMLElement | null)
  const rect = wrapper?.getBoundingClientRect() || { top: 8, right: 8, bottom: 32, left: 8, width: 200 }
  const estimatedHeight = Math.min(
    Math.min(440, window.innerHeight - 16),
    item.children.filter((child) => child !== '|').length * 30 + 10,
  )
  const estimatedWidth = SUBMENU_WIDTH
  let left = rect.right + 2
  if (left + estimatedWidth > window.innerWidth - 8) left = Math.max(8, rect.left - estimatedWidth - 2)
  const top = Math.min(
    Math.max(8, rect.top - 4),
    Math.max(8, window.innerHeight - estimatedHeight - 8),
  )
  props.submenuPositions[keyFor(index)] = { left, top }
}

function onClick(index: number, item: ContextMenuEntry, event: MouseEvent) {
  event.stopPropagation()
  if (item === '|' || item.disabled) return
  if (item.children?.length) {
    openItem(index, item, event)
    return
  }
  emit('select', item)
}

function onKeydown(index: number, item: ContextMenuEntry, event: KeyboardEvent) {
  if (item === '|' || item.disabled) return
  if (event.key === 'ArrowRight' && item.children?.length) {
    event.preventDefault()
    openItem(index, item, event)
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
        class="vamis-editor-context-entry"
        @mouseenter="openItem(index, item, $event)"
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
          @focus="openItem(index, item, $event)"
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
          :style="positionFor(index)"
          @mouseenter.stop
          @click.stop
        >
          <EditorContextMenuList
            :entries="item.children"
            :level="level + 1"
            :open-path="openPath"
            :submenu-positions="submenuPositions"
            @select="emit('select', $event)"
          />
        </div>
      </div>
    </template>
  </div>
</template>
