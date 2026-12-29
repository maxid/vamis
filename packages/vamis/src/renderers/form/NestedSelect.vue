<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, toRef, watch } from 'vue'
import { Checkbox, VamisCaret, VamisClear, VamisIcon } from '@maxid-open/vamis-ui'
import {
  countVisibleTagsByWidth,
  filterTpl,
  overlayContainerFrom,
  overlayIsMobile,
  resolveClassName,
  useData,
  useEnv,
  useScoped,
  type OptionItem,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import VamisOverlay from '../../overlay/VamisOverlay.vue'
import VamisPopUp from '../../overlay/VamisPopUp.vue'
import VamisTooltipLayer from '../../overlay/VamisTooltipLayer.vue'
import NestedSelectCascader from './nested-select/NestedSelectCascader.vue'
import { useOptionsControl } from '../../optionsControl'
import { registerComponentRuntimeLocales } from '../../component-runtime-locale'
import { NESTED_SELECT_RUNTIME_LOCALES } from './NestedSelect.locale'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const data = useData()
const env = useEnv()
registerComponentRuntimeLocales(NESTED_SELECT_RUNTIME_LOCALES)
const scoped = useScoped()
const fieldApi = useFieldValue(() => props.schema)
const schemaRef = toRef(props, 'schema')
const disabledRef = toRef(props, 'disabled')
const ctl = useOptionsControl(schemaRef, disabledRef)

const rootEl = ref<HTMLElement | null>(null)
const triggerEl = ref<HTMLElement | null>(null)
const valueWrapEl = ref<HTMLElement | null>(null)
const measureEl = ref<HTMLElement | null>(null)
const overflowEl = ref<HTMLElement | null>(null)
const searchEl = ref<HTMLInputElement | null>(null)
const path = ref<OptionItem[]>([])
const visibleByWidth = ref(Number.POSITIVE_INFINITY)
const overflowTip = ref(false)
const cascadeOpenKey = ref(0)
let focusTimer: ReturnType<typeof setTimeout> | undefined
let overflowHideTimer: ReturnType<typeof setTimeout> | undefined
let resizeObserver: ResizeObserver | undefined

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const multiple = computed(() => props.schema.multiple === true)
const cascade = computed(() => props.schema.cascade === true)
const withChildren = computed(() => props.schema.withChildren === true)
const onlyChildren = computed(() => props.schema.onlyChildren === true)
const onlyLeaf = computed(() => props.schema.onlyLeaf === true)
const searchable = computed(() => props.schema.searchable === true)
const checkAllEnabled = computed(() => props.schema.checkAll !== false)
const hideNodePathLabel = computed(() => props.schema.hideNodePathLabel === true)
const clearable = computed(() => props.schema.clearable === true)
const isMobile = computed(() => overlayIsMobile(props.schema, env))
const overlayContainer = computed(() =>
  overlayContainerFrom({ popOverContainerSelector: props.schema.popOverContainerSelector }, env),
)
const maxTagCount = computed(() => {
  const raw = Number(props.schema.maxTagCount)
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0
})
const foldTags = computed(() => multiple.value && maxTagCount.value > 0)
const valueField = computed(() => ctl.config.value.valueField || 'value')
const labelField = computed(() => ctl.config.value.labelField || 'label')
const tree = computed<OptionItem[]>(() => ctl.options.value)
const rawValue = computed(() => (name.value ? fieldApi.getValue(name.value) : props.schema.value))
const selected = computed<OptionItem[]>(() => ctl.selected.value)
const hasValue = computed(() => selected.value.length > 0)
const isOpen = computed(() => ctl.open.value)
const keyword = computed(() => ctl.keyword.value)
const menuClass = computed(() => resolveClassName(props.schema.menuClassName, data.value))
const visibleSelected = computed(() => {
  const items = selected.value
  if (!foldTags.value) return items
  const cap = Math.min(maxTagCount.value, items.length)
  if (!Number.isFinite(visibleByWidth.value)) return items.slice(0, cap)
  return items.slice(0, Math.max(0, Math.min(cap, visibleByWidth.value)))
})
const restSelected = computed(() => selected.value.slice(visibleSelected.value.length))
const overflowTooltip = computed(() => {
  const pop = props.schema.overflowTagPopover
  const extra =
    pop && typeof pop === 'object' && !Array.isArray(pop) ? { ...(pop as Record<string, unknown>) } : {}
  delete extra.children
  delete extra.content
  const extraClass = extra.tooltipClassName != null ? String(extra.tooltipClassName) : ''
  delete extra.tooltipClassName
  return {
    placement: 'top',
    showArrow: false,
    enterable: true,
    offset: [0, -10],
    ...extra,
    tooltipClassName: ['vamis-select-overflow', 'vamis-nested-select-overflow', extraClass]
      .filter(Boolean)
      .join(' '),
  }
})
const treeDepth = computed(() => {
  const depth = (items: OptionItem[]): number => {
    if (!items.length) return 0
    return Math.max(...items.map((item) => (Array.isArray(item.children) && item.children.length ? 1 + depth(item.children) : 1)))
  }
  return Math.max(depth(tree.value), 1)
})
const columnWidth = computed(() => {
  const host = rootEl.value?.clientWidth || 0
  return host > 0 ? host / treeDepth.value : 160
})
const placeholderText = computed(() =>
  filterTpl(String(props.schema.placeholder || env.translate('Select.placeholder')), data.value),
)
const noResultsText = computed(() => {
  const raw = props.schema.noResultsText
  return raw != null ? String(raw) : env.translate('NestedSelect.runtime.noResultsText')
})

// ---------- tree helpers ----------
function sameOption(a: OptionItem | undefined | null, b: OptionItem | undefined | null): boolean {
  if (!a || !b) return false
  return String(a.value) === String(b.value)
}
function includesOption(list: OptionItem[], option: OptionItem): boolean {
  return list.some((item) => sameOption(item, option))
}
function flattenTree(list: OptionItem[]): OptionItem[] {
  const out: OptionItem[] = []
  const walk = (items: OptionItem[]) => {
    for (const item of items) {
      out.push(item)
      if (Array.isArray(item.children) && item.children.length) walk(item.children)
    }
  }
  walk(list)
  return out
}
function flattenLeaves(list: OptionItem[]): OptionItem[] {
  const out: OptionItem[] = []
  const walk = (items: OptionItem[]) => {
    for (const item of items) {
      if (Array.isArray(item.children) && item.children.length) walk(item.children)
      else out.push(item)
    }
  }
  walk(list)
  return out
}
function findNode(list: OptionItem[], value: unknown): OptionItem | undefined {
  return flattenTree(list).find((item) => String(item.value) === String(value))
}
function findAncestors(list: OptionItem[], target: OptionItem): OptionItem[] {
  const trail: OptionItem[] = []
  const walk = (items: OptionItem[]): boolean => {
    for (const item of items) {
      if (sameOption(item, target)) return true
      if (Array.isArray(item.children) && item.children.length) {
        trail.push(item)
        if (walk(item.children)) return true
        trail.pop()
      }
    }
    return false
  }
  walk(list)
  return trail
}
function findParent(list: OptionItem[], target: OptionItem): OptionItem | undefined {
  const trail = findAncestors(list, target)
  return trail.length ? trail[trail.length - 1] : undefined
}
function pathLabels(option: OptionItem): string[] {
  const node = findNode(tree.value, option.value) || option
  const ancestors = findAncestors(tree.value, node)
  if (hideNodePathLabel.value) return [String(node.label)]
  return [...ancestors.map((item) => String(item.label)), String(node.label)]
}
function optionLabel(option: OptionItem): string {
  return pathLabels(option).join(' / ')
}
function isParent(option: OptionItem): boolean {
  return Array.isArray(option.children) && option.children.length > 0
}
function allChecked(options: OptionItem[]): boolean {
  return options.every((option) => {
    if ((withChildren.value || onlyChildren.value) && option.children?.length) {
      return allChecked(option.children)
    }
    return includesOption(selected.value, option)
  })
}
function partialChecked(options: OptionItem[]): boolean {
  return options.some((option) => {
    const childrenPartial = option.children?.length ? partialChecked(option.children) : false
    return childrenPartial || includesOption(selected.value, option)
  })
}
function selectedIsAllTopLevel(): boolean {
  const list = tree.value
  return list.length > 0 && list.every((option) => includesOption(selected.value, option)) && selected.value.length === list.length
}

// ---------- columns / search ----------
const searchResults = computed<OptionItem[] | null>(() => {
  if (keyword.value.trim()) {
    if (ctl.searchResults.value !== null) return ctl.searchResults.value
    const q = keyword.value.trim().toLowerCase()
    return flattenTree(tree.value).filter(
      (item) =>
        String(item.label).toLowerCase().includes(q) ||
        String(item.value).toLowerCase().includes(q),
    )
  }
  return null
})
const columns = computed<OptionItem[][]>(() => {
  if (searchResults.value) return [searchResults.value]
  const cols: OptionItem[][] = []
  let nodes: OptionItem[] | undefined = tree.value
  if (nodes?.length) cols.push(nodes)
  for (const node of path.value) {
    const hit: OptionItem | undefined = nodes?.find((item) => sameOption(item, node))
    nodes = hit?.children
    if (nodes?.length) cols.push(nodes)
  }
  return cols
})

function onKeywordInput(event: Event) {
  const input = event.target as HTMLInputElement
  ctl.keyword.value = input.value
  if (!ctl.open.value) ctl.open.value = true
  if (!searchResults.value) path.value = []
}

function focusSearch() {
  if (!searchable.value || isMobile.value) return
  if (focusTimer) clearTimeout(focusTimer)
  focusTimer = setTimeout(() => {
    searchEl.value?.focus()
  }, 100)
}

function toggleOpen() {
  if (locked.value) return
  ctl.open.value = !ctl.open.value
  if (ctl.open.value) {
    path.value = []
    ctl.keyword.value = ''
    focusSearch()
  }
}
function closeMenu() {
  ctl.open.value = false
  path.value = []
  ctl.keyword.value = ''
}

function optionDisabled(option: OptionItem): boolean {
  if (locked.value || option.disabled) return true
  const ancestors = findAncestors(tree.value, option)
  if (ancestors.some((item) => item.disabled)) return true
  if (multiple.value && !cascade.value && ancestors.some((item) => includesOption(selected.value, item))) {
    return true
  }
  return false
}
function displayChecked(option: OptionItem): boolean {
  if (multiple.value && !cascade.value) {
    const ancestors = findAncestors(tree.value, option)
    if (ancestors.some((item) => includesOption(selected.value, item))) return true
  }
  if (includesOption(selected.value, option)) return true
  if (!cascade.value && onlyChildren.value && multiple.value && option.children?.length && allChecked(option.children)) {
    return true
  }
  return false
}
function checkboxModel(option: OptionItem): boolean | 'indeterminate' {
  if (displayChecked(option)) return true
  if (!cascade.value && option.children?.length && partialChecked(option.children)) return 'indeterminate'
  return false
}
function expandTo(option: OptionItem, depth: number) {
  const next = path.value.slice(0, depth)
  if (option.children?.length) next.push(option)
  path.value = next
}

// ---------- selection ----------
async function commitSelected(next: OptionItem[]) {
  await ctl.commit(next)
}

async function pickSingle(option: OptionItem) {
  if (locked.value) return
  if (onlyLeaf.value && isParent(option)) {
    expandTo(option, 0)
    return
  }
  if (option.disabled) return
  await commitSelected([option])
  closeMenu()
}

function sameSet(list: OptionItem[], targets: OptionItem[]): boolean {
  return list.length === targets.length && targets.every((item) => includesOption(list, item))
}
function removeOptions(list: OptionItem[], targets: OptionItem[]): OptionItem[] {
  return list.filter((item) => !includesOption(targets, item))
}
function unionOptions(a: OptionItem[], b: OptionItem[]): OptionItem[] {
  const out = a.slice()
  for (const item of b) {
    if (!includesOption(out, item)) out.push(item)
  }
  return out
}

async function checkOptionList(options: OptionItem[]) {
  if (locked.value) return
  const opts = options.slice()
  let targets: OptionItem[]
  if (withChildren.value) targets = flattenTree(opts)
  else if (onlyChildren.value) targets = flattenLeaves(opts)
  else targets = opts
  let next: OptionItem[]
  if (sameSet(selected.value, targets) || (selected.value.length === targets.length && targets.every((t) => includesOption(selected.value, t)))) {
    next = removeOptions(selected.value, targets)
  } else {
    next = targets.slice()
  }
  await commitSelected(next)
}

async function toggleOption(option: OptionItem, depth: number, fromSearch = false) {
  if (locked.value) return
  if (optionDisabled(option) && !(multiple.value && !cascade.value && findAncestors(tree.value, option).some((item) => includesOption(selected.value, item)))) return
  if (!multiple.value) {
    void pickSingle(option)
    return
  }
  if (onlyLeaf.value && isParent(option)) return
  let items = selected.value.slice()
  let value: OptionItem[]
  if (isParent(option)) {
    if (cascade.value) {
      value = includesOption(items, option) ? removeOptions(items, [option]) : unionOptions(items, [option])
    } else if (withChildren.value) {
      const expanded = flattenTree([option])
      value = expanded.every((item) => includesOption(items, item))
        ? removeOptions(items, expanded)
        : unionOptions(items, expanded)
    } else if (onlyChildren.value) {
      const leaves = flattenLeaves(option.children || [])
      value = leaves.every((item) => includesOption(items, item))
        ? removeOptions(items, leaves)
        : unionOptions(items, leaves)
    } else {
      const subtree = flattenTree([option])
      value = items.filter((item) => !includesOption(subtree, item))
      if (!includesOption(items, option)) value.push(option)
    }
  } else {
    value = includesOption(items, option) ? removeOptions(items, [option]) : unionOptions(items, [option])
  }
  if (!cascade.value && !isParent(option)) {
    let toCheck = option
    for (;;) {
      const parent = findParent(tree.value, toCheck)
      if (!parent || parent.value === undefined) break
      if ((parent.children || []).every((child) => includesOption(value, child))) {
        for (const child of parent.children || []) {
          if (onlyChildren.value || withChildren.value) continue
          value = removeOptions(value, [child])
        }
        if (!onlyChildren.value && !includesOption(value, parent)) value.push(parent)
        toCheck = parent
        continue
      }
      break
    }
  }
  if (isParent(option)) expandTo(option, depth)
  if (fromSearch) path.value = []
  await commitSelected(value)
}

function onOptionClick(option: OptionItem, depth: number, fromSearch = false) {
  if (multiple.value) {
    if (fromSearch) void toggleOption(option, depth, true)
    else void toggleOption(option, depth, false)
  } else {
    void pickSingle(option)
    if (fromSearch) closeMenu()
  }
}

function onOptionHover(option: OptionItem, depth: number) {
  if (option.disabled) return
  if (!isParent(option) && path.value.length <= depth) return
  expandTo(option, depth)
}

function onTagClick(option: OptionItem) {
  if (multiple.value && !locked.value) {
    void commitSelected(selected.value.filter((item) => !sameOption(item, option)))
  }
}
function onTagRemove(index: number, event: MouseEvent) {
  event.stopPropagation()
  if (locked.value) return
  const next = selected.value.filter((_, idx) => idx !== index)
  void commitSelected(next)
}
function clearAll(event: MouseEvent) {
  event.stopPropagation()
  if (locked.value) return
  void commitSelected([])
  closeMenu()
}

function onTriggerClick(event: MouseEvent) {
  const target = event.target as HTMLElement
  if (target.closest('.vamis-nested-select__tag-close') || target.closest('.vamis-nested-select__clear')) return
  toggleOpen()
}

watch(
  () => ctl.open.value,
  (opened) => {
    if (opened) {
      path.value = []
      cascadeOpenKey.value += 1
      focusSearch()
    } else {
      ctl.keyword.value = ''
      overflowTip.value = false
    }
  },
)
watch(
  () => ctl.options.value,
  () => {
    path.value = []
  },
)

function measureTags() {
  const wrap = valueWrapEl.value
  const measure = measureEl.value
  // 移动 ResultBox 的 value-wrap 会换行铺开标签；只按 maxTagCount 截断（对齐 Amis AutoFoldedList 在 is-mobile 下的结果）。
  if (!foldTags.value || isMobile.value || !wrap || !measure) {
    visibleByWidth.value = Number.POSITIVE_INFINITY
    return
  }
  const width = wrap.clientWidth || 0
  if (!(width > 0)) return
  const chips = Array.from(measure.querySelectorAll<HTMLElement>('[data-fold-chip]'))
  const more = measure.querySelector<HTMLElement>('[data-fold-more]')
  const itemWidths = chips.map((el) => el.offsetWidth || 0)
  const moreWidth = Math.max(more?.offsetWidth || 30, 30)
  visibleByWidth.value = countVisibleTagsByWidth({
    containerWidth: width,
    itemWidths,
    moreWidth,
    gap: 4,
    chipGap: 4,
    maxVisibleCount: maxTagCount.value,
  })
}

function scheduleMeasure() {
  void nextTick(measureTags)
  setTimeout(measureTags, 0)
}

function showOverflow() {
  if (overflowHideTimer) clearTimeout(overflowHideTimer)
  overflowTip.value = true
}

function hideOverflow() {
  if (overflowHideTimer) clearTimeout(overflowHideTimer)
  overflowHideTimer = setTimeout(() => {
    overflowTip.value = false
  }, 80)
}

async function removeSelected(option: OptionItem, event: MouseEvent) {
  event.stopPropagation()
  if (locked.value) return
  const next = selected.value.filter((item) => !sameOption(item, option))
  await commitSelected(next)
}

async function onMobileConfirm(next: OptionItem[]) {
  await commitSelected(next)
  closeMenu()
}

watch(
  () => [selected.value, maxTagCount.value, isMobile.value] as const,
  scheduleMeasure,
  { deep: true },
)

onMounted(() => {
  if (typeof window !== 'undefined') window.addEventListener('resize', scheduleMeasure)
  if (typeof ResizeObserver !== 'undefined' && rootEl.value) {
    resizeObserver = new ResizeObserver(scheduleMeasure)
    resizeObserver.observe(rootEl.value)
  }
  scheduleMeasure()
})
onBeforeUnmount(() => {
  if (focusTimer) clearTimeout(focusTimer)
  if (overflowHideTimer) clearTimeout(overflowHideTimer)
  resizeObserver?.disconnect()
  resizeObserver = undefined
  if (typeof window !== 'undefined') window.removeEventListener('resize', scheduleMeasure)
})

function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  const type = action?.actionType
  if (type === 'clear') {
    void commitSelected([])
    return
  }
  if (type === 'reset' && name.value) {
    const resetValue = props.schema.resetValue !== undefined ? props.schema.resetValue : props.schema.value
    fieldApi.setValue(name.value, resetValue ?? '')
    return
  }
  if (type === 'setValue' && name.value) {
    fieldApi.setValue(name.value, action.args?.value ?? action.value)
  }
}

