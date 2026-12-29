<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { VamisClear, VamisIcon } from '@maxid-open/vamis-ui'
import {
  createVamisEvent,
  eventEvalData,
  filterTpl,
  formItemStatic,
  overlayContainerFrom,
  overlayIsMobile,
  runOnEvent,
  statusStaticOf,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import FormItem from '../FormItem.vue'
import VamisOverlay from '../../overlay/VamisOverlay.vue'
import VamisPopUp from '../../overlay/VamisPopUp.vue'
import LocationPickerMap, { type LocationPoint } from './location-picker/LocationPickerMap.vue'
import { LOCATION_PICKER_RUNTIME_LOCALES } from './LocationPicker.locale'

type LocationValue = LocationPoint & Record<string, unknown>

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
registerComponentRuntimeLocales(LOCATION_PICKER_RUNTIME_LOCALES)
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const data = useData()
const env = useEnv()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const pristine = name.value ? fieldApi.getValue(name.value) : props.schema.value
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const rawValue = computed(() => (name.value ? fieldApi.getValue(name.value) : props.schema.value))
const focused = ref(false)
const open = ref(false)
const draft = ref<unknown>(null)
const triggerEl = ref<HTMLElement | null>(null)
const popoverWidth = ref(0)

const isMobile = computed(() => overlayIsMobile(props.schema as never, env as never))
const overlayContainer = computed(() =>
  overlayContainerFrom({ popOverContainerSelector: props.schema.popOverContainerSelector }, env),
)
const vendor = computed(() => {
  const raw = props.schema.vendor
  return raw != null && raw !== '' ? String(raw) : 'baidu'
})
const ak = computed(() => {
  const raw = props.schema.ak != null ? filterTpl(String(props.schema.ak), data.value) : ''
  if (raw) return raw
  return String((env as { locationPickerAK?: string }).locationPickerAK || '')
})
const coordinatesType = computed(() => (props.schema.coordinatesType === 'gcj02' ? 'gcj02' : 'bd09'))
const onlySelectCurrentLoc = computed(() => props.schema.onlySelectCurrentLoc === true)
const autoSelectCurrentLoc = computed(() => props.schema.autoSelectCurrentLoc === true)
const hideViewControl = computed(() => props.schema.hideViewControl === true)

const isStatic = computed(() =>
  formItemStatic(
    props.schema,
    data.value,
    form?.isStatic?.() === true,
    statusStaticOf(props.schema, data.value),
  ),
)
const staticSchema = computed<Record<string, unknown>>(() => {
  const raw = props.schema.staticSchema
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {}
})
const staticEmbed = computed(() => staticSchema.value.embed === true)
const staticShowAddress = computed(() => staticSchema.value.showAddress !== false)
const staticShowGeoLoc = computed(() => staticSchema.value.showGeoLoc === true)
const staticMapStyle = computed<Record<string, string | number> | undefined>(() => {
  const raw = staticSchema.value.mapStyle
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, string | number>)
    : undefined
})
const staticPlaceholderText = computed(() =>
  props.schema.staticPlaceholder != null && props.schema.staticPlaceholder !== ''
    ? String(props.schema.staticPlaceholder)
    : '-',
)
/** 嵌入式静态地图需要自渲染地图；普通静态地址仍交给 FormItem 统一静态展示。 */
const formItemSchema = computed<SchemaObject>(() =>
  isStatic.value && staticEmbed.value ? { ...props.schema, static: false } : props.schema,
)

function normalizeLocation(raw: unknown): LocationValue | null {
  if (!raw) return null
  if (typeof raw === 'string') return { address: raw }
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>
    const address = rec.address != null ? String(rec.address) : ''
    if (!address && rec.lng == null && rec.lat == null) return null
    return { ...rec, address } as LocationValue
  }
  return null
}

const locationValue = computed<LocationValue | null>(() => normalizeLocation(rawValue.value))
const draftLocation = computed<LocationValue | null>(() => normalizeLocation(draft.value))
const displayAddress = computed(() => locationValue.value?.address || '')

