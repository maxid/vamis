<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { VamisClose, VamisIcon } from '@maxid-open/vamis-ui'
import {
  asArray,
  collectFormItems,
  filterTpl,
  formItemStatic,
  formItemStaticSchema,
  getByPath,
  resolveClassName,
  statusStaticOf,
  useData,
  useEnv,
  useOverlay,
  useScope,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { INPUT_SUB_FORM_RUNTIME_LOCALES } from './InputSubForm.locale'
import { consumeSortableDrag, useSortableDrag } from '../useSortable'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const data = useData()
const env = useEnv()
registerComponentRuntimeLocales(INPUT_SUB_FORM_RUNTIME_LOCALES)
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const multiple = computed(() => props.schema.multiple === true)
const isStatic = computed(() =>
  formItemStatic(
    props.schema,
    data.value,
    form?.isStatic?.() === true,
    statusStaticOf(props.schema, data.value),
  ),
)
const staticSchema = computed(() => formItemStaticSchema(props.schema))
const formItemSchema = computed(() =>
  isStatic.value && staticSchema.value ? props.schema : { ...props.schema, static: false },
)
const locked = computed(
  () => props.disabled || isStatic.value || props.schema.disabled === true || props.schema.readOnly === true,
)
const rawValue = computed<unknown>(() => {
  if (name.value) return fieldApi.getValue(name.value)
  return props.schema.value
})
const items = computed<Record<string, unknown>[]>(() => {
  const raw = rawValue.value
  if (multiple.value) return Array.isArray(raw) ? (raw as Record<string, unknown>[]) : []
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? [raw as Record<string, unknown>] : []
})
const pristine = ref<unknown>(name.value ? fieldApi.getValue(name.value) : props.schema.value)

const formSchema = computed<SchemaObject>(() => {
  const raw = props.schema.form
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as SchemaObject) : {}
})
const bodyNodes = computed(() => asArray(formSchema.value.body || formSchema.value.controls))
const addable = computed(() => props.schema.addable !== false)
const removable = computed(() => props.schema.removable !== false)
const draggable = computed(() => props.schema.draggable === true)
const minLength = computed(() => {
  const raw = Number(props.schema.minLength)
  return Number.isFinite(raw) && raw > 0 ? raw : 0
})
const maxLength = computed(() => {
  const raw = Number(props.schema.maxLength)
  return Number.isFinite(raw) && raw > 0 ? raw : 0
})
const labelField = computed(() => String(props.schema.labelField ?? 'label'))
const defaultLabel = computed(() =>
  props.schema.btnLabel != null && props.schema.btnLabel !== ''
    ? String(props.schema.btnLabel)
    : env.translate('SubForm.button'),
)
const addButtonText = computed(() =>
  props.schema.addButtonText != null && props.schema.addButtonText !== ''
    ? String(props.schema.addButtonText)
    : env.translate('SubForm.add'),
)
const placeholderText = computed(() =>
  props.schema.placeholder != null && props.schema.placeholder !== ''
    ? String(props.schema.placeholder)
    : env.translate('placeholder.empty'),
)
const dragTip = computed(() =>
  props.schema.draggableTip != null && props.schema.draggableTip !== ''
    ? String(props.schema.draggableTip)
    : '',
)

function stripTag(value: unknown): string {
  return String(value ?? '')
    .replace(/<[^>]*>/g, '')
    .trim()
}

function itemLabel(item: Record<string, unknown>): string {
  const ctx = { ...data.value, ...item }
  if (props.schema.btnLabel != null && props.schema.btnLabel !== '') {
    return filterTpl(String(props.schema.btnLabel), ctx)
  }
  const own = getByPath(item, labelField.value)
  if (own != null && own !== '') return stripTag(own)
  return defaultLabel.value
}

function writeValue(next: unknown) {
  if (!name.value) return
  fieldApi.setValue(name.value, next)
}

function pickDialogProps(source: SchemaObject): SchemaObject {
  const keys = [
    'title',
    'actions',
    'name',
    'size',
    'closeOnEsc',
    'closeOnOutside',
    'showErrorMsg',
    'showCloseButton',
    'bodyClassName',
    'body',
    'type',
    'form',
  ]
  const out: SchemaObject = {}
  for (const key of keys) {
    if (source[key] !== undefined) out[key] = source[key]
  }
  return out
}

