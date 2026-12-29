<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VamisIcon } from '@maxid-open/vamis-ui'
import { overlayContainerFrom, useEnv, type CalendarPickerOption } from '@maxid-open/vamis-core'
import { registerComponentRuntimeLocales } from '../../../component-runtime-locale'
import { INPUT_CITY_RUNTIME_LOCALES } from '../InputCity.locale'
import VamisPopUp from '../../../overlay/VamisPopUp.vue'
import CalendarWheel from '../../display/CalendarWheel.vue'
import PickerFade from '../../calendar/PickerFade.vue'
import {
  CITY_AREA_DEFAULT_CODE,
  cityChildren,
  cityNameOf,
  cityProvinceOptions,
  districtChildren,
} from './city'

const props = defineProps<{
  modelValue?: unknown
  allowCity?: boolean
  allowDistrict?: boolean
  allowStreet?: boolean
  extractValue?: unknown
  joinValues?: unknown
  delimiter?: string
  placeholder?: string
  disabled?: boolean
  street?: string
}>()
const emit = defineEmits<{
  commit: [value: unknown]
  streetInput: [value: string]
  streetEnd: []
}>()

const env = useEnv()
registerComponentRuntimeLocales(INPUT_CITY_RUNTIME_LOCALES)

const ITEM_HEIGHT = 40
const COLUMNS_HEIGHT = ITEM_HEIGHT * 5
const overlayContainer = computed(() => overlayContainerFrom(undefined, env))

const open = ref(false)
const values = ref<number[]>([])
const confirmedNames = ref<string[]>([])

const allowCity = computed(() => props.allowCity !== false)
const allowDistrict = computed(() => props.allowDistrict !== false)
const allowStreetOn = computed(() => props.allowStreet === true)
const delimiter = computed(() => (props.delimiter != null ? String(props.delimiter) : ','))
const extract = computed(() =>
  typeof props.extractValue !== 'undefined' ? !!props.extractValue : props.joinValues !== false,
)
const placeholderText = computed(() => props.placeholder || env.translate('Select.placeholder'))
const displayText = computed(() => confirmedNames.value.join(delimiter.value))

/**
 * 对齐 Amis `CityArea.getPropsValue`：空值先用 110101 定位滚轮；
 * 省/市/区按 allowCity / allowDistrict 屏蔽，保持原版的选中数组形态。
 */
function computeValues(raw: unknown): number[] {
  let code: number | string | undefined
  if (raw && typeof raw === 'object') {
    code = (raw as Record<string, unknown>).code as number | string | undefined
  } else if (typeof raw === 'number') {
    code = raw
  } else if (typeof raw === 'string') {
    const match = raw.match(/(\d{6})/)
    if (match) code = match[1]
  }
  const resolved: number | string = code || CITY_AREA_DEFAULT_CODE
  const numeric = parseInt(String(resolved), 10)
  const result: number[] = []
  if (!Number.isFinite(numeric) || !cityNameOf(numeric)) return result
  const provinceCode = numeric - (numeric % 10000)
  const cityCode = numeric - (numeric % 100)
  if (cityNameOf(provinceCode)) result[0] = provinceCode
  if (cityNameOf(cityCode) && allowCity.value) result[1] = cityCode
  else if ((cityChildren(provinceCode) || []).includes(numeric) && allowCity.value) result[1] = numeric
  if (numeric % 100 && allowDistrict.value) result[2] = numeric
  return result
}

function namesOf(list: number[]): string[] {
  return list.map((code) => cityNameOf(code)).filter(Boolean)
}

function syncFromModel() {
  if (!props.modelValue) {
    values.value = []
    confirmedNames.value = []
    return
  }
  values.value = computeValues(props.modelValue)
  confirmedNames.value = namesOf(values.value)
}

watch(() => props.modelValue, syncFromModel, { immediate: true })