const placeholderText = computed(() => {
  if (props.schema.onlySelectCurrentLoc) {
    const raw = props.schema.getLocationPlaceholder
    return raw != null && raw !== '' ? String(raw) : env.translate('LocationPicker.getLocation')
  }
  const raw = props.schema.placeholder
  return raw != null && raw !== '' ? String(raw) : env.translate('LocationPicker.placeholder')
})

const unsupportedText = computed(() =>
  translateComponentRuntime(env, 'LocationPicker.runtime.unsupportedVendor', {
    data: { vendor: vendor.value },
    fallback: '{{vendor}} 地图控件不支持',
  }),
)

function normalizeVendorValue(raw: unknown): unknown {
  if (!raw) return raw
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return { ...(raw as Record<string, unknown>), vendor: vendor.value }
  }
  return raw
}

async function emitChange(next: unknown): Promise<boolean> {
  const payload = { ...data.value, value: next, ...(name.value ? { [name.value]: next } : {}) }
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
  return !event.prevented
}

async function commit(next: unknown): Promise<boolean> {
  if (locked.value) return false
  if (!(await emitChange(next))) return false
  if (name.value) fieldApi.setValue(name.value, next)
  return true
}

function closePicker() {
  open.value = false
}

function toggleOpen() {
  if (locked.value) return
  if (open.value) {
    closePicker()
    return
  }
  draft.value = rawValue.value
  popoverWidth.value = triggerEl.value?.offsetWidth || 0
  open.value = true
}

function onClear(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  void commit('')
}

function onMapChange(next: unknown) {
  if (locked.value) return
  const normalized = normalizeVendorValue(next)
  if (isMobile.value) {
    draft.value = normalized
    return
  }
  void commit(normalized)
}

async function onMobileConfirm() {
  const next = draft.value != null ? draft.value : ''
  await commit(next)
  closePicker()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === ' ' && event.target === event.currentTarget) {
    event.preventDefault()
    toggleOpen()
  }
}

function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  if (locked.value) return
  const type = action?.actionType
  if (type === 'clear') {
    if (name.value) fieldApi.setValue(name.value, '')
  } else if (type === 'reset') {
    const resetValue = props.schema.resetValue !== undefined ? props.schema.resetValue : pristine
    if (name.value) fieldApi.setValue(name.value, resetValue ?? '')
  } else if (type === 'setValue' && name.value) {
    fieldApi.setValue(name.value, action.args?.value ?? action.value)
  }
}

/**
 * 内置 setValue 动作会调用目标组件 setData；对象值会被拆成字段对象传入，
 * 因此同时接受 `{ value }`、`{ [name] }` 以及直接位置对象（docs setValue 示例）。
 */
function setData(values: Record<string, unknown>) {
  if (!values || typeof values !== 'object' || !name.value) return
  if (Object.prototype.hasOwnProperty.call(values, 'value')) {
    fieldApi.setValue(name.value, values.value)
    return
  }
  if (Object.prototype.hasOwnProperty.call(values, name.value)) {
    fieldApi.setValue(name.value, values[name.value])
    return
  }
  if (
    Object.prototype.hasOwnProperty.call(values, 'address') ||
    Object.prototype.hasOwnProperty.call(values, 'lng') ||
    Object.prototype.hasOwnProperty.call(values, 'lat')
  ) {
    fieldApi.setValue(name.value, values)
  }
}

function makeApi(id: string) {
  return {
    name: id,
    doAction,
    setData,
    getValue: () => rawValue.value,
    getData: () => ({ value: rawValue.value, ...(name.value ? { [name.value]: rawValue.value } : {}) }),
  }
}
const scopedId = String(props.schema.id || '')
const apis = [
  scopedId ? makeApi(scopedId) : null,
  name.value && name.value !== scopedId ? makeApi(name.value) : null,
].filter(Boolean) as ReturnType<typeof makeApi>[]
for (const api of apis) scoped?.register(api as never)
onBeforeUnmount(() => {
  for (const api of apis) scoped?.unregister(api as never)
})
</script>