function buildDialogSchema(): SchemaObject {
  const form = formSchema.value
  const picked = pickDialogProps(form)
  const dialog: SchemaObject = {
    type: 'dialog',
    ...(picked.title != null ? { title: picked.title } : {}),
    ...(picked.size != null ? { size: picked.size } : {}),
    ...(picked.actions != null ? { actions: picked.actions } : {}),
    ...(picked.closeOnEsc != null ? { closeOnEsc: picked.closeOnEsc } : {}),
    ...(picked.closeOnOutside != null ? { closeOnOutside: picked.closeOnOutside } : {}),
    ...(picked.showErrorMsg != null ? { showErrorMsg: picked.showErrorMsg } : {}),
    ...(picked.showCloseButton != null ? { showCloseButton: picked.showCloseButton } : {}),
    ...(picked.bodyClassName != null ? { bodyClassName: picked.bodyClassName } : {}),
  }
  const rest: SchemaObject = { ...form }
  for (const key of [
    'title',
    'actions',
    'name',
    'size',
    'closeOnEsc',
    'closeOnOutside',
    'showErrorMsg',
    'showCloseButton',
    'bodyClassName',
    'type',
  ]) {
    delete rest[key]
  }
  dialog.body = {
    type: 'form',
    canAccessSuperData: false,
    inheritData: false,
    ...rest,
  }
  return dialog
}

function dialogResultValues(result: Record<string, unknown>): Record<string, unknown> {
  const names = collectFormItems(bodyNodes.value).map((item) => String(item.name || '')).filter(Boolean)
  if (!names.length) return { ...result }
  const roots = new Set(names.map((item) => item.split('.')[0]))
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(result)) {
    if (roots.has(key)) out[key] = result[key]
  }
  return out
}

async function openEditor(item: Record<string, unknown> | undefined, editIndex?: number) {
  if (locked.value || !overlay) return
  const initialData = {
    ...data.value,
    ...(item || {}),
  }
  const result = await overlay.openDialog(buildDialogSchema(), initialData)
  if (!result || typeof result !== 'object' || Array.isArray(result)) return
  const values = dialogResultValues(result as Record<string, unknown>)
  if (multiple.value) {
    const next = Array.isArray(rawValue.value) ? [...(rawValue.value as Record<string, unknown>[])] : []
    const index = editIndex != null ? editIndex : item ? next.indexOf(item) : -1
    if (index >= 0 && index < next.length) next[index] = { ...next[index], ...values }
    else next.push({ ...values })
    writeValue(next)
  } else {
    const current =
      rawValue.value && typeof rawValue.value === 'object' && !Array.isArray(rawValue.value)
        ? (rawValue.value as Record<string, unknown>)
        : {}
    writeValue({ ...current, ...values })
  }
}

function openSingle() {
  if (locked.value) return
  const current =
    rawValue.value && typeof rawValue.value === 'object' && !Array.isArray(rawValue.value)
      ? (rawValue.value as Record<string, unknown>)
      : undefined
  void openEditor(current)
}

function canRemove(index: number): boolean {
  if (locked.value || !removable.value) return false
  if (minLength.value && items.value.length <= minLength.value) return false
  return index >= 0
}

function removeItem(index: number) {
  if (!canRemove(index)) return
  const next = (Array.isArray(rawValue.value) ? [...(rawValue.value as unknown[])] : [])
  next.splice(index, 1)
  writeValue(next)
}

function addItem() {
  if (locked.value || !addable.value) return
  if (maxLength.value && items.value.length >= maxLength.value) return
  void openEditor(undefined)
}

const valuesEl = ref<HTMLElement | null>(null)
useSortableDrag({
  target: () => valuesEl.value,
  enabled: () => multiple.value && draggable.value && !locked.value,
  deps: () => [items.value.length, multiple.value],
  options: () => ({
    animation: 150,
    handle: '.vamis-subform__value-dragbar',
    draggable: '.vamis-subform__value',
    ghostClass: 'vamis-subform__value--dragging',
    onEnd(event) {
      const moved = consumeSortableDrag(event)
      if (!moved || moved.from === moved.to) return
      const next = [...(Array.isArray(rawValue.value) ? (rawValue.value as unknown[]) : [])]
      if (moved.from < 0 || moved.from >= next.length) return
      const [item] = next.splice(moved.from, 1)
      next.splice(moved.to, 0, item)
      writeValue(next)
    },
  }),
})

