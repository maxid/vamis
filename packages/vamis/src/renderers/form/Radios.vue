<script setup lang="ts">
import { computed, toRef } from 'vue'
import { VamisIcon } from '@maxid-open/vamis-ui'
import {
  evalExpression,
  filterTpl,
  resolveClassName,
  useCustomStyle,
  useData,
  type CustomStyleClassName,
  type CustomStyleObject,
  type OptionItem,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useOptionsControl } from '../../optionsControl'
import { optionValuesEqual } from '../../options'
import { useForm, useFormLayout } from '../../formContext'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const data = useData()
const form = useForm()
const formLayout = useFormLayout()
const schemaRef = toRef(props, 'schema')
const locked = computed(() => {
  if (props.disabled || props.schema.readOnly === true) return true
  if (typeof props.schema.readOnlyOn === 'string') {
    return evalExpression(props.schema.readOnlyOn, data.value)
  }
  return false
})
const ctl = useOptionsControl(schemaRef, locked)

const inline = computed(
  () =>
    props.schema.inline !== false ||
    form?.mode === 'inline' ||
    formLayout?.mode === 'inline',
)
const buttonMode = computed(() => props.schema.optionType === 'button')
const valueField = computed(() => ctl.config.value.valueField || 'value')
const labelField = computed(() => ctl.config.value.labelField || 'label')

interface RadiosOption {
  option: OptionItem
  index: number
}
type RadiosNode =
  | { key: string; kind: 'option'; option: OptionItem; index: number }
  | { key: string; kind: 'group'; option: OptionItem; children: RadiosOption[] }

const sequence = { index: 0 }
const nodes = computed<RadiosNode[]>(() => {
  sequence.index = 0
  const out: RadiosNode[] = []
  for (const option of ctl.options.value) {
    if (Array.isArray(option.children) && option.children.length) {
      out.push({
        key: `group-${String(option.value ?? option.label)}`,
        kind: 'group',
        option,
        children: option.children.map((child) => ({
          option: child,
          index: sequence.index++,
        })),
      })
    } else if (Array.isArray(option.children)) {
      continue
    } else {
      out.push({
        key: `opt-${String(option.value)}-${sequence.index}`,
        kind: 'option',
        option,
        index: sequence.index++,
      })
    }
  }
  return out
})

type Row = { key: string; slots: number; cells: RadiosNode[] }
const rows = computed<Row[] | null>(() => {
  if (inline.value) return null
  const count = props.schema.columnsCount
  const all = nodes.value
  if (Array.isArray(count) && count.length) {
    const sizes = count.map((item) => Number(item)).filter((item) => Number.isFinite(item) && item > 0)
    if (!sizes.length) return null
    const slots = Math.max(...sizes, 1)
    const out: Row[] = []
    let cursor = 0
    for (const size of count.map((item) => Number(item))) {
      if (!Number.isFinite(size) || size <= 0) continue
      const cells = all.slice(cursor, cursor + size)
      if (cells.length) out.push({ key: `row-${cursor}`, slots, cells })
      cursor += size
    }
    return out.length ? out : null
  }
  const columns = Number(count)
  if (Number.isFinite(columns) && columns > 1) {
    const out: Row[] = []
    for (let i = 0; i < all.length; i += columns) {
      out.push({
        key: `row-${i}`,
        slots: columns,
        cells: all.slice(i, i + columns),
      })
    }
    return out.length ? out : null
  }
  return null
})

function picked(option: OptionItem): boolean {
  return ctl.selected.value.some((item) =>
    optionValuesEqual(item.value, option.value, valueField.value),
  )
}

function onLabelClick(event: MouseEvent) {
  if ((event.target as HTMLElement | null)?.tagName !== 'INPUT') event.stopPropagation()
}

function onPick(option: OptionItem) {
  if (locked.value || option.disabled) return
  void ctl.toggle(option)
}

function labelText(option: OptionItem): string {
  return filterTpl(String(option[labelField.value] ?? option.label ?? ''), data.value)
}

function optionLabelClass(option?: OptionItem): string {
  return resolveClassName(
    props.schema.optionClassName ?? props.schema.labelClassName,
    data.value,
  )
}

function itemClass(option: OptionItem): string {
  return [resolveClassName(props.schema.itemClassName, data.value), resolveClassName(option.className, data.value)]
    .filter(Boolean)
    .join(' ')
}

