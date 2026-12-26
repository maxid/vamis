<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  SchemaRenderer,
  compileNavMatchFunc,
  createVamisEvent,
  eventEvalData,
  iconBuiltinSvg,
  isEffectiveApi,
  navDefaultMatch,
  navFilterLinks,
  navMoveLink,
  navNormalizeLinks,
  navOverflowVisibleCount,
  navPayloadLinks,
  navRawLinks,
  navStacked,
  requestApi,
  resolveClassName,
  resolveIcon,
  resolveInlineStyle,
  resolveValue,
  runOnEvent,
  useData,
  useEnv,
  scrollEdges,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type NavLink,
  type NavMatchFunc,
  type ResolvedIcon,
  type SchemaApi,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisIcon, VamisSpinnerMark } from '@maxid-open/vamis-ui'
import VamisOverlay from '../overlay/VamisOverlay.vue'
import NavIcon from './nav/NavGlyph.vue'
import NavItem from './nav/NavItem.vue'
import { provideNavContext, type NavContext, type NavMode } from './nav/context'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import { NAV_RUNTIME_LOCALES } from './Nav.locale'

registerComponentRuntimeLocales(NAV_RUNTIME_LOCALES)

const props = defineProps<{ schema: SchemaObject }>()
const data = useData()
const env = useEnv()
const clearSearchLabel = computed(() => translateComponentRuntime(env, 'Nav.clearSearch', { fallback: '清除搜索' }))
const cancelSearchLabel = computed(() => translateComponentRuntime(env, 'Nav.cancelSearch', { fallback: '取消搜索' }))
const searchActionLabel = computed(() => translateComponentRuntime(env, 'search', { fallback: '搜索' }))
const scrollPrevLabel = computed(() => translateComponentRuntime(env, 'Image.scrollPrev', { fallback: '向左滚动' }))
const scrollNextLabel = computed(() => translateComponentRuntime(env, 'Image.scrollNext', { fallback: '向右滚动' }))
const scoped = useScoped()
const overlay = useOverlay()
const formApi = useFormApi()
const scope = useScope()

const OVERFLOW_POPUP_ID = '__nav-overflow__'

const stacked = computed(() => navStacked(props.schema))
const mode = computed<NavMode>(() => {
  if (props.schema.mode === 'float') return 'float'
  if (props.schema.mode === 'panel') return 'panel'
  if (!stacked.value) return 'horizontal'
  return 'inline'
})
const opened = ref<Record<string, boolean>>({})
const selectedId = ref('')
const remoteLinks = ref<unknown[] | null>(null)
const localLinks = ref<unknown[] | null>(null)
const currentChildren = ref<unknown[] | null>(null)
const currentKey = ref(String(props.schema.showKey ?? ''))
const deferChildren = ref<Record<string, unknown[]>>({})
const deferState = ref<Record<string, { loading: boolean; loaded: boolean }>>({})
const sourceLoading = ref(false)
const collapsedLocal = ref(props.schema.collapsed === true)

watch(
  () => props.schema.collapsed,
  (value) => {
    collapsedLocal.value = value === true
  },
)

const collapsed = computed(() => collapsedLocal.value)

const indentSize = computed(() => {
  const n = Number(props.schema.indentSize)
  return Number.isFinite(n) && n >= 0 ? n : 16
})
const valueField = computed(() =>
  typeof props.schema.valueField === 'string' ? props.schema.valueField : '',
)
const level = computed(() => {
  const n = Number(props.schema.level)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
})
const accordion = computed(
  () =>
    props.schema.accordion === true &&
    stacked.value &&
    props.schema.mode !== 'float' &&
    props.schema.mode !== 'panel' &&
    !collapsed.value,
)
const arrowAfter = computed(
  () =>
    props.schema.expandPosition === 'after' ||
    mode.value !== 'inline' ||
    collapsed.value,
)
const expandIconSchema = computed<SchemaObject | null>(() => {
  const raw = props.schema.expandIcon
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as SchemaObject) : null
})
const expandIconRaw = computed(() =>
  typeof props.schema.expandIcon === 'string' ? props.schema.expandIcon : '',
)
const expandIcon = computed<ResolvedIcon | null>(() => {
  const raw = props.schema.expandIcon
  if (typeof raw !== 'string' || !raw) return null
  return resolveAnyIcon(raw)
})

const itemBadge = computed<SchemaObject | null>(() => {
  const raw = props.schema.itemBadge ?? props.schema.badge
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as SchemaObject) : null
})
const itemActions = computed<SchemaObject[]>(() => {
  const raw = props.schema.itemActions
  const list = Array.isArray(raw) ? raw : raw ? [raw] : []
  return list.filter(
    (node): node is SchemaObject =>
      !!node && typeof node === 'object' && !Array.isArray(node),
  )
})
const popupClassName = computed(() =>
  typeof props.schema.popupClassName === 'string' ? props.schema.popupClassName : '',
)
const draggable = computed(() => props.schema.draggable === true)
const dragOnSameLevel = computed(() => props.schema.dragOnSameLevel === true)

function resolveAnyIcon(raw: unknown): ResolvedIcon | null {
  if (raw == null || raw === '') return null
  if (typeof raw === 'string') {
    const builtin = iconBuiltinSvg(raw)
    if (builtin) return { kind: 'svg', html: builtin }
  }
  const resolved = resolveIcon(raw)
  if (resolved.kind === 'empty' || resolved.kind === 'missing') return null
  return resolved
}

function linkIcon(link: NavLink): ResolvedIcon | null {
  if (!link.icon) return null
  return resolveAnyIcon(link.icon)
}

function isOpen(link: NavLink) {
  return opened.value[link.id] ?? link.unfolded
}

