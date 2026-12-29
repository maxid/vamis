<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { Input } from '@maxid-open/vamis-ui'
import { registerComponentRuntimeLocales } from '../../component-runtime-locale'
import { INPUT_CITY_RUNTIME_LOCALES } from './InputCity.locale'
import {
  createVamisEvent,
  eventEvalData,
  overlayIsMobile,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type OptionItem,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import CitySelect from './city/CitySelect.vue'
import CityAreaMobile from './city/CityAreaMobile.vue'
import {
  cityChildren,
  cityNameOf,
  cityProvinceOptions,
  districtChildren,
  emptyCityState,
  formatCityDisplay,
  getCityFromCode,
} from './city/city'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
registerComponentRuntimeLocales(INPUT_CITY_RUNTIME_LOCALES)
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
const allowCity = computed(() => props.schema.allowCity !== false)
const allowDistrict = computed(() => props.schema.allowDistrict !== false)
const allowStreet = computed(() => props.schema.allowStreet === true)
const searchable = computed(() => props.schema.searchable === true)
const delimiter = computed(() => (props.schema.delimiter != null ? String(props.schema.delimiter) : ','))
const rawValue = computed(() => (name.value ? fieldApi.getValue(name.value) : props.schema.value))
const isMobile = computed(() => overlayIsMobile(props.schema as never, env as never))
const staticDisplay = computed(() => formatCityDisplay(rawValue.value, delimiter.value))

const state = reactive(emptyCityState())
const streetDraft = ref('')

function syncIn(raw: unknown) {
  const next = getCityFromCode(raw, delimiter.value)
  Object.assign(state, next)
  streetDraft.value = next.street
}

watch(rawValue, (raw) => syncIn(raw), { immediate: true })

const provinceOptions = computed<OptionItem[]>(() => cityProvinceOptions())
const cityOptions = computed<OptionItem[]>(() => {
  if (!state.provinceCode) return []
  return cityChildren(state.provinceCode).map((code) => ({ label: cityNameOf(code), value: code }))
})
const districtOptions = computed<OptionItem[]>(() => {
  if (!state.cityCode || !allowDistrict.value) return []
  return districtChildren(state.provinceCode, state.cityCode).map((code) => ({
    label: cityNameOf(code),
    value: code,
  }))
})

function currentOutValue(): unknown {
  const extract = props.schema.extractValue !== undefined ? !!props.schema.extractValue : props.schema.joinValues !== false
  if (extract) {
    if (!state.code) return ''
    if (allowStreet.value && state.street) return [state.code, state.street].join(delimiter.value)
    return String(state.code)
  }
  return {
    code: state.code,
    provinceCode: state.provinceCode,
    province: state.province,
    cityCode: state.cityCode,
    city: state.city,
    districtCode: state.districtCode,
    district: state.district,
    street: state.street,
  }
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

async function syncOut() {
  if (locked.value) return
  const next = currentOutValue()
  if (!(await emitChange(next))) return
  if (name.value) fieldApi.setValue(name.value, next)
}

/** 移动端 CityArea 确认时已计算完整值，这里统一走 change 事件与表单写入。 */
async function onMobileCommit(next: unknown) {
  if (locked.value) return
  if (!(await emitChange(next))) return
  if (name.value) fieldApi.setValue(name.value, next)
}

function onProvince(code: number | string) {
  if (locked.value) return
  const numeric = Number(code)
  Object.assign(state, {
    province: cityNameOf(numeric),
    provinceCode: numeric,
    city: '',
    cityCode: 0,
    district: '',
    districtCode: 0,
    street: '',
    code: numeric,
  })
  streetDraft.value = ''
  void syncOut()
}

function onCity(code: number | string) {
  if (locked.value) return
  const numeric = Number(code)
  if (numeric % 100) {
    Object.assign(state, {
      cityCode: numeric,
      district: cityNameOf(numeric),
      districtCode: numeric,
      street: '',
      code: numeric,
    })
  } else {
    Object.assign(state, {
      city: cityNameOf(numeric),
      cityCode: numeric,
      district: '',
      districtCode: 0,
      street: '',
      code: numeric,
    })
  }
  streetDraft.value = ''
  void syncOut()
}

function onDistrict(code: number | string) {
  if (locked.value) return
  const numeric = Number(code)
  Object.assign(state, {
    district: cityNameOf(numeric),
    districtCode: numeric,
    street: '',
    code: numeric,
  })
  streetDraft.value = ''
  void syncOut()
}

function onStreetInput(value: string | number) {
  streetDraft.value = String(value || '')
}

function onStreetEnd() {
  if (locked.value) return
  state.street = streetDraft.value
  void syncOut()
}

async function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  const type = action?.actionType
  if (type === 'clear') {
    if (name.value) fieldApi.setValue(name.value, '')
    return
  }
  if (type === 'reset') {
    const resetValue = props.schema.resetValue !== undefined ? props.schema.resetValue : pristine
    if (name.value) fieldApi.setValue(name.value, resetValue ?? '')
    return
  }
  if (type === 'setValue' && name.value) {
    fieldApi.setValue(name.value, action.args?.value ?? action.value)
  }
}

/** 内置 setValue 动作会调用目标组件 setData（{ value }）；与 doAction setValue 同语义。 */
function setData(values: Record<string, unknown>) {
  if (!values || typeof values !== 'object' || !('value' in values)) return
  if (name.value) fieldApi.setValue(name.value, values.value)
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
  <FormItem :schema="schema" :static-display="staticDisplay">
    <CityAreaMobile
      v-if="isMobile"
      :model-value="rawValue"
      :allow-city="allowCity"
      :allow-district="allowDistrict"
      :allow-street="allowStreet"
      :extract-value="schema.extractValue"
      :join-values="schema.joinValues"
      :delimiter="delimiter"
      :placeholder="env.translate('Select.placeholder')"
      :disabled="locked"
      :street="streetDraft"
      @commit="onMobileCommit"
      @street-input="onStreetInput"
      @street-end="onStreetEnd"
    />
    <div v-else class="vamis-city-picker">
      <CitySelect
        class="vamis-city-picker__item"
        :model-value="state.provinceCode || undefined"
        :options="provinceOptions"
        :placeholder="env.translate('Select.placeholder')"
        :disabled="locked"
        :searchable="searchable"
        :item-class-name="schema.itemClassName"
        @update:model-value="onProvince"
      />
      <CitySelect
        v-if="allowCity && cityOptions.length"
        class="vamis-city-picker__item"
        :model-value="state.cityCode || undefined"
        :options="cityOptions"
        :placeholder="env.translate('Select.placeholder')"
        :disabled="locked"
        :searchable="searchable"
        :item-class-name="schema.itemClassName"
        @update:model-value="onCity"
      />
      <CitySelect
        v-if="state.cityCode && allowDistrict && districtOptions.length"
        class="vamis-city-picker__item"
        :model-value="state.districtCode || undefined"
        :options="districtOptions"
        :placeholder="env.translate('Select.placeholder')"
        :disabled="locked"
        :searchable="searchable"
        :item-class-name="schema.itemClassName"
        @update:model-value="onDistrict"
      />
      <Input
        v-if="allowStreet && state.provinceCode"
        class="vamis-city-picker__street"
        :model-value="streetDraft"
        :disabled="locked"
        :placeholder="env.translate('City.street')"
        @update:model-value="onStreetInput"
        @blur="onStreetEnd"
      />
    </div>
  </FormItem>
</template>
