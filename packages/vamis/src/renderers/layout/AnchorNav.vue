<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  SchemaRenderer,
  anchorNavActive,
  anchorNavHorizontal,
  anchorNavSections,
  resolveClassName,
  useData,
  type SchemaObject,
} from '@maxid-open/vamis-core'

const props = defineProps<{ schema: SchemaObject }>()
const data = useData()
const root = ref<HTMLElement | null>(null)
const contentEl = ref<HTMLElement | null>(null)
const sections = computed(() => anchorNavSections(props.schema, data.value))
const chosen = ref('')
const current = computed(() => chosen.value || anchorNavActive(props.schema, sections.value))
const horizontal = computed(() => anchorNavHorizontal(props.schema))
const linkClass = computed(() => resolveClassName(props.schema.linkClassName, data.value))
const sectionClass = computed(() => resolveClassName(props.schema.sectionClassName, data.value))

/** 对齐 Amis UI `AnchorNav`：IntersectionObserver 取第一个可见区域；点击后 300ms 内不让滚动回写覆盖点击态。 */
let observer: IntersectionObserver | undefined
let fromSelect = false
let fromSelectTimer: ReturnType<typeof setTimeout> | undefined
const visible = new Map<string, boolean>()

function clearFromSelectTimer() {
  if (fromSelectTimer) {
    clearTimeout(fromSelectTimer)
    fromSelectTimer = undefined
  }
}

function resetFromSelectSoon(delay = 300) {
  clearFromSelectTimer()
  fromSelectTimer = setTimeout(() => {
    fromSelect = false
    fromSelectTimer = undefined
  }, delay)
}

function onIntersect(entries: IntersectionObserverEntry[]) {
  for (const entry of entries) {
    const id = entry.target.getAttribute('data-id')
    if (id != null) visible.set(id, entry.isIntersecting)
  }
  const first = sections.value.find((row) => visible.get(row.key))
  if (!first) return
  if (fromSelect) {
    resetFromSelectSoon()
    return
  }
  chosen.value = first.key
}

function observeSections() {
  observer?.disconnect()
  visible.clear()
  if (typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver(onIntersect)
  for (const el of contentEl.value?.querySelectorAll<HTMLElement>('[data-id]') ?? []) {
    observer.observe(el)
    visible.set(el.getAttribute('data-id') || '', false)
  }
}

function scrollToSection(key: string) {
  fromSelect = true
  resetFromSelectSoon()
  contentEl.value
    ?.querySelector(`[data-id="${CSS.escape(key)}"]`)
    ?.scrollIntoView({ behavior: 'smooth' })
}

function go(key: string) {
  chosen.value = key
  scrollToSection(key)
}

/** Amis renderer 初始 state.active = 显式 active，否则 links[0].href || 0；componentDidMount 仅在 truthy 时滚动。 */
function initialScrollTarget(): string {
  const active = props.schema.active
  if (typeof active === 'number' && active === 0) return ''
  if (active != null && active !== '' && active !== false) return String(active)
  const first = props.schema.links as unknown
  if (!Array.isArray(first) || !first.length) return ''
  const head = first[0] as Record<string, unknown> | null
  const href = head && typeof head === 'object' ? head.href : undefined
  return typeof href === 'string' && href ? href : ''
}

watch(
  () => [props.schema.active, sections.value.map((row) => row.key).join('|')] as const,
  async () => {
    chosen.value = ''
    await nextTick()
    observeSections()
  },
)

onMounted(async () => {
  await nextTick()
  observeSections()
  const target = initialScrollTarget()
  if (target) scrollToSection(target)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = undefined
  clearFromSelectTimer()
})
</script>

<template>
  <div
    ref="root"
    data-vamis-anchor-nav
    class="vamis-anchor-nav"
    :class="horizontal ? 'vamis-anchor-nav--horizontal' : 'vamis-anchor-nav--vertical'"
  >
    <ul class="vamis-anchor-nav__links" :class="linkClass" role="anchorlist">
      <li
        v-for="row in sections"
        :key="row.key"
        class="vamis-anchor-nav__link"
        :class="[row.child ? 'is-child' : '', current === row.key ? 'is-active' : '']"
        @click="go(row.key)"
      >
        <a :title="row.title" @click.prevent>{{ row.title }}</a>
      </li>
    </ul>
    <div ref="contentEl" class="vamis-anchor-nav__sections" :class="sectionClass">
      <div
        v-for="row in sections"
        :key="'s' + row.key"
        class="vamis-anchor-nav__section"
        :data-id="row.key"
        :data-anchor="row.key"
      >
        <SchemaRenderer v-for="(node, j) in row.body" :key="j" :schema="node" />
      </div>
    </div>
  </div>
</template>