function isDeferPending(link: NavLink) {
  return link.defer && !deferState.value[link.id]?.loaded
}

function isLinkLoading(link: NavLink) {
  return deferState.value[link.id]?.loading === true
}

function isOverflowExpanded(parentId: string) {
  return overflowExpanded.value[parentId] === true
}

const baseRawLinks = computed(
  () =>
    currentChildren.value ??
    localLinks.value ??
    remoteLinks.value ??
    navRawLinks(props.schema, data.value),
)

watch(
  () => navRawLinks(props.schema, data.value),
  (next, prev) => {
    if (next !== prev) localLinks.value = null
  },
  { flush: 'sync' },
)

const rawLinks = computed(() => {
  const base = baseRawLinks.value
  if (currentChildren.value) return base
  if (!currentKey.value) return base
  const item = findRawLink(base, currentKey.value, valueField.value)
  return item && Array.isArray(item.children) && item.children.length
    ? item.children
    : base
})

const overflowCfg = computed<Record<string, unknown> | null>(() => {
  const raw = props.schema.overflow
  return raw && typeof raw === 'object' && !Array.isArray(raw) && (raw as Record<string, unknown>).enable === true
    ? (raw as Record<string, unknown>)
    : null
})
const overflowMode = computed(() => (overflowCfg.value?.mode === 'swipe' ? 'swipe' : 'popup'))
const swipeEnabled = computed(
  () => !stacked.value && !!overflowCfg.value && overflowMode.value === 'swipe',
)
const popupOverflowEnabled = computed(
  () => !stacked.value && !!overflowCfg.value && overflowMode.value === 'popup',
)
const rootTag = computed(() =>
  typeof overflowCfg.value?.wrapperComponent === 'string' && overflowCfg.value.wrapperComponent
    ? overflowCfg.value.wrapperComponent
    : 'ul',
)
const menuStyle = computed(() => resolveInlineStyle(overflowCfg.value?.style, data.value))

const overflowExpanded = ref<Record<string, boolean>>({})

const searchable = computed(() => props.schema.searchable === true)
const searchConfig = computed<Record<string, unknown>>(() => {
  const raw = props.schema.searchConfig
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {}
})
const searchMini = computed(() => searchConfig.value.mini === true)
const searchEnhanced = computed(() => searchConfig.value.enhance === true)
const searchClearable = computed(() => searchConfig.value.clearable !== false)
const searchImmediate = computed(() => searchConfig.value.searchImediately !== false)
const searchPlaceholder = computed(() => {
  const raw = searchConfig.value.placeholder
  return typeof raw === 'string' && raw ? raw : translateComponentRuntime(env, 'placeholder.enter', { fallback: '请输入' })
})
const searchClassName = computed(() =>
  resolveClassName(searchConfig.value.className, data.value),
)
const searchInput = ref('')
const searchKeyword = ref('')
const searchActive = ref(!searchMini.value)
const searchFocused = ref(false)
let searchTimer: ReturnType<typeof setTimeout> | null = null

const searchMatch = computed<NavMatchFunc>(() => {
  const custom = compileNavMatchFunc(searchConfig.value.matchFunc, env.trusted === true)
  return custom ?? navDefaultMatch
})
const filteredLinks = computed<unknown[]>(() => {
  if (!searchKeyword.value) return []
  return navFilterLinks(rawLinks.value, searchKeyword.value, searchMatch.value)
})
const displayRawLinks = computed(() =>
  filteredLinks.value.length > 0 ? filteredLinks.value : rawLinks.value,
)

const normalizedLinks = computed(() =>
  navNormalizeLinks(displayRawLinks.value, props.schema, data.value, {
    selectedId: selectedId.value,
    deferChildren: deferChildren.value,
  }),
)

function findRawLink(items: unknown[], key: string, field: string): Record<string, unknown> | null {
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const rec = item as Record<string, unknown>
    const matched = field
      ? String(rec[field] ?? '') === key
      : String(rec.label ?? rec.title ?? '') === key || String(rec.key ?? '') === key
    if (matched) return rec
    const found = findRawLink(Array.isArray(rec.children) ? rec.children : [], key, field)
    if (found) return found
  }
  return null
}

function flattenLinks(items: NavLink[], out: NavLink[] = []): NavLink[] {
  for (const link of items) {
    out.push(link)
    flattenLinks(link.children, out)
  }
  return out
}

function eventItem(link: NavLink): Record<string, unknown> {
  return {
    ...link.schema,
    key: link.schema.key ?? link.key,
    value: link.schema.value ?? link.value,
    label: link.label,
    to: link.to,
    target: link.schema.target ?? link.target,
    active: link.active,
    unfolded: isOpen(link),
    disabled: link.disabled,
    disabledTip: link.schema.disabledTip ?? link.disabledTip,
    mode: link.schema.mode ?? link.mode,
    children: link.children.map(eventItem),
  }
}

function linkData(link: NavLink): Record<string, unknown> {
  return {
    ...data.value,
    ...link.schema,
    key: link.schema.key ?? link.key,
    value: link.schema.value ?? link.value,
    label: link.label,
    to: link.to,
    active: link.active,
    unfolded: isOpen(link),
    disabled: link.disabled,
    disabledTip: link.schema.disabledTip ?? link.disabledTip,
    children: link.children.map(eventItem),
  }
}

