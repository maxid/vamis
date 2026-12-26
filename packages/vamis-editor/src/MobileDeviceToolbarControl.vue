<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import { useEditorTranslate } from './editor-i18n'
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@maxid-open/vamis-ui'
import {
  MOBILE_DEVICE_PRESETS,
  MOBILE_SCALE_OPTIONS,
  normalizeMobileDimension,
} from './mobile-device'

const props = defineProps<{
  schema: SchemaObject
  disabled?: boolean
}>()

const data = useData()
const host = useValueHost()
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const translator = useEditorTranslate()
const t: TranslateFn = (key, params) => translator.value(key, params)
const devicePresets = computed(() =>
  MOBILE_DEVICE_PRESETS.map((item) => ({
    ...item,
    label: item.name === 'custom' ? t('Editor.mobileDevice.customOption') : item.label,
  })),
)

const device = computed(() => String(getByPath(data.value as Record<string, unknown>, 'device') || 'iPhone SE'))
const width = computed(() => normalizeMobileDimension(getByPath(data.value as Record<string, unknown>, 'width'), 375))
const height = computed(() => normalizeMobileDimension(getByPath(data.value as Record<string, unknown>, 'height'), 667))
const scale = computed(() => normalizeMobileDimension(getByPath(data.value as Record<string, unknown>, 'scale'), 100))
const isCustom = computed(() => device.value === 'custom')

const scaleOptions = computed(() => {
  const values = new Set<number>(MOBILE_SCALE_OPTIONS)
  values.add(scale.value)
  return Array.from(values).sort((a, b) => a - b)
})

const draftWidth = ref(String(width.value))
const draftHeight = ref(String(height.value))
watch(width, (value) => { draftWidth.value = String(value) })
watch(height, (value) => { draftHeight.value = String(value) })

function onDeviceChange(value: unknown) {
  if (locked.value || value == null) return
  host?.setValue('device', String(value))
}

function onScaleChange(value: unknown) {
  if (locked.value || value == null) return
  const next = Number(value)
  if (Number.isFinite(next) && next > 0) host?.setValue('scale', next)
}

function onCustomDimension(key: 'width' | 'height', value: string | number) {
  if (key === 'width') draftWidth.value = String(value)
  else draftHeight.value = String(value)
  const parsed = Number.parseInt(String(value), 10)
  if (locked.value || !Number.isFinite(parsed) || parsed < 50) return
  host?.setValue(key, parsed)
}

function runCommand(command: string) {
  if (locked.value) return
  host?.setValue('action', command)
}
</script>

<template>
  <div class="vamis-editor-mobile-dev-tool" data-mobile-dev-tool :data-scale-percent="scale">
    <span class="vamis-editor-mobile-dev-label">{{ t('Editor.mobileDevice.sizeLabel') }}</span>
    <Select :model-value="device" :disabled="locked" @update:model-value="onDeviceChange">
      <SelectTrigger
        class="vamis-editor-mobile-device-select h-7 w-[164px] text-xs"
        data-mobile-device-select
        :aria-label="t('Editor.mobileDevice.deviceAria')"
      >
        <SelectValue placeholder="iPhone SE" />
      </SelectTrigger>
      <SelectContent class="z-[2300]" position="popper">
        <SelectItem
          v-for="item in devicePresets"
          :key="item.name"
          :value="item.name"
          class="text-xs"
          :data-mobile-device-option="item.name"
        >{{ item.label }}</SelectItem>
      </SelectContent>
    </Select>

    <span v-if="!isCustom" class="vamis-editor-mobile-resolution" data-mobile-resolution>
      <span>{{ width }}</span><span class="mx-1">×</span><span>{{ height }}</span>
    </span>
    <div v-else class="vamis-editor-mobile-custom-size" data-mobile-custom-size>
      <Input
        :model-value="draftWidth"
        type="number"
        class="h-7 w-16 px-1.5 text-xs"
        :aria-label="t('Editor.mobileDevice.customWidthAria')"
        data-mobile-custom-width
        :disabled="locked"
        @update:model-value="onCustomDimension('width', $event)"
      />
      <span>×</span>
      <Input
        :model-value="draftHeight"
        type="number"
        class="h-7 w-16 px-1.5 text-xs"
        :aria-label="t('Editor.mobileDevice.customHeightAria')"
        data-mobile-custom-height
        :disabled="locked"
        @update:model-value="onCustomDimension('height', $event)"
      />
    </div>

    <Select :model-value="String(scale)" :disabled="locked" @update:model-value="onScaleChange">
      <SelectTrigger
        class="vamis-editor-mobile-scale-select h-7 w-[82px] text-xs"
        data-mobile-scale-select
        :aria-label="t('Editor.mobileDevice.scaleAria')"
      >
        <SelectValue :placeholder="`${scale}%`" />
      </SelectTrigger>
      <SelectContent class="z-[2300]" position="popper">
        <SelectItem
          v-for="item in scaleOptions"
          :key="item"
          :value="String(item)"
          class="text-xs"
          :data-mobile-scale-option="String(item)"
        >{{ item }}%</SelectItem>
      </SelectContent>
    </Select>

    <Button
      type="button"
      variant="ghost"
      size="sm"
      class="vamis-editor-mobile-auto-scale h-7 px-2 text-xs"
      data-mobile-auto-scale
      :disabled="locked"
      @click="runCommand('auto')"
    >{{ t('Editor.mobileDevice.autoScale') }}</Button>

    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      class="vamis-editor-mobile-rotate h-7 w-7"
      data-mobile-rotate
      :aria-label="t('Editor.mobileDevice.rotateAria')"
      :disabled="locked"
      @click="runCommand('rotate')"
    >
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <rect x="4.5" y="1.5" width="7" height="13" rx="1.2" stroke="currentColor" transform="rotate(90 8 8)" />
        <path d="M3 3.5A5 5 0 0 1 7.5 1.4M13 12.5A5 5 0 0 1 8.5 14.6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" />
        <path d="m5.5 1.2 2.1.2-.2-2.1M10.5 14.8l-2.1-.2.2 2.1" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </Button>
  </div>
</template>
