<script setup lang="ts">
import { computed, ref } from 'vue'
import { Checkbox, VamisIcon } from '@maxid-open/vamis-ui'
import { useEnv, type OptionItem } from '@maxid-open/vamis-core'

const props = defineProps<{
  options: OptionItem[]
  selected: OptionItem[]
  multiple?: boolean
  cascade?: boolean
  withChildren?: boolean
  onlyChildren?: boolean
  onlyLeaf?: boolean
}>()
const emit = defineEmits<{
  confirm: [items: OptionItem[]]
  cancel: []
}>()
const env = useEnv()

const multiple = computed(() => props.multiple === true)
const cascadeOn = computed(() => props.cascade === true)
const withChildrenOn = computed(() => props.withChildren === true)
const onlyChildrenOn = computed(() => props.onlyChildren === true)
const onlyLeafOn = computed(() => props.onlyLeaf === true)

function sameItem(a: OptionItem | undefined | null, b: OptionItem | undefined | null): boolean {
  if (!a || !b) return false
  return String(a.value) === String(b.value)
}
function includesItem(list: OptionItem[], option: OptionItem): boolean {
  return list.some((item) => sameItem(item, option))
}
function isParentNode(option: OptionItem): boolean {
  return Array.isArray(option.children) && option.children.length > 0
}
function findNode(list: OptionItem[], value: unknown): OptionItem | undefined {
  for (const item of list) {
    if (String(item.value) === String(value)) return item
    if (item.children?.length) {
      const hit = findNode(item.children, value)
      if (hit) return hit
    }
  }
  return undefined
}
function findAncestors(list: OptionItem[], target: OptionItem): OptionItem[] {
  const trail: OptionItem[] = []
  const walk = (items: OptionItem[]): boolean => {
    for (const item of items) {
      if (sameItem(item, target)) return true
      if (item.children?.length) {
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
function flattenLeavesFrom(list: OptionItem[]): OptionItem[] {
  const out: OptionItem[] = []
  const walk = (items: OptionItem[]) => {
    for (const item of items) {
      if (item.children?.length) walk(item.children)
      else out.push(item)
    }
  }
  walk(list)
  return out
}
function treeDepthOf(list: OptionItem[]): number {
  if (!list.length) return 0
  return Math.max(
    ...list.map((item) => (item.children?.length ? 1 + treeDepthOf(item.children) : 1)),
  )
}

const treeDepth = computed(() => treeDepthOf(props.options))

const selectedItems = ref<OptionItem[]>(
  props.selected.map((item) => findNode(props.options, item.value) || item),
)

function buildTabs(): Array<{ options: OptionItem[] }> {
  let parentTree: OptionItem[] = []
  let maxLength = 0
  for (const item of selectedItems.value) {
    const node = findNode(props.options, item.value) || item
    const ancestors = findAncestors(props.options, node)
    if (ancestors.length > maxLength) {
      parentTree = ancestors
      maxLength = ancestors.length
    }
  }
  return [
    { options: props.options.slice() },
    ...parentTree.map((item) => ({ options: item.children ? item.children.slice() : [] })),
  ]
}

const tabs = ref<Array<{ options: OptionItem[] }>>(buildTabs())
const activePaths = ref<OptionItem[]>([])

const renderedTabs = computed<Array<{ options: OptionItem[] } | null>>(() => {
  const list: Array<{ options: OptionItem[] } | null> = tabs.value.slice()
  if (treeDepth.value > 0 && treeDepth.value <= 3) {
    const placeholders = Math.max(0, treeDepth.value - tabs.value.length)
    for (let i = 0; i < placeholders; i += 1) list.push(null)
  }
  return list
})

function effectiveDisabled(option: OptionItem): boolean {
  if (option.disabled) return true
  const ancestors = findAncestors(props.options, option)
  if (ancestors.some((item) => item.disabled)) return true
  if (
    multiple.value &&
    !cascadeOn.value &&
    !onlyChildrenOn.value &&
    !onlyLeafOn.value &&
    ancestors.some((item) => includesItem(selectedItems.value, item))
  ) {
    return true
  }
  return false
}

function checkboxDisabled(option: OptionItem): boolean {
  if (effectiveDisabled(option)) return true
  if (onlyLeafOn.value && isParentNode(option)) return true
  return false
}

function getOnlyChildrenSelect(option: OptionItem, list: OptionItem[]): boolean {
  if (!onlyChildrenOn.value || !option.children?.length) return false
  return option.children
    .filter((item) => !item.children?.length)
    .every((item) => includesItem(list, item))
}

function isChecked(option: OptionItem): boolean {
  return includesItem(selectedItems.value, option) || getOnlyChildrenSelect(option, selectedItems.value)
}

function isActive(option: OptionItem): boolean {
  return activePaths.value.some((item) => sameItem(item, option))
}

function dealParentSelect(option: OptionItem, current: OptionItem[]): OptionItem[] {
  const next = current.slice()
  const parent = findParent(props.options, option)
  if (parent && !onlyLeafOn.value) {
    const children = parent.children || []
    const equalCount = children.filter((child) => includesItem(next, child)).length
    const parentSelected = includesItem(next, parent)
    if (equalCount === children.length && !parentSelected) next.push(parent)
    if (equalCount !== children.length && parentSelected) {
      const index = next.findIndex((item) => sameItem(item, parent))
      if (index >= 0) next.splice(index, 1)
    }
    return dealParentSelect(parent, next)
  }
  return next
}

function dealChildrenSelect(option: OptionItem, current: OptionItem[]): OptionItem[] {
  let next = current.slice()
  const index = next.findIndex((item) => sameItem(item, option))
  const isSelect = getOnlyChildrenSelect(option, next)
  if (index >= 0) next.splice(index, 1)
  else if (!isSelect) {
    if (!(onlyChildrenOn.value && option.children?.length)) next.push(option)
  }
  const loop = (node: OptionItem) => {
    if (!node.children?.length) return
    for (const item of node.children) {
      if (index >= 0 || isSelect) {
        next = next.filter((selected) => !sameItem(selected, item))
      } else if (!(onlyChildrenOn.value && item.children?.length)) {
        next.push(item)
      }
      loop(item)
    }
  }
  loop(option)
  return next
}

function uniqueByValue(list: OptionItem[]): OptionItem[] {
  const out: OptionItem[] = []
  for (const item of list) {
    if (!includesItem(out, item)) out.push(item)
  }
  return out
}

function onSelect(option: OptionItem, _tabIndex?: number) {
  if (effectiveDisabled(option)) return
  if (!multiple.value) {
    if (onlyLeafOn.value && isParentNode(option)) return
    selectedItems.value = [option]
    return
  }
  if (onlyLeafOn.value && isParentNode(option)) return
  let next = selectedItems.value.slice()
  if (cascadeOn.value) {
    next = includesItem(next, option)
      ? next.filter((item) => !sameItem(item, option))
      : [...next, option]
  } else if (withChildrenOn.value || onlyChildrenOn.value) {
    next = dealChildrenSelect(option, next)
  } else if (includesItem(next, option)) {
    next = next.filter((item) => !sameItem(item, option))
  } else {
    next = [...next, option]
  }
  if (!cascadeOn.value) {
    next = dealParentSelect(option, next)
  }
  selectedItems.value = uniqueByValue(next)
}

function expand(option: OptionItem, tabIndex: number) {
  const nextActive = activePaths.value.slice()
  let nextTabs = tabs.value.slice()
  if (option.children?.length) {
    nextActive[tabIndex] = option
    if (nextTabs.length > tabIndex + 1) nextTabs = nextTabs.slice(0, tabIndex + 1)
    const nextTab = { options: option.children.slice() }
    if (nextTabs[tabIndex + 1]) nextTabs[tabIndex + 1] = nextTab
    else nextTabs.push(nextTab)
  } else {
    nextActive.splice(tabIndex)
    if (nextTabs.length > tabIndex + 1) nextTabs = nextTabs.slice(0, tabIndex + 1)
  }
  activePaths.value = nextActive
  tabs.value = nextTabs
}

function onRowClick(option: OptionItem, tabIndex: number) {
  if (!multiple.value) onSelect(option, tabIndex)
  expand(option, tabIndex)
}

function getSubmitOptions(list: OptionItem[]): OptionItem[] {
  if (cascadeOn.value || onlyChildrenOn.value || withChildrenOn.value || !multiple.value) {
    return uniqueByValue(list)
  }
  const selectedValues = new Set(list.map((item) => String(item.value)))
  const out: OptionItem[] = []
  const loop = (items: OptionItem[]) => {
    for (const item of items) {
      if (selectedValues.has(String(item.value))) out.push(item)
      else if (item.children?.length) loop(item.children)
    }
  }
  loop(props.options)
  return uniqueByValue(out)
}

const confirmDisabled = computed(
  () =>
    onlyLeafOn.value &&
    selectedItems.value.length > 0 &&
    isParentNode(selectedItems.value[0]),
)

function confirm() {
  if (confirmDisabled.value) return
  emit('confirm', getSubmitOptions(selectedItems.value))
}

function cancel() {
  emit('cancel')
}
</script>

<template>
  <div class="vamis-nested-select-cascader">
    <div class="vamis-nested-select-cascader__bar">
      <button
        type="button"
        class="vamis-nested-select-cascader__cancel"
        @click="cancel"
      >{{ env.translate('cancel') }}</button>
      <button
        type="button"
        class="vamis-nested-select-cascader__confirm"
        :disabled="confirmDisabled"
        @click="confirm"
      >{{ env.translate('confirm') }}</button>
    </div>
    <div
      class="vamis-nested-select-cascader__tabs"
      :class="{ 'is-scrollable': treeDepth > 3 }"
    >
      <div
        v-for="(tab, tabIndex) in renderedTabs"
        :key="tabIndex"
        class="vamis-nested-select-cascader__tab"
        :class="`depth-${tabIndex}`"
      >
        <ul v-if="tab" class="vamis-nested-select-cascader__options">
          <li
            v-for="option in tab.options"
            :key="String(option.value)"
            class="vamis-nested-select-cascader__option"
            :class="{
              'is-selected': includesItem(selectedItems, option),
              'is-active': isActive(option),
              'is-disabled': effectiveDisabled(option),
            }"
            @click="onRowClick(option, tabIndex)"
          >
            <span v-if="multiple" class="vamis-nested-select-cascader__check" @click.stop>
              <Checkbox
                :model-value="isChecked(option)"
                :disabled="checkboxDisabled(option)"
                @update:model-value="onSelect(option, tabIndex)"
              />
            </span>
            <span
              class="vamis-nested-select-cascader__option-text"
              :class="{ 'is-disabled': onlyLeafOn && isParentNode(option) }"
            >{{ option.label }}</span>
            <span
              v-if="option.children?.length"
              class="vamis-nested-select-cascader__arrow"
            >
              <VamisIcon name="right-arrow-bold" />
            </span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
