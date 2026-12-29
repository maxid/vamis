<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, watch } from 'vue'
import { appNavKind, type AppNavItem, type ResolvedIcon } from '@maxid-open/vamis-core'
import { VamisCaret } from '@maxid-open/vamis-ui'
import IconMark from '../IconMark.vue'

defineOptions({ name: 'AppAsideNav' })

const props = defineProps<{
  items: AppNavItem[]
  depth: number
  prefixes: boolean
  folded: boolean
  collapsible: boolean
  layout: boolean
  activePath: string
  closed: Record<string, boolean>
  flyoutKey: string
  iconOf: (item: AppNavItem) => ResolvedIcon
  navItemStyle: (item: AppNavItem, depth: number) => Record<string, string | number> | undefined
  motionSubmenu?: boolean
  motionDurationMs?: number
}>()

const emit = defineEmits<{
  toggle: [item: AppNavItem]
  flyout: [item: AppNavItem, el: HTMLElement]
  select: [item: AppNavItem]
  enter: [item: AppNavItem, el: HTMLElement]
  leave: []
}>()

function kindOf(item: AppNavItem) {
  return appNavKind(item, props.prefixes)
}

function isOpen(item: AppNavItem) {
  return props.closed[item.key] !== true
}

function containsActive(item: AppNavItem): boolean {
  if (item.path && item.path === props.activePath) return true
  return item.children.some((child) => containsActive(child))
}

function submenuActive(item: AppNavItem) {
  if (item.path && item.path === props.activePath) return true
  return props.folded && containsActive(item)
}

function leafClass(item: AppNavItem) {
  return [
    props.layout ? undefined : 'w-full rounded-md px-2 py-1.5 text-start',
    {
      'is-active': props.activePath === item.path,
      'has-icon': props.collapsible && !!item.icon,
    },
  ]
}

function submenuClass(item: AppNavItem) {
  return [
    props.layout ? undefined : 'w-full rounded-md px-2 py-1.5 text-start',
    {
      'is-active': submenuActive(item),
      'has-icon': props.collapsible && !!item.icon,
      'is-open': !props.folded && isOpen(item),
    },
  ]
}

function onSubmenuClick(item: AppNavItem, event: MouseEvent) {
  if (props.folded) emit('flyout', item, event.currentTarget as HTMLElement)
  else emit('toggle', item)
}

function onEnter(item: AppNavItem, event: MouseEvent) {
  emit('enter', item, event.currentTarget as HTMLElement)
}

const mountedSubmenuKeys = reactive(new Set<string>())
const submenuTimers = new Map<string, ReturnType<typeof setTimeout>>()

function clearSubmenuTimer(key: string) {
  const timer = submenuTimers.get(key)
  if (timer !== undefined) {
    clearTimeout(timer)
    submenuTimers.delete(key)
  }
}

function syncSubmenuMounts() {
  if (!props.motionSubmenu || props.folded) {
    for (const key of [...submenuTimers.keys()]) clearSubmenuTimer(key)
    mountedSubmenuKeys.clear()
    return
  }
  const validKeys = new Set(props.items.map((item) => item.key))
  for (const key of [...mountedSubmenuKeys]) {
    if (!validKeys.has(key)) {
      clearSubmenuTimer(key)
      mountedSubmenuKeys.delete(key)
    }
  }
  const rawDuration = props.motionDurationMs
  const duration = typeof rawDuration === 'number' && Number.isFinite(rawDuration) && rawDuration >= 0 ? rawDuration : 280
  for (const item of props.items) {
    if (isOpen(item)) {
      clearSubmenuTimer(item.key)
      mountedSubmenuKeys.add(item.key)
      continue
    }
    if (!mountedSubmenuKeys.has(item.key) || submenuTimers.has(item.key)) continue
    const timer = setTimeout(() => {
      submenuTimers.delete(item.key)
      mountedSubmenuKeys.delete(item.key)
    }, duration)
    submenuTimers.set(item.key, timer)
  }
}

const submenuStateSignature = computed(() =>
  props.items.map((item) => `${item.key}:${isOpen(item) ? 1 : 0}`).join('|'),
)
watch(
  () => [props.motionSubmenu, props.folded, props.motionDurationMs, submenuStateSignature.value] as const,
  syncSubmenuMounts,
  { immediate: true },
)

function isSubmenuContentMounted(item: AppNavItem): boolean {
  return mountedSubmenuKeys.has(item.key)
}

onBeforeUnmount(() => {
  for (const key of [...submenuTimers.keys()]) clearSubmenuTimer(key)
})
</script>

