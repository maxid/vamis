<script setup lang="ts">
import { computed } from 'vue'
import {
  SchemaRenderer,
  createDefaultEnv,
  provideData,
  provideEnv,
  provideValueHost,
} from '@maxid-open/vamis-core'
import type { MobileDeviceViewState } from './mobile-device'
import './mobile-device-control'

const props = defineProps<{
  value: MobileDeviceViewState
  readonly?: boolean
}>()

const emit = defineEmits<{
  patch: [key: 'device' | 'scale' | 'width' | 'height', value: unknown]
  action: [name: string]
}>()

provideEnv(createDefaultEnv({ parseLocation: false }))
provideData(computed(() => ({ ...props.value })))
provideValueHost({
  setValue(name, value) {
    if (props.readonly) return
    if (name === 'action') emit('action', String(value))
    else if (name === 'device' || name === 'scale' || name === 'width' || name === 'height') emit('patch', name, value)
  },
})

const toolbarSchema = computed(() => ({ type: 'editor-mobile-device-toolbar', disabled: props.readonly }))
</script>

<template>
  <div class="vamis-editor-mobile-tool-shell" data-mobile-device-toolbar>
    <SchemaRenderer :schema="toolbarSchema" />
  </div>
</template>
