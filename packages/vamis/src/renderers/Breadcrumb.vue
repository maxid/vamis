<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  breadcrumbDisplayLabel,
  breadcrumbItems,
  breadcrumbLabelMaxLength,
  breadcrumbSeparator,
  breadcrumbTooltipPosition,
  overlayContainerFrom,
  resolveClassName,
  resolveIcon,
  resolveInlineStyle,
  tooltipMouseEnterDelay,
  tooltipMouseLeaveDelay,
  useData,
  useEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisIcon } from '@maxid-open/vamis-ui'
import IconMark from './IconMark.vue'
import VamisOverlay from '../overlay/VamisOverlay.vue'
import VamisTooltipLayer from '../overlay/VamisTooltipLayer.vue'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import { BREADCRUMB_RUNTIME_LOCALES } from './Breadcrumb.locale'

registerComponentRuntimeLocales(BREADCRUMB_RUNTIME_LOCALES)

const props = defineProps<{ schema: SchemaObject }>()
const data = useData()
const env = useEnv()
const dropdownFallbackLabel = computed(() => translateComponentRuntime(env, 'Breadcrumb.dropdown', { fallback: '下拉菜单' }))
const items = computed(() => breadcrumbItems(props.schema, data.value))
const separator = computed(() => breadcrumbSeparator(props.schema))
const maxLength = computed(() => breadcrumbLabelMaxLength(props.schema))
const tooltipPosition = computed(() => breadcrumbTooltipPosition(props.schema))
const separatorClass = computed(() => resolveClassName(props.schema.separatorClassName, data.value))
const itemClass = computed(() => resolveClassName(props.schema.itemClassName, data.value))
const dropdownClass = computed(() => resolveClassName(props.schema.dropdownClassName, data.value))
const dropdownItemClass = computed(() => resolveClassName(props.schema.dropdownItemClassName, data.value))
const rootStyle = computed(() => resolveInlineStyle(props.schema.style, data.value))
const overlayContainer = computed(() => overlayContainerFrom(props.schema, env))

const openIndex = ref<number | null>(null)
const itemWidth = ref(0)
const itemTargets = new Map<number, HTMLElement>()
const tipTargets = new Map<string, HTMLElement>()
const activeTip = ref<{ key: string; label: string; placement: 'top' | 'bottom' | 'left' | 'right' } | null>(null)
const tipOpen = ref(false)

let tipEnterTimer: ReturnType<typeof setTimeout> | null = null
let tipLeaveTimer: ReturnType<typeof setTimeout> | null = null

function setItemTarget(index: number, el: unknown) {
  if (el instanceof HTMLElement) itemTargets.set(index, el)
  else itemTargets.delete(index)
}

function setTipTarget(key: string, el: unknown) {
  if (el instanceof HTMLElement) tipTargets.set(key, el)
  else tipTargets.delete(key)
}

function toggleDropdown(index: number) {
  const next = openIndex.value === index ? null : index
  if (next !== null) {
    const el = itemTargets.get(next)
    itemWidth.value = el ? Math.round(el.getBoundingClientRect().width * 100) / 100 : 0
  }
  openIndex.value = next
  closeTip(true)
}

function display(item: SchemaObject, i: number) {
  return breadcrumbDisplayLabel(item, i, items.value.length, maxLength.value, data.value)
}

function dropDisplay(item: SchemaObject) {
  // Amis 下拉菜单统一按 middle 处理（menuItem, 'right', 'middle', 'dropdown'）。
  return breadcrumbDisplayLabel(item, 1, items.value.length + 2, maxLength.value, data.value)
}

function showHref(item: SchemaObject, i: number) {
  return typeof item.href === 'string' && item.href !== '' && i !== items.value.length - 1
}

function iconOf(item: SchemaObject) {
  return resolveIcon(item.icon, {})
}

function go(href: string) {
  openIndex.value = null
  closeTip(true)
  if (href) env.jumpTo(href)
}

function onBaseClick(item: SchemaObject, i: number, event: MouseEvent) {
  if (!showHref(item, i)) return
  event.preventDefault()
  go(String(item.href || ''))
}

function onDropClick(item: SchemaObject, event: MouseEvent) {
  event.preventDefault()
  go(String(item.href || ''))
}

function clearTipTimers() {
  if (tipEnterTimer) clearTimeout(tipEnterTimer)
  if (tipLeaveTimer) clearTimeout(tipLeaveTimer)
  tipEnterTimer = null
  tipLeaveTimer = null
}

function showTip(key: string, result: ReturnType<typeof breadcrumbDisplayLabel>, placement: 'top' | 'bottom' | 'left' | 'right') {
  if (!result.truncated) return
  const target = tipTargets.get(key)
  if (!target) return
  clearTipTimers()
  const next = { key, label: result.title || result.text, placement }
  const wait = tooltipMouseEnterDelay(tipConfig.value)
  const commit = () => {
    activeTip.value = next
    tipOpen.value = true
  }
  if (!wait) commit()
  else tipEnterTimer = setTimeout(commit, wait)
}

function hideTip(immediate = false) {
  clearTipTimers()
  const wait = immediate ? 0 : tooltipMouseLeaveDelay(tipConfig.value)
  if (!wait) {
    tipOpen.value = false
    return
  }
  tipLeaveTimer = setTimeout(() => {
    tipOpen.value = false
  }, wait)
}

function closeTip(immediate = false) {
  hideTip(immediate)
  if (immediate) activeTip.value = null
}

function onTipEnter(key: string, result: ReturnType<typeof breadcrumbDisplayLabel>, placement: 'top' | 'bottom' | 'left' | 'right') {
  showTip(key, result, placement)
}