async function emitEvent(name: string, fields: Record<string, unknown>, native?: Event) {
  const payload: Record<string, unknown> = { ...data.value, ...fields }
  const event = createVamisEvent(name, payload, native)
  await runOnEvent(props.schema, name, {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  return event
}

let lastActiveKey = ''
watch(
  () => flattenLinks(normalizedLinks.value).filter((link) => link.active).map((link) => link.id),
  (ids) => {
    const signature = ids.join('|')
    if (signature === lastActiveKey) return
    lastActiveKey = signature
    const active = flattenLinks(normalizedLinks.value).filter((link) => link.active)
    void emitEvent('change', { value: active.map(eventItem) })
  },
  { immediate: true, flush: 'post' },
)

watch(collapsedLocal, (value) => {
  void emitEvent('collapsed', { collapsed: value })
})

function navContains(link: NavLink, id: string): boolean {
  return link.children.some((child) => child.id === id || navContains(child, id))
}

async function toggleLink(link: NavLink, native?: Event) {
  const open = !isOpen(link)
  const event = await emitEvent('toggled', { item: eventItem(link), open }, native)
  if (event.prevented) return
  if (isDeferPending(link)) {
    await loadDefer(link)
    return
  }
  if (accordion.value && open) {
    const next: Record<string, boolean> = { ...opened.value }
    for (const candidate of flattenLinks(normalizedLinks.value)) {
      if (!candidate.children.length) continue
      next[candidate.id] = candidate.id === link.id || navContains(candidate, link.id)
    }
    next[link.id] = open
    opened.value = next
    return
  }
  opened.value = { ...opened.value, [link.id]: open }
}

function deferApiOf(link: NavLink): SchemaApi | undefined {
  const raw = link.schema.deferApi ?? props.schema.deferApi ?? props.schema.source
  if (isPureVariable(raw)) return undefined
  if (!raw) return undefined
  return raw as SchemaApi
}

async function loadDefer(link: NavLink) {
  if (deferState.value[link.id]?.loading) return
  deferState.value = { ...deferState.value, [link.id]: { loading: true, loaded: false } }
  const result = await requestApi(deferApiOf(link), {
    env,
    data: { ...data.value, ...link.schema },
    reason: 'action',
  }).catch(() => null)
  if (!result) {
    deferState.value = { ...deferState.value, [link.id]: { loading: false, loaded: false } }
    return
  }
  const payload = result.data
  const children = navPayloadLinks(payload)
  const loadedEvent = await emitEvent('loaded', { data: payload, item: eventItem(link) })
  deferState.value = { ...deferState.value, [link.id]: { loading: false, loaded: true } }
  if (loadedEvent.prevented) return
  if (result.skipped || !result.ok) return
  deferChildren.value = { ...deferChildren.value, [link.id]: children }
  opened.value = { ...opened.value, [link.id]: true }
}

function isPureVariable(value: unknown) {
  return typeof value === 'string' && /^\s*\$\{[^}]+\}\s*$/.test(value)
}

async function loadSource(extra?: Record<string, unknown>) {
  const source = props.schema.source
  if (props.schema.links != null || props.schema.body != null) return
  if (isPureVariable(source)) return
  if (!isEffectiveApi(source, data.value) || sourceLoading.value) return
  sourceLoading.value = true
  try {
    const result = await requestApi(source, {
      env,
      data: { ...data.value, ...extra },
      reason: 'init',
    }).catch(() => null)
    if (!result || result.skipped || !result.ok) return
    const payload = result.data
    const next = navPayloadLinks(payload)
    remoteLinks.value = next
    localLinks.value = null
    await emitEvent('loaded', {
      data: payload && typeof payload === 'object' ? (payload as Record<string, unknown>).value : undefined,
      items: next,
    })
  } finally {
    sourceLoading.value = false
  }
}

async function onItemClick(link: NavLink, event: MouseEvent | KeyboardEvent): Promise<boolean> {
  if (link.disabled) return false
  const clickEvent = await emitEvent('click', { item: eventItem(link) }, event)
  if (clickEvent.prevented) return false
  if (level.value && link.depth >= level.value) {
    selectedId.value = link.id
    return true
  }
  if (link.children.length || isDeferPending(link)) {
    await toggleLink(link, event)
    return true
  }
  selectedId.value = link.id
  closeAllPopups()
  if (!link.to) return true
  env.jumpTo(link.to, link.target === '_blank' ? { blank: true } : undefined)
  return true
}

async function onPanelItemClick(link: NavLink, event: MouseEvent | KeyboardEvent): Promise<boolean> {
  if (link.disabled) return false
  const clickEvent = await emitEvent('click', { item: eventItem(link) }, event)
  if (clickEvent.prevented) return false
  selectedId.value = link.id
  if (level.value && link.depth >= level.value) return true
  if (!link.to) return true
  env.jumpTo(link.to, link.target === '_blank' ? { blank: true } : undefined)
  return true
}

async function onExpandOverflow(parent: NavLink, child: NavLink, event: MouseEvent) {
  const clickEvent = await emitEvent('click', { item: eventItem(child) }, event)
  if (clickEvent.prevented) return
  overflowExpanded.value = { ...overflowExpanded.value, [parent.id]: true }
}

/* ---------- popup manager ---------- */
const openMap = ref<Record<string, boolean>>({})
const chainByKey: Record<string, string[]> = {}
const closeTimers = new Map<string, ReturnType<typeof setTimeout>>()

function popupOpen(id: string) {
  return openMap.value[id] === true
}

function cancelClose(id: string) {
  const timer = closeTimers.get(id)
  if (timer) {
    clearTimeout(timer)
    closeTimers.delete(id)
  }
}

function openPopup(id: string, chain: string[]) {
  const next = { ...openMap.value }
  for (let i = 0; i < chain.length; i++) {
    const key = chain[i]
    cancelClose(key)
    next[key] = true
    chainByKey[key] = chain.slice(0, i)
  }
  cancelClose(id)
  next[id] = true
  chainByKey[id] = [...chain]
  openMap.value = next
}

function closePopup(id: string) {
  cancelClose(id)
  const next = { ...openMap.value }
  for (const key of Object.keys(next)) {
    if (key === id || (chainByKey[key] || []).includes(id)) {
      cancelClose(key)
      delete next[key]
      delete chainByKey[key]
    }
  }
  openMap.value = next
}

function closeAllPopups() {
  for (const timer of closeTimers.values()) clearTimeout(timer)
  closeTimers.clear()
  for (const key of Object.keys(chainByKey)) delete chainByKey[key]
  openMap.value = {}
}

function scheduleClosePopup(id: string, chain: string[]) {
  cancelClose(id)
  chainByKey[id] = [...chain]
  const timer = setTimeout(() => {
    closeTimers.delete(id)
    if (!openMap.value[id]) return
    const hasDescendant = Object.keys(openMap.value).some(
      (key) => key !== id && openMap.value[key] && (chainByKey[key] || []).includes(id),
    )
    if (hasDescendant) return
    const next = { ...openMap.value }
    delete next[id]
    openMap.value = next
    const ownChain = chainByKey[id] || chain
    delete chainByKey[id]
    const parent = ownChain[ownChain.length - 1]
    if (parent && openMap.value[parent]) {
      scheduleClosePopup(parent, ownChain.slice(0, -1))
    }
  }, 140)
  closeTimers.set(id, timer)
}

/* ---------- horizontal overflow (popup mode) ---------- */
const rootNavEl = ref<HTMLElement | null>(null)
const rootListEl = ref<HTMLElement | null>(null)
const overflowBtnEl = ref<HTMLElement | null>(null)
const overflowCount = ref<number | null>(null)
let measureTimer: ReturnType<typeof setTimeout> | null = null
let lastMeasuredWidth = -1
let overflowResizeObserver: ResizeObserver | null = null
let hoverOverflowTimer: ReturnType<typeof setTimeout> | null = null

const visibleTopLinks = computed(() => {
  if (!popupOverflowEnabled.value || overflowCount.value == null) return normalizedLinks.value
  return normalizedLinks.value.slice(0, Math.max(0, overflowCount.value))
})
const hiddenTopLinks = computed(() => {
  if (!popupOverflowEnabled.value || overflowCount.value == null) return []
  return normalizedLinks.value.slice(Math.max(0, overflowCount.value))
})
const showOverflowIndicator = computed(
  () =>
    popupOverflowEnabled.value &&
    overflowCount.value != null &&
    overflowCount.value < normalizedLinks.value.length,
)
const overflowIndicator = computed(() =>
  resolveAnyIcon(overflowCfg.value?.overflowIndicator ?? 'fa fa-ellipsis-h'),
)
const overflowIndicatorRaw = computed(() => {
  const raw = overflowCfg.value?.overflowIndicator
  return typeof raw === 'string' ? raw : ''
})
const overflowLabelRaw = computed(() => overflowCfg.value?.overflowLabel)
const overflowLabelNodes = computed<SchemaObject[]>(() => {
  const raw = overflowLabelRaw.value
  if (!raw || typeof raw === 'string') return []
  const list = Array.isArray(raw) ? raw : [raw]
  return list.filter(
    (node): node is SchemaObject =>
      !!node && typeof node === 'object' && !Array.isArray(node),
  )
})
const overflowLabelText = computed(() =>
  typeof overflowLabelRaw.value === 'string' ? overflowLabelRaw.value : '',
)
const overflowIndicatorClassName = computed(() =>
  resolveClassName(overflowCfg.value?.overflowClassName, data.value),
)
const overflowPopoverClassName = computed(() =>
  resolveClassName(overflowCfg.value?.overflowPopoverClassName, data.value),
)
const overflowSuffixNodes = computed<SchemaObject[]>(() => {
  const raw = overflowCfg.value?.overflowSuffix
  if (!raw) return []
  const list = Array.isArray(raw) ? raw : [raw]
  return list.filter(
    (node): node is SchemaObject =>
      !!node && typeof node === 'object' && !Array.isArray(node),
  )
})

const layoutSignature = computed(() => {
  const links = normalizedLinks.value
  const summary: string[] = []
  const walk = (items: NavLink[], depth: number) => {
    for (const link of items) {
      summary.push(
        `${depth}:${link.id}:${link.label}:${link.icon}:${link.depth}:${link.children.length}:${link.active ? 1 : 0}`,
      )
      if (link.children.length) walk(link.children, depth + 1)
    }
  }
  walk(links, 0)
  return `${summary.join('|')}#${overflowCfg.value?.maxVisibleCount ?? ''}#${overflowLabelText.value}#${overflowCfg.value?.overflowIndicator ?? ''}#${overflowCfg.value?.mode ?? ''}#${searchKeyword.value}`
})

function estimateIndicatorWidth(list: HTMLElement): number {
  const cfg = overflowCfg.value || {}
  const label = typeof cfg.overflowLabel === 'string' ? cfg.overflowLabel : ''
  const iconRaw = cfg.overflowIndicator ?? 'fa fa-ellipsis-h'
  const hasIcon = iconRaw !== '' && iconRaw != null
  let textWidth = 0
  if (label) {
    const probe = document.createElement('span')
    const cs = getComputedStyle(list)
    probe.style.position = 'absolute'
    probe.style.visibility = 'hidden'
    probe.style.whiteSpace = 'nowrap'
    probe.style.fontSize = cs.fontSize
    probe.style.fontFamily = cs.fontFamily
    probe.style.fontWeight = cs.fontWeight
    probe.textContent = label
    document.body.appendChild(probe)
    textWidth = probe.getBoundingClientRect().width
    probe.remove()
  }
  const padding = 32
  const iconWidth = hasIcon ? 14 + (label ? 8 : 0) : 0
  const schemaLabelWidth = label || typeof cfg.overflowLabel !== 'string' && cfg.overflowLabel ? 40 : 0
  return padding + iconWidth + textWidth + schemaLabelWidth
}

function clearMeasureTimer() {
  if (measureTimer) {
    clearTimeout(measureTimer)
    measureTimer = null
  }
}

async function measureOverflow(force = false) {
  if (!popupOverflowEnabled.value) {
    overflowCount.value = null
    return
  }
  const list = rootListEl.value
  if (!list) return
  const width = list.clientWidth
  if (!force && width === lastMeasuredWidth && overflowCount.value != null) return
  if (overflowCount.value !== null) {
    overflowCount.value = null
    await nextTick()
  }
  const items = [...list.children].filter(
    (el): el is HTMLElement =>
      el instanceof HTMLElement &&
      el.tagName === 'LI' &&
      !el.classList.contains('vamis-nav__suffix'),
  )
  if (!items.length) {
    overflowCount.value = null
    lastMeasuredWidth = width
    return
  }
  const widths = items.map((el) => el.getBoundingClientRect().width)
  const cs = getComputedStyle(list)
  const available =
    list.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
  const indicatorWidth = estimateIndicatorWidth(list)
  const maxRaw = Number(overflowCfg.value?.maxVisibleCount)
  const maxCount = Number.isFinite(maxRaw) && maxRaw > 0 ? Math.floor(maxRaw) : undefined
  const count = navOverflowVisibleCount(widths, available, indicatorWidth, maxCount)
  lastMeasuredWidth = width
  overflowCount.value = count >= widths.length ? null : count
}

function scheduleOverflowMeasure(force = false) {
  clearMeasureTimer()
  measureTimer = setTimeout(() => {
    measureTimer = null
    void measureOverflow(force)
  }, 0)
}

function openOverflowPopup() {
  openPopup(OVERFLOW_POPUP_ID, [])
}

function toggleOverflowPopup() {
  if (popupOpen(OVERFLOW_POPUP_ID)) closePopup(OVERFLOW_POPUP_ID)
  else openOverflowPopup()
}

function hoverOverflow() {
  if (hoverOverflowTimer) clearTimeout(hoverOverflowTimer)
  hoverOverflowTimer = setTimeout(() => {
    hoverOverflowTimer = null
    openOverflowPopup()
  }, 70)
}

function leaveOverflow() {
  if (hoverOverflowTimer) {
    clearTimeout(hoverOverflowTimer)
    hoverOverflowTimer = null
  }
  scheduleClosePopup(OVERFLOW_POPUP_ID, [])
}

/* ---------- horizontal overflow (swipe mode) ---------- */
const swipeWrapperEl = ref<HTMLElement | null>(null)
const swipeMainEl = ref<HTMLElement | null>(null)
const swipeOverflow = ref(false)
const swipeAtStart = ref(true)
const swipeAtEnd = ref(false)
let swipeResizeObserver: ResizeObserver | null = null

function updateSwipeArrows() {
  const main = swipeMainEl.value
  if (!main) return
  if (getComputedStyle(main).direction === 'rtl') {
    const edges = scrollEdges(main, 'rtl')
    swipeAtStart.value = edges.fromStart <= 1
    swipeAtEnd.value = edges.fromEnd <= 1
    return
  }
  swipeAtStart.value = main.scrollLeft <= 1
  swipeAtEnd.value = main.scrollLeft + main.clientWidth >= main.scrollWidth - 1
}

function updateSwipeMetrics() {
  if (!swipeEnabled.value) return
  const main = swipeMainEl.value
  if (!main) return
  const need = main.scrollWidth > main.clientWidth + 1
  if (need !== swipeOverflow.value) swipeOverflow.value = need
  updateSwipeArrows()
}

function scrollSwipe(direction: number) {
  const main = swipeMainEl.value
  if (!main) return
  if (getComputedStyle(main).direction === 'rtl') {
    main.scrollBy({ left: main.clientWidth * direction * -1, behavior: 'smooth' })
    setTimeout(updateSwipeArrows, 320)
    return
  }
  const target = Math.max(
    0,
    Math.min(main.scrollWidth - main.clientWidth, main.scrollLeft + main.clientWidth * direction),
  )
  main.scrollTo({ left: target, behavior: 'smooth' })
  setTimeout(updateSwipeArrows, 320)
}

function onSwipeWheel(event: WheelEvent) {
  if (!swipeEnabled.value || !swipeOverflow.value) return
  const main = swipeMainEl.value
  if (!main) return
  if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
    const rtl = getComputedStyle(main).direction === 'rtl'
    main.scrollLeft += event.deltaY * (rtl ? -1 : 1)
    event.preventDefault()
    updateSwipeArrows()
  }
}

