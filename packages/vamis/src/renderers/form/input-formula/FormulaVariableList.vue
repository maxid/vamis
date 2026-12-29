<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VamisIcon, VamisSwitch } from '@maxid-open/vamis-ui'
import { useEnv } from '@maxid-open/vamis-core'

export interface FormulaVariableNode {
  label: string
  value?: string
  tag?: string
  children?: FormulaVariableNode[]
  selectMode?: string
  description?: string
}

const props = withDefaults(
  defineProps<{
    items: FormulaVariableNode[]
    mode?: 'list' | 'tree' | 'tabs'
    variableClassName?: string
    disabled?: boolean
  }>(),
  { mode: 'list', variableClassName: '', disabled: false },
)

const emit = defineEmits<{
  select: [item: FormulaVariableNode]
}>()

const env = useEnv()
const keyword = ref('')
const activeTab = ref(0)
const expandAll = ref(false)
const expanded = ref<Record<string, boolean>>({})
const allExpanded = ref(false)

function matches(node: FormulaVariableNode, q: string): boolean {
  if (!q) return true
  return (
    node.label.toLowerCase().includes(q) ||
    String(node.value ?? '').toLowerCase().includes(q) ||
    String(node.tag ?? '').toLowerCase().includes(q)
  )
}

function cloneAll(node: FormulaVariableNode): FormulaVariableNode {
  return {
    ...node,
    ...(node.children ? { children: node.children.map(cloneAll) } : {}),
  }
}

function filterNodes(nodes: FormulaVariableNode[], q: string): FormulaVariableNode[] {
  if (!q) return nodes
  const out: FormulaVariableNode[] = []
  for (const node of nodes) {
    if (matches(node, q)) {
      out.push(cloneAll(node))
      continue
    }
    if (node.children?.length) {
      const children = filterNodes(node.children, q)
      if (children.length) out.push({ ...node, children })
    }
  }
  return out
}

const filtered = computed(() => filterNodes(props.items, keyword.value.trim().toLowerCase()))

watch(
  () => props.mode,
  () => {
    keyword.value = ''
    activeTab.value = 0
    expandAll.value = false
    expanded.value = {}
    allExpanded.value = false
  },
)

watch(filtered, (list) => {
  if (activeTab.value >= list.length) activeTab.value = 0
})

interface ListRow {
  kind: 'group' | 'item'
  label: string
  tag?: string
  value?: string
  node: FormulaVariableNode
  depth: number
}

function collectListRows(
  nodes: FormulaVariableNode[],
  depth = 0,
  out: ListRow[] = [],
): ListRow[] {
  for (const node of nodes) {
    if (node.children?.length) {
      out.push({ kind: 'group', label: node.label, node, depth })
      collectListRows(node.children, depth + 1, out)
    } else {
      out.push({ kind: 'item', label: node.label, tag: node.tag, value: node.value, node, depth })
    }
  }
  return out
}

const listRows = computed<ListRow[]>(() => collectListRows(filtered.value))

const activeTabNode = computed<FormulaVariableNode | undefined>(() => filtered.value[activeTab.value])
const activeTabRows = computed<ListRow[]>(() => collectListRows(activeTabNode.value?.children ?? []))

interface TreeRow {
  kind: 'item'
  label: string
  tag?: string
  value?: string
  node: FormulaVariableNode
  depth: number
  path: string
  hasChildren: boolean
  expanded: boolean
}

function isNodeExpanded(path: string): boolean {
  if (allExpanded.value) return true
  return expandAll.value ? true : expanded.value[path] === true
}

function collectTreeRows(
  nodes: FormulaVariableNode[],
  depth: number,
  prefix: string,
  out: TreeRow[] = [],
): TreeRow[] {
  nodes.forEach((node, index) => {
    const path = prefix ? `${prefix}.${index}` : String(index)
    const hasChildren = !!node.children?.length
    const open = hasChildren && isNodeExpanded(path)
    out.push({
      kind: 'item',
      label: node.label,
      tag: node.tag,
      value: node.value,
      node,
      depth,
      path,
      hasChildren,
      expanded: open,
    })
    if (hasChildren && open) collectTreeRows(node.children!, depth + 1, path, out)
  })
  return out
}

const treeRows = computed<TreeRow[]>(() => collectTreeRows(filtered.value, 0, ''))

function toggleNode(path: string) {
  if (expandAll.value) {
    // 从「展开全部」切到逐节点控制：先把全部置为展开状态再折叠该节点
    const next: Record<string, boolean> = { ...collectBranchState(filtered.value, '', true) }
    delete next[path]
    expanded.value = next
    expandAll.value = false
    return
  }
  expanded.value = { ...expanded.value, [path]: !expanded.value[path] }
}

function collectBranchState(
  nodes: FormulaVariableNode[],
  prefix: string,
  value: boolean,
): Record<string, boolean> {
  const out: Record<string, boolean> = {}
  nodes.forEach((node, index) => {
    const path = prefix ? `${prefix}.${index}` : String(index)
    if (node.children?.length) {
      out[path] = value
      Object.assign(out, collectBranchState(node.children, path, value))
    }
  })
  return out
}

function onToggleAll(value: boolean) {
  expandAll.value = value
  expanded.value = value ? collectBranchState(filtered.value, '', true) : {}
}

function pick(node: FormulaVariableNode) {
  if (props.disabled) return
  if (node.value === undefined || node.value === '') return
  emit('select', node)
}

