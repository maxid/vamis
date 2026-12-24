<script setup lang="ts">
import { computed, toRef } from 'vue'
import { VamisIcon } from '@maxid-open/vamis-ui'
import {
  SchemaRenderer,
  evalExpression,
  isAllSelected,
  optionValuesEqual,
  resolveClassName,
  useData,
  useEnv,
  type OptionItem,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useOptionsControl } from '../../optionsControl'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()

const env = useEnv()
const data = useData()
const schemaRef = toRef(props, 'schema')
const locked = computed(() => {
  if (props.disabled || props.schema.readOnly === true) return true
  if (typeof props.schema.readOnlyOn === 'string') return evalExpression(props.schema.readOnlyOn, data.value)
  return false
})
const ctl = useOptionsControl(schemaRef, locked)
const buttonMode = computed(() => props.schema.optionType === 'button')
const inline = computed(() => props.schema.inline !== false)
const checkAllLabel = computed(() =>
  props.schema.checkAllText != null
    ? String(props.schema.checkAllText)
    : env.translate('Checkboxes.selectAll'),
)
const showCheckAll = computed(
  () => props.schema.checkAll === true && !buttonMode.value && ctl.options.value.length > 0,
)
const allOn = computed(() =>
  isAllSelected(ctl.selected.value, ctl.options.value, ctl.config.value.valueField),
)
const anyChecked = computed(() => ctl.selected.value.length > 0)
const allPartial = computed(() => anyChecked.value && !allOn.value)
const menuTpl = computed(() => {
  const raw = props.schema.menuTpl
  return raw == null || raw === '' ? null : raw
})
const createLabel = computed(() => (ctl.createLabel.value ? env.translate(ctl.createLabel.value) : ''))
const showAdd = computed(() =>
  !locked.value && (props.schema.creatable === true || props.schema.addApi != null),
)

type Cell = { key: string; kind: 'all' } | { key: string; kind: 'option'; option: OptionItem }
type GroupNode = { key: string; kind: 'group'; option: OptionItem; children: OptionItem[] }
type NodeItem = Cell | GroupNode
type LayoutBlock =
  | { key: string; kind: 'row'; slots: number; cells: Cell[] }
  | { key: string; kind: 'group'; option: OptionItem; layout: LayoutBlock[] }

function leafChildren(option: OptionItem): OptionItem[] {
  const out: OptionItem[] = []
  for (const child of option.children || []) {
    if (Array.isArray(child.children) && child.children.length) {
      out.push(...leafChildren(child))
    } else {
      out.push(child)
    }
  }
  return out
}

function splitCells(cells: Cell[]): LayoutBlock[] {
  if (!cells.length) return []
  const count = props.schema.columnsCount
  if (Array.isArray(count) && count.length) {
    const positive = count.map((item) => Number(item)).filter((item) => Number.isFinite(item) && item > 0)
    const slots = Math.max(...positive, 1)
    const out: LayoutBlock[] = []
    let index = 0
    for (const raw of count) {
      const size = Number(raw)
      if (!Number.isFinite(size) || size <= 0) continue
      const slice = cells.slice(index, index + size)
      if (slice.length) out.push({ key: `row-${index}`, kind: 'row', slots, cells: slice })
      index += size
    }
    return out
  }
  const columns = Number(count)
  if (Number.isFinite(columns) && columns > 1) {
    const out: LayoutBlock[] = []
    for (let index = 0; index < cells.length; index += columns) {
      out.push({ key: `row-${index}`, kind: 'row', slots: columns, cells: cells.slice(index, index + columns) })
    }
    return out
  }
  return [{ key: 'row-0', kind: 'row', slots: 0, cells }]
}

function buildLayout(items: NodeItem[]): LayoutBlock[] {
  const blocks: LayoutBlock[] = []
  let pending: Cell[] = []
  const flush = () => {
    if (!pending.length) return
    blocks.push(...splitCells(pending))
    pending = []
  }
  for (const item of items) {
    if (item.kind === 'group') {
      flush()
      blocks.push({
        key: item.key,
        kind: 'group',
        option: item.option,
        layout: splitCells(
          leafChildren(item.option).map((option) => ({
            key: `gopt-${String(option.value)}`,
            kind: 'option' as const,
            option,
          })),
        ),
      })
    } else {
      pending.push(item)
    }
  }
  flush()
  return blocks
}