/* ---------- search ---------- */
function clearSearchTimer() {
  if (searchTimer) {
    clearTimeout(searchTimer)
    searchTimer = null
  }
}

function scheduleSearch(value: string) {
  clearSearchTimer()
  searchTimer = setTimeout(() => {
    searchTimer = null
    searchKeyword.value = value
  }, 250)
}

function onSearchInputValue(event: Event) {
  const value = (event.target as HTMLInputElement).value
  searchInput.value = value
  if (searchImmediate.value) scheduleSearch(value)
}

function commitSearch() {
  clearSearchTimer()
  searchKeyword.value = searchInput.value
}

function clearSearch() {
  searchInput.value = ''
  if (searchImmediate.value) scheduleSearch('')
  else commitSearch()
}

function activateSearch() {
  searchActive.value = true
  void nextTick(() => {
    const input = rootNavEl.value?.querySelector<HTMLInputElement>('.vamis-searchbox__input')
    input?.focus()
  })
}

function cancelSearch() {
  searchActive.value = false
  searchInput.value = ''
  commitSearch()
}

watch(searchMini, (mini) => {
  if (!mini) searchActive.value = true
})

/* ---------- drag ---------- */
const draggingLinkId = ref('')
let draggingPath: number[] = []
let draggingParentId = ''
let dragStartPoint = { x: 0, y: 0 }
const dropIndicator = ref<Record<string, string> | null>(null)
let dropInfo: {
  targetId: string
  targetPath: number[]
  targetParentId: string
  position: 'top' | 'bottom' | 'self'
} | null = null
let dragDocListeners = false