function onTreeRow(row: TreeRow) {
  if (row.hasChildren && row.node.value === undefined) {
    toggleNode(row.path)
    return
  }
  if (row.node.value !== undefined) {
    pick(row.node)
    return
  }
  if (row.hasChildren) toggleNode(row.path)
}

function onTreeChevron(row: TreeRow) {
  if (row.hasChildren) toggleNode(row.path)
}
</script>

<template>
  <div
    class="vamis-input-formula-varlist"
    :class="[`is-${mode}`, variableClassName]"
  >
    <div v-if="mode !== 'tabs'" class="vamis-input-formula-panel__header vamis-input-formula-varlist__header">
      <span>{{ env.translate('FormulaEditor.variable') }}</span>
      <div v-if="mode === 'tree'" class="vamis-input-formula-varlist__header-toolbar">
        <span>{{ env.translate('FormulaEditor.toggleAll') }}</span>
        <VamisSwitch :model-value="expandAll" @update:model-value="onToggleAll" />
      </div>
    </div>

    <template v-if="mode === 'tabs'">
      <div class="vamis-input-formula-varlist__tabs" role="tablist">
        <button
          v-for="(tab, idx) in filtered"
          :key="`${tab.label}-${idx}`"
          type="button"
          role="tab"
          class="vamis-input-formula-varlist__tab"
          :class="{ 'is-active': idx === activeTab }"
          :aria-selected="idx === activeTab"
          @click="activeTab = idx"
        >
          {{ tab.label }}
        </button>
      </div>
      <div class="vamis-input-formula-varlist__tab-pane">
        <div class="vamis-input-formula-varlist__body">
          <div class="vamis-input-formula-varlist__search">
            <div class="vamis-input-formula-varlist__searchbox">
              <input
                v-model="keyword"
                type="text"
                :placeholder="env.translate('placeholder.enter')"
                autocomplete="off"
              >
              <span class="vamis-input-formula-varlist__search-icon" aria-hidden="true">
                <VamisIcon name="search" />
              </span>
            </div>
          </div>
          <div class="vamis-input-formula-varlist__list">
            <template v-for="(row, i) in activeTabRows" :key="`${row.label}-${i}`">
              <div
                v-if="row.kind === 'group'"
                class="vamis-input-formula-varlist__group-label"
                :style="row.depth > 0 ? { paddingInlineStart: `${12 + row.depth * 12}px` } : undefined"
              >
                <div class="vamis-input-formula-varlist__item">
                  <label>{{ row.label }}</label>
                </div>
              </div>
              <button
                v-else
                type="button"
                class="vamis-input-formula-varlist__row"
                :style="row.depth > 0 ? { paddingInlineStart: `${24 + (row.depth - 1) * 14}px` } : undefined"
                :disabled="disabled"
                @click="pick(row.node)"
              >
                <div class="vamis-input-formula-varlist__item">
                  <label>{{ row.label }}</label>
                  <span v-if="row.tag" class="vamis-input-formula-varlist__tag">{{ row.tag }}</span>
                </div>
              </button>
            </template>
          </div>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="vamis-input-formula-varlist__body">
        <div class="vamis-input-formula-varlist__search">
          <div class="vamis-input-formula-varlist__searchbox">
            <input
              v-model="keyword"
              type="text"
              :placeholder="env.translate('placeholder.enter')"
              autocomplete="off"
            >
            <span class="vamis-input-formula-varlist__search-icon" aria-hidden="true">
              <VamisIcon name="search" />
            </span>
          </div>
        </div>

        <div v-if="mode === 'tree'" class="vamis-input-formula-varlist__list is-tree">
          <div
            v-for="row in treeRows"
            :key="row.path"
            class="vamis-input-formula-varlist__tree-row"
            :class="{ 'is-branch': row.hasChildren, 'is-expanded': row.expanded }"
            :style="{ paddingInlineStart: `${10 + row.depth * 16}px` }"
            role="treeitem"
            :aria-expanded="row.hasChildren ? row.expanded : undefined"
            @click="onTreeRow(row)"
          >
            <button
              v-if="row.hasChildren"
              type="button"
              class="vamis-input-formula-varlist__expand"
              :aria-label="row.label"
              @click.stop="onTreeChevron(row)"
            >
              <VamisIcon name="right-arrow-bold" />
            </button>
            <div class="vamis-input-formula-varlist__item">
              <label>{{ row.label }}</label>
              <span v-if="row.tag" class="vamis-input-formula-varlist__tag">{{ row.tag }}</span>
            </div>
          </div>
        </div>

        <div v-else class="vamis-input-formula-varlist__list is-list">
          <template v-for="(row, i) in listRows" :key="`${row.label}-${i}`">
            <div
              v-if="row.kind === 'group'"
              class="vamis-input-formula-varlist__group-label"
              :style="row.depth > 0 ? { paddingInlineStart: `${12 + row.depth * 12}px` } : undefined"
            >
              <div class="vamis-input-formula-varlist__item">
                <label>{{ row.label }}</label>
              </div>
            </div>
            <button
              v-else
              type="button"
              class="vamis-input-formula-varlist__row"
              :style="row.depth > 0 ? { paddingInlineStart: `${24 + (row.depth - 1) * 14}px` } : undefined"
              :disabled="disabled"
              @click="pick(row.node)"
            >
              <div class="vamis-input-formula-varlist__item">
                <label>{{ row.label }}</label>
                <span v-if="row.tag" class="vamis-input-formula-varlist__tag">{{ row.tag }}</span>
              </div>
            </button>
          </template>
        </div>
      </div>
    </template>
  </div>
</template>