const staticText = computed(() =>
  items.value.map((item) => itemLabel(item)).filter(Boolean).join(translateComponentRuntime(env, 'SubForm.staticSeparator')),
)

async function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  const type = action?.actionType
  if (type === 'clear') writeValue(multiple.value ? [] : undefined)
  else if (type === 'reset') {
    writeValue(pristine.value !== undefined ? pristine.value : props.schema.resetValue)
  } else if (type === 'setValue') {
    const raw = action.args && 'value' in action.args ? action.args.value : action.value
    writeValue(raw)
  }
}

const scopedApi = {
  get name() {
    return String(props.schema.id || props.schema.name || '')
  },
  type: 'input-sub-form',
  getData: () => ({ value: rawValue.value, ...(name.value ? { [name.value]: rawValue.value } : {}) }),
  setData(values: Record<string, unknown>) {
    if (!values || typeof values !== 'object') return
    if (Object.prototype.hasOwnProperty.call(values, 'value')) writeValue(values.value)
    else if (name.value && Object.prototype.hasOwnProperty.call(values, name.value)) {
      writeValue(values[name.value])
    }
  },
  doAction,
}
scoped?.register(scopedApi)
onBeforeUnmount(() => scoped?.unregister(scopedApi))
</script>

<template>
  <FormItem :schema="formItemSchema">
    <div v-if="isStatic && !staticSchema" class="vamis-subform__static">{{ staticText || '-' }}</div>
    <div
      v-else
      class="vamis-subform"
      :class="{ 'is-disabled': locked, 'is-multiple': multiple }"
    >
      <template v-if="multiple">
        <div
          v-if="items.length"
          ref="valuesEl"
          class="vamis-subform__values"
          :class="resolveClassName(schema.itemsClassName, data)"
        >
          <div
            v-for="(item, index) in items"
            :key="index"
            class="vamis-subform__value"
            :class="[
              { 'is-disabled': locked },
              resolveClassName(schema.itemClassName, data),
            ]"
          >
            <span v-if="draggable && items.length > 1" class="vamis-subform__value-dragbar">
              <VamisIcon name="drag-bar" />
            </span>
            <span class="vamis-subform__value-label">{{ itemLabel(item) }}</span>
            <a
              class="vamis-subform__value-edit"
              role="button"
              tabindex="0"
              :aria-label="env.translate('SubForm.editDetail')"
              @click.prevent="openEditor(item, index)"
              @keydown.enter.prevent="openEditor(item, index)"
            >
              <VamisIcon name="pencil" />
            </a>
            <a
              v-if="canRemove(index)"
              class="vamis-subform__value-del"
              role="button"
              tabindex="0"
              :aria-label="env.translate('delete')"
              @click.prevent="removeItem(index)"
              @keydown.enter.prevent="removeItem(index)"
            >
              <VamisClose />
            </a>
          </div>
        </div>
        <div v-else class="vamis-subform__placeholder">{{ placeholderText }}</div>
        <div
          v-if="addable || (draggable && items.length > 1 && dragTip)"
          class="vamis-subform__toolbar"
        >
          <button
            v-if="addable"
            type="button"
            class="vamis-subform__add-btn"
            :class="resolveClassName(schema.addButtonClassName, data)"
            :disabled="locked || (maxLength > 0 && items.length >= maxLength)"
            @click="addItem"
          >
            <VamisIcon name="plus" class="vamis-subform__add-icon" />
            <span>{{ addButtonText }}</span>
          </button>
          <span v-if="draggable && items.length > 1 && dragTip" class="vamis-subform__drag-tip">{{ dragTip }}</span>
        </div>
      </template>
      <template v-else>
        <div class="vamis-subform__values" :class="resolveClassName(schema.itemsClassName, data)">
          <div
            class="vamis-subform__value"
            :class="[
              { 'is-disabled': locked },
              resolveClassName(schema.itemClassName, data),
            ]"
            data-tooltip=""
            :title="env.translate('SubForm.editDetail')"
            role="button"
            tabindex="0"
            @click="openSingle"
            @keydown.enter.prevent="openSingle"
          >
            <span class="vamis-subform__value-label">{{ itemLabel(items[0] || {}) }}</span>
            <a class="vamis-subform__value-edit">
              <VamisIcon name="pencil" />
            </a>
          </div>
        </div>
      </template>
    </div>
  </FormItem>
</template>