function findLinkById(id: string): NavLink | null {
  const stack = [...normalizedLinks.value]
  while (stack.length) {
    const link = stack.pop() as NavLink
    if (link.id === id) return link
    for (const child of link.children) stack.push(child)
  }
  return null
}

function clearDrop() {
  dropInfo = null
  dropIndicator.value = null
}

function onDocDragOver(event: DragEvent) {
  if (!draggingLinkId.value) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  const root = rootNavEl.value
  if (!root) return
  const targetEl = (event.target as Element | null)?.closest?.('li[data-nav-id]') as HTMLElement | null
  if (!targetEl || !root.contains(targetEl) || targetEl.closest('.vamis-nav__popup')) {
    clearDrop()
    return
  }
  const targetId = targetEl.dataset.navId || ''
  const targetLink = findLinkById(targetId)
  if (!targetLink || targetId === draggingLinkId.value) {
    clearDrop()
    return
  }
  if (dragOnSameLevel.value && targetLink.parentId !== draggingParentId) {
    clearDrop()
    return
  }
  const rect = targetEl.getBoundingClientRect()
  const indent = indentSize.value
  const left = targetLink.depth * indent
  const deltaX = left + rect.width * 0.2
  let position: 'top' | 'bottom' | 'self' =
    event.clientY >= rect.top + rect.height / 2 ? 'bottom' : 'top'
  if (
    !dragOnSameLevel.value &&
    position === 'bottom' &&
    event.clientX >= dragStartPoint.x + deltaX
  ) {
    position = 'self'
  }
  const rootRect = root.getBoundingClientRect()
  const listRect = rootListEl.value?.getBoundingClientRect() || rootRect
  const lineLeft = listRect.left - rootRect.left + targetLink.depth * indent
  const lineWidth = Math.max(0, listRect.width - targetLink.depth * indent)
  const style: Record<string, string> = {}
  if (position === 'self') {
    style.top = `${rect.top - rootRect.top}px`
    style.left = `${lineLeft}px`
    style.width = `${lineWidth}px`
    style.height = `${rect.height}px`
    style.opacity = '0.2'
  } else {
    style.top = `${(position === 'bottom' ? rect.bottom : rect.top) - rootRect.top}px`
    style.left = `${lineLeft}px`
    style.width = `${lineWidth}px`
  }
  dropInfo = {
    targetId,
    targetPath: [...targetLink.path],
    targetParentId: targetLink.parentId,
    position,
  }
  dropIndicator.value = style
}

