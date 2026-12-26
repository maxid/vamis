<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  SchemaRenderer,
  iconBuiltinSvg,
  resolveClassName,
  resolveIcon,
  useEnv,
  type NavLink,
  type ResolvedIcon,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VAMIS_ICONS, VamisIcon, VamisSpinnerMark, type VamisIconName } from '@maxid-open/vamis-ui'
import BadgeHost from '../BadgeHost.vue'
import VamisOverlay from '../../overlay/VamisOverlay.vue'
import VamisTooltipLayer from '../../overlay/VamisTooltipLayer.vue'
import NavIcon from './NavGlyph.vue'
import NavPanel from './NavPanel.vue'
import { useNavContext } from './context'
import { translateComponentRuntime } from '../../component-runtime-locale'

const props = withDefaults(
  defineProps<{
    link: NavLink
    popup?: boolean
    chain?: string[]
  }>(),
  { popup: false, chain: () => [] },
)

const ctx = useNavContext()
const env = useEnv()
const dragSortTitle = computed(() => translateComponentRuntime(env, 'Nav.dragSort', { fallback: '拖拽排序' }))
const itemEl = ref<HTMLElement | null>(null)
const hoverOpenTimer = ref<ReturnType<typeof setTimeout> | null>(null)

const icon = computed(() => ctx.linkIcon(props.link))
const hasChildren = computed(() => props.link.children.length > 0)
const pending = computed(() => ctx.isDeferPending(props.link))
const loading = computed(() => ctx.isLinkLoading(props.link))
const arrow = computed(() => hasChildren.value || pending.value)
const collapsedTop = computed(
  () => ctx.collapsed.value && props.link.depth === 1 && !props.popup,
)
const popupMode = computed(
  () =>
    props.popup ||
    !ctx.stacked.value ||
    ctx.collapsed.value ||
    ctx.mode.value === 'float' ||
    ctx.mode.value === 'panel',
)
const popupVisible = computed(() => ctx.popupOpen(props.link.id))
const openState = computed(() =>
  popupMode.value ? popupVisible.value : ctx.isOpen(props.link),
)
const showArrow = computed(() => arrow.value && !collapsedTop.value)
const arrowAfterFinal = computed(() => props.popup || ctx.arrowAfter.value)
const itemData = computed(() => ctx.linkData(props.link))
const badgeHostSchema = computed<SchemaObject | null>(() =>
  ctx.itemBadge.value ? { badge: ctx.itemBadge.value } : null,
)
const labelNodes = computed<SchemaObject[]>(() => {
  const raw = props.link.labelSchema
  if (!raw) return []
  const list = Array.isArray(raw) ? raw : [raw]
  return list.filter(
    (node): node is SchemaObject =>
      !!node && typeof node === 'object' && !Array.isArray(node),
  )
})
const isDragging = computed(() => ctx.dragLinkId() === props.link.id)
const showDrag = computed(
  () =>
    ctx.draggable.value &&
    ctx.stacked.value &&
    ctx.mode.value === 'inline' &&
    !ctx.collapsed.value &&
    !props.popup &&
    props.link.mode === '',
)

const isSkippedDivider = computed(
  () => props.link.mode === 'divider' && !ctx.stacked.value && !props.popup,
)
const isGroup = computed(() => props.link.mode === 'group')

const itemStyle = computed(() => {
  if (!ctx.stacked.value) return undefined
  if (collapsedTop.value) return undefined
  if (props.popup) return { paddingInlineStart: `${ctx.indentSize.value}px` }
  return { paddingLeft: `${props.link.depth * ctx.indentSize.value}px` }
})

const itemClass = computed(() => [
  'vamis-nav__item',
  {
    'is-active': props.link.active,
    'is-disabled': props.link.disabled,
    'is-dragging': isDragging.value,
    'is-open': openState.value,
  },
  props.link.className,
])

function expandIconIsVamis() {
  const raw = ctx.expandIconRaw.value
  return !!raw && Object.prototype.hasOwnProperty.call(VAMIS_ICONS, raw)
}

