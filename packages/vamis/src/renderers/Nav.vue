<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  SchemaRenderer,
  createVamisEvent,
  eventEvalData,
  iconBuiltinSvg,
  isEffectiveApi,
  navNormalizeLinks,
  navPayloadLinks,
  navRawLinks,
  navStacked,
  requestApi,
  resolveIcon,
  resolveValue,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type NavLink,
  type ResolvedIcon,
  type SchemaApi,
  type SchemaObject,
} from '@vamis/core'
import { VamisCaret, VamisSpinnerMark } from '@vamis/ui'
import IconMark from './IconMark.vue'

const props = defineProps<{ schema: SchemaObject }>()
const data = useData()
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()
const formApi = useFormApi()
const scope = useScope()

const stacked = computed(() => navStacked(props.schema))
const opened = ref<Record<string, boolean>>({})
const selectedId = ref('')
const remoteLinks = ref<unknown[] | null>(null)
const currentChildren = ref<unknown[] | null>(null)
const deferChildren = ref<Record<string, unknown[]>>({})
const deferState = ref<Record<string, { loading: boolean; loaded: boolean }>>({})
const sourceLoading = ref(false)

const originRawLinks = computed(() => remoteLinks.value ?? navRawLinks(props.schema, data.value))
const rawLinks = computed(() => currentChildren.value ?? originRawLinks.value)
const links = computed(() =>
  navNormalizeLinks(rawLinks.value, props.schema, data.value, {
    selectedId: selectedId.value,
    deferChildren: deferChildren.value,
  }),
)

const indentSize = computed(() => {
  const n = Number(props.schema.indentSize)
  return Number.isFinite(n) && n >= 0 ? n : 16
})
const valueField = computed(() => (typeof props.schema.valueField === 'string' ? props.schema.valueField : ''))
const level = computed(() => {
  const n = Number(props.schema.level)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
})
const accordion = computed(
  () => props.schema.accordion === true && stacked.value && props.schema.mode !== 'float',
)
const arrowAfter = computed(() => props.schema.expandPosition === 'after')
const expandIconSchema = computed<SchemaObject | null>(() => {
  const raw = props.schema.expandIcon
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as SchemaObject) : null
})
const expandIcon = computed<ResolvedIcon | null>(() => {
  const raw = props.schema.expandIcon
  if (typeof raw !== 'string' || !raw) return null
  const builtin = iconBuiltinSvg(raw)
  if (builtin) return { kind: 'svg', html: builtin }
  const resolved = resolveIcon(raw)
  // Amis 内置 icon 名（close 等）Vamis 未注册：回落到默认箭头，不要留空 span。
  if (resolved.kind === 'missing') return null
  if (resolved.kind === 'class' && !/\s/.test(resolved.className)) return null
  return resolved
})