function onTipLeave() {
  hideTip()
}

function onTipFocus(key: string, result: ReturnType<typeof breadcrumbDisplayLabel>, placement: 'top' | 'bottom' | 'left' | 'right') {
  showTip(key, result, placement)
}

const tipConfig = computed(() => {
  const tip = activeTip.value
  return {
    // Amis Breadcrumb 把纯文本工具提示经 TooltipWrapper 挂到 body（非 title）；
    // 传 tooltip 内容，走共享 Tooltip 的 body padding 8/12 与常规字重（不是 title 样式）。
    tooltip: tip?.label || '',
    placement: tip?.placement || 'top',
    trigger: ['hover', 'focus'],
    rootClose: false,
    mouseEnterDelay: 300,
    mouseLeaveDelay: 300,
  }
})

function onTipLayerEnter() {
  clearTipTimers()
  tipOpen.value = true
}

function onTipLayerLeave() {
  hideTip()
}

watch(
  () => items.value,
  () => {
    openIndex.value = null
    closeTip(true)
  },
)

onBeforeUnmount(() => clearTipTimers())
</script>

<template>
  <div data-vamis-breadcrumb class="vamis-breadcrumb" :style="rootStyle">
    <template v-for="(item, i) in items" :key="i">
      <span v-if="i" class="vamis-breadcrumb__separator" :class="separatorClass">{{ separator }}</span>
      <span
        :ref="(el) => setItemTarget(i, el)"
        class="vamis-breadcrumb__item"
        :class="{ 'is-opened': openIndex === i, 'is-last': i === items.length - 1 }"
      >
        <component
          :is="showHref(item, i) || display(item, i).truncated ? 'a' : 'span'"
          :ref="(el: any) => setTipTarget(`base-${i}`, el)"
          :href="showHref(item, i) ? item.href : undefined"
          class="vamis-breadcrumb__item-default"
          :class="itemClass"
          @click="onBaseClick(item, i, $event)"
          @mouseenter="onTipEnter(`base-${i}`, display(item, i), tooltipPosition)"
          @mouseleave="onTipLeave"
          @focusin="onTipFocus(`base-${i}`, display(item, i), tooltipPosition)"
          @focusout="onTipLeave"
        >
          <IconMark v-if="iconOf(item).kind !== 'empty'" :icon="iconOf(item)" img-class="vamis-breadcrumb__icon" />
          <span class="vamis-breadcrumb__label">{{ display(item, i).text }}</span>
        </component>
        <span
          v-if="Array.isArray(item.dropdown) && item.dropdown.length"
          class="vamis-breadcrumb__caret"
          role="button"
          :aria-expanded="openIndex === i ? 'true' : 'false'"
          :aria-label="display(item, i).text || dropdownFallbackLabel"
          @click.stop="toggleDropdown(i)"
        >
          <VamisIcon name="down" class="icon" />
        </span>
        <VamisOverlay
          v-if="Array.isArray(item.dropdown) && item.dropdown.length"
          :show="openIndex === i"
          :target="itemTargets.get(i) || null"
          :container="overlayContainer"
          :gap="1"
          placement="left-bottom-left-top"
          layer-class="vamis-overlay--popover"
          @outside="openIndex = null"
        >
          <ul class="vamis-breadcrumb__dropdown" :class="dropdownClass" :style="openIndex === i && itemWidth ? { minWidth: `${itemWidth}px` } : undefined" @click="openIndex = null">
            <li v-for="(drop, di) in item.dropdown" :key="di">
              <a
                v-if="drop.href"
                :ref="(el) => setTipTarget(`drop-${i}-${di}`, el)"
                :href="drop.href"
                class="vamis-breadcrumb__item-dropdown"
                :class="dropdownItemClass"
                @click="onDropClick(drop, $event)"
                @mouseenter="onTipEnter(`drop-${i}-${di}`, dropDisplay(drop), 'right')"
                @mouseleave="onTipLeave"
                @focusin="onTipFocus(`drop-${i}-${di}`, dropDisplay(drop), 'right')"
                @focusout="onTipLeave"
              >
                <IconMark v-if="iconOf(drop).kind !== 'empty'" :icon="iconOf(drop)" img-class="vamis-breadcrumb__icon" />
                <span class="vamis-breadcrumb__label">{{ dropDisplay(drop).text }}</span>
              </a>
              <span
                v-else
                :ref="(el) => setTipTarget(`drop-${i}-${di}`, el)"
                class="vamis-breadcrumb__item-dropdown"
                :class="dropdownItemClass"
                @mouseenter="onTipEnter(`drop-${i}-${di}`, dropDisplay(drop), 'right')"
                @mouseleave="onTipLeave"
                @focusin="onTipFocus(`drop-${i}-${di}`, dropDisplay(drop), 'right')"
                @focusout="onTipLeave"
              >
                <IconMark v-if="iconOf(drop).kind !== 'empty'" :icon="iconOf(drop)" img-class="vamis-breadcrumb__icon" />
                <span class="vamis-breadcrumb__label">{{ dropDisplay(drop).text }}</span>
              </span>
            </li>
          </ul>
        </VamisOverlay>
      </span>
    </template>
    <VamisTooltipLayer
      v-if="activeTip"
      :show="tipOpen"
      :target="tipTargets.get(activeTip.key) || null"
      :container="overlayContainer"
      :tooltip="tipConfig"
      :data="data"
      @enter="onTipLayerEnter"
      @leave="onTipLayerLeave"
    />
  </div>
</template>
