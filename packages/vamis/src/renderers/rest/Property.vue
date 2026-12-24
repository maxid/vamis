<script setup lang="ts">
import { computed } from 'vue'
import {
  SchemaRenderer,
  filterTpl,
  isVisible,
  resolveClassName,
  resolveInlineStyle,
  resolveValue,
  type SchemaObject,
} from '@maxid-open/vamis-core'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()

interface PropertyRowItem {
  label: unknown
  content: unknown
  span: number
}

const column = computed(() => {
  const n = Number(props.schema.column)
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : 3
})
const mode = computed(() => (props.schema.mode === 'simple' ? 'simple' : 'table'))
const separator = computed(() => (props.schema.separator !== undefined ? String(props.schema.separator) : ': '))
const title = computed(() => {
  const raw = props.schema.title
  if (raw == null) return ''
  return typeof raw === 'string' ? filterTpl(raw, props.data) : raw
})

const rawItems = computed<Record<string, unknown>[]>(() => {
  let list: unknown = props.schema.items
  if (!Array.isArray(list) || !list.length) {
    const source = props.schema.source
    if (typeof source === 'string') list = resolveValue(source, props.data)
    else if (Array.isArray(source)) list = source
  }
  if (!Array.isArray(list)) return []
  return list.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item))
})

/** Amis Property.prepareRows：span 夹到列数，跨列当前行放不下时换行。 */
const rows = computed<PropertyRowItem[][]>(() => {
  const col = column.value
  const filtered = rawItems.value.filter((item) => isVisible(item as SchemaObject, props.data))
  const out: PropertyRowItem[][] = []
  let row: PropertyRowItem[] = []
  let columnLeft = col
  let index = 0
  for (const item of filtered) {
    index += 1
    const span = Math.min(Number(item.span) || 1, col)
    columnLeft -= span
    const rowItem: PropertyRowItem = { label: item.label, content: item.content, span }
    if (columnLeft >= 0) {
      row.push(rowItem)
    } else {
      out.push(row)
      columnLeft = col - span
      row = [rowItem]
    }
    if (index === filtered.length) out.push(row)
  }
  return out
})

const rootClass = computed(() => [
  'vamis-property',
  `vamis-property--${mode.value}`,
  resolveClassName(props.schema.className, props.data),
])
const rootStyle = computed(() => resolveInlineStyle(props.schema.style, props.data))
const titleStyle = computed(() => resolveInlineStyle(props.schema.titleStyle, props.data))
const labelStyle = computed(() => resolveInlineStyle(props.schema.labelStyle, props.data))
const contentStyle = computed(() => resolveInlineStyle(props.schema.contentStyle, props.data))

function nodesOf(value: unknown): SchemaObject[] {
  if (Array.isArray(value)) return value.filter((item) => !!item && typeof item === 'object') as SchemaObject[]
  if (value && typeof value === 'object') return [value as SchemaObject]
  return []
}
function textOf(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string') return filterTpl(value, props.data)
  return String(value)
}
</script>

<template>
  <div :class="rootClass" :style="rootStyle">
    <table>
      <thead v-if="title">
        <tr>
          <th :colSpan="mode === 'table' ? column * 2 : column" :style="titleStyle">
            <template v-if="nodesOf(title).length">
              <SchemaRenderer v-for="(node, ni) in nodesOf(title)" :key="ni" :schema="node" :data="data" />
            </template>
            <template v-else>{{ textOf(title) }}</template>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, ri) in rows" :key="ri">
          <template v-for="(item, ii) in row" :key="ii">
            <template v-if="mode === 'table'">
              <th :style="labelStyle">
                <template v-if="nodesOf(item.label).length">
                  <SchemaRenderer v-for="(node, ni) in nodesOf(item.label)" :key="ni" :schema="node" :data="data" />
                </template>
                <template v-else>{{ textOf(item.label) }}</template>
              </th>
              <td :colSpan="item.span + item.span - 1" :style="contentStyle">
                <template v-if="nodesOf(item.content).length">
                  <SchemaRenderer v-for="(node, ni) in nodesOf(item.content)" :key="ni" :schema="node" :data="data" />
                </template>
                <template v-else>{{ textOf(item.content) }}</template>
              </td>
            </template>
            <td v-else :colSpan="item.span" :style="contentStyle">
              <span :style="labelStyle">
                <template v-if="nodesOf(item.label).length">
                  <SchemaRenderer v-for="(node, ni) in nodesOf(item.label)" :key="ni" :schema="node" :data="data" />
                </template>
                <template v-else>{{ textOf(item.label) }}</template>
              </span>{{ separator }}<template v-if="nodesOf(item.content).length"><SchemaRenderer v-for="(node, ni) in nodesOf(item.content)" :key="ni" :schema="node" :data="data" /></template><template v-else>{{ textOf(item.content) }}</template>
            </td>
          </template>
        </tr>
      </tbody>
    </table>
  </div>
</template>
