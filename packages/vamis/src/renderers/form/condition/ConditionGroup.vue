<script setup lang="ts">
import { computed } from 'vue'
import { Button, Input, VamisIcon } from '@maxid-open/vamis-ui'
import {
  CONDITION_OPERATORS,
  emptyConditionGroup,
  emptyConditionRule,
  evalExpression,
  isConditionGroup,
  useData,
  useEnv,
  type ConditionGroup as ConditionGroupValue,
  type ConditionNode,
  type ConditionRule,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import ConditionValue from './ConditionValue.vue'

const props = defineProps<{
  group: ConditionGroupValue
  fields: any[]
  schema: SchemaObject
  depth: number
  disabled?: boolean
  removeable?: boolean
}>()
const emit = defineEmits<{
  'update:group': [value: ConditionGroupValue]
  remove: []
}>()
const env = useEnv()
const data = useData()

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
        walk(rec.children, prefix ? `${prefix} / ${String(rec.label || '')}` : String(rec.label || ''))
      } else if (rec.name) {
        out.push({
          name: String(rec.name),
          label: String(rec.label || rec.name),
          raw: rec,
        })
      }
    }
  }
  walk(props.fields)
  return out
})

function fieldOf(rule: ConditionRule): Record<string, any> | undefined {
  return flatFields.value.find((item) => item.name === String(rule.left?.field || ''))?.raw
}

function operatorsOf(field?: Record<string, any>): Array<{ value: string; label: string }> {
  if (!field) return []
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
  return !['is_empty', 'is_not_empty'].includes(op)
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
  const children = props.group.children.filter((_, idx) => idx !== index)
  emit('update:group', { ...props.group, children: children.length ? children : [emptyConditionRule()] })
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
    'equal'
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
  else if (needsValue(op) && right === undefined) right = field?.defaultValue ?? ''
  patchRule(index, rule, { op, right })
}
</script>

<template>
  <div class="vamis-cb-group" :class="{ 'is-nested': depth > 0 }" :data-depth="depth">
    <div class="vamis-cb-group__toolbar">
      <Button
        v-if="schema.showNot"
        type="button"
        size="sm"
        :variant="group.not ? 'default' : 'outline'"
        :disabled="disabled"
        @click="emitGroup({ not: !group.not })"
      >{{ env.translate('Condition.not') }}</Button>
      <select
        class="vamis-native-select vamis-cb-group__conjunction"
        :value="group.conjunction || 'and'"
        :disabled="disabled"
        @change="emitGroup({ conjunction: ($event.target as HTMLSelectElement).value as 'and' | 'or' })"
      >
        <option value="and">{{ env.translate('Condition.and') }}</option>
        <option value="or">{{ env.translate('Condition.or') }}</option>
      </select>
    </div>
    <div class="vamis-cb-group__body-wrapper">
      <div class="vamis-cb-group__body">
        <template v-for="(child, index) in group.children" :key="index">
          <ConditionGroup
            v-if="isConditionGroup(child)"
            :group="child"
            :fields="fields"
            :schema="schema"
            :depth="depth + 1"
            :disabled="disabled || !!(child as any).disabled"
            removeable
            @update:group="(next) => setChild(index, next)"
            @remove="removeChild(index)"
          />
          <div v-else class="vamis-cb-item">
            <div class="vamis-cb-item__main">
              <select
                class="vamis-native-select vamis-cb-item__field"
                :value="String(child.left?.field || '')"
                :disabled="disabled"
                @change="onFieldChange(index, child, ($event.target as HTMLSelectElement).value)"
              >
                <option value="">{{ env.translate('Condition.field_placeholder') }}</option>
                <option
                  v-for="item in flatFields"
                  :key="item.name"
                  :value="item.name"
                  :disabled="item.raw.disabled === true"
                >{{ item.label }}</option>
              </select>
              <select
                class="vamis-native-select vamis-cb-item__op"
                :value="child.op || ''"
                :disabled="disabled || !fieldOf(child)"
                @change="onOpChange(index, child, ($event.target as HTMLSelectElement).value)"
              >
                <option v-if="!child.op" value="">{{ env.translate('Condition.cond_placeholder') }}</option>
                <option
                  v-for="op in operatorsOf(fieldOf(child))"
                  :key="op.value"
                  :value="op.value"
                >{{ op.label }}</option>
              </select>
              <ConditionValue
                v-if="fieldOf(child) && needsValue(String(child.op || ''))"
                :field="fieldOf(child)!"
                :op="String(child.op || '')"
                :value="child.right"
                :disabled="disabled || fieldOf(child)?.disabled === true"
                :formula="(schema.formula as SchemaObject | undefined) || null"
                @update:value="(value: unknown) => patchRule(index, child, { right: value })"
              />
            </div>
            <button
              type="button"
              class="vamis-cb-item__remove"
              :disabled="disabled || !!schema.disabled"
              :aria-label="env.translate('delete')"
              @click="removeChild(index)"
            >
              <VamisIcon name="remove" />
            </button>
          </div>
        </template>
      </div>
      <div class="vamis-cb-group__actions">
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
          v-if="addGroupBtnVisible()"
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