/** 对齐 Amis `formateCheckThemeCss(themeCss, 'radios')`。 */
function formateCheckThemeCss(raw: unknown): CustomStyleObject {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const theme = raw as Record<string, unknown>
  const pick = (key: string) =>
    theme[key] && typeof theme[key] === 'object' && !Array.isArray(theme[key])
      ? (theme[key] as Record<string, unknown>)
      : {}
  const className = pick('radiosClassName')
  const controlClassName = pick('radiosControlClassName')
  const defaultControl: Record<string, unknown> = {}
  const checkedControl: Record<string, unknown> = {}
  const defaultTheme: Record<string, unknown> = {}
  const checkedTheme: Record<string, unknown> = {}
  for (const key of Object.keys(className)) {
    if (key.includes('checked-')) checkedTheme[key.replace('checked-', '')] = className[key]
    else if (key.includes('radios-')) defaultTheme[key.replace('radios-', '')] = className[key]
    else defaultTheme[key] = className[key]
  }
  for (const key of Object.keys(controlClassName)) {
    if (key.includes('checked-')) checkedControl[key.replace('checked-', '')] = controlClassName[key]
    else if (key.includes('radios-')) defaultControl[key.replace('radios-', '')] = controlClassName[key]
    else defaultControl[key] = controlClassName[key]
  }
  return {
    ...theme,
    radiosControlClassName: defaultControl,
    radiosControlCheckedClassName: checkedControl,
    radiosClassName: defaultTheme,
    radiosCheckedClassName: checkedTheme,
  }
}

const checkThemeCss = computed(() => formateCheckThemeCss(props.schema.themeCss))
const CONTROL_CLASSES: CustomStyleClassName[] = [
  {
    key: 'radiosControlClassName',
    weights: {
      default: { inner: '.vamis-radio-option:not(.is-checked):not(.is-disabled)' },
      hover: { suf: ' .vamis-radio-option:not(.is-disabled):not(.is-checked)' },
      disabled: { inner: '.vamis-radio-option.is-disabled:not(.is-checked)' },
    },
  },
  {
    key: 'radiosControlCheckedClassName',
    weights: {
      default: { inner: '.vamis-radio-option.is-checked:not(.is-disabled)' },
      hover: { suf: ' .vamis-radio-option.is-checked:not(.is-disabled)' },
      disabled: { inner: '.vamis-radio-option.is-checked.is-disabled' },
    },
  },
  {
    key: 'radiosClassName',
    weights: {
      default: { inner: '.vamis-radio-option:not(.is-checked):not(.is-disabled) > .vamis-radio__mark' },
      hover: {
        suf: ' .vamis-radio-option:not(.is-disabled):not(.is-checked)',
        inner: '> .vamis-radio__mark',
      },
      disabled: { inner: '.vamis-radio-option.is-disabled:not(.is-checked) > .vamis-radio__mark' },
    },
  },
  {
    key: 'radiosCheckedClassName',
    weights: {
      default: { inner: '.vamis-radio-option:not(.is-disabled) > .vamis-radio__mark' },
      hover: {
        suf: ' .vamis-radio-option:not(.is-disabled)',
        inner: '> .vamis-radio__mark',
      },
      disabled: { inner: '.vamis-radio-option.is-disabled > .vamis-radio__mark' },
    },
  },
  {
    key: 'radiosCheckedInnerClassName',
    weights: {
      default: { inner: '.vamis-radio-option:not(.is-disabled) > .vamis-radio__mark .vamis-radio__dot' },
      hover: {
        suf: ' .vamis-radio-option:not(.is-disabled)',
        inner: '> .vamis-radio__mark .vamis-radio__dot',
      },
      disabled: { inner: '.vamis-radio-option.is-disabled > .vamis-radio__mark .vamis-radio__dot' },
    },
  },
  {
    key: 'radiosShowClassName',
    weights: {
      default: { inner: '.vamis-radio-option > .vamis-radio__mark' },
    },
  },
]
const { themeClass, wrapperClass } = useCustomStyle(() => props.schema, {
  themeCss: checkThemeCss,
  classNames: CONTROL_CLASSES,
})
const themeClasses = computed(() =>
  themeClass([
    'radiosControlClassName',
    'radiosControlCheckedClassName',
    'radiosClassName',
    'radiosCheckedClassName',
    'radiosCheckedInnerClassName',
    'radiosShowClassName',
  ]),
)
const fieldName = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const groupName = computed(() => `vamis-radios-${fieldName.value || Math.random().toString(36).slice(2)}`)
</script>

