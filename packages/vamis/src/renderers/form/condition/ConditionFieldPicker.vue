<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VamisCaret, VamisIcon } from '@maxid-open/vamis-ui'
import { useEnv } from '@maxid-open/vamis-core'
import VamisOverlay from '../../../overlay/VamisOverlay.vue'
import ConditionPicker, { type ConditionPickerOption } from './ConditionPicker.vue'

const props = defineProps<{
  fields: any[]
  modelValue: string
  placeholder: string
  disabled?: boolean
  searchable?: boolean
  selectMode?: 'list' | 'tree' | 'chained'
  usedFields?: string[]
  pickerClass?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const env = useEnv()

const mode = computed(() => props.selectMode || 'list')
const rootFields = computed(() => (Array.isArray(props.fields) ? props.fields : []))
const usedSet = computed(() => new Set(props.usedFields || []))
const open = ref(false)
const query = ref('')
const triggerEl = ref<HTMLElement | null>(null)
const expanded = ref<Record<string, boolean>>({})

function nodeValue(node: any): string {
  if (!node || typeof node !== 'object') return ''
  if (typeof node.name === 'string' && node.name) return node.name
  return String(node.label ?? '')
}

function isGroup(node: any): boolean {
  return !!node && typeof node === 'object' && Array.isArray(node.children)
}

function isDisabled(node: any): boolean {
  if (node?.disabled === true) return true
  if (isGroup(node)) return false
  const name = typeof node?.name === 'string' ? node.name : ''
  return !!name && usedSet.value.has(name)
}

function findFieldNode(list: any[], value: string): any | null {
  for (const node of list) {
    if (!node || typeof node !== 'object') continue
    if (String(node.name ?? '') === value) return node
    if (isGroup(node)) {
      const found = findFieldNode(node.children, value)
      if (found) return found
    }
  }
  return null
}

function isSelectableGroup(node: any): boolean {
  return isGroup(node) && !!String(node.name ?? '') && !!node.type && node.type !== 'tree'
}

const selectedLabel = computed(() => {
  if (!props.modelValue) return ''
  const node = findFieldNode(rootFields.value, props.modelValue)
  if (node) return String(node.label || node.name || '')
  return props.modelValue
})

const listOptions = computed<ConditionPickerOption[]>(() => {
  const out: ConditionPickerOption[] = []
  const walk = (list: any[]) => {
    if (!Array.isArray(list)) return
    for (const item of list) {
      if (!item || typeof item !== 'object') continue
      if (isGroup(item)) {
        out.push({ label: String(item.label || ''), value: `group:${String(item.label || '')}`, header: true })
        walk(item.children)
      } else if (item.name) {
        out.push({
          label: String(item.label || item.name),
          value: String(item.name),
          disabled: isDisabled(item),
        })
      }
    }
  }
  walk(rootFields.value)
  return out
})

function pathKey(parent: string, index: number): string {
  return parent ? `${parent}-${index}` : String(index)
}

function firstGroupKey(list: any[], parent = ''): string | null {
  if (!Array.isArray(list)) return null
  for (let i = 0; i < list.length; i += 1) {
    const node = list[i]
    if (isGroup(node)) return pathKey(parent, i)
  }
  return null
}

function selectedAncestorKeys(list: any[], target: string, parent = '', out: string[] = []): string[] {
  if (!Array.isArray(list) || !target) return out
  for (let i = 0; i < list.length; i += 1) {
    const node = list[i]
    if (!node || typeof node !== 'object') continue
    const key = pathKey(parent, i)
    if (!isGroup(node)) {
      if (String(node.name ?? '') === target) return out.concat(key)
      continue
    }
    if (String(node.name ?? '') === target) return out.concat(key)
    const found = selectedAncestorKeys(node.children, target, key, out.concat(key))
    if (found.length > out.length) return found
  }
  return out
}

function initExpanded() {
  const next: Record<string, boolean> = {}
  const first = firstGroupKey(rootFields.value)
  if (first) next[first] = true
  for (const key of selectedAncestorKeys(rootFields.value, props.modelValue)) next[key] = true
  expanded.value = next
}

watch(
  () => [props.fields, props.selectMode],
  () => initExpanded(),
  { immediate: true },
)

function toggleGroup(key: string) {
  expanded.value = { ...expanded.value, [key]: !expanded.value[key] }
}

type TreeRow = {
  key: string
  label: string
  depth: number
  kind: 'group' | 'field'
  value: string
  expanded?: boolean
  disabled?: boolean
  selectable?: boolean
}

function matchNode(node: any, q: string): boolean {
  const label = String(node?.label ?? node?.name ?? '').toLowerCase()
  const name = String(node?.name ?? '').toLowerCase()
  return label.includes(q) || name.includes(q)
}

function filterTree(list: any[], q: string): any[] {
  const out: any[] = []
  for (const node of list) {
    if (!node || typeof node !== 'object') continue
    if (isGroup(node)) {
      if (matchNode(node, q)) {
        out.push(node)
        continue
      }
      const children = filterTree(node.children, q)
      if (children.length) out.push({ ...node, children })
    } else if (matchNode(node, q)) {
      out.push(node)
    }
  }
  return out
}

const treeRows = computed<TreeRow[]>(() => {
  const q = query.value.trim().toLowerCase()
  const source = q ? filterTree(rootFields.value, q) : rootFields.value
  const rows: TreeRow[] = []
  const walk = (list: any[], parent: string, depth: number) => {
    if (!Array.isArray(list)) return
    for (let i = 0; i < list.length; i += 1) {
      const node = list[i]
      if (!node || typeof node !== 'object') continue
      const key = pathKey(parent, i)
      if (isGroup(node)) {
        const hasChildren = Array.isArray(node.children) && node.children.length > 0
        const isOpen = q ? true : expanded.value[key] === true
        rows.push({
          key,
          label: String(node.label ?? node.name ?? ''),
          depth,
          kind: 'group',
          value: nodeValue(node),
          expanded: hasChildren ? isOpen : undefined,
          disabled: node.disabled === true,
          selectable: isSelectableGroup(node),
        })
        if (hasChildren && isOpen) walk(node.children, key, depth + 1)
      } else if (node.name) {
        rows.push({
          key,
          label: String(node.label || node.name),
          depth,
          kind: 'field',
          value: String(node.name),
          disabled: isDisabled(node),
        })
      }
    }
  }
  walk(source, '', 0)
  return rows
})

function toggle() {
  if (props.disabled) return
  open.value = !open.value
  if (!open.value) query.value = ''
  else if (mode.value === 'tree') initExpanded()
}
function close() {
  open.value = false
  query.value = ''
}
function pickLeaf(value: string) {
  emit('update:modelValue', value)
  close()
}

function levelOptions(list: any[]): ConditionPickerOption[] {
  const out: ConditionPickerOption[] = []
  if (!Array.isArray(list)) return out
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const value = nodeValue(item)
    if (!value) continue
    out.push({
      label: String(item.label ?? item.name ?? value),
      value,
      disabled: isDisabled(item),
    })
  }
  return out
}