function cleanupDrag() {
  if (dragDocListeners) {
    dragDocListeners = false
    document.removeEventListener('dragover', onDocDragOver, true)
    document.removeEventListener('drop', onDocDrop, true)
    window.removeEventListener('dragend', onWindowDragEnd, true)
  }
  draggingLinkId.value = ''
  draggingPath = []
  draggingParentId = ''
  clearDrop()
}

function onDocDrop(event: DragEvent) {
  if (!draggingLinkId.value) return
  event.preventDefault()
  event.stopPropagation()
  void finishDrag()
}

function onWindowDragEnd() {
  if (!draggingLinkId.value) return
  void finishDrag()
}

function onDragStart(link: NavLink, event: DragEvent, rowEl: HTMLElement | null) {
  if (!draggable.value || mode.value !== 'inline' || !stacked.value || collapsed.value) return
  if (currentKey.value && !currentChildren.value) return
  event.stopPropagation()
  const transfer = event.dataTransfer
  if (transfer) {
    transfer.effectAllowed = 'copyMove'
    try {
      transfer.setData('text/plain', link.id)
    } catch {
      /* ignore */
    }
    if (rowEl) transfer.setDragImage(rowEl, 0, 0)
  }
  draggingLinkId.value = link.id
  draggingPath = [...link.path]
  draggingParentId = link.parentId
  dragStartPoint = { x: event.clientX, y: event.clientY }
  dropInfo = null
  dropIndicator.value = null
  if (!dragDocListeners) {
    dragDocListeners = true
    document.addEventListener('dragover', onDocDragOver, true)
    document.addEventListener('drop', onDocDrop, true)
    window.addEventListener('dragend', onWindowDragEnd, true)
  }
}

function onDragEnd() {
  if (draggingLinkId.value) void finishDrag()
}

async function finishDrag() {
  const info = dropInfo
  const sourceId = draggingLinkId.value
  const fromPath = [...draggingPath]
  cleanupDrag()
  if (!info || !sourceId || info.targetId === sourceId) return
  if (searchKeyword.value && filteredLinks.value.length) return
  const moved = navMoveLink(rawLinks.value, fromPath, info.targetPath, info.position)
  if (currentChildren.value) currentChildren.value = moved
  else localLinks.value = moved
  await saveOrder(moved)
}