const overflowInfo = computed(() => {
  const link = props.link
  const raw = link.schema.overflow
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const cfg = raw as Record<string, unknown>
  if (cfg.enable !== true) return null
  if (!ctx.stacked.value || ctx.mode.value === 'float') return null
  if (ctx.isOverflowExpanded(link.id)) return null
  const max = Number(cfg.maxVisibleCount)
  const maxCount = Number.isFinite(max) && max > 0 ? Math.floor(max) : 2
  if (link.children.length <= maxCount) return null
  return {
    cfg,
    row: link.children[maxCount],
    visible: link.children.slice(0, maxCount),
  }
})

const inlineChildren = computed(() => overflowInfo.value?.visible ?? props.link.children)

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

const overflowIndicator = computed(() =>
  resolveAnyIcon(overflowInfo.value?.cfg.overflowIndicator ?? 'fa fa-ellipsis-h'),
)
const overflowIndicatorRaw = computed(() => {
  const raw = overflowInfo.value?.cfg.overflowIndicator
  return typeof raw === 'string' ? raw : ''
})
const overflowLabelRaw = computed(() => overflowInfo.value?.cfg.overflowLabel)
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
const overflowData = computed(() => {
  const row = overflowInfo.value?.row
  return row ? ctx.linkData(row) : itemData.value
})
const overflowClassName = computed(() =>
  resolveClassName(overflowInfo.value?.cfg.overflowClassName, overflowData.value),
)
const overflowRowStyle = computed(() => {
  const row = overflowInfo.value?.row
  if (!row || !ctx.stacked.value) return undefined
  return { paddingLeft: `${row.depth * ctx.indentSize.value}px` }
})

async function onOverflowClick(event: MouseEvent) {
  const info = overflowInfo.value
  if (!info) return
  await ctx.onExpandOverflow(props.link, info.row, event)
}

const tipText = computed(() => {
  if (props.link.disabled && props.link.disabledTip) return props.link.disabledTip
  if (collapsedTop.value) return props.link.label
  return ''
})
const tipOpen = ref(false)
const triggerWidth = ref(0)

function syncTriggerWidth() {
  if (itemEl.value) triggerWidth.value = itemEl.value.getBoundingClientRect().width
}

function cancelHoverOpen() {
  if (hoverOpenTimer.value) {
    clearTimeout(hoverOpenTimer.value)
    hoverOpenTimer.value = null
  }
}

function onMouseEnter() {
  if (popupMode.value && arrow.value) syncTriggerWidth()
  if (tipText.value) tipOpen.value = true
  if (popupMode.value && arrow.value) {
    cancelHoverOpen()
    hoverOpenTimer.value = setTimeout(() => {
      hoverOpenTimer.value = null
      tipOpen.value = false
      ctx.openPopup(props.link.id, props.chain)
    }, 70)
  }
}

function onMouseLeave() {
  tipOpen.value = false
  cancelHoverOpen()
  if (popupMode.value && arrow.value) {
    ctx.scheduleClosePopup(props.link.id, props.chain)
  }
}

function onFocusIn() {
  if (tipText.value) tipOpen.value = true
}

function onFocusOut() {
  tipOpen.value = false
}

function onPopupEnter() {
  cancelHoverOpen()
  tipOpen.value = false
  ctx.openPopup(props.link.id, props.chain)
}

function onPopupLeave() {
  ctx.scheduleClosePopup(props.link.id, props.chain)
}

async function onClick(event: MouseEvent) {
  if (props.link.disabled || isGroup.value || props.link.mode === 'divider') return
  if (popupMode.value && arrow.value) {
    syncTriggerWidth()
    const wasOpen = ctx.popupOpen(props.link.id)
    cancelHoverOpen()
    const proceed = await ctx.onItemClick(props.link, event)
    if (!proceed) return
    if (wasOpen) ctx.closePopup(props.link.id)
    else ctx.openPopup(props.link.id, props.chain)
    return
  }
  await ctx.onItemClick(props.link, event)
}