<template>
  <template v-for="item in items" :key="item.key">
    <template v-if="kindOf(item) === 'group'">
      <p
        class="vamis-app__group"
        :class="layout ? undefined : 'px-2 pt-2 pb-1 font-mono tracking-[0.16em] uppercase'"
        :style="layout ? { '--app-nav-depth': depth } : { paddingInlineStart: `${0.5 + depth}rem` }"
      >
        {{ item.label }}
      </p>
      <AppAsideNav
        :items="item.children"
        :depth="depth + 1"
        :prefixes="prefixes"
        :folded="folded"
        :collapsible="collapsible"
        :layout="layout"
        :active-path="activePath"
        :closed="closed"
        :flyout-key="flyoutKey"
        :icon-of="iconOf"
        :nav-item-style="navItemStyle"
        :motion-submenu="motionSubmenu"
        :motion-duration-ms="motionDurationMs"
        @toggle="emit('toggle', $event)"
        @flyout="(node, el) => emit('flyout', node, el)"
        @select="emit('select', $event)"
        @enter="(node, el) => emit('enter', node, el)"
        @leave="emit('leave')"
      />
    </template>
    <template v-else-if="kindOf(item) === 'submenu'">
      <button
        type="button"
        class="vamis-app__nav"
        :class="submenuClass(item)"
        :style="navItemStyle(item, depth)"
        :data-app-submenu="item.label"
        :title="folded ? item.label : undefined"
        :aria-label="layout && folded ? item.label : undefined"
        :aria-expanded="folded ? flyoutKey === item.key : isOpen(item)"
        @click="onSubmenuClick(item, $event)"
        @mouseenter="onEnter(item, $event)"
        @mouseleave="emit('leave')"
      >
        <IconMark v-if="item.icon" :icon="iconOf(item)" img-class="vamis-app__nav-icon" />
        <span class="vamis-app__nav-label">{{ item.label }}</span>
        <VamisCaret v-if="!folded" class="vamis-app__submenu-caret" variant="tree" :open="isOpen(item)" />
      </button>
      <div
        v-if="motionSubmenu && !folded"
        class="vamis-app__submenu-wrap"
        :class="{ 'is-closed': !isOpen(item) }"
        :inert="!isOpen(item)"
        :aria-hidden="!isOpen(item) ? 'true' : undefined"
      >
        <div v-if="isSubmenuContentMounted(item)" class="vamis-app__submenu-children">
          <AppAsideNav
            :items="item.children"
            :depth="depth + 1"
            :prefixes="prefixes"
            :folded="folded"
            :collapsible="collapsible"
            :layout="layout"
            :active-path="activePath"
            :closed="closed"
            :flyout-key="flyoutKey"
            :icon-of="iconOf"
            :nav-item-style="navItemStyle"
            :motion-submenu="motionSubmenu"
            :motion-duration-ms="motionDurationMs"
            @toggle="emit('toggle', $event)"
            @flyout="(node, el) => emit('flyout', node, el)"
            @select="emit('select', $event)"
            @enter="(node, el) => emit('enter', node, el)"
            @leave="emit('leave')"
          />
        </div>
      </div>
      <div
        v-else-if="!folded && isOpen(item)"
        class="vamis-app__submenu-children"
      >
        <AppAsideNav
          :items="item.children"
          :depth="depth + 1"
          :prefixes="prefixes"
          :folded="folded"
          :collapsible="collapsible"
          :layout="layout"
          :active-path="activePath"
          :closed="closed"
          :flyout-key="flyoutKey"
          :icon-of="iconOf"
          :nav-item-style="navItemStyle"
          :motion-submenu="motionSubmenu"
          :motion-duration-ms="motionDurationMs"
          @toggle="emit('toggle', $event)"
          @flyout="(node, el) => emit('flyout', node, el)"
          @select="emit('select', $event)"
          @enter="(node, el) => emit('enter', node, el)"
          @leave="emit('leave')"
        />
      </div>
    </template>
    <button
      v-else-if="kindOf(item) === 'leaf'"
      type="button"
      class="vamis-app__nav"
      :class="leafClass(item)"
      :style="navItemStyle(item, depth)"
      :data-app-path="item.path"
      :title="folded ? item.label : undefined"
      :aria-label="layout && folded ? item.label : undefined"
      :aria-current="activePath === item.path ? 'page' : undefined"
      :tabindex="motionSubmenu && !isOpen(item) ? -1 : undefined"
      @click="emit('select', item)"
    >
      <IconMark v-if="item.icon" :icon="iconOf(item)" img-class="vamis-app__nav-icon" />
      <span class="vamis-app__nav-label">{{ item.label }}</span>
    </button>
  </template>
</template>
