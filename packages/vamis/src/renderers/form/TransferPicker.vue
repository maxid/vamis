<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Button,
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  VamisClose,
  VamisIcon,
} from '@maxid-open/vamis-ui'
import {
  countVisibleTagsByWidth,
  createVamisEvent,
  dialogSizeClass,
  eventEvalData,
  getByPath,
  isApiOutdated,
  isEffectiveApi,
  overlayContainerFrom,
  overlayIsMobile,
  requestApi,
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
import VamisPopUp from '../../overlay/VamisPopUp.vue'
import VamisTooltipLayer from '../../overlay/VamisTooltipLayer.vue'
import Transfer from './Transfer.vue'
import TabsTransfer from './TabsTransfer.vue'
import {
  isOptionsVariableSource,
  normalizeOptions,
  optionValuesEqual,
  optionsFromPayload,
  parseJoined,
  resolveOptionsSource,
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
const controlEl = ref<HTMLElement | null>(null)
const valueWrapEl = ref<HTMLElement | null>(null)
const measureEl = ref<HTMLElement | null>(null)
const overflowEl = ref<HTMLElement | null>(null)
const visibleByWidth = ref(Number.POSITIVE_INFINITY)
const overflowTip = ref(false)
const remoteOptions = ref<unknown[] | null>(null)
let overflowHideTimer: ReturnType<typeof setTimeout> | undefined
let foldObserver: ResizeObserver | undefined
let sourceSeq = 0
const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const isMobile = computed(() => overlayIsMobile(props.schema, env))
const overlayContainer = computed(() =>
  overlayContainerFrom({ popOverContainerSelector: props.schema.popOverContainerSelector }, env),
)
const rawValue = computed(() => (name.value ? fieldApi.getValue(name.value) : props.schema.value))
const pristine = ref<unknown>(rawValue.value)
const joinValues = computed(() => props.schema.joinValues !== false)
const delimiter = computed(() => String(props.schema.delimiter ?? ','))
const labelField = computed(() => String(props.schema.labelField || 'label'))
const valueField = computed(() => String(props.schema.valueField || 'value'))
const locked = computed(
  () => props.disabled || props.schema.disabled === true || props.schema.readOnly === true,
)

const resolvedRawOptions = computed<unknown[]>(() => {
  if (remoteOptions.value !== null) return remoteOptions.value
  return Array.isArray(props.schema.options) ? props.schema.options : []
})
const allRawOptions = computed<unknown[]>(() => {
  const raw = resolvedRawOptions.value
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
const foldTags = computed(() => maxTagCount.value > 0)
const visibleSelected = computed(() => {
  const items = selectedItems.value
  if (!foldTags.value) return items
  const cap = Math.min(maxTagCount.value, items.length)
  if (!Number.isFinite(visibleByWidth.value)) return items.slice(0, cap)
  return items.slice(0, Math.max(0, Math.min(cap, visibleByWidth.value)))
})
const restSelected = computed(() => selectedItems.value.slice(visibleSelected.value.length))
const overflowTooltip = computed(() => {
  const pop = props.schema.overflowTagPopover
  const extra =
    pop && typeof pop === 'object' && !Array.isArray(pop) ? { ...(pop as Record<string, unknown>) } : {}
  delete extra.children
  delete extra.content
  const extraClass = extra.tooltipClassName != null ? String(extra.tooltipClassName) : ''
  delete extra.tooltipClassName
  return {
    placement: 'top',
    showArrow: false,
    enterable: true,
    offset: [0, -10],
    ...extra,
    tooltipClassName: ['vamis-picker-overflow', 'vamis-transfer-picker-overflow', extraClass]
      .filter(Boolean)
      .join(' '),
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
  options: resolvedRawOptions.value,
  source: undefined,
}))
const pickerDialogSize = computed(() => dialogSizeClass({ size: props.schema.pickerSize || '' }))

async function loadSource() {
  const source = props.schema.source
  if (!source) {
    remoteOptions.value = null
    return
  }
  if (isOptionsVariableSource(source)) {
    const resolved = resolveOptionsSource(source, data.value)
    remoteOptions.value = Array.isArray(resolved) ? resolved : []
    return
  }
  if (
    !isEffectiveApi(
      source as never,
      data.value,
      props.schema.initFetch as boolean | undefined,
      props.schema.initFetchOn as string | undefined,
    )
  ) {
    return
  }
  const seq = ++sourceSeq
  try {
    const result = await requestApi(source as never, { env, data: data.value, reason: 'init' })
    if (seq !== sourceSeq || result.skipped || !result.ok) return
    const payload = optionsFromPayload(result.data)
    if (Array.isArray(payload.list)) remoteOptions.value = payload.list
  } catch (error) {
    if (seq !== sourceSeq) return
    env.notify('error', error instanceof Error ? error.message : env.translate('Transfer.runtime.searchFailed'))
  }
}

function measureTags() {
  const wrap = valueWrapEl.value
  const measure = measureEl.value
  if (!foldTags.value || isMobile.value || !wrap || !measure) {
    visibleByWidth.value = Number.POSITIVE_INFINITY
    return
  }
  const width = wrap.clientWidth || 0
  if (!(width > 0)) return
  const chips = Array.from(measure.querySelectorAll<HTMLElement>('[data-fold-chip]'))
  const more = measure.querySelector<HTMLElement>('[data-fold-more]')
  visibleByWidth.value = countVisibleTagsByWidth({
    containerWidth: width,
    itemWidths: chips.map((el) => el.offsetWidth || 0),
    moreWidth: Math.max(more?.offsetWidth || 30, 30),
    gap: 4,
    chipGap: 4,
    maxVisibleCount: maxTagCount.value,
  })
}

function scheduleMeasure() {
  void nextTick(measureTags)
  setTimeout(measureTags, 0)
}

function showOverflow() {
  if (overflowHideTimer) clearTimeout(overflowHideTimer)
  overflowTip.value = true
}

function hideOverflow() {
  if (overflowHideTimer) clearTimeout(overflowHideTimer)
  overflowHideTimer = setTimeout(() => {
    overflowTip.value = false
  }, 80)
}

async function removeSelectedTag(index: number, event?: MouseEvent) {
  event?.stopPropagation()
  event?.preventDefault()
  if (locked.value) return
  const items = selectedItems.value.filter((_, idx) => idx !== index)
  const next = joinValues.value
    ? items.map((item) => String(item[valueField.value] ?? item.value ?? '')).join(delimiter.value)
    : props.schema.extractValue === true
      ? items.map((item) => item[valueField.value] ?? item.value)
      : items
  await commitValue(next)
}

async function removeRestTag(target: OptionItem, event: MouseEvent) {
  const index = selectedItems.value.findIndex((item) =>
    optionValuesEqual(item.value, target.value, valueField.value),
  )
  if (index >= 0) await removeSelectedTag(index, event)
}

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

watch(
  () => [props.schema.source, data.value] as const,
  (curr, prev) => {
    if (!prev || curr[0] !== prev[0]) {
      void loadSource()
      return
    }
    const source = curr[0]
    if (isOptionsVariableSource(source) || isOptionsVariableSource(prev[0])) {
      let before = ''
      let after = ''
      try {
        before = JSON.stringify(resolveOptionsSource(prev[0], prev[1] || {}))
        after = JSON.stringify(resolveOptionsSource(source, curr[1] || {}))
      } catch {
        before = after = ''
      }
      if (before !== after) void loadSource()
      return
    }
    if (isApiOutdated(prev[0] as never, curr[0] as never, prev[1] || {}, curr[1] || {})) {
      void loadSource()
    }
  },
  { deep: true },
)

watch(
  () => [selectedItems.value, maxTagCount.value, isMobile.value] as const,
  scheduleMeasure,
  { deep: true },
)

onMounted(() => {
  void loadSource()
  if (typeof window !== 'undefined') window.addEventListener('resize', scheduleMeasure)
  if (typeof ResizeObserver !== 'undefined' && controlEl.value) {
    foldObserver = new ResizeObserver(scheduleMeasure)
    foldObserver.observe(controlEl.value)
  }
  scheduleMeasure()
})

onBeforeUnmount(() => {
  if (overflowHideTimer) clearTimeout(overflowHideTimer)
  foldObserver?.disconnect()
  foldObserver = undefined
  if (typeof window !== 'undefined') window.removeEventListener('resize', scheduleMeasure)
})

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
        ref="controlEl"
        class="vamis-picker__control vamis-transfer-picker__control"
        :class="[
          {
            'is-disabled': locked,
            'is-active': open,
            'is-mobile': isMobile,
            'is-fold': foldTags,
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
        <div ref="valueWrapEl" class="vamis-picker__value-wrap">
          <span v-if="!selectedItems.length" class="vamis-picker__placeholder">
            {{ placeholderText }}
          </span>
          <span
            v-for="(item, i) in visibleSelected"
            :key="`${String(item.value)}-${i}`"
            class="vamis-picker__tag"
            :title="String(item.label)"
          >
            <span class="vamis-picker__tag-label">{{ item.label }}</span>
            <button
              v-if="!locked"
              type="button"
              class="vamis-picker__tag-remove"
              :aria-label="env.translate('Select.clear')"
              @click="removeSelectedTag(i, $event)"
            ><VamisClose /></button>
          </span>
          <span
            v-if="restSelected.length"
            ref="overflowEl"
            class="vamis-picker__tag vamis-transfer-picker__more"
            @mouseenter="showOverflow"
            @mouseleave="hideOverflow"
          >+ {{ restSelected.length }} ...</span>
        </div>
        <div
          v-if="foldTags"
          ref="measureEl"
          class="vamis-picker__value-measure vamis-transfer-picker__value-measure"
          aria-hidden="true"
        >
          <span
            v-for="(item, i) in selectedItems"
            :key="`measure-${String(item.value)}-${i}`"
            class="vamis-picker__tag"
            data-fold-chip
          >
            <span class="vamis-picker__tag-label">{{ item.label }}</span>
            <button v-if="!locked" type="button" class="vamis-picker__tag-remove"><VamisClose /></button>
          </span>
          <span class="vamis-picker__tag vamis-transfer-picker__more" data-fold-more>+ 00 ...</span>
        </div>
        <button
          v-if="!isMobile"
          type="button"
          class="vamis-transfer-picker__icon"
          :aria-label="schema.label ? String(schema.label) : env.translate('Select.placeholder')"
          :disabled="locked"
          @click.stop="openPicker"
        >
          <VamisIcon name="pencil" />
        </button>
        <span
          v-else
          class="vamis-transfer-picker__arrow"
          aria-hidden="true"
        >
          <VamisIcon name="right-arrow-bold" />
        </span>
      </div>

      <VamisTooltipLayer
        :show="overflowTip && restSelected.length > 0"
        :target="overflowEl"
        :container="overlayContainer"
        :tooltip="overflowTooltip"
        :data="data"
        @enter="showOverflow"
        @leave="hideOverflow"
      >
        <template #body>
          <div class="vamis-picker-overflow__grid vamis-transfer-picker-overflow__grid">
            <span
              v-for="(item, idx) in restSelected"
              :key="`rest-${String(item.value)}-${idx}`"
              class="vamis-picker__tag"
            >
              <span class="vamis-picker__tag-label">{{ item.label }}</span>
              <button
                v-if="!locked"
                type="button"
                class="vamis-picker__tag-remove"
                :aria-label="env.translate('Select.clear')"
                @mousedown.prevent
                @click="removeRestTag(item, $event)"
              ><VamisClose /></button>
            </span>
          </div>
        </template>
      </VamisTooltipLayer>

      <Dialog v-if="!isMobile" :open="open" @update:open="onDialogToggle">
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

      <VamisPopUp
        v-if="isMobile"
        :show="open"
        :height="400"
        :container="overlayContainer"
        panel-class-name="vamis-transfer-picker__popup"
        @cancel="cancelPicker"
        @confirm="confirmPicker"
      >
        <div class="vamis-transfer-picker__popup-body">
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
      </VamisPopUp>
    </div>
  </FormItem>
</template>