async function saveOrder(links: unknown[]) {
  const api = props.schema.saveOrderApi
  if (api && isEffectiveApi(api, data.value)) {
    await requestApi(
      api as SchemaApi,
      { env, data: { ...data.value, data: links }, reason: 'action' },
      { defaultMethod: 'post' },
    ).catch(() => null)
    await reload()
  } else {
    env.alert(translateComponentRuntime(env, 'Nav.saveOrderApiRequired', { fallback: 'NAV saveOrderApi is required!' }))
  }
}

/* ---------- actions & lifecycle ---------- */
async function doAction(action: unknown, ctxData?: Record<string, unknown>) {
  const rec = action && typeof action === 'object' && !Array.isArray(action) ? (action as Record<string, unknown>) : {}
  const type = String(rec.actionType || '')
  const args = rec.args && typeof rec.args === 'object' ? (rec.args as Record<string, unknown>) : {}
  if (type === 'updateItems') {
    const rawArg = args.value ?? rec.value
    const base = ctxData || data.value
    const value = typeof rawArg === 'string' ? resolveValue(rawArg, base) : rawArg
    if (Array.isArray(value)) {
      const item = value.find(
        (entry) =>
          entry &&
          typeof entry === 'object' &&
          Array.isArray((entry as Record<string, unknown>).children) &&
          ((entry as Record<string, unknown>).children as unknown[]).length,
      ) as Record<string, unknown> | undefined
      currentChildren.value = item ? [...(item.children as unknown[])] : null
      return
    }
    const key = value == null ? '' : String(value)
    if (!key) return
    const item = findRawLink(baseRawLinks.value, key, valueField.value)
    currentChildren.value =
      item && Array.isArray(item.children) && item.children.length ? [...item.children] : null
    currentKey.value = key
    return
  }
  if (type === 'reset') {
    currentChildren.value = null
    currentKey.value = ''
    return
  }
  if (type === 'collapse') {
    const raw = args.value !== undefined ? args.value : rec.value
    if (raw === undefined) collapsedLocal.value = !collapsedLocal.value
    else collapsedLocal.value = raw === true || raw === 'true' || raw === 1 || raw === '1'
  }
}

async function reload(extra?: Record<string, unknown>) {
  await loadSource(extra)
}

const api = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id != null && props.schema.id !== '' ? String(props.schema.id) : undefined,
  doAction,
  reload,
}
if (api.name || api.id) scoped?.register(api as never)

const navContext: NavContext = {
  stacked,
  collapsed,
  mode,
  indentSize,
  arrowAfter,
  expandIconSchema,
  expandIcon,
  expandIconRaw,
  itemBadge,
  itemActions,
  draggable,
  popupClassName,
  isOpen,
  isDeferPending,
  isLinkLoading,
  isOverflowExpanded,
  onItemClick,
  onPanelItemClick,
  onExpandOverflow,
  linkIcon,
  linkData,
  popupOpen,
  openPopup,
  closePopup,
  scheduleClosePopup,
  closeAllPopups,
  onDragStart: onDragStart as NavContext['onDragStart'],
  onDragEnd,
  dragLinkId: () => draggingLinkId.value,
}
provideNavContext(navContext)

watch(
  layoutSignature,
  () => {
    void nextTick(() => {
      if (popupOverflowEnabled.value) scheduleOverflowMeasure(true)
      if (swipeEnabled.value) updateSwipeMetrics()
    })
  },
  { flush: 'post' },
)

watch(searchMini, () => {
  if (searchable.value) void nextTick(() => scheduleOverflowMeasure(true))
})

onMounted(() => {
  void loadSource()
  void nextTick(() => {
    if (popupOverflowEnabled.value) scheduleOverflowMeasure(true)
    if (swipeEnabled.value) updateSwipeMetrics()
  })
  if (typeof ResizeObserver !== 'undefined') {
    if (rootNavEl.value) {
      overflowResizeObserver = new ResizeObserver(() => {
        if (!popupOverflowEnabled.value) return
        const width = rootNavEl.value?.clientWidth ?? -1
        if (width === lastMeasuredWidth) return
        scheduleOverflowMeasure(true)
      })
      overflowResizeObserver.observe(rootNavEl.value)
    }
    if (swipeEnabled.value && swipeWrapperEl.value) {
      swipeResizeObserver = new ResizeObserver(() => updateSwipeMetrics())
      swipeResizeObserver.observe(swipeWrapperEl.value)
    }
  }
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    void document.fonts.ready.then(() => {
      if (popupOverflowEnabled.value) scheduleOverflowMeasure(true)
    })
  }
})

onBeforeUnmount(() => {
  if (api.name || api.id) scoped?.unregister(api as never)
  clearSearchTimer()
  clearMeasureTimer()
  if (hoverOverflowTimer) clearTimeout(hoverOverflowTimer)
  for (const timer of closeTimers.values()) clearTimeout(timer)
  closeTimers.clear()
  overflowResizeObserver?.disconnect()
  swipeResizeObserver?.disconnect()
  if (dragDocListeners) {
    document.removeEventListener('dragover', onDocDragOver, true)
    document.removeEventListener('drop', onDocDrop, true)
    window.removeEventListener('dragend', onWindowDragEnd, true)
    dragDocListeners = false
  }
})
</script>