function linkIcon(link: NavLink): ResolvedIcon | null {
  if (!link.icon) return null
  const builtin = iconBuiltinSvg(link.icon)
  if (builtin) return { kind: 'svg', html: builtin }
  const resolved = resolveIcon(link.icon)
  if (resolved.kind === 'missing') return null
  if (resolved.kind === 'class' && !/\s/.test(resolved.className)) return null
  return resolved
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

type NavItemRow = {
  kind: 'item'
  link: NavLink
  icon: ResolvedIcon | null
  arrow: boolean
  open: boolean
  loading: boolean
}
type NavRow =
  | NavItemRow
  | { kind: 'divider'; id: string }
  | { kind: 'group'; link: NavLink }

const rows = computed<NavRow[]>(() => {
  const out: NavRow[] = []
  const walk = (items: NavLink[]) => {
    for (const link of items) {
      if (link.mode === 'divider') {
        if (stacked.value) out.push({ kind: 'divider', id: link.id })
        continue
      }
      if (link.mode === 'group') {
        out.push({ kind: 'group', link })
        walk(link.children)
        continue
      }
      const arrow = link.children.length > 0 || isDeferPending(link)
      const open = isOpen(link)
      out.push({ kind: 'item', link, icon: linkIcon(link), arrow, open, loading: isLinkLoading(link) })
      if (link.children.length && open) walk(link.children)
    }
  }
  walk(links.value)
  return out
})

function itemStyle(link: NavLink) {
  return stacked.value ? { paddingLeft: `${link.depth * indentSize.value}px` } : undefined
}

function itemClass(link: NavLink) {
  return [link.active ? 'is-active' : '', link.disabled ? 'is-disabled' : '', link.className]
}

function rowKey(row: NavRow) {
  return row.kind === 'divider' ? row.id : row.link.id
}

function flattenNavLinks(items: NavLink[], out: NavLink[] = []): NavLink[] {
  for (const link of items) {
    out.push(link)
    flattenNavLinks(link.children, out)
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
  () => flattenNavLinks(links.value).filter((link) => link.active).map((link) => link.id),
  (ids) => {
    const signature = ids.join('|')
    if (signature === lastActiveKey) return
    lastActiveKey = signature
    const active = flattenNavLinks(links.value).filter((link) => link.active)
    void emitEvent('change', { value: active.map(eventItem) })
  },
  { immediate: true, flush: 'post' },
)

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
    for (const candidate of flattenNavLinks(links.value)) {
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
    await emitEvent('loaded', {
      data: payload && typeof payload === 'object' ? (payload as Record<string, unknown>).value : undefined,
      items: next,
    })
  } finally {
    sourceLoading.value = false
  }
}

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
    const item = findRawLink(originRawLinks.value, key, valueField.value)
    currentChildren.value =
      item && Array.isArray(item.children) && item.children.length ? [...item.children] : null
    return
  }
  if (type === 'reset') currentChildren.value = null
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
onBeforeUnmount(() => {
  if (api.name || api.id) scoped?.unregister(api as never)
})

onMounted(() => {
  void loadSource()
})

async function onItemClick(link: NavLink, native: MouseEvent) {
  if (link.disabled) return
  const clickEvent = await emitEvent('click', { item: eventItem(link) }, native)
  if (clickEvent.prevented) return
  if (level.value && link.depth >= level.value) {
    selectedId.value = link.id
    return
  }
  if (link.children.length || isDeferPending(link)) {
    await toggleLink(link, native)
    return
  }
  selectedId.value = link.id
  if (!link.to) return
  env.jumpTo(link.to, link.target === '_blank' ? { blank: true } : undefined)
}
</script>

<template>
  <nav
    data-vamis-nav
    class="vamis-nav"
    :class="stacked ? 'vamis-nav--stacked' : 'vamis-nav--horizontal'"
  >
    <div v-if="sourceLoading" class="vamis-nav__status" aria-busy="true">
      <span class="vamis-nav__spinner"><VamisSpinnerMark /></span>
    </div>
    <ul
      class="vamis-nav__menu"
      :class="stacked ? 'vamis-nav__menu--stacked' : 'vamis-nav__menu--horizontal'"
    >
      <template v-for="row in rows" :key="rowKey(row)">
        <li v-if="row.kind === 'divider'" class="vamis-nav__divider" role="separator" />
        <li v-else-if="row.kind === 'group'" class="vamis-nav__group" role="presentation">
          {{ row.link.label }}
        </li>
        <li v-else class="vamis-nav__item" :class="itemClass(row.link)">
          <button
            type="button"
            class="vamis-nav__link"
            :class="arrowAfter ? 'vamis-nav__link--arrow-after' : ''"
            :style="itemStyle(row.link)"
            :disabled="row.link.disabled"
            :title="
              row.link.disabled && row.link.disabledTip
                ? row.link.disabledTip
                : row.link.label || undefined
            "
            :aria-expanded="row.arrow ? row.open : undefined"
            @click="onItemClick(row.link, $event)"
          >
            <span
              v-if="row.arrow"
              class="vamis-nav__arrow"
              :class="{ 'is-open': row.open }"
              aria-hidden="true"
            >
              <span v-if="row.loading" class="vamis-nav__spinner"><VamisSpinnerMark /></span>
              <SchemaRenderer v-else-if="expandIconSchema" :schema="expandIconSchema" />
              <IconMark v-else-if="expandIcon" :icon="expandIcon" />
              <VamisCaret v-else variant="tree" />
            </span>
            <span v-if="row.icon" class="vamis-nav__icon">
              <IconMark :icon="row.icon" />
            </span>
            <span class="vamis-nav__label">{{ row.link.label }}</span>
          </button>
        </li>
      </template>
    </ul>
  </nav>
</template>