const layout = computed<LayoutBlock[]>(() => {
  const items: NodeItem[] = []
  if (showCheckAll.value) items.push({ key: 'checkall', kind: 'all' })
  for (const option of ctl.options.value) {
    if (Array.isArray(option.children) && option.children.length) {
      items.push({ key: `group-${String(option.value ?? option.label)}`, kind: 'group', option, children: option.children })
    } else if (Array.isArray(option.children)) {
      continue
    } else {
      items.push({ key: `opt-${String(option.value)}`, kind: 'option', option })
    }
  }
  return buildLayout(items)
})

const inlineAdd = computed(() =>
  showAdd.value
  && layout.value.length === 1
  && layout.value[0]?.kind === 'row'
  && (layout.value[0] as Extract<LayoutBlock, { kind: 'row' }>).slots <= 1,
)

function rowStyle(slots: number) {
  return slots > 1 ? { gridTemplateColumns: `repeat(${slots}, minmax(0, 1fr))` } : undefined
}

function picked(option: OptionItem) {
  const field = ctl.config.value.valueField
  return ctl.selected.value.some((item) => optionValuesEqual(item.value, option.value, field))
}

function onOption(option: OptionItem) {
  if (option.disabled || locked.value) return
  void ctl.toggle(option)
}

function onCheckAll() {
  if (locked.value) return
  void ctl.toggleAll()
}

function onAdd() {
  if (locked.value) return
  void ctl.openAddDialog()
}

function menuSchema(option: OptionItem): SchemaObject {
  const raw = menuTpl.value
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as SchemaObject
  return { type: 'tpl', tpl: String(raw ?? '') }
}
</script>

