<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { Input } from '@maxid-open/vamis-ui'
import { registerComponentRuntimeLocales } from '../../component-runtime-locale'
import { INPUT_CITY_RUNTIME_LOCALES } from './InputCity.locale'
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
  type OptionItem,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import CitySelect from './city/CitySelect.vue'
import cityDb, { city as cityIndex, district as districtIndex, province as provinceCodes } from '../../data/cityData'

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

const state = reactive({
  code: 0,
  province: '',
  provinceCode: 0,
  city: '',
  cityCode: 0,
  district: '',
  districtCode: 0,
  street: '',
})
const streetDraft = ref('')

function nameOf(code: number): string {
  return (cityDb as Record<string, string>)[String(code)] || ''
}

function syncIn(raw: unknown) {
  const next = {
    code: 0,
    province: '',
    provinceCode: 0,
    city: '',
    cityCode: 0,
    district: '',
    districtCode: 0,
    street: '',
  }
  let code: number | string | undefined
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>
    code = obj.code as number | string | undefined
    if (obj.street != null) next.street = String(obj.street)
  } else if (typeof raw === 'number') code = raw
  else if (typeof raw === 'string') {
    const match = raw.match(/(\d{6})/)
    if (match) code = match[1]
  }
  const numeric = Number(code)
  if (code && Number.isFinite(numeric) && nameOf(numeric)) {
    const value = Math.trunc(numeric)
    next.code = value
    const provinceCode = value - (value % 10000)
    if (nameOf(provinceCode)) {
      next.provinceCode = provinceCode
      next.province = nameOf(provinceCode)
    }
    const cityCode = value - (value % 100)
    if (cityCode !== provinceCode && nameOf(cityCode)) {
      next.cityCode = cityCode
      next.city = nameOf(cityCode)
    } else if ((cityIndex[provinceCode] || []).includes(value)) {
      next.cityCode = value
      next.city = nameOf(value)
    }
    if (value % 100) {
      next.district = nameOf(value)
      next.districtCode = value
    }
  }
  if (!next.street && typeof raw === 'string' && raw.includes(delimiter.value)) {
    next.street = raw.slice(raw.indexOf(delimiter.value) + delimiter.value.length)
  }
  Object.assign(state, next)
  streetDraft.value = next.street
}

watch(rawValue, (raw) => syncIn(raw), { immediate: true })

const provinceOptions = computed<OptionItem[]>(() =>
  provinceCodes.map((code) => ({ label: nameOf(code), value: code })),
)
const cityOptions = computed<OptionItem[]>(() => {
  if (!state.provinceCode) return []
  return (cityIndex[state.provinceCode] || []).map((code) => ({ label: nameOf(code), value: code }))
})
const districtOptions = computed<OptionItem[]>(() => {
  if (!state.cityCode || !allowDistrict.value) return []
  const byProvince = districtIndex[state.provinceCode] as Record<number, number[]> | number[] | undefined
  if (!byProvince || Array.isArray(byProvince)) return []
  const list = byProvince[state.cityCode]
  return (list || []).map((code) => ({ label: nameOf(code), value: code }))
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

function onProvince(code: number | string) {
  if (locked.value) return
  const numeric = Number(code)
  Object.assign(state, {
    province: nameOf(numeric),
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
      district: nameOf(numeric),
      districtCode: numeric,
      street: '',
      code: numeric,
    })
  } else {
    Object.assign(state, {
      city: nameOf(numeric),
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
    district: nameOf(numeric),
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

function makeApi(id: string) {
  return {
    name: id,
    doAction,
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
  <FormItem :schema="schema">
    <div class="vamis-city-picker">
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
