<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  CustomStyle,
  SchemaRenderer,
  asArray,
  compileTabsOnSelect,
  createVamisEvent,
  eventEvalData,
  overlayContainerFrom,
  resolveClassName,
  resolveIcon,
  runOnEvent,
  setThemeClassName,
  useCustomStyle,
  tabBody,
  tabClosable,
  tabDisabled,
  tabFormValue,
  tabHasHash,
  tabIconPosition,
  tabKey,
  tabScope,
  tabTitle,
  tabUnmountOnExit,
  tabsAddBtnText,
  tabsCollapseBtnLabel,
  tabsCollapseOnExceed,
  tabsFromSource,
  tabsHiddenIndexesByBox,
  tabsIndexesEqual,
  tabsInitialActive,
  tabsKeyByValue,
  tabsMode,
  tabsNamedValue,
  tabsMountOnEnter,
  tabsNormalizeActive,
  tabsRemapAfterReorder,
  tabsResolveActiveKey,
  tabsSidePosition,
  tabsUnmountOnExit,
  tabsUseAutoOverflow,
  tabsVisitedKeys,
  tabsVisible,
  useAppRouteOwner,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type CustomStyleClassName,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisCaret, VamisClose, VamisIcon } from '@maxid-open/vamis-ui'
import { useFieldValue } from '../formContext'
import IconMark from './IconMark.vue'
import VamisOverlay from '../overlay/VamisOverlay.vue'
import VamisTooltipLayer from '../overlay/VamisTooltipLayer.vue'
import { consumeSortableDrag, useSortableDrag } from './useSortable'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import { TABS_RUNTIME_LOCALES } from './Tabs.locale'

registerComponentRuntimeLocales(TABS_RUNTIME_LOCALES)

const props = defineProps<{ schema: SchemaObject }>()
const data = useData()
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()
const formApi = useFormApi()
const scope = useScope()
const appRouteOwner = useAppRouteOwner()
const field = useFieldValue()

const mode = computed(() => tabsMode(props.schema, data.value))
const sidePosition = computed(() => tabsSidePosition(props.schema))
const mountOnEnter = computed(() => tabsMountOnEnter(props.schema))
const unmountOnExit = computed(() => tabsUnmountOnExit(props.schema))
// Amis：swipeable 只在 mobileUI 下挂手势；Vamis mobileUI 属于 env（文档移动预览 / SDK 显式传）。
const mobileUI = computed(() => env.mobileUI === true)
const swipeable = computed(() => props.schema.swipeable === true)
const swipeEnabled = computed(() => swipeable.value && mobileUI.value)
const allTabs = computed(() => tabsFromSource(props.schema, data.value))
const localTabs = ref<ReturnType<typeof tabsFromSource>>([...allTabs.value])
let edited = false
watch(allTabs, (next) => { if (!edited) localTabs.value = [...next] }, { deep: true })
const tabs = computed(() => tabsVisible(localTabs.value, data.value))
const linksClass = computed(() => resolveClassName(props.schema.linksClassName, data.value))
const contentClass = computed(() => resolveClassName(props.schema.contentClassName, data.value))
const toolbar = computed(() => asArray(props.schema.toolbar))
const toolbarClass = computed(() => resolveClassName(props.schema.toolbarClassName, data.value))
const overlayContainer = computed(() => overlayContainerFrom(props.schema, env))

function scopeOf(tab: (typeof tabs.value)[number]) {
  return tabScope(tab, data.value)
}

function extraOf(tab: (typeof tabs.value)[number]) {
  const item = tab.__item
  if (item && typeof item === 'object' && !Array.isArray(item)) return item as Record<string, unknown>
  return undefined
}

function keyOf(tab: (typeof tabs.value)[number], index: number) {
  return tabKey(tab, index, scopeOf(tab))
}

const active = ref('0')
const visited = ref(new Set<string>())
const inited = ref(false)

