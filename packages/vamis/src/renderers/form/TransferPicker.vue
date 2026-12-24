<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import {
  Button,
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  VamisIcon,
} from '@maxid-open/vamis-ui'
import {
  createVamisEvent,
  dialogSizeClass,
  eventEvalData,
  getByPath,
  resolveClassName,
  runOnEvent,
  setByPathCopy,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useOverlayOwner,
  useScope,
  useScoped,
  type OptionItem,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue } from '../../formContext'
import NestedFormScope from '../../NestedFormScope.vue'
import FormItem from '../FormItem.vue'
import Transfer from './Transfer.vue'
import TabsTransfer from './TabsTransfer.vue'
import {
  normalizeOptions,
  optionValuesEqual,
  parseJoined,
} from '../../options'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean; tabs?: boolean }>()
const data = useData()
const env = useEnv()
const fieldApi = useFieldValue(() => props.schema)
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()
const overlayOwner = useOverlayOwner()
const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const rawValue = computed(() => (name.value ? fieldApi.getValue(name.value) : props.schema.value))
const pristine = ref<unknown>(rawValue.value)
const joinValues = computed(() => props.schema.joinValues !== false)
const delimiter = computed(() => String(props.schema.delimiter ?? ','))
const labelField = computed(() => String(props.schema.labelField || 'label'))
const valueField = computed(() => String(props.schema.valueField || 'value'))
const locked = computed(
  () => props.disabled || props.schema.disabled === true || props.schema.readOnly === true,
)

const allRawOptions = computed<unknown[]>(() => {
  const raw = props.schema.options
  if (!Array.isArray(raw)) return []
  if (!props.tabs) return raw
  const hasTabs = raw.some(
    (item) => item && typeof item === 'object' && !Array.isArray(item) && Array.isArray((item as SchemaObject).children),
  )
  if (!hasTabs) return raw
  const out: unknown[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const tab = item as SchemaObject
    if (tab.visible === false) continue
    if (Array.isArray(tab.children)) out.push(...tab.children)
  }
  return out
})
function flattenLeafOptions(list: OptionItem[]): OptionItem[] {
  const out: OptionItem[] = []
  for (const item of list) {
    if (item.children?.length) out.push(...flattenLeafOptions(item.children))
    else out.push(item)
  }
  return out
}
const flatOptions = computed<OptionItem[]>(() =>
  flattenLeafOptions(normalizeOptions(allRawOptions.value, labelField.value, valueField.value)),
)
const selectedValues = computed(() =>
  parseJoined(rawValue.value, true, joinValues.value, delimiter.value).filter(
    (value) => value !== undefined,
  ),
)
const selectedItems = computed<OptionItem[]>(() =>
  selectedValues.value.map((value) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const rec = value as Record<string, unknown>
      return {
        ...rec,
        label: String(rec[labelField.value] ?? rec.label ?? rec.value ?? ''),
        value: rec[valueField.value] ?? rec.value ?? value,
      } as OptionItem
    }
    const hit = flatOptions.value.find((item) =>
      optionValuesEqual(item.value, value, valueField.value),
    )
    if (hit) return hit
    return { label: String(value ?? ''), value }
  }),
)
const maxTagCount = computed(() => {
  const raw = Number(props.schema.maxTagCount)
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0
})
const folded = computed(() => {
  const items = selectedItems.value
  if (!maxTagCount.value || items.length <= maxTagCount.value) {
    return { visible: items, rest: [] as OptionItem[] }
  }
  return {
    visible: items.slice(0, maxTagCount.value),
    rest: items.slice(maxTagCount.value),
  }
})
const placeholderText = computed(() =>
  props.schema.placeholder != null && props.schema.placeholder !== ''
    ? String(props.schema.placeholder)
    : env.translate('Select.placeholder'),
)

const open = ref(false)
const overflowOpen = ref(false)
const draftKey = ref(0)
const draftRow = ref<Record<string, unknown>>({})
function noopPersist() {}

const draftSchema = computed<SchemaObject>(() => ({
  ...props.schema,
  type: props.tabs ? 'tabs-transfer' : 'transfer',
  id: undefined,
  onEvent: undefined,
  initApi: undefined,
  label: undefined,
  inline: false,
  disabled: false,
}))
const pickerDialogSize = computed(() => dialogSizeClass({ size: props.schema.pickerSize || '' }))