function onDragStart(event: DragEvent) {
  if (!showDrag.value) return
  ctx.onDragStart(props.link, event, itemEl.value)
}

const popupPlacement = computed(() => {
  if (props.popup) return 'right-top-left-top'
  if (!ctx.stacked.value) return 'left-bottom-left-top'
  return 'right-top-left-top'
})
const popupClass = computed(() => [
  'vamis-nav__popup',
  ctx.mode.value === 'panel' ? 'vamis-nav__popup--panel' : 'vamis-nav__popup--menu',
])
const popupLayerClass = computed(() =>
  ['vamis-nav__popup-layer', ctx.popupClassName.value].filter(Boolean).join(' '),
)
const popupChain = computed(() => [...props.chain, props.link.id])
const popupMinWidth = computed(() => {
  const base = ctx.mode.value === 'panel' ? 0 : 162
  return Math.max(base, Math.round(triggerWidth.value))
})
const popupStyle = computed(() => ({ minWidth: `${popupMinWidth.value}px` }))
const tooltipConfig = computed(() => ({
  content: tipText.value,
  placement: 'right',
  tooltipClassName: 'vamis-nav__tooltip',
}))

watch(popupVisible, (visible) => {
  if (visible) syncTriggerWidth()
})

onBeforeUnmount(() => {
  cancelHoverOpen()
})
</script>