<template>
  <nav
    ref="rootNavEl"
    data-vamis-nav
    class="vamis-nav"
    :class="[
      stacked ? 'vamis-nav--stacked' : 'vamis-nav--horizontal',
      {
        'vamis-nav--searchable': searchable,
        'vamis-nav--collapsed': collapsed && stacked,
        'vamis-nav--float': mode === 'float',
        'vamis-nav--panel': mode === 'panel',
      },
    ]"
  >
    <div v-if="sourceLoading" class="vamis-nav__status" aria-busy="true">
      <span class="vamis-nav__spinner"><VamisSpinnerMark /></span>
    </div>

    <div
      v-if="searchable"
      class="vamis-searchbox vamis-nav__search"
      :class="[
        searchClassName,
        {
          'is-active': !searchMini || searchActive,
          'is-focused': searchFocused,
          'vamis-searchbox--enhance': searchEnhanced,
        },
      ]"
    >
      <input
        v-if="!searchMini || searchActive"
        class="vamis-searchbox__input"
        type="text"
        autocomplete="off"
        :placeholder="searchPlaceholder"
        :value="searchInput"
        @input="onSearchInputValue"
        @keydown.enter.prevent="commitSearch"
        @focus="searchFocused = true"
        @blur="searchFocused = false"
      />
      <div
        v-if="searchClearable && searchInput && (!searchMini || searchActive)"
        class="vamis-searchbox__clear"
        role="button"
        :aria-label="clearSearchLabel"
        @click="clearSearch"
      >
        <VamisIcon name="close" />
      </div>
      <div
        v-if="!searchMini"
        class="vamis-searchbox__btn"
        role="button"
        :aria-label="searchActionLabel"
        @click="commitSearch"
      >
        <VamisIcon name="search" />
      </div>
      <div
        v-else-if="searchActive"
        class="vamis-searchbox__btn"
        role="button"
        :aria-label="cancelSearchLabel"
        @click="cancelSearch"
      >
        <VamisIcon name="close" />
      </div>
      <div
        v-else
        class="vamis-searchbox__btn"
        role="button"
        :aria-label="searchActionLabel"
        @click="activateSearch"
      >
        <VamisIcon name="search" />
      </div>
    </div>

    <div
      ref="swipeWrapperEl"
      class="vamis-nav__menu-wrap"
      :class="{ 'vamis-nav__scroll': swipeEnabled }"
    >
      <div
        v-if="swipeEnabled && swipeOverflow"
        class="vamis-nav__scroll-arrow vamis-nav__scroll-arrow--left"
        :class="{ 'is-disabled': swipeAtStart }"
        role="button"
        :aria-label="scrollPrevLabel"
        @click="scrollSwipe(-1)"
      >
        <VamisIcon name="right-arrow-bold" />
      </div>
      <div
        ref="swipeMainEl"
        class="vamis-nav__menu-main"
        :class="{ 'is-overflow': swipeEnabled && swipeOverflow }"
        @wheel="onSwipeWheel"
        @scroll="updateSwipeArrows"
      >
        <component
          :is="rootTag"
          ref="rootListEl"
          class="vamis-nav__menu"
          :class="[
            stacked ? 'vamis-nav__menu--stacked' : 'vamis-nav__menu--horizontal',
            {
              'vamis-nav__menu--collapsed': collapsed && stacked,
              'vamis-nav__menu--popup-overflow': popupOverflowEnabled,
            },
          ]"
          :style="menuStyle"
          role="menu"
        >
          <NavItem
            v-for="link in visibleTopLinks"
            :key="link.id"
            :link="link"
          />
          <li v-if="showOverflowIndicator" class="vamis-nav__item vamis-nav__item--overflow-btn">
            <button
              ref="overflowBtnEl"
              type="button"
              class="vamis-nav__link vamis-nav__overflow-btn"
              @click.stop="toggleOverflowPopup"
              @mouseenter="hoverOverflow"
              @mouseleave="leaveOverflow"
            >
              <span class="vamis-nav__overflow-content" :class="overflowIndicatorClassName">
                <span v-if="overflowIndicator" class="vamis-nav__icon">
                  <NavIcon :icon="overflowIndicator" :raw="overflowIndicatorRaw" />
                </span>
                <SchemaRenderer
                  v-for="(node, i) in overflowLabelNodes"
                  :key="i"
                  :schema="node"
                  :extra-data="data"
                />
                <span v-if="overflowLabelText" class="vamis-nav__label">{{ overflowLabelText }}</span>
              </span>
            </button>
          </li>
          <li v-if="overflowSuffixNodes.length" class="vamis-nav__suffix">
            <SchemaRenderer
              v-for="(node, i) in overflowSuffixNodes"
              :key="i"
              :schema="node"
              :extra-data="data"
            />
          </li>
        </component>
      </div>
      <div
        v-if="swipeEnabled && swipeOverflow"
        class="vamis-nav__scroll-arrow vamis-nav__scroll-arrow--right"
        :class="{ 'is-disabled': swipeAtEnd }"
        role="button"
        :aria-label="scrollNextLabel"
        @click="scrollSwipe(1)"
      >
        <VamisIcon name="right-arrow-bold" />
      </div>
    </div>

    <VamisOverlay
      v-if="showOverflowIndicator"
      :show="popupOpen(OVERFLOW_POPUP_ID)"
      :target="overflowBtnEl"
      placement="left-bottom-left-top"
      :gap="0"
      :layer-class="['vamis-nav__popup-layer vamis-nav__overflow-popup', overflowPopoverClassName].filter(Boolean).join(' ')"
      @outside="closePopup(OVERFLOW_POPUP_ID)"
    >
      <div
        class="vamis-nav__popup vamis-nav__popup--menu"
        @mouseenter="hoverOverflow"
        @mouseleave="leaveOverflow"
        @mousedown.stop
      >
        <ul class="vamis-nav__menu vamis-nav__menu--popup">
          <NavItem
            v-for="link in hiddenTopLinks"
            :key="link.id"
            :link="link"
            popup
            :chain="[OVERFLOW_POPUP_ID]"
          />
        </ul>
      </div>
    </VamisOverlay>

    <div v-if="dropIndicator" class="vamis-nav__drop-indicator" :style="dropIndicator" />
  </nav>
</template>