async function emitNamed(eventName: 'focus' | 'blur') {
  const payload = {
    ...data.value,
    value: rawValue.value,
    ...(name.value ? { [name.value]: rawValue.value } : {}),
  }
  const event = createVamisEvent(eventName, payload)
  await runOnEvent(props.schema, eventName, {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
}

function openPicker() {
  if (locked.value) return
  const next: Record<string, unknown> = {}
  if (name.value) {
    draftRow.value = setByPathCopy({}, name.value, rawValue.value)
  } else {
    draftRow.value = next
  }
  draftKey.value += 1
  open.value = true
  void emitNamed('focus')
}

function cancelPicker() {
  if (!open.value) return
  open.value = false
  void emitNamed('blur')
}

function onDialogToggle(value: boolean) {
  if (value) open.value = true
  else cancelPicker()
}

function draftValue(): unknown {
  if (!name.value) return rawValue.value
  return getByPath(draftRow.value, name.value)
}

async function commitValue(next: unknown) {
  const values = parseJoined(next, true, joinValues.value, delimiter.value).filter(
    (value) => value !== undefined,
  )
  const items = values.map((value) => {
    const hit = flatOptions.value.find((item) =>
      optionValuesEqual(item.value, value, valueField.value),
    )
    return hit || (value && typeof value === 'object' ? value : { label: String(value ?? ''), value })
  })
  const payload = {
    ...data.value,
    value: next,
    item: items[0] ?? null,
    items: flatOptions.value,
    options: flatOptions.value,
    selectedItems: items,
    ...(name.value ? { [name.value]: next } : {}),
  }
  const event = createVamisEvent('change', payload)
  await runOnEvent(props.schema, 'change', {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  if (event.prevented) return false
  if (name.value) fieldApi.setValue(name.value, next)
  return true
}

async function confirmPicker() {
  if (locked.value) return
  const next = draftValue()
  const ok = await commitValue(next)
  if (!ok) return
  open.value = false
  void emitNamed('blur')
}

async function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  const type = action?.actionType
  if (type === 'clear') await commitValue('')
  else if (type === 'reset') {
    const base =
      pristine.value !== undefined
        ? pristine.value
        : props.schema.resetValue !== undefined
          ? props.schema.resetValue
          : ''
    await commitValue(base)
  } else if (type === 'setValue') {
    const raw = action.args && 'value' in action.args ? action.args.value : action.value
    await commitValue(raw)
  }
}

const scopedApi = {
  get name() {
    return String(props.schema.id || props.schema.name || '')
  },
  type: props.tabs ? 'tabs-transfer-picker' : 'transfer-picker',
  getData: () => ({ value: rawValue.value, ...(name.value ? { [name.value]: rawValue.value } : {}) }),
  setData(values: Record<string, unknown>) {
    if (!values || typeof values !== 'object') return
    const next = Object.prototype.hasOwnProperty.call(values, 'value')
      ? values.value
      : name.value
        ? values[name.value]
        : undefined
    if (next !== undefined && name.value) fieldApi.setValue(name.value, next)
  },
  doAction,
}
scoped?.register(scopedApi)
onBeforeUnmount(() => scoped?.unregister(scopedApi))
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-transfer-picker">
      <div
        class="vamis-picker__control vamis-transfer-picker__control"
        :class="[
          {
            'is-disabled': locked,
            'is-active': open,
            [`vamis-transfer-picker__control--border-${schema.borderMode || 'full'}`]: true,
          },
        ]"
        role="combobox"
        aria-haspopup="dialog"
        :aria-expanded="open"
        :tabindex="locked ? -1 : 0"
        @click="openPicker"
        @keydown.enter.prevent="openPicker"
        @keydown.space.prevent="openPicker"
      >
        <div class="vamis-picker__value-wrap">
          <span v-if="!selectedItems.length" class="vamis-picker__placeholder">
            {{ placeholderText }}
          </span>
          <span
            v-for="(item, i) in folded.visible"
            :key="`${String(item.value)}-${i}`"
            class="vamis-picker__tag"
            :title="String(item.label)"
          >
            <span class="vamis-picker__tag-label">{{ item.label }}</span>
          </span>
          <span
            v-if="folded.rest.length"
            class="vamis-picker__tag vamis-transfer-picker__more"
            @mouseenter="overflowOpen = true"
            @mouseleave="overflowOpen = false"
          >
            +{{ folded.rest.length }}
            <div v-if="overflowOpen" class="vamis-transfer-picker__overflow" role="tooltip">
              <span
                v-for="item in folded.rest"
                :key="String(item.value)"
                class="vamis-picker__tag"
              >{{ item.label }}</span>
            </div>
          </span>
        </div>
        <button
          type="button"
          class="vamis-transfer-picker__icon"
          :aria-label="schema.label ? String(schema.label) : env.translate('Select.placeholder')"
          :disabled="locked"
          @click.stop="openPicker"
        >
          <VamisIcon name="pencil" />
        </button>
      </div>

      <Dialog :open="open" @update:open="onDialogToggle">
        <DialogContent
          class="vamis-transfer-picker__dialog"
          :class="pickerDialogSize"
          :data-vamis-overlay-owner="overlayOwner || undefined"
        >
          <DialogHeader class="vamis-transfer-picker__dialog-header">
            <DialogTitle>{{ env.translate('Select.placeholder') }}</DialogTitle>
            <DialogCloseButton :label="env.translate('Dialog.close')" />
          </DialogHeader>
          <div class="vamis-transfer-picker__dialog-body">
            <NestedFormScope :key="draftKey" :row="draftRow" :persist="noopPersist">
              <TabsTransfer
                v-if="tabs"
                :schema="draftSchema"
                :disabled="disabled"
                embedded
              />
              <Transfer
                v-else
                :schema="draftSchema"
                :disabled="disabled"
                embedded
              />
            </NestedFormScope>
          </div>
          <DialogFooter class="vamis-transfer-picker__dialog-footer">
            <Button type="button" variant="outline" @click="cancelPicker">
              {{ env.translate('cancel') }}
            </Button>
            <Button type="button" @click="confirmPicker">
              {{ env.translate('confirm') }}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  </FormItem>
</template>
