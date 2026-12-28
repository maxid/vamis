<script setup lang="ts">
import { computed } from 'vue'
import { useEnv, type SchemaObject } from '@maxid-open/vamis-core'
import ViewerStub from './ViewerStub.vue'
import { fileNameOf, readSrc } from './prop'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { OFFICE_VIEWER_RUNTIME_LOCALES } from './OfficeViewer.locale'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
registerComponentRuntimeLocales(OFFICE_VIEWER_RUNTIME_LOCALES)
const env = useEnv()
const src = computed(() => readSrc(props.schema, props.data))
const filename = computed(() =>
  fileNameOf(src.value, props.schema.name || translateComponentRuntime(env, 'OfficeViewer.runtime.defaultName')),
)
const hint = computed(() => translateComponentRuntime(env, 'OfficeViewer.runtime.notConnected'))
</script>

<template>
  <ViewerStub kind="office-viewer" :filename="filename" :src="src" :hint="hint" />
</template>