<template>
  <FormItem :schema="schema">
    <div
      data-vamis-radios
      class="vamis-radios"
      :class="[
        { 'is-inline': inline, 'is-button': buttonMode, 'is-disabled': locked },
        resolveClassName(schema.className, data),
        wrapperClass,
        themeClasses,
      ]"
    >
      <template v-if="rows">
        <div
          v-for="row in rows"
          :key="row.key"
          class="vamis-radios__row"
          :style="row.slots > 1 ? { gridTemplateColumns: `repeat(${row.slots}, minmax(0, 1fr))` } : undefined"
        >
          <template v-for="node in row.cells" :key="node.key">
            <div class="vamis-radios__cell">
            <div
              v-if="node.kind === 'group'"
              class="vamis-radios__group"
              :class="resolveClassName(node.option.className, data)"
            >
              <div class="vamis-radios__group-label" :class="resolveClassName(node.option.labelClassName, data)">
                {{ labelText(node.option) }}
              </div>
              <label @click="onLabelClick"
                v-for="child in node.children"
                :key="String(child.option.value) + child.index"
                class="vamis-radio-option"
                :class="[
                  buttonMode ? 'vamis-radio--button' : '',
                  {
                    'is-checked': picked(child.option),
                    'is-disabled': locked || child.option.disabled === true,
                  },
                  itemClass(child.option),
                ]"
              >
                <input
                  class="vamis-checkbox__native"
                  type="radio"
                  :name="groupName"
                  :value="String(child.option.value)"
                  :checked="picked(child.option)"
                  :disabled="locked || child.option.disabled === true"
                  @change="onPick(child.option)"
                />
                <i v-if="!buttonMode" class="vamis-radio__mark" aria-hidden="true">
                  <VamisIcon name="radio-dot" class="vamis-radio__dot" />
                </i>
                <span :class="optionLabelClass(child.option)">{{ labelText(child.option) }}</span>
                <span v-if="child.option.description" class="vamis-radio-option__desc">
                  {{ child.option.description }}
                </span>
                <span
                  v-if="child.option.disabledTip && (locked || child.option.disabled === true)"
                  class="vamis-radio-option__tip"
                  :title="String(child.option.disabledTip)"
                >
                  <VamisIcon name="question2" />
                </span>
              </label>
            </div>
            <label @click="onLabelClick"
              v-else
              class="vamis-radio-option"
              :class="[
                buttonMode ? 'vamis-radio--button' : '',
                {
                  'is-checked': picked(node.option),
                  'is-disabled': locked || node.option.disabled === true,
                },
                itemClass(node.option),
              ]"
            >
              <input
                class="vamis-checkbox__native"
                type="radio"
                :name="groupName"
                :value="String(node.option.value)"
                :checked="picked(node.option)"
                :disabled="locked || node.option.disabled === true"
                @change="onPick(node.option)"
              />
              <i v-if="!buttonMode" class="vamis-radio__mark" aria-hidden="true">
                <VamisIcon name="radio-dot" class="vamis-radio__dot" />
              </i>
              <span :class="optionLabelClass(node.option)">{{ labelText(node.option) }}</span>
              <span v-if="node.option.description" class="vamis-radio-option__desc">
                {{ node.option.description }}
              </span>
              <span
                v-if="node.option.disabledTip && (locked || node.option.disabled === true)"
                class="vamis-radio-option__tip"
                :title="String(node.option.disabledTip)"
              >
                <VamisIcon name="question2" />
              </span>
            </label>
            </div>
          </template>
        </div>
      </template>
      <template v-else>
        <template v-for="node in nodes" :key="node.key">
          <div
            v-if="node.kind === 'group'"
            class="vamis-radios__group"
            :class="resolveClassName(node.option.className, data)"
          >
            <div class="vamis-radios__group-label" :class="resolveClassName(node.option.labelClassName, data)">
              {{ labelText(node.option) }}
            </div>
            <label @click="onLabelClick"
              v-for="child in node.children"
              :key="String(child.option.value) + child.index"
              class="vamis-radio-option"
              :class="[
                buttonMode ? 'vamis-radio--button' : '',
                {
                  'is-checked': picked(child.option),
                  'is-disabled': locked || child.option.disabled === true,
                },
                itemClass(child.option),
              ]"
            >
              <input
                class="vamis-checkbox__native"
                type="radio"
                :name="groupName"
                :value="String(child.option.value)"
                :checked="picked(child.option)"
                :disabled="locked || child.option.disabled === true"
                @change="onPick(child.option)"
              />
              <i v-if="!buttonMode" class="vamis-radio__mark" aria-hidden="true">
                <VamisIcon name="radio-dot" class="vamis-radio__dot" />
              </i>
              <span :class="optionLabelClass(child.option)">{{ labelText(child.option) }}</span>
              <span v-if="child.option.description" class="vamis-radio-option__desc">
                {{ child.option.description }}
              </span>
              <span
                v-if="child.option.disabledTip && (locked || child.option.disabled === true)"
                class="vamis-radio-option__tip"
                :title="String(child.option.disabledTip)"
              >
                <VamisIcon name="question2" />
              </span>
            </label>
          </div>
          <label @click="onLabelClick"
            v-else
            class="vamis-radio-option"
            :class="[
              buttonMode ? 'vamis-radio--button' : '',
              {
                'is-checked': picked(node.option),
                'is-disabled': locked || node.option.disabled === true,
              },
              itemClass(node.option),
            ]"
          >
            <input
              class="vamis-checkbox__native"
              type="radio"
              :name="groupName"
              :value="String(node.option.value)"
              :checked="picked(node.option)"
              :disabled="locked || node.option.disabled === true"
              @change="onPick(node.option)"
            />
            <i v-if="!buttonMode" class="vamis-radio__mark" aria-hidden="true">
              <VamisIcon name="radio-dot" class="vamis-radio__dot" />
            </i>
            <span :class="optionLabelClass(node.option)">{{ labelText(node.option) }}</span>
            <span v-if="node.option.description" class="vamis-radio-option__desc">
              {{ node.option.description }}
            </span>
            <span
              v-if="node.option.disabledTip && (locked || node.option.disabled === true)"
              class="vamis-radio-option__tip"
              :title="String(node.option.disabledTip)"
            >
              <VamisIcon name="question2" />
            </span>
          </label>
        </template>
      </template>
    </div>
  </FormItem>
</template>