<template>
  <FormItem :schema="schema">
    <div
      class="vamis-checkboxes"
      :class="{ 'is-inline': inline, 'is-button': buttonMode, 'is-columns': layout.some((block) => block.kind === 'row' && block.slots > 1) }"
    >
      <span v-if="!layout.length && !ctl.loading.value" class="vamis-checkboxes__empty">
        {{ env.translate('placeholder.noOption') }}
      </span>
      <template v-for="block in layout" :key="block.key">
        <div
          v-if="block.kind === 'group'"
          class="vamis-checkboxes__group"
          :class="resolveClassName(block.option.className, data)"
        >
          <div
            class="vamis-checkboxes__group-label"
            :class="resolveClassName(block.option.labelClassName, data)"
          >{{ block.option.label }}</div>
          <div
            v-for="groupRow in block.layout"
            :key="groupRow.key"
            v-show="groupRow.kind === 'row'"
            :class="groupRow.kind === 'row' && groupRow.slots > 1 ? 'vamis-checkboxes__row' : 'vamis-checkboxes__flow'"
            :style="groupRow.kind === 'row' ? rowStyle(groupRow.slots) : undefined"
          >
            <template v-if="groupRow.kind === 'row'">
              <label
                v-for="cell in groupRow.cells"
                :key="cell.key"
                :class="[
                  buttonMode ? 'vamis-checkbox--button' : 'vamis-checkbox-option',
                  {
                    'is-checked': cell.kind === 'option' && picked(cell.option),
                    'is-disabled': locked || (cell.kind === 'option' && cell.option.disabled === true),
                  },
                  resolveClassName(schema.itemClassName, data),
                ]"
                @click.prevent="cell.kind === 'option' && onOption(cell.option)"
              >
                <template v-if="cell.kind === 'option'">
                  <input
                    class="vamis-checkbox__native"
                    type="checkbox"
                    :checked="picked(cell.option)"
                    :disabled="locked || cell.option.disabled === true"
                    tabindex="-1"
                  />
                  <template v-if="buttonMode">
                    <i class="vamis-checkbox__corner" aria-hidden="true">
                      <VamisIcon name="checkbox-check" class="vamis-checkbox__icon" />
                    </i>
                  </template>
                  <template v-else>
                    <i
                      class="vamis-checkbox__mark"
                      data-slot="checkbox"
                      :class="{
                        'is-checked': picked(cell.option),
                        'is-disabled': locked || cell.option.disabled === true,
                      }"
                      aria-hidden="true"
                    >
                      <VamisIcon name="checkbox-check" class="vamis-checkbox__icon vamis-checkbox__icon--check" />
                      <VamisIcon name="checkbox-partial" class="vamis-checkbox__icon vamis-checkbox__icon--partial" />
                    </i>
                  </template>
                  <span :class="resolveClassName(cell.option.labelClassName ?? schema.labelClassName, data)">
                    <SchemaRenderer
                      v-if="menuTpl"
                      :schema="menuSchema(cell.option)"
                      :extra-data="cell.option"
                    />
                    <template v-else>{{ cell.option.label }}</template>
                  </span>
                </template>
              </label>
            </template>
          </div>
        </div>
        <div
          v-else
          :class="block.kind === 'row' && block.slots > 1 ? 'vamis-checkboxes__row' : 'vamis-checkboxes__flow'"
          :style="block.kind === 'row' ? rowStyle(block.slots) : undefined"
        >
          <template v-if="block.kind === 'row'">
            <template v-for="cell in block.cells" :key="cell.key">
              <label
                v-if="cell.kind === 'all'"
                class="vamis-checkbox-option"
                :class="[
                  { 'is-disabled': locked, 'is-checked': anyChecked, 'is-partial': allPartial },
                  resolveClassName(schema.itemClassName, data),
                ]"
                @click.prevent="onCheckAll"
              >
                <input
                  class="vamis-checkbox__native"
                  type="checkbox"
                  :checked="anyChecked"
                  :disabled="locked"
                  tabindex="-1"
                />
                <i
                  class="vamis-checkbox__mark"
                  data-slot="checkbox"
                  :class="{ 'is-checked': anyChecked, 'is-partial': allPartial, 'is-disabled': locked }"
                  aria-hidden="true"
                >
                  <VamisIcon name="checkbox-check" class="vamis-checkbox__icon vamis-checkbox__icon--check" />
                  <VamisIcon name="checkbox-partial" class="vamis-checkbox__icon vamis-checkbox__icon--partial" />
                </i>
                <span :class="resolveClassName(schema.labelClassName, data)">{{ checkAllLabel }}</span>
              </label>
              <label
                v-else-if="buttonMode"
                class="vamis-checkbox--button"
                :class="[
                  { 'is-checked': picked(cell.option), 'is-disabled': locked || cell.option.disabled === true },
                  resolveClassName(schema.itemClassName, data),
                ]"
                @click.prevent="onOption(cell.option)"
              >
                <input
                  class="vamis-checkbox__native"
                  type="checkbox"
                  :checked="picked(cell.option)"
                  :disabled="locked || cell.option.disabled === true"
                  tabindex="-1"
                />
                <i class="vamis-checkbox__corner" aria-hidden="true">
                  <VamisIcon name="checkbox-check" class="vamis-checkbox__icon" />
                </i>
                <span :class="resolveClassName(schema.labelClassName, data)">
                  <SchemaRenderer
                    v-if="menuTpl"
                    :schema="menuSchema(cell.option)"
                    :extra-data="cell.option"
                  />
                  <template v-else>{{ cell.option.label }}</template>
                </span>
              </label>
              <label
                v-else
                class="vamis-checkbox-option"
                :class="[
                  {
                    'is-checked': picked(cell.option),
                    'is-disabled': locked || cell.option.disabled === true,
                  },
                  resolveClassName(schema.itemClassName, data),
                ]"
                @click.prevent="onOption(cell.option)"
              >
                <input
                  class="vamis-checkbox__native"
                  type="checkbox"
                  :checked="picked(cell.option)"
                  :disabled="locked || cell.option.disabled === true"
                  tabindex="-1"
                />
                <i
                  class="vamis-checkbox__mark"
                  data-slot="checkbox"
                  :class="{
                    'is-checked': picked(cell.option),
                    'is-disabled': locked || cell.option.disabled === true,
                  }"
                  aria-hidden="true"
                >
                  <VamisIcon name="checkbox-check" class="vamis-checkbox__icon vamis-checkbox__icon--check" />
                  <VamisIcon name="checkbox-partial" class="vamis-checkbox__icon vamis-checkbox__icon--partial" />
                </i>
                <span :class="resolveClassName(cell.option.labelClassName ?? schema.labelClassName, data)">
                  <SchemaRenderer
                    v-if="menuTpl"
                    :schema="menuSchema(cell.option)"
                    :extra-data="cell.option"
                  />
                  <template v-else>{{ cell.option.label }}</template>
                </span>
              </label>
            </template>
            <a
              v-if="inlineAdd"
              class="vamis-checkboxes-add-btn"
              href="#"
              @click.prevent="onAdd"
            >
              <VamisIcon name="plus" class="vamis-checkboxes-add-btn__icon" />
              <span>{{ createLabel }}</span>
            </a>
          </template>
        </div>
      </template>
      <a
        v-if="showAdd && !inlineAdd"
        class="vamis-checkboxes-add-btn"
        href="#"
        @click.prevent="onAdd"
      >
        <VamisIcon name="plus" class="vamis-checkboxes-add-btn__icon" />
        <span>{{ createLabel }}</span>
      </a>
    </div>
  </FormItem>
</template>