<template>
  <FormItem :schema="formItemSchema">
    <div
      v-if="isStatic && staticEmbed"
      class="vamis-form-static vamis-location-picker__static-embed"
    >
      <div class="vamis-location-control">
        <template v-if="locationValue">
          <div v-if="staticShowAddress" class="vamis-location-control__address">
            {{ locationValue.address }}
          </div>
          <LocationPickerMap
            :ak="ak"
            :value="locationValue"
            :coordinates-type="coordinatesType"
            :only-select-current-loc="true"
            :auto-select-current-loc="false"
            :hide-view-control="hideViewControl"
            :show-sug="false"
            :show-geo-loc="staticShowGeoLoc"
            :map-style="staticMapStyle"
          />
        </template>
        <span v-else class="vamis-form-static__placeholder">{{ staticPlaceholderText }}</span>
      </div>
    </div>
    <div
      v-else-if="!isStatic"
      class="vamis-location-picker-wrap"
      :class="{ 'is-mobile': isMobile }"
    >
      <div
        ref="triggerEl"
        class="vamis-location-picker"
        :class="{
          'is-disabled': locked,
          'is-focused': focused,
          'is-active': open,
          'is-mobile': isMobile,
        }"
        tabindex="0"
        role="button"
        :aria-disabled="locked || undefined"
        :aria-expanded="open"
        @click="toggleOpen"
        @keydown="onKeydown"
        @focus="focused = true"
        @blur="focused = false"
      >
        <span v-if="locationValue" class="vamis-location-picker__value">{{ displayAddress }}</span>
        <span v-else class="vamis-location-picker__placeholder">{{ placeholderText }}</span>
        <button
          v-if="schema.clearable && !locked && locationValue"
          type="button"
          class="vamis-location-picker__clear"
          :aria-label="env.translate('clear')"
          @mousedown.prevent
          @click="onClear"
        >
          <VamisClear />
        </button>
        <span class="vamis-location-picker__toggler">
          <VamisIcon name="location" />
        </span>
      </div>

      <VamisOverlay
        v-if="!isMobile"
        :show="open"
        :target="triggerEl"
        :container="overlayContainer"
        layer-class="vamis-overlay--popover"
      >
        <div
          class="vamis-location-picker__popover"
          :style="popoverWidth ? { width: `${popoverWidth}px` } : undefined"
        >
          <template v-if="vendor === 'baidu'">
            <LocationPickerMap
              :ak="ak"
              :value="locationValue"
              :coordinates-type="coordinatesType"
              :only-select-current-loc="onlySelectCurrentLoc"
              :auto-select-current-loc="autoSelectCurrentLoc"
              :hide-view-control="hideViewControl"
              :show-sug="true"
              @change="onMapChange"
            />
          </template>
          <div
            v-else
            class="vamis-location-picker__unsupported"
            role="alert"
          >{{ unsupportedText }}</div>
        </div>
      </VamisOverlay>

      <VamisPopUp
        v-if="isMobile"
        :show="open"
        :height="460"
        :container="overlayContainer"
        panel-class-name="vamis-location-picker__popup"
        @cancel="closePicker"
        @confirm="onMobileConfirm"
      >
        <div class="vamis-location-picker__popup-inner">
          <template v-if="vendor === 'baidu'">
            <LocationPickerMap
              :ak="ak"
              :value="draftLocation"
              :coordinates-type="coordinatesType"
              :only-select-current-loc="onlySelectCurrentLoc"
              :auto-select-current-loc="autoSelectCurrentLoc"
              :hide-view-control="hideViewControl"
              :show-sug="true"
              @change="onMapChange"
            />
          </template>
          <div
            v-else
            class="vamis-location-picker__unsupported"
            role="alert"
          >{{ unsupportedText }}</div>
        </div>
      </VamisPopUp>
    </div>
  </FormItem>
</template>
