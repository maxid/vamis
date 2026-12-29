<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Button, VamisIcon } from '@maxid-open/vamis-ui'
import {
  emptyConditionGroup,
  emptyConditionRule,
  evalExpression,
  isConditionGroup,
  overlayIsMobile,
  useData,
  useEnv,
  type ConditionGroup as ConditionGroupValue,
  type ConditionNode,
  type ConditionRule,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import ConditionIfValue from './ConditionIfValue.vue'
import ConditionFieldPicker from './ConditionFieldPicker.vue'
import ConditionPicker, { type ConditionPickerOption } from './ConditionPicker.vue'
import ConditionValue from './ConditionValue.vue'

const props = defineProps<{
  group: ConditionGroupValue
  fields: any[]
  schema: SchemaObject
  depth: number
  disabled?: boolean
  removeable?: boolean
  collapsed?: boolean
  usedFields?: string[]
  inputSettings?: Record<string, unknown> | null
}>()
const emit = defineEmits<{
  'update:group': [value: ConditionGroupValue]
  remove: []
}>()
const env = useEnv()
const data = useData()
const collapsedLocal = ref(props.collapsed === true)
const hoveredRowIndex = ref<number | null>(null)
const dragFrom = ref<number | null>(null)
const mobile = computed(() => overlayIsMobile(props.schema, env as never))
const draggable = computed(() => props.schema.draggable !== false && !props.disabled)
const simple = computed(() => props.schema.builderMode === 'simple')
const showToolbar = computed(() => !simple.value || props.schema.showANDOR === true)
const selectMode = computed<'list' | 'tree' | 'chained'>(() => {
  const mode = props.schema.selectMode
  return mode === 'tree' || mode === 'chained' ? mode : 'list'
})
const collapsed = computed(() => collapsedLocal.value)

watch(
  () => props.collapsed,
  (next) => {
    collapsedLocal.value = next === true
  },
)

const TYPE_OPERATORS: Record<string, string[]> = {
  text: ['equal', 'not_equal', 'is_empty', 'is_not_empty', 'like', 'not_like', 'starts_with', 'ends_with'],
  number: ['equal', 'not_equal', 'less', 'less_or_equal', 'greater', 'greater_or_equal', 'between', 'not_between', 'is_empty', 'is_not_empty'],
  date: ['equal', 'not_equal', 'less', 'less_or_equal', 'greater', 'greater_or_equal', 'between', 'not_between', 'is_empty', 'is_not_empty'],
  time: ['equal', 'not_equal', 'less', 'less_or_equal', 'greater', 'greater_or_equal', 'between', 'not_between', 'is_empty', 'is_not_empty'],
  datetime: ['equal', 'not_equal', 'less', 'less_or_equal', 'greater', 'greater_or_equal', 'between', 'not_between', 'is_empty', 'is_not_empty'],
  select: ['select_equals', 'select_not_equals', 'select_any_in', 'select_not_any_in'],
  boolean: ['equal', 'not_equal'],
}
const TYPE_DEFAULT_OP: Record<string, string> = {
  text: 'equal',
  number: 'equal',
  date: 'equal',
  time: 'equal',
  datetime: 'equal',
  select: 'select_equals',
  boolean: 'equal',
}
const OP_LABEL_KEYS: Record<string, string> = {
  equal: 'Condition.equal',
  not_equal: 'Condition.not_equal',
  less: 'Condition.less',
  less_or_equal: 'Condition.less_or_equal',
  greater: 'Condition.greater',
  greater_or_equal: 'Condition.greater_or_equal',
  between: 'Condition.between',
  not_between: 'Condition.not_between',
  is_empty: 'Condition.is_empty',
  is_not_empty: 'Condition.is_not_empty',
  like: 'Condition.like',
  not_like: 'Condition.not_like',
  starts_with: 'Condition.starts_with',
  ends_with: 'Condition.ends_with',
  select_equals: 'Condition.select_equals',
  select_not_equals: 'Condition.select_not_equals',
  select_any_in: 'Condition.select_any_in',
  select_not_any_in: 'Condition.select_not_any_in',
}

function opLabel(op: string): string {
  const key = OP_LABEL_KEYS[op]
  return key ? env.translate(key) : op
}

const flatFields = computed(() => {
  const out: Array<{ name: string; label: string; raw: any }> = []
  const walk = (list: unknown[], prefix = '') => {
    if (!Array.isArray(list)) return
    for (const item of list) {
      if (!item || typeof item !== 'object') continue
      const rec = item as Record<string, any>
      if (Array.isArray(rec.children)) {
        const type = String(rec.type || '')
        if (rec.name && type && type !== 'tree') {
          out.push({
            name: String(rec.name),
            label: prefix ? `${prefix} / ${String(rec.label || rec.name)}` : String(rec.label || rec.name),
            raw: rec,
          })
        }
        walk(rec.children, prefix ? `${prefix} / ${String(rec.label || '')}` : String(rec.label || ''))
      } else if (rec.name) {
        out.push({
          name: String(rec.name),
          label: prefix ? `${prefix} / ${String(rec.label || rec.name)}` : String(rec.label || rec.name),
          raw: rec,
        })
      }
    }
  }
  walk(props.fields)
  return out
})

const conjunctionOptions = computed<ConditionPickerOption[]>(() => [
  { label: env.translate('Condition.and'), value: 'and' },
  { label: env.translate('Condition.or'), value: 'or' },
])

const visibleChildren = computed(() =>
  collapsed.value ? props.group.children.slice(0, 1) : props.group.children,
)

function fieldOf(rule: ConditionRule): Record<string, any> | undefined {
  return flatFields.value.find((item) => item.name === String(rule.left?.field || ''))?.raw
}

function operatorsOf(field?: Record<string, any>): ConditionPickerOption[] {
  if (!field) return []
  if (field.type === 'custom' && (!Array.isArray(field.operators) || !field.operators.length)) return []
  const raw = Array.isArray(field.operators) && field.operators.length
    ? field.operators
    : (TYPE_OPERATORS[String(field.type || 'text')] || TYPE_OPERATORS.text).map((value) => ({ value, label: opLabel(value) }))
  return raw.map((item: any) =>
    typeof item === 'string'
      ? { value: item, label: opLabel(item) }
      : { value: String(item.value), label: String(item.label ?? item.lable ?? opLabel(String(item.value))) },
  )
}

function needsValue(op: string): boolean {
  return !!op && !['is_empty', 'is_not_empty'].includes(op)
}

function addBtnVisible(): boolean {
  const expr = props.schema.addBtnVisibleOn
  if (typeof expr === 'string' && expr) {
    return !!evalExpression(expr, { ...data.value, depth: props.depth, breadth: props.group.children.length })
  }
  return flatFields.value.some((item) => item.raw.disabled !== true)
}
function addGroupBtnVisible(): boolean {
  const expr = props.schema.addGroupBtnVisibleOn
  if (typeof expr === 'string' && expr) {
    return !!evalExpression(expr, { ...data.value, depth: props.depth, breadth: props.group.children.length })
  }
  return flatFields.value.some((item) => item.raw.disabled !== true)
}

function emitGroup(patch: Partial<ConditionGroupValue>) {
  if (props.disabled) return
  emit('update:group', { ...props.group, ...patch })
}
function setChild(index: number, next: ConditionNode) {
  if (props.disabled) return
  const children = props.group.children.slice()
  children.splice(index, 1, next)
  emit('update:group', { ...props.group, children })
}
function removeChild(index: number) {
  if (props.disabled) return
  emit('update:group', { ...props.group, children: props.group.children.filter((_, idx) => idx !== index) })
}
function addRule() {
  if (props.disabled) return
  emit('update:group', { ...props.group, children: [...props.group.children, emptyConditionRule()] })
}
function addGroup() {
  if (props.disabled) return
  emit('update:group', { ...props.group, children: [...props.group.children, emptyConditionGroup()] })
}

function patchRule(index: number, rule: ConditionRule, patch: Partial<ConditionRule>) {
  setChild(index, { ...rule, ...patch })
}
function onFieldChange(index: number, rule: ConditionRule, fieldName: string) {
  const field = flatFields.value.find((item) => item.name === fieldName)?.raw
  const defaultOp =
    field?.defaultOp ||
    (Array.isArray(field?.operators) && field.operators.length === 1
      ? typeof field.operators[0] === 'string'
        ? field.operators[0]
        : field.operators[0]?.value
      : undefined) ||
    TYPE_DEFAULT_OP[String(field?.type || 'text')] ||
    (String(field?.type || 'text') === 'custom' ? '' : 'equal')
  patchRule(index, rule, {
    left: { type: 'field', field: fieldName },
    op: defaultOp,
    right: field?.defaultValue !== undefined ? field.defaultValue : ['between', 'not_between'].includes(defaultOp) ? [] : '',
  })
}
function onOpChange(index: number, rule: ConditionRule, op: string) {
  const field = fieldOf(rule)
  const range = ['between', 'not_between'].includes(op)
  const formula = props.schema.formula != null
  let right = rule.right
  if (formula) right = field?.defaultValue ?? ''
  else if (range && !Array.isArray(right)) right = [right ?? '', '']
  else if (needsValue(op) && (right === undefined || right === '')) right = field?.defaultValue ?? ''
  patchRule(index, rule, { op, right })
}

function toggleCollapse() {
  collapsedLocal.value = !collapsedLocal.value
}
function onRowMouseOver(index: number) {
  if (mobile.value) return
  hoveredRowIndex.value = index
}
function onRowMouseOut() {
  hoveredRowIndex.value = null
}
function onDragStart(index: number, event: DragEvent) {
  if (!draggable.value || props.group.children.length < 2) return
  dragFrom.value = index
  event.dataTransfer?.setData('text/plain', String(index))
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}
function onDrop(index: number) {
  const from = dragFrom.value
  dragFrom.value = null
  if (from == null || from === index || props.disabled) return
  const children = props.group.children.slice()
  const [moved] = children.splice(from, 1)
  children.splice(index, 0, moved)
  emit('update:group', { ...props.group, children })
}
</script>

<template>
  <div class="vamis-cb-group" :class="{ 'is-mobile': mobile, 'is-simple': simple }" :data-depth="depth">
    <div v-if="showToolbar" class="vamis-cb-group__toolbar" :class="{ 'has-collapse': group.children.length > 1 }">
      <button
        v-if="group.children.length > 1"
        type="button"
        class="vamis-cb-group__collapse"
        :class="{ 'is-collapse': collapsed }"
        @click="toggleCollapse"
      >
        <VamisIcon name="down-arrow-bold" />
      </button>
      <Button
        v-if="schema.showNot"
        type="button"
        size="sm"
        :variant="group.not ? 'default' : 'outline'"
        :disabled="disabled"
        @click="emitGroup({ not: !group.not })"
      >{{ env.translate('Condition.not') }}</Button>
      <ConditionPicker
        chip
        picker-class="vamis-cb-group__conjunction"
        :model-value="group.conjunction || 'and'"
        :options="conjunctionOptions"
        :placeholder="env.translate('Condition.and')"
        :disabled="disabled"
        @update:model-value="(value) => emitGroup({ conjunction: value === 'or' ? 'or' : 'and' })"
      />
    </div>
    <div class="vamis-cb-group__body-wrapper">
      <div class="vamis-cb-group__body">
        <div v-if="!group.children.length" class="vamis-cb-group__placeholder" :class="{ 'is-simple': simple }">
          {{ env.translate('Condition.blank') }}
        </div>
        <template v-for="(child, index) in visibleChildren" :key="index">
          <div
            v-if="isConditionGroup(child)"
            class="vamis-cb-group-row"
            :class="{ 'is-hover': hoveredRowIndex === index, 'is-simple': simple }"
            @mouseover.stop="onRowMouseOver(index)"
            @mouseout="onRowMouseOut"
            @dragover.prevent
            @drop.prevent="onDrop(index)"
          >
            <span
              v-if="draggable && group.children.length > 1"
              class="vamis-cb-dragbar"
              draggable="true"
              @dragstart="onDragStart(index, $event)"
            >
              <VamisIcon name="drag-bar" />
            </span>
            <ConditionGroup
              :group="child"
              :fields="fields"
              :schema="schema"
              :depth="depth + 1"
              :disabled="disabled || !!(child as any).disabled"
              :collapsed="collapsed"
              :used-fields="usedFields"
              :input-settings="inputSettings"
              removeable
              @update:group="(next) => setChild(index, next)"
              @remove="removeChild(index)"
            />
          </div>
          <div
            v-else
            class="vamis-cb-item"
            :class="{ 'is-simple': simple }"
            @dragover.prevent
            @drop.prevent="onDrop(index)"
          >
            <span
              v-if="draggable && group.children.length > 1"
              class="vamis-cb-dragbar"
              draggable="true"
              @dragstart="onDragStart(index, $event)"
            >
              <VamisIcon name="drag-bar" />
            </span>
            <div class="vamis-cb-item__main">
              <ConditionFieldPicker
                picker-class="vamis-cb-item__field"
                :fields="fields"
                :model-value="String(child.left?.field || '')"
                :placeholder="env.translate('Condition.field_placeholder')"
                :disabled="disabled || child.disabled === true"
                :searchable="schema.searchable === true"
                :select-mode="selectMode"
                :used-fields="usedFields"
                @update:model-value="(value) => onFieldChange(index, child, value)"
              />
              <ConditionPicker
                v-if="fieldOf(child) && operatorsOf(fieldOf(child)).length"
                picker-class="vamis-cb-item__op"
                :model-value="String(child.op || '')"
                :options="operatorsOf(fieldOf(child))"
                :placeholder="env.translate('Condition.cond_placeholder')"
                :disabled="disabled || child.disabled === true || fieldOf(child)?.disabled === true"
                @update:model-value="(value) => onOpChange(index, child, value)"
              />
              <ConditionValue
                v-if="fieldOf(child) && child.op && needsValue(String(child.op || ''))"
                :field="fieldOf(child)!"
                :op="String(child.op || '')"
                :value="child.right"
                :disabled="disabled || child.disabled === true || fieldOf(child)?.disabled === true"
                :formula="(schema.formula as SchemaObject | undefined) || null"
                :input-settings="(fieldOf(child)?.inputSettings as Record<string, unknown> | undefined) || inputSettings || null"
                @update:value="(value: unknown) => patchRule(index, child, { right: value })"
              />
              <ConditionIfValue
                v-if="schema.showIf === true"
                :model-value="child.if"
                :formula="(schema.formulaForIf as SchemaObject | undefined) || null"
                :disabled="disabled || child.disabled === true"
                @update:model-value="(value) => patchRule(index, child, { if: value })"
              />
            </div>
            <button
              type="button"
              class="vamis-cb-item__remove"
              :disabled="disabled || child.disabled === true || !!schema.disabled"
              :aria-label="env.translate('delete')"
              @click="removeChild(index)"
            >
              <VamisIcon name="remove" />
            </button>
          </div>
        </template>
        <div v-if="collapsed" class="vamis-cb-group__expand">
          <span @click="toggleCollapse">{{ env.translate('Condition.collapse') }} <VamisIcon name="down-arrow-bold" /></span>
        </div>
      </div>
      <div v-if="!collapsed" class="vamis-cb-group__actions" :class="{ 'is-simple': simple }">
        <Button
          v-if="addBtnVisible()"
          type="button"
          size="sm"
          variant="link"
          class="vamis-cb-group__add"
          :disabled="disabled"
          @click="addRule"
        >{{ env.translate('Condition.add_cond') }}</Button>
        <Button
          v-if="addGroupBtnVisible() && !simple"
          type="button"
          size="sm"
          variant="link"
          class="vamis-cb-group__add-group"
          :disabled="disabled"
          @click="addGroup"
        >{{ env.translate('Condition.add_cond_group') }}</Button>
        <Button
          v-if="removeable"
          type="button"
          size="sm"
          variant="link"
          class="vamis-cb-group__remove-group"
          :disabled="disabled"
          @click="emit('remove')"
        >{{ env.translate('Condition.delete_cond_group') }}</Button>
      </div>
    </div>
  </div>
</template>