function mountedKeys(next: string, initial = false) {
  return tabsVisitedKeys(tabs.value, next, (tab, i) => keyOf(tab, i), visited.value, {
    mountOnEnter: mountOnEnter.value,
    unmountOnExit: unmountOnExit.value,
    initial,
  })
}

function seedVisited(next: string, initial = false) {
  visited.value = mountedKeys(next, initial)
}

watch(
  () => tabsResolveActiveKey(props.schema, tabs.value, data.value),
  (resolved) => {
    if (!inited.value) {
      const initial = tabsInitialActive(props.schema, tabs.value, data.value, appRouteOwner ? '' : undefined)
      active.value = initial
      seedVisited(initial, true)
      inited.value = true
      return
    }
    if (props.schema.activeKey != null && props.schema.activeKey !== '' && resolved != null) {
      active.value = resolved
      seedVisited(resolved)
    }
  },
  { immediate: true },
)

watch(
  () => tabsNamedValue(props.schema, data.value),
  (value, prev) => {
    if (!inited.value || value === prev || value == null || value === '') return
    const key = tabsKeyByValue(tabs.value, value, data.value)
    if (key == null || key === active.value) return
    active.value = key
    seedVisited(key)
  },
)

watch(
  () => data.value.key,
  (key, prev) => {
    if (!inited.value || key === prev) return
    if (props.schema.activeKey == null || props.schema.activeKey === '') return
    if (props.schema.defaultKey == null || props.schema.defaultKey === '') return
    if (tabsResolveActiveKey(props.schema, tabs.value, data.value) != null) return
    if (key == null || key === '') return
    const next = tabsNormalizeActive(key, tabs.value, data.value)
    active.value = next
    seedVisited(next)
  },
)

function showContent(key: string) {
  return visited.value.has(key)
}

function titleOf(tab: (typeof tabs.value)[number]) {
  const raw = tabTitle(tab, scopeOf(tab))
  if (raw == null || raw === false) return ''
  return String(raw)
}

function defaultTabTitle(index: number): string {
  return translateComponentRuntime(env, 'Tabs.defaultTabTitle', { data: { index }, fallback: 'Tab {{index}}' })
}

function writeValue(tab: (typeof tabs.value)[number] | undefined, index: number, key: string) {
  if (!tab || typeof props.schema.name !== 'string' || !props.schema.name || props.schema.source) return
  field.setValue(props.schema.name, tabFormValue(tab, key, scopeOf(tab)))
}

function syncHash(tab: (typeof tabs.value)[number] | undefined, key: string) {
  if (appRouteOwner || !env.updateLocation) return
  if (tab && tabHasHash(tab, scopeOf(tab))) {
    env.updateLocation(`#${key}`)
    return
  }
  const prev = tabs.value.find((item, i) => keyOf(item, i) === active.value)
  if (prev && tabHasHash(prev, scopeOf(prev))) env.updateLocation('#')
}

async function fireOnSelect(key: string) {
  const raw = props.schema.onSelect
  if (raw == null || raw === '') return
  if (typeof raw === 'function') {
    await (raw as (key: string, props: Record<string, unknown>) => unknown)(key, selectProps())
    return
  }
  const run = compileTabsOnSelect(raw, env.trusted === true)
  if (!run) return
  try {
    await run(key, selectProps())
  } catch (error) {
    console.warn('[vamis] Tabs onSelect 执行失败', error)
  }
}

function selectProps(): Record<string, unknown> {
  return { ...props.schema, schema: props.schema, data: data.value, env }
}