const api = {
  name: String(props.schema.id || props.schema.name || ''),
  doAction,
  getValue: () => rawValue.value,
  getData: () => ({ value: rawValue.value, ...(name.value ? { [name.value]: rawValue.value } : {}) }),
}
scoped?.register(api as never)
onBeforeUnmount(() => scoped?.unregister(api as never))
</script>

<template>
  <FormItem :schema="schema">
    <div ref="rootEl" class="vamis-nested-select-control">
      <component
        :is="searchable || isMobile ? 'div' : 'button'"
        ref="triggerEl"
        class="vamis-nested-select"
        :type="searchable || isMobile ? undefined : 'button'"
        role="combobox"
        :aria-expanded="isOpen"
        :aria-disabled="locked || undefined"
        :class="{
          'is-opened': isOpen,
          'is-disabled': locked,
          'is-multiple': multiple,
          'is-searchable': searchable,
          'is-focused': isOpen,
          'is-mobile': isMobile,
          'is-folded-tags': foldTags,
        }"
        tabindex="0"
        @click="onTriggerClick"
        @keydown.space.prevent="toggleOpen"
      >
        <span v-if="!searchable" class="vamis-nested-select__hint" hidden>级联</span>
        <div ref="valueWrapEl" class="vamis-nested-select__value-wrap">
          <template v-if="multiple && selected.length">
            <span
              v-for="(item, idx) in visibleSelected"
              :key="`${String(item.value)}-${idx}`"
              class="vamis-nested-select__tag"
              @click.stop
            >
              <span class="vamis-nested-select__tag-label" :title="optionLabel(item)">{{ optionLabel(item) }}</span>
              <button
                v-if="!locked"
                type="button"
                class="vamis-nested-select__tag-close"
                :aria-label="env.translate('Select.clear')"
                @click="onTagRemove(idx, $event)"
              ><VamisIcon name="close" /></button>
            </span>
            <span
              v-if="restSelected.length"
              ref="overflowEl"
              class="vamis-nested-select__tag vamis-nested-select__overflow"
              @mouseenter="showOverflow"
              @mouseleave="hideOverflow"
            >+ {{ restSelected.length }} ...</span>
          </template>
          <span
            v-else-if="selected.length"
            class="vamis-nested-select__single"
            :title="optionLabel(selected[0])"
          >{{ optionLabel(selected[0]) }}</span>
          <span
            v-else-if="!searchable || isMobile"
            class="vamis-nested-select__placeholder"
          >{{ placeholderText }}</span>
          <input
            v-if="searchable && !locked && !isMobile"
            ref="searchEl"
            class="vamis-nested-select__search-input"
            :value="keyword"
            :placeholder="selected.length ? '' : placeholderText"
            @click.stop
            @input="onKeywordInput"
            @focus="ctl.open.value = true"
          >
        </div>
        <div
          v-if="multiple && foldTags"
          ref="measureEl"
          class="vamis-nested-select__value-measure"
          aria-hidden="true"
        >
          <span
            v-for="(item, idx) in selected"
            :key="`m-${String(item.value)}-${idx}`"
            class="vamis-nested-select__tag"
            data-fold-chip
          >
            <span class="vamis-nested-select__tag-label">{{ optionLabel(item) }}</span>
            <button v-if="!locked" type="button" class="vamis-nested-select__tag-close"><VamisIcon name="close" /></button>
          </span>
          <span class="vamis-nested-select__tag vamis-nested-select__overflow" data-fold-more>+ 00 ...</span>
        </div>
        <div class="vamis-nested-select__suffix">
          <button
            v-if="clearable && hasValue && !locked"
            type="button"
            class="vamis-nested-select__clear"
            :aria-label="env.translate('clear')"
            @mousedown.prevent
            @click="clearAll"
          >
            <VamisClear />
          </button>
          <VamisIcon
            v-if="isMobile"
            name="right-arrow-bold"
            class="vamis-nested-select__arrow-icon"
          />
          <VamisCaret v-else class="vamis-nested-select__caret" :open="isOpen" />
        </div>
      </component>
      <VamisTooltipLayer
        :show="overflowTip && restSelected.length > 0"
        :target="overflowEl"
        :container="overlayContainer"
        :tooltip="overflowTooltip"
        :data="data"
        @enter="showOverflow"
        @leave="hideOverflow"
      >
        <template #body>
          <div class="vamis-select-overflow__grid vamis-nested-select-overflow__grid">
            <span
              v-for="(item, idx) in restSelected"
              :key="`rest-${String(item.value)}-${idx}`"
              class="vamis-nested-select__tag"
            >
              <span class="vamis-nested-select__tag-label">{{ optionLabel(item) }}</span>
              <button
                v-if="!locked"
                type="button"
                class="vamis-nested-select__tag-close"
                :aria-label="env.translate('Select.clear')"
                @mousedown.prevent
                @click="removeSelected(item, $event)"
              ><VamisIcon name="close" /></button>
            </span>
          </div>
        </template>
      </VamisTooltipLayer>
      <VamisOverlay
        v-if="!isMobile"
        :show="isOpen"
        :target="triggerEl"
        :container="overlayContainer"
        :gap="4"
        layer-class="vamis-overlay--popover vamis-nested-select__overlay"
        @outside="closeMenu"
      >
        <div class="vamis-nested-select__dropdown">
          <template v-if="searchResults">
            <div class="vamis-nested-select__menu" :class="menuClass" :style="{ width: `${columnWidth}px` }">
              <div class="vamis-nested-select__col">
              <template v-if="searchResults.length">
                <div
                  v-for="(option, index) in searchResults"
                  :key="`${String(option.value)}-${index}`"
                  class="vamis-nested-select__option"
                  :class="{
                    'is-active': !optionDisabled(option) && displayChecked(option),
                    'is-disabled': optionDisabled(option),
                  }"
                >
                  <div
                    class="vamis-nested-select__option-label"
                    :title="optionLabel(option)"
                    @click="onOptionClick(option, 0, true)"
                  >{{ pathLabels(option).join(' / ') }}</div>
                </div>
              </template>
              <div v-else class="vamis-nested-select__option is-no-result">{{ noResultsText }}</div>
              </div>
            </div>
          </template>
          <template v-else>
            <div
              v-for="(col, depth) in columns"
              :key="depth"
              class="vamis-nested-select__menu"
              :class="menuClass"
              :style="{ width: `${columnWidth}px` }"
            >
              <div
                v-if="multiple && checkAllEnabled && depth === 0"
                class="vamis-nested-select__option vamis-nested-select__checkall"
                @click="checkOptionList(tree)"
              >
                <Checkbox
                  :model-value="partialChecked(tree) && !allChecked(tree) ? 'indeterminate' : partialChecked(tree)"
                  :disabled="locked"
                  @click.stop
                  @update:model-value="checkOptionList(tree)"
                />
                <span>{{ props.schema.checkAllLabel != null ? String(props.schema.checkAllLabel) : env.translate('Select.checkAll') }}</span>
              </div>
              <div class="vamis-nested-select__col">
                <component
                  :is="multiple ? 'div' : 'button'"
                  v-for="option in col"
                  :key="String(option.value)"
                  :type="multiple ? undefined : 'button'"
                  :disabled="multiple ? undefined : optionDisabled(option)"
                  class="vamis-nested-select__option"
                  :class="{
                    'is-active': !optionDisabled(option) && displayChecked(option),
                    'is-disabled': optionDisabled(option),
                  }"
                  @mouseenter="onOptionHover(option, depth)"
                  @click="onOptionClick(option, depth)"
                >
                  <Checkbox
                    v-if="multiple"
                    class="vamis-nested-select__checkbox"
                    :model-value="checkboxModel(option)"
                    :disabled="optionDisabled(option)"
                    @click.stop
                    @update:model-value="toggleOption(option, depth)"
                  />
                  <div
                    class="vamis-nested-select__option-label"
                    :title="optionLabel(option)"
                  >
                    <span>{{ option.label }}</span>
                    <span
                      v-if="option.children?.length"
                      class="vamis-nested-select__option-arrow"
                    >
                      <VamisIcon name="right-arrow-bold" />
                    </span>
                  </div>
                </component>
              </div>
            </div>
          </template>
        </div>
      </VamisOverlay>
      <VamisPopUp
        v-if="isMobile"
        :show="isOpen"
        :height="340"
        :container="overlayContainer"
        :show-confirm="false"
        panel-class-name="vamis-nested-select-popup"
        @cancel="closeMenu"
      >
        <NestedSelectCascader
          :key="cascadeOpenKey"
          :options="tree"
          :selected="selected"
          :multiple="multiple"
          :cascade="cascade"
          :with-children="withChildren"
          :only-children="onlyChildren"
          :only-leaf="onlyLeaf"
          @confirm="onMobileConfirm"
          @cancel="closeMenu"
        />
      </VamisPopUp>
    </div>
  </FormItem>
</template>