const columns = computed<CalendarPickerOption[][]>(() => {
  const provinceCode = values.value[0] || 0
  const cityCode = values.value[1] || 0
  const list: CalendarPickerOption[][] = [
    cityProvinceOptions().map((item) => ({ value: item.value, text: item.label })),
  ]
  if (allowCity.value) {
    list.push(cityChildren(provinceCode).map((code) => ({ value: code, text: cityNameOf(code) })))
  }
  if (allowCity.value && allowDistrict.value) {
    list.push(
      districtChildren(provinceCode, cityCode).map((code) => ({ value: code, text: cityNameOf(code) })),
    )
  }
  return list
})

const hasProvince = computed(() => {
  if (values.value[0]) return true
  if (!props.modelValue) return false
  const parsed = computeValues(props.modelValue)
  return !!parsed[0]
})

function openPicker() {
  if (props.disabled) return
  values.value = computeValues(props.modelValue)
  open.value = true
}

function cancel() {
  open.value = false
}

function onColumnChange(index: number, code: number) {
  const next = values.value.slice()
  for (let i = index + 1; i < 3; i += 1) next[i] = -1
  next[index] = Number(code)
  const provinceCode = next[0] || 0
  if (allowCity.value && (!next[1] || next[1] < 0)) {
    next[1] = cityChildren(provinceCode)[0] ?? 0
  }
  if (allowCity.value && allowDistrict.value && (!next[2] || next[2] < 0)) {
    next[2] = districtChildren(provinceCode, next[1] || 0)[0] ?? 0
  }
  if (!allowCity.value) values.value = [provinceCode]
  else if (!allowDistrict.value) values.value = [provinceCode, next[1] || 0]
  else values.value = [provinceCode, next[1] || 0, next[2] || 0]
}

function confirm() {
  const [province = 0, city = 0, district = 0] = values.value
  const code = allowDistrict.value && district ? district : allowCity.value && city ? city : province
  confirmedNames.value = namesOf(values.value)
  let next: unknown
  if (extract.value) {
    const base = code ? String(code) : ''
    const street = props.street || ''
    next = base && allowStreetOn.value && street ? [base, street].join(delimiter.value) : base
  } else {
    next = {
      code,
      provinceCode: province,
      province: cityNameOf(province),
      cityCode: city,
      city: cityNameOf(city),
      districtCode: district,
      district: cityNameOf(district),
      street: props.street || '',
    }
  }
  open.value = false
  emit('commit', next)
}

function onStreetInput(event: Event) {
  emit('streetInput', (event.target as HTMLInputElement).value)
}
</script>

<template>
  <div class="vamis-city-area" :class="{ 'is-disabled': disabled, 'is-opened': open }">
    <button
      type="button"
      class="vamis-city-area__trigger"
      :disabled="disabled"
      @click="openPicker"
    >
      <span class="vamis-city-area__value">
        <span v-if="displayText" class="vamis-city-area__single">{{ displayText }}</span>
        <span v-else class="vamis-city-area__placeholder">{{ placeholderText }}</span>
      </span>
      <span class="vamis-city-area__arrow" aria-hidden="true">
        <VamisIcon name="right-arrow-bold" />
      </span>
    </button>
    <input
      v-if="allowStreetOn && hasProvince"
      class="vamis-city-area__street"
      :value="street || ''"
      :placeholder="env.translate('City.street')"
      :disabled="disabled"
      @input="onStreetInput"
      @blur="emit('streetEnd')"
    >
    <VamisPopUp
      :show="open && !disabled"
      :height="280"
      :container="overlayContainer"
      @cancel="cancel"
      @confirm="confirm"
    >
      <div class="vamis-city-area__columns" :style="{ height: `${COLUMNS_HEIGHT}px` }">
        <CalendarWheel
          v-for="(column, index) in columns"
          :key="index"
          :model-value="values[index] ?? 0"
          :options="column"
          :item-height="ITEM_HEIGHT"
          @update:model-value="onColumnChange(index, $event)"
        />
        <PickerFade class="vamis-picker-fade" />
        <div class="vamis-popup__frame" :style="{ height: `${ITEM_HEIGHT}px` }" />
      </div>
    </VamisPopUp>
  </div>
</template>