async function onSelect(tab: (typeof tabs.value)[number], index: number) {
  const key = keyOf(tab, index)
  if (tabDisabled(tab, scopeOf(tab))) return
  const payload = { ...data.value, value: key }
  const event = createVamisEvent('change', payload)
  await runOnEvent(props.schema, 'change', {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  if (event.prevented) return
  syncHash(tab, key)
  const changed = key !== active.value
  if (changed) {
    active.value = key
    visited.value = mountedKeys(key)
    writeValue(tab, index, key)
    moreOpen.value = false
  }
  await fireOnSelect(key)
  if (changed) {
    void nextTick(() => {
      scrollActiveIntoView()
      placeInk(true)
      scheduleMeasure()
    })
  }
}

// Amis UI Tab：swipeable && mobileUI 时在 pane 上按手势速度切相邻项（阈值 0.25 px/ms）。
const touch = { startX: 0, startY: 0, deltaX: 0, deltaY: 0, startTime: 0 }

function onPaneTouchStart(event: TouchEvent) {
  if (!swipeEnabled.value) return
  const point = event.touches[0]
  if (!point) return
  touch.startX = point.clientX
  touch.startY = point.clientY
  touch.deltaX = 0
  touch.deltaY = 0
  touch.startTime = Date.now()
}

function onPaneTouchMove(event: TouchEvent) {
  if (!swipeEnabled.value) return
  const point = event.touches[0]
  if (!point) return
  touch.deltaX = point.clientX < 0 ? 0 : point.clientX - touch.startX
  touch.deltaY = point.clientY - touch.startY
}

function onPaneTouchEnd(index: number) {
  if (!swipeEnabled.value) return
  const duration = Date.now() - touch.startTime
  const speed = touch.deltaX / duration
  if (!(Math.abs(speed) > 0.25)) return
  const list = tabs.value
  if (!list.length) return
  const target = touch.deltaX > 0 ? Math.max(0, index - 1) : Math.min(list.length - 1, index + 1)
  const next = list[target]
  if (next) void onSelect(next, target)
}

function onLinksWheel(event: WheelEvent) {
  if (!useAutoOverflow.value || !overflowing.value || isVerticalBar()) return
  const el = linksEl.value
  if (!el) return
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
  el.scrollLeft += event.deltaY
  event.preventDefault()
}

function onLinksScroll() {
  if (mode.value === 'line') placeInk(false)
  scheduleMeasure()
}

function paneClass(tab: (typeof tabs.value)[number]) {
  return resolveClassName(tab.className, scopeOf(tab))
}

function iconOf(tab: (typeof tabs.value)[number]) {
  return resolveIcon(tab.icon, {})
}

const addable = computed(() => props.schema.addable === true)
const editable = computed(() => props.schema.editable === true)
const addBtnText = computed(() => tabsAddBtnText(props.schema))
const collapseAt = computed(() => tabsCollapseOnExceed(props.schema))
const collapseLabel = computed(() => tabsCollapseBtnLabel(props.schema, env.translate))
const useAutoOverflow = computed(() => tabsUseAutoOverflow(props.schema))
const overflowing = ref(false)
const hiddenIndexes = ref<number[]>([])
const editing = ref(-1)
const editingTitle = ref('')
const moreOpen = ref(false)
const moreEl = ref<HTMLElement | null>(null)
const linksEl = ref<HTMLElement | null>(null)
const wrapEl = ref<HTMLElement | null>(null)
const inkEl = ref<HTMLElement | null>(null)
const inkReady = ref(false)
let inkObserver: ResizeObserver | null = null
let measureRaf = 0
let measuring = false
let tabUidSeq = 0
const tabUids = new WeakMap<object, string>()

function uidOf(tab: object) {
  let id = tabUids.get(tab)
  if (!id) {
    id = `tab-${++tabUidSeq}`
    tabUids.set(tab, id)
  }
  return id
}

function isVerticalBar() {
  return mode.value === 'vertical' || mode.value === 'sidebar'
}

function measureAutoOverflow() {
  if (!useAutoOverflow.value) {
    if (overflowing.value) overflowing.value = false
    if (hiddenIndexes.value.length) hiddenIndexes.value = []
    return
  }
  const links = linksEl.value
  if (!links) return
  const vertical = isVerticalBar()
  const overflowPx = vertical
    ? links.scrollHeight - links.clientHeight
    : links.scrollWidth - links.clientWidth
  const nextOverflowing = overflowPx > 2
  if (overflowing.value !== nextOverflowing) overflowing.value = nextOverflowing
  const items = [...links.querySelectorAll<HTMLElement>(':scope > .vamis-tabs__link:not(.vamis-tabs__more-host)')]
  const nextHidden = nextOverflowing ? tabsHiddenIndexesByBox(items, links, vertical) : []
  if (!tabsIndexesEqual(hiddenIndexes.value, nextHidden)) hiddenIndexes.value = nextHidden
}

function scheduleMeasure() {
  if (measuring || measureRaf) return
  measureRaf = requestAnimationFrame(() => {
    measureRaf = 0
    measuring = true
    try {
      measureAutoOverflow()
    } finally {
      measuring = false
    }
  })
}

function scrollActiveIntoView() {
  const index = tabs.value.findIndex((tab, i) => keyOf(tab, i) === active.value)
  if (index < 0) return
  const el = linksEl.value?.querySelector<HTMLElement>(`[data-tab-index="${index}"]`)
  el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function inkReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function placeInk(animate: boolean) {
  if (mode.value !== 'line') return
  const root = linksEl.value
  const wrap = wrapEl.value
  const ink = inkEl.value || wrap?.querySelector<HTMLElement>('.vamis-tabs__ink') || null
  if (!root || !wrap || !ink) return
  const activeLink = root.querySelector('.vamis-tabs__link.is-active') as HTMLElement | null
  const target = (activeLink?.querySelector(':scope > button') as HTMLElement | null) || activeLink
  if (!target) {
    ink.style.width = '0px'
    ink.style.transform = 'translate3d(0, 0, 0)'
    return
  }
  const wrapRect = wrap.getBoundingClientRect()
  const box = target.getBoundingClientRect()
  const left = box.left - wrapRect.left
  const width = box.width
  const run = animate && inkReady.value && !inkReducedMotion()
  if (run) {
    if (ink.style.transition === 'none') void ink.offsetWidth
    ink.style.transition = ''
  } else {
    ink.style.transition = 'none'
  }
  ink.style.width = `${width}px`
  ink.style.transform = `translate3d(${left}px, 0, 0)`
  if (!inkReady.value) {
    requestAnimationFrame(() => {
      inkReady.value = true
    })
  }
}
const tipEl = ref<HTMLElement | null>(null)
const tipOpen = ref(false)
const tipText = ref('')

const shownTabs = computed(() => {
  const list = tabs.value
  const n = collapseAt.value
  if (!n || list.length <= n) return list.map((tab, i) => ({ tab, i }))
  return list.slice(0, n - 1).map((tab, i) => ({ tab, i }))
})

const overflowTabs = computed(() => {
  const list = tabs.value
  const n = collapseAt.value
  if (n && list.length > n) return list.slice(n - 1).map((tab, i) => ({ tab, i: i + n - 1 }))
  if (!useAutoOverflow.value || !overflowing.value) return []
  return hiddenIndexes.value
    .map((i) => ({ tab: list[i], i }))
    .filter((item): item is { tab: (typeof list)[number]; i: number } => Boolean(item.tab))
})

function addTab() {
  edited = true
  const next = { title: defaultTabTitle(localTabs.value.length + 1), tab: '' } as (typeof localTabs.value)[number]
  localTabs.value = [...localTabs.value, next]
  const key = keyOf(next, localTabs.value.length - 1)
  active.value = key
  visited.value = new Set([...visited.value, key])
}

async function closeTab(index: number, event: Event) {
  event.stopPropagation()
  const tab = localTabs.value[index]
  if (!tab) return
  const key = keyOf(tab, index)
  const payload = { ...data.value, value: key }
  const ev = createVamisEvent('delete', payload)
  await runOnEvent(props.schema, 'delete', {
    env,
    data: eventEvalData(payload, ev),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event: ev,
  })
  if (ev.prevented) return
  edited = true
  const next = [...localTabs.value]
  next.splice(index, 1)
  localTabs.value = next
  if (active.value === key) {
    const nextIndex = Math.min(index, next.length - 1)
    const neighbor = next[nextIndex]
    const nextKey = neighbor ? keyOf(neighbor, nextIndex) : ''
    active.value = nextKey
    if (nextKey) seedVisited(nextKey)
  }
  void nextTick(() => {
    placeInk(true)
    scheduleMeasure()
  })
}

function startEdit(index: number, event: MouseEvent) {
  if (!editable.value) return
  const tab = localTabs.value[index]
  if (!tab || tabDisabled(tab, scopeOf(tab))) return
  if (tab.title && typeof tab.title === 'object') return
  editing.value = index
  editingTitle.value = titleOf(tab)
  event.stopPropagation()
  setTimeout(() => {
    const input = document.querySelector<HTMLInputElement>('[data-vamis-tabs-edit]')
    input?.focus()
    input?.select()
  })
}

function commitEdit() {
  if (editing.value < 0) return
  const tab = localTabs.value[editing.value]
  if (tab && editingTitle.value.trim()) {
    ;(tab as Record<string, unknown>).title = editingTitle.value.trim()
    edited = true
  }
  editing.value = -1
}

useSortableDrag({
  target: () => linksEl.value,
  enabled: () => props.schema.draggable === true,
  deps: () => [mode.value, shownTabs.value.length, overflowTabs.value.length],
  options: () => ({
    animation: 250,
    draggable: '.vamis-tabs__link:not(.vamis-tabs__more-host)',
    ghostClass: 'vamis-tabs__link--dragging',
    filter: '.vamis-tabs__add, .vamis-tabs__more-host, .vamis-tabs__close, .vamis-tabs__edit',
    preventOnFilter: false,
    onEnd(event) {
      const from = Number((event.item as HTMLElement).dataset.tabIndex)
      const items = [...event.to.querySelectorAll<HTMLElement>(':scope > [data-tab-index]')]
      const to = items.indexOf(event.item as HTMLElement)
      consumeSortableDrag(event)
      if (!Number.isInteger(from) || to < 0 || from === to) return
      const prev = localTabs.value
      const next = [...prev]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      const remapped = tabsRemapAfterReorder(prev, next, active.value, visited.value, (tab, i) => keyOf(tab, i))
      localTabs.value = next
      active.value = remapped.active
      visited.value = remapped.visited
      edited = true
      void nextTick(() => {
        placeInk(inkReady.value)
        scheduleMeasure()
      })
    },
  }),
})

function tipOf(tab: (typeof tabs.value)[number]) {
  if (!props.schema.showTip) return ''
  const tip = tab.tip
  if (tip != null && tip !== '') return String(tip)
  return titleOf(tab)
}

function onTipEnter(tab: (typeof tabs.value)[number], event: MouseEvent) {
  if (!props.schema.showTip) return
  const text = tipOf(tab)
  if (!text) return
  tipEl.value = event.currentTarget as HTMLElement
  tipText.value = text
  tipOpen.value = true
}

function onTipLeave() {
  tipOpen.value = false
}

const tipConfig = computed(() => {
  if (!props.schema.showTip) return null
  const cfg: Record<string, unknown> = { content: tipText.value, placement: 'top' }
  if (props.schema.showTipClassName) cfg.tooltipClassName = props.schema.showTipClassName
  return cfg
})

function selectIndex(index: number) {
  const tab = tabs.value[index]
  if (tab) onSelect(tab, index)
}

async function doAction(action: { actionType?: string; args?: Record<string, unknown> }) {
  const type = action?.actionType
  const args = action?.args || {}
  if (type === 'changeActiveKey') {
    const raw = args.activeKey
    const n = Number(raw)
    if (typeof raw === 'number' || (typeof raw === 'string' && raw.trim() !== '' && Number.isFinite(n) && String(n) === String(raw).trim())) {
      const index = (Number.isFinite(n) ? n : 0) - 1
      if (index >= 0 && index < tabs.value.length) selectIndex(index)
      return
    }
    const key = String(raw ?? '')
    const found = tabs.value.findIndex((tab, i) => keyOf(tab, i) === key)
    if (found >= 0) selectIndex(found)
    return
  }
  if (type === 'deleteTab') {
    const hash = String(args.deleteHash ?? '')
    const found = localTabs.value.findIndex((tab, i) => keyOf(tab, i) === hash)
    if (found >= 0) await closeTab(found, new Event('click'))
  }
}

const api = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id != null && props.schema.id !== '' ? String(props.schema.id) : undefined,
  doAction,
}
if (api.name || api.id) scoped?.register(api as never)

function onHashChange() {
  if (appRouteOwner || typeof window === 'undefined') return
  if (!tabs.value.some((tab, i) => tabHasHash(tab, scopeOf(tab)))) return
  const hash = String(window.location.hash || '').replace(/^#/, '')
  if (!hash) return
  const found = tabs.value.findIndex((tab, i) => keyOf(tab, i) === hash)
  if (found < 0) return
  const key = keyOf(tabs.value[found], found)
  if (key === active.value) return
  active.value = key
  seedVisited(key)
  writeValue(tabs.value[found], found, key)
  void nextTick(() => placeInk(true))
}

onMounted(() => {
  const index = tabs.value.findIndex((tab, i) => keyOf(tab, i) === active.value)
  if (index >= 0) writeValue(tabs.value[index], index, active.value)
  if (!appRouteOwner) {
    window.addEventListener('hashchange', onHashChange)
    window.addEventListener('popstate', onHashChange)
  }
  void nextTick(() => {
    placeInk(false)
    scheduleMeasure()
    scrollActiveIntoView()
    if (typeof ResizeObserver !== 'undefined' && linksEl.value) {
      inkObserver = new ResizeObserver(() => {
        placeInk(inkReady.value)
        scheduleMeasure()
      })
      inkObserver.observe(linksEl.value)
    }
  })
})

watch(
  () =>
    [
      mode.value,
      active.value,
      shownTabs.value.length,
      overflowTabs.value.length,
      overflowing.value,
      shownTabs.value.map((item) => `${item.i}:${titleOf(item.tab)}`).join('\0'),
    ] as const,
  () => {
    void nextTick(() => {
      if (mode.value === 'line') placeInk(inkReady.value)
      scheduleMeasure()
    })
  },
  { flush: 'post' },
)

watch(mode, () => {
  void nextTick(() => {
    scrollActiveIntoView()
    placeInk(false)
    scheduleMeasure()
  })
})

onBeforeUnmount(() => {
  if (api.name || api.id) scoped?.unregister(api as never)
  window.removeEventListener('hashchange', onHashChange)
  window.removeEventListener('popstate', onHashChange)
  inkObserver?.disconnect()
  inkObserver = null
  if (measureRaf) cancelAnimationFrame(measureRaf)
  measureRaf = 0
})

const TABS_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  {
    key: 'titleControlClassName',
    weights: {
      default: { important: true, inner: '> button' },
      focused: { important: true, suf: '.is-active', inner: '> button' },
      hover: { important: true, inner: '> button' },
      disabled: { important: true, suf: '.is-disabled', inner: '> button' },
    },
  },
  {
    key: 'toolbarControlClassName',
    weights: { default: { important: true } },
  },
  {
    key: 'contentControlClassName',
    weights: { default: { important: true } },
  },
]
const TABS_PANEL_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  { key: 'panelControlClassName' },
]
const { themeClass: tabThemeClass, wrapperClass: tabsWrapperClass } = useCustomStyle(
  () => props.schema,
  { classNames: TABS_CUSTOM_STYLE_CLASSES },
)

/** 对齐 Amis Tabs：单个 tab 的 themeCss 用 tab.id + tab.themeCss（panelControlClassName）。 */
function tabPanelThemeClass(tab: (typeof tabs.value)[number]) {
  return setThemeClassName({
    name: 'panelControlClassName',
    id: tab.id as string | undefined,
    themeCss: tab.themeCss,
    data: tab.data,
  })
}

const rootClass = computed(() =>
  [
    'vamis-tabs',
    `vamis-tabs--${mode.value}`,
    mode.value === 'sidebar' ? `vamis-tabs--sidebar-${sidePosition.value}` : '',
    useAutoOverflow.value ? 'is-auto-overflow' : '',
    tabsWrapperClass.value,
  ]
    .filter(Boolean)
    .join(' '),
)
</script>

<template>
  <div data-vamis-tabs :class="rootClass" :data-mode="mode">
    <div
      class="vamis-tabs__nav"
      data-vamis-tabs-nav
      :class="{ 'is-toolbar': toolbar.length, 'is-auto-overflow': useAutoOverflow }"
    >
      <div ref="wrapEl" class="vamis-tabs__links-wrap">
      <div
        ref="linksEl"
        class="vamis-tabs__links"
        data-vamis-tabs-links
        :class="linksClass"
        @wheel="onLinksWheel"
        @scroll="onLinksScroll"
      >
        <div
          v-for="item in shownTabs"
          :key="uidOf(item.tab)"
          class="vamis-tabs__link"
          :class="[
            {
              'is-active': active === keyOf(item.tab, item.i),
              'is-disabled': tabDisabled(item.tab, scopeOf(item.tab)),
            },
            tabThemeClass('titleControlClassName'),
            // Amis Tab 把 schema className（含 panelControlClassName）同时挂到链接与 pane。
            tabPanelThemeClass(item.tab),
          ]"
          :data-tab-index="item.i"
          @click="onSelect(item.tab, item.i)"
          @dblclick="startEdit(item.i, $event)"
          @mouseenter="onTipEnter(item.tab, $event)"
          @mouseleave="onTipLeave"
        >
          <button
            type="button"
            :data-active="active === keyOf(item.tab, item.i) ? 'true' : undefined"
            :disabled="tabDisabled(item.tab, scopeOf(item.tab))"
          >
            <input
              v-if="editing === item.i"
              v-model="editingTitle"
              data-vamis-tabs-edit
              class="vamis-tabs__edit"
              @click.stop
              @blur="commitEdit"
              @keydown.enter.prevent="commitEdit"
            >
            <template v-else>
              <IconMark
                v-if="iconOf(item.tab).kind !== 'empty' && tabIconPosition(item.tab) === 'left'"
                :icon="iconOf(item.tab)"
                img-class="vamis-tabs__icon"
              />
              <span class="vamis-tabs__text">
                <SchemaRenderer v-if="item.tab.title && typeof item.tab.title === 'object'" :schema="item.tab.title" :extra-data="extraOf(item.tab)" />
                <template v-else>{{ titleOf(item.tab) || defaultTabTitle(item.i + 1) }}</template>
              </span>
              <IconMark
                v-if="iconOf(item.tab).kind !== 'empty' && tabIconPosition(item.tab) === 'right'"
                :icon="iconOf(item.tab)"
                img-class="vamis-tabs__icon"
              />
              <span
                v-if="tabClosable(schema, item.tab)"
                class="vamis-tabs__close"
                role="button"
                :aria-label="env.translate('Tabs.close')"
                @click.stop="closeTab(item.i, $event)"
              ><VamisClose /></span>
            </template>
          </button>
          <div v-if="mode === 'chrome'" class="chrome-tab-background" aria-hidden="true">
            <svg viewBox="0 0 124 124" class="chrome-tab-background--right">
              <path d="M0,0 C0,68.483309 55.516691,124 124,124 L0,124 L0,-1 C0.00132103964,-0.667821298 0,-0.334064922 0,0 Z" />
            </svg>
            <svg viewBox="0 0 124 124" class="chrome-tab-background--left">
              <path d="M124,0 L124,125 L0,125 L0,125 C68.483309,125 124,69.483309 124,1 L123.992,0 L124,0 Z" />
            </svg>
          </div>
        </div>
        <div
          v-if="!useAutoOverflow && overflowTabs.length"
          ref="moreEl"
          class="vamis-tabs__link vamis-tabs__more-host"
          :class="{ 'is-active': overflowTabs.some((item) => active === keyOf(item.tab, item.i)) }"
        >
          <button type="button" class="vamis-tabs__more" :class="{ 'is-opened': moreOpen }" @click="moreOpen = !moreOpen">
            <span>{{ collapseLabel }}</span>
            <VamisCaret variant="select" :open="moreOpen" />
          </button>
        </div>
      </div>
        <div
          v-if="mode === 'line'"
          ref="inkEl"
          class="vamis-tabs__ink"
          :class="{ 'is-ready': inkReady }"
          aria-hidden="true"
        />
      </div>
      <div
        v-if="useAutoOverflow && overflowing && overflowTabs.length"
        ref="moreEl"
        class="vamis-tabs__link vamis-tabs__more-host vamis-tabs__more-host--auto"
        :class="{ 'is-active': overflowTabs.some((item) => active === keyOf(item.tab, item.i)) }"
      >
        <button type="button" class="vamis-tabs__more" :class="{ 'is-opened': moreOpen }" @click="moreOpen = !moreOpen">
          <span>{{ collapseLabel }}</span>
          <VamisCaret variant="select" :open="moreOpen" />
        </button>
      </div>
      <button v-if="addable" type="button" class="vamis-tabs__add" @click="addTab">
        <VamisIcon name="plus" class="vamis-tabs__add-icon" />
        <span>{{ addBtnText }}</span>
      </button>
      <div
        v-if="toolbar.length"
        class="vamis-tabs__toolbar"
        data-vamis-tabs-toolbar
        :class="[toolbarClass, tabThemeClass('toolbarControlClassName')]"
      >
        <SchemaRenderer v-for="(node, i) in toolbar" :key="i" :schema="node" />
      </div>
    </div>
    <div
      class="vamis-tabs__content"
      data-vamis-tabs-content
      :class="[contentClass, tabThemeClass('contentControlClassName')]"
    >
      <template v-for="(tab, i) in tabs" :key="uidOf(tab)">
        <div
          v-if="showContent(keyOf(tab, i))"
          v-show="active === keyOf(tab, i)"
          class="vamis-tabs__pane"
          :class="[
            paneClass(tab),
            tabPanelThemeClass(tab),
            active === keyOf(tab, i) ? 'is-active' : '',
          ]"
          @touchstart="onPaneTouchStart"
          @touchmove="onPaneTouchMove"
          @touchend="onPaneTouchEnd(i)"
          @touchcancel="onPaneTouchEnd(i)"
        >
          <SchemaRenderer
            v-for="(node, j) in tabBody(tab)"
            :key="j"
            :schema="node"
            :extra-data="extraOf(tab)"
          />
        </div>
        <CustomStyle
          :id="tab.id"
          :theme-css="tab.themeCss"
          :class-names="TABS_PANEL_CUSTOM_STYLE_CLASSES"
          :data="tab.data"
        />
      </template>
    </div>
    <VamisOverlay
      :show="moreOpen && overflowTabs.length > 0"
      :target="moreEl"
      :container="overlayContainer"
      placement="center-bottom-center-top center-top-center-bottom"
      @outside="moreOpen = false"
    >
      <ul class="vamis-dropdown-menu vamis-tabs__more-menu">
        <li
          v-for="item in overflowTabs"
          :key="uidOf(item.tab)"
          class="vamis-dropdown-item"
          :class="[
            {
              'is-active': active === keyOf(item.tab, item.i),
              'is-disabled': tabDisabled(item.tab, scopeOf(item.tab)),
            },
            tabThemeClass('titleControlClassName'),
            tabPanelThemeClass(item.tab),
          ]"
          @click="onSelect(item.tab, item.i)"
        >{{ titleOf(item.tab) || defaultTabTitle(item.i + 1) }}</li>
      </ul>
    </VamisOverlay>
    <VamisTooltipLayer
      v-if="tipConfig"
      :show="tipOpen"
      :target="tipEl"
      :container="overlayContainer"
      :tooltip="tipConfig"
      :data="data"
      @outside="tipOpen = false"
    />
  </div>
</template>
