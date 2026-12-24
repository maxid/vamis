<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { VamisClear, VamisIcon } from '@maxid-open/vamis-ui'
import {
  createVamisEvent,
  eventEvalData,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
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
const locationValue = computed<{ address: string; lng?: number | string; lat?: number | string; vendor?: string } | null>(() => {
  const raw = rawValue.value
  if (!raw) return null
  if (typeof raw === 'string') return { address: raw }
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>
    const address = rec.address != null ? String(rec.address) : ''
    if (!address && rec.lng == null && rec.lat == null) return null
    return rec as { address: string; lng?: number | string; lat?: number | string; vendor?: string }
  }
  return null
})
const focused = ref(false)
const placeholderText = computed(() => {
  if (props.schema.onlySelectCurrentLoc) {
    const raw = props.schema.getLocationPlaceholder
    return raw != null && raw !== '' ? String(raw) : env.translate('LocationPicker.getLocation')
  }
  const raw = props.schema.placeholder
  return raw != null && raw !== '' ? String(raw) : env.translate('LocationPicker.placeholder')
})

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

async function commit(next: unknown) {
  if (locked.value) return
  if (!(await emitChange(next))) return
  if (name.value) fieldApi.setValue(name.value, next)
}

function onClear(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  void commit('')
}

function onClick() {
  if (locked.value) return
  // 真实地图选点依赖外部地图 JS SDK（百度/高德）与用户 ak，Vamis 不在线加载外部脚本；
  // 此处保持 Amis 输入框壳的焦点/占位/清空/值契约，地图弹层与地址解析不伪装实现。
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === ' ') {
    event.preventDefault()
    onClick()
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

const api = {
  name: String(props.schema.id || props.schema.name || ''),
  doAction,
  getValue: () => rawValue.value,
  getData: () => ({ value: rawValue.value, ...(name.value ? { [name.value]: rawValue.value } : {}) }),
}
scoped?.register(api as never)
onBeforeUnmount(() => scoped?.unregister(api as never))
</script>

<template>
  <FormItem :schema="schema">
    <div
      class="vamis-location-picker"
      :class="{
        'is-disabled': locked,
        'is-focused': focused,
      }"
      tabindex="0"
      role="button"
      :aria-disabled="locked || undefined"
      @click="onClick"
      @keydown="onKeydown"
      @focus="focused = true"
      @blur="focused = false"
    >
      <span v-if="locationValue" class="vamis-location-picker__value">{{ locationValue.address }}</span>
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
  </FormItem>
</template>