function findPathByName(list: any[], target: string, trail: string[] = []): string[] | null {
  if (!Array.isArray(list) || !target) return null
  for (const node of list) {
    if (!node || typeof node !== 'object') continue
    const value = nodeValue(node)
    if (value === target) return value ? [...trail, value] : trail
    if (isGroup(node)) {
      const found = findPathByName(node.children, target, value ? [...trail, value] : trail)
      if (found) return found
    }
  }
  return null
}

const chainedPath = computed(() => {
  const values = findPathByName(rootFields.value, props.modelValue) || []
  const levels: ConditionPickerOption[][] = [levelOptions(rootFields.value)]
  let list: any[] = rootFields.value
  for (const value of values) {
    const node = Array.isArray(list) ? list.find((item) => nodeValue(item) === value) : undefined
    if (!node || !isGroup(node)) break
    list = node.children
    levels.push(levelOptions(list))
  }
  return { values, levels }
})

function pickChained(index: number, value: string) {
  const next = chainedPath.value.values.slice(0, index)
  next[index] = value
  const last = next[next.length - 1]
  if (last !== undefined) emit('update:modelValue', last)
}
</script>

<template>
  <ConditionPicker
    v-if="mode === 'list'"
    :picker-class="pickerClass"
    :model-value="modelValue"
    :options="listOptions"
    :placeholder="placeholder"
    :disabled="disabled"
    :searchable="searchable"
    @update:model-value="(value) => emit('update:modelValue', value)"
  />
  <div v-else-if="mode === 'tree'" class="vamis-cb-field-picker" :class="[pickerClass, { 'is-disabled': disabled }]">
    <div class="vamis-cb-picker vamis-cb-tree">
      <button
        ref="triggerEl"
        type="button"
        class="vamis-cb-picker__trigger"
        :disabled="disabled"
        :data-value="modelValue"
        @click="toggle"
      >
        <span :class="selectedLabel ? 'vamis-cb-picker__value' : 'vamis-cb-picker__placeholder'">
          {{ selectedLabel || placeholder }}
        </span>
        <VamisCaret class="vamis-cb-picker__caret" :open="open" />
      </button>
      <VamisOverlay :show="open" :target="triggerEl" :gap="4" layer-class="vamis-cb-picker__overlay vamis-overlay--popover" @outside="close">
        <div class="vamis-cb-picker__menu vamis-cb-tree__menu">
          <div v-if="searchable" class="vamis-cb-picker__search">
            <input
              v-model="query"
              type="text"
              class="vamis-cb-picker__search-input"
              :placeholder="env.translate('placeholder.enter')"
              @mousedown.stop
            >
            <VamisIcon name="search" class="vamis-cb-picker__search-icon" />
          </div>
          <div v-if="!treeRows.length" class="vamis-cb-tree__empty">{{ env.translate('placeholder.noData') }}</div>
          <template v-for="row in treeRows" :key="row.key">
            <div
              v-if="row.kind === 'group' && row.selectable"
              class="vamis-cb-tree__group-row"
              :style="{ paddingLeft: `${10 + row.depth * 14}px` }"
            >
              <button
                type="button"
                class="vamis-cb-tree__toggle"
                :aria-label="row.label"
                :disabled="row.disabled"
                @click="toggleGroup(row.key)"
              >
                <VamisIcon :name="row.expanded ? 'caret' : 'right-arrow'" class="vamis-cb-tree__caret" />
              </button>
              <button
                type="button"
                class="vamis-cb-picker__option vamis-cb-tree__group-label"
                :class="{ 'is-active': row.value === modelValue, 'is-disabled': row.disabled }"
                :disabled="row.disabled"
                :data-cb-option="row.value"
                @click="pickLeaf(row.value)"
              >{{ row.label }}</button>
            </div>
            <button
              v-else-if="row.kind === 'group'"
              type="button"
              class="vamis-cb-picker__option vamis-cb-tree__group"
              :class="{ 'is-disabled': row.disabled }"
              :disabled="row.disabled"
              :style="{ paddingLeft: `${10 + row.depth * 14}px` }"
              :data-cb-group="row.value"
              @click="toggleGroup(row.key)"
            >
              <VamisIcon :name="row.expanded ? 'caret' : 'right-arrow'" class="vamis-cb-tree__caret" />
              <span>{{ row.label }}</span>
            </button>
            <button
              v-else
              type="button"
              class="vamis-cb-picker__option"
              :class="{ 'is-active': row.value === modelValue, 'is-disabled': row.disabled }"
              :disabled="row.disabled"
              :data-cb-option="row.value"
              :style="{ paddingLeft: `${10 + row.depth * 14}px` }"
              @click="pickLeaf(row.value)"
            >{{ row.label }}</button>
          </template>
        </div>
      </VamisOverlay>
    </div>
  </div>
  <div v-else class="vamis-cb-field-picker" :class="pickerClass">
    <div class="vamis-cb-chained">
      <ConditionPicker
        v-for="(level, index) in chainedPath.levels"
        :key="index"
        :picker-class="`vamis-cb-chained__level vamis-cb-chained__level--${index}`"
        :model-value="chainedPath.values[index] || ''"
        :options="level"
        :placeholder="placeholder"
        :disabled="disabled"
        :searchable="searchable"
        @update:model-value="(value) => pickChained(index, value)"
      />
    </div>
  </div>
</template>