<template>
  <template v-if="!isSkippedDivider">
    <li v-if="props.link.mode === 'divider'" class="vamis-nav__divider" role="separator" />
    <li
      v-else-if="isGroup"
      class="vamis-nav__group-item"
      role="presentation"
      :data-nav-id="props.link.id"
    >
      <div v-if="!collapsedTop" class="vamis-nav__group">{{ props.link.label }}</div>
      <ul class="vamis-nav__submenu vamis-nav__submenu--group">
        <NavItem
          v-for="child in props.link.children"
          :key="child.id"
          :link="child"
          :popup="props.popup"
          :chain="props.chain"
        />
      </ul>
    </li>
    <li
      v-else
      ref="itemEl"
      :class="itemClass"
      :data-nav-id="props.link.id"
      :data-depth="props.link.depth"
      @mouseenter="onMouseEnter"
      @mouseleave="onMouseLeave"
      @focusin="onFocusIn"
      @focusout="onFocusOut"
      @dragstart="onDragStart"
      @dragend="ctx.onDragEnd"
    >
      <div class="vamis-nav__item-wrap">
        <BadgeHost
          v-if="badgeHostSchema && !collapsedTop"
          :schema="badgeHostSchema"
          :data="itemData"
        >
          <button
            type="button"
            class="vamis-nav__link"
            :class="[
              showArrow && arrowAfterFinal ? 'vamis-nav__link--arrow-after' : '',
              collapsedTop ? 'vamis-nav__link--collapsed' : '',
            ]"
            :style="itemStyle"
            :disabled="props.link.disabled"
            :title="props.link.label || undefined"
            :aria-expanded="showArrow ? openState : undefined"
            :aria-haspopup="showArrow ? 'true' : undefined"
            :aria-current="props.link.active ? 'page' : undefined"
            @click.stop="onClick"
          >
            <span
              v-if="showDrag"
              class="vamis-nav__drag"
              draggable="true"
              :title="dragSortTitle"
              @click.stop.prevent
            >
              <VamisIcon name="drag-bar" />
            </span>

            <template v-if="collapsedTop">
              <span v-if="icon" class="vamis-nav__icon">
                <NavIcon :icon="icon" :raw="props.link.icon" />
              </span>
              <span v-else class="vamis-nav__label vamis-nav__label--collapsed">
                {{ props.link.label.slice(0, 1) }}
              </span>
            </template>
            <template v-else>
              <span
                v-if="showArrow && !arrowAfterFinal"
                class="vamis-nav__arrow"
                :class="{ 'is-open': openState }"
                aria-hidden="true"
              >
                <span v-if="loading" class="vamis-nav__spinner"><VamisSpinnerMark /></span>
                <SchemaRenderer
                  v-else-if="ctx.expandIconSchema.value"
                  :schema="ctx.expandIconSchema.value"
                />
                <VamisIcon
                  v-else-if="expandIconIsVamis()"
                  :name="ctx.expandIconRaw.value as VamisIconName"
                  class="vamis-nav__svg"
                />
                <NavIcon
                  v-else-if="ctx.expandIcon.value"
                  :icon="ctx.expandIcon.value"
                  :raw="ctx.expandIconRaw.value"
                />
                <VamisIcon v-else name="right-arrow-bold" class="vamis-nav__svg" />
              </span>
              <span v-if="icon" class="vamis-nav__icon">
                <NavIcon :icon="icon" :raw="props.link.icon" />
              </span>
              <span v-if="labelNodes.length" class="vamis-nav__label vamis-nav__label--schema">
                <SchemaRenderer
                  v-for="(node, i) in labelNodes"
                  :key="i"
                  :schema="node"
                  :extra-data="itemData"
                />
              </span>
              <span v-else class="vamis-nav__label">{{ props.link.label }}</span>
              <span
                v-if="showArrow && arrowAfterFinal"
                class="vamis-nav__arrow"
                :class="{ 'is-open': openState }"
                aria-hidden="true"
              >
                <span v-if="loading" class="vamis-nav__spinner"><VamisSpinnerMark /></span>
                <SchemaRenderer
                  v-else-if="ctx.expandIconSchema.value"
                  :schema="ctx.expandIconSchema.value"
                />
                <VamisIcon
                  v-else-if="expandIconIsVamis()"
                  :name="ctx.expandIconRaw.value as VamisIconName"
                  class="vamis-nav__svg"
                />
                <NavIcon
                  v-else-if="ctx.expandIcon.value"
                  :icon="ctx.expandIcon.value"
                  :raw="ctx.expandIconRaw.value"
                />
                <VamisIcon v-else name="right-arrow-bold" class="vamis-nav__svg" />
              </span>
            </template>
          </button>
        </BadgeHost>
        <button
          v-else
          type="button"
          class="vamis-nav__link"
          :class="[
            showArrow && arrowAfterFinal ? 'vamis-nav__link--arrow-after' : '',
            collapsedTop ? 'vamis-nav__link--collapsed' : '',
          ]"
          :style="itemStyle"
          :disabled="props.link.disabled"
          :title="props.link.label || undefined"
          :aria-expanded="showArrow ? openState : undefined"
          :aria-haspopup="showArrow ? 'true' : undefined"
          :aria-current="props.link.active ? 'page' : undefined"
          @click.stop="onClick"
        >
          <span
            v-if="showDrag"
            class="vamis-nav__drag"
            draggable="true"
            :title="dragSortTitle"
            @click.stop.prevent
          >
            <VamisIcon name="drag-bar" />
          </span>

          <template v-if="collapsedTop">
            <span v-if="icon" class="vamis-nav__icon">
              <NavIcon :icon="icon" :raw="props.link.icon" />
            </span>
            <span v-else class="vamis-nav__label vamis-nav__label--collapsed">
              {{ props.link.label.slice(0, 1) }}
            </span>
          </template>
          <template v-else>
            <span
              v-if="showArrow && !arrowAfterFinal"
              class="vamis-nav__arrow"
              :class="{ 'is-open': openState }"
              aria-hidden="true"
            >
              <span v-if="loading" class="vamis-nav__spinner"><VamisSpinnerMark /></span>
              <SchemaRenderer
                v-else-if="ctx.expandIconSchema.value"
                :schema="ctx.expandIconSchema.value"
              />
              <VamisIcon
                v-else-if="expandIconIsVamis()"
                :name="ctx.expandIconRaw.value as VamisIconName"
                class="vamis-nav__svg"
              />
              <NavIcon
                v-else-if="ctx.expandIcon.value"
                :icon="ctx.expandIcon.value"
                :raw="ctx.expandIconRaw.value"
              />
              <VamisIcon v-else name="right-arrow-bold" class="vamis-nav__svg" />
            </span>
            <span v-if="icon" class="vamis-nav__icon">
              <NavIcon :icon="icon" :raw="props.link.icon" />
            </span>
            <span v-if="labelNodes.length" class="vamis-nav__label vamis-nav__label--schema">
              <SchemaRenderer
                v-for="(node, i) in labelNodes"
                :key="i"
                :schema="node"
                :extra-data="itemData"
              />
            </span>
            <span v-else class="vamis-nav__label">{{ props.link.label }}</span>
            <span
              v-if="showArrow && arrowAfterFinal"
              class="vamis-nav__arrow"
              :class="{ 'is-open': openState }"
              aria-hidden="true"
            >
              <span v-if="loading" class="vamis-nav__spinner"><VamisSpinnerMark /></span>
              <SchemaRenderer
                v-else-if="ctx.expandIconSchema.value"
                :schema="ctx.expandIconSchema.value"
              />
              <VamisIcon
                v-else-if="expandIconIsVamis()"
                :name="ctx.expandIconRaw.value as VamisIconName"
                class="vamis-nav__svg"
              />
              <NavIcon
                v-else-if="ctx.expandIcon.value"
                :icon="ctx.expandIcon.value"
                :raw="ctx.expandIconRaw.value"
              />
              <VamisIcon v-else name="right-arrow-bold" class="vamis-nav__svg" />
            </span>
          </template>
        </button>

        <div v-if="!collapsedTop && ctx.itemActions.value.length" class="vamis-nav__extra">
          <SchemaRenderer
            v-for="(node, i) in ctx.itemActions.value"
            :key="i"
            :schema="node"
            :extra-data="itemData"
          />
        </div>
      </div>

      <ul
        v-if="!popupMode && hasChildren && ctx.isOpen(props.link)"
        class="vamis-nav__submenu"
      >
        <NavItem
          v-for="child in inlineChildren"
          :key="child.id"
          :link="child"
          :chain="props.chain"
        />
        <li v-if="overflowInfo" class="vamis-nav__item vamis-nav__item--overflow">
          <button
            type="button"
            class="vamis-nav__link"
            :style="overflowRowStyle"
            @click.stop="onOverflowClick"
          >
            <span class="vamis-nav__overflow-content" :class="overflowClassName">
              <span v-if="overflowIndicator" class="vamis-nav__icon">
                <NavIcon :icon="overflowIndicator" :raw="overflowIndicatorRaw" />
              </span>
              <SchemaRenderer
                v-for="(node, i) in overflowLabelNodes"
                :key="i"
                :schema="node"
                :extra-data="overflowData"
              />
              <span v-if="overflowLabelText" class="vamis-nav__label">
                {{ overflowLabelText }}
              </span>
            </span>
          </button>
        </li>
      </ul>

      <VamisOverlay
        v-if="popupMode && hasChildren"
        :show="popupVisible"
        :target="itemEl"
        :placement="popupPlacement"
        :gap="0"
        :layer-class="popupLayerClass"
        @outside="ctx.closePopup(props.link.id)"
      >
        <div
          :class="popupClass"
          :style="popupStyle"
          @mouseenter="onPopupEnter"
          @mouseleave="onPopupLeave"
          @mousedown.stop
        >
          <NavPanel
            v-if="ctx.mode.value === 'panel'"
            :parent="props.link"
            :chain="popupChain"
          />
          <ul v-else class="vamis-nav__menu vamis-nav__menu--popup">
            <NavItem
              v-for="child in props.link.children"
              :key="child.id"
              :link="child"
              popup
              :chain="popupChain"
            />
          </ul>
        </div>
      </VamisOverlay>

      <VamisTooltipLayer
        v-if="tipText && !popupVisible"
        :show="tipOpen"
        :target="itemEl"
        :tooltip="tooltipConfig"
        :data="itemData"
      />
    </li>
  </template>
</template>
