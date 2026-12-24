<script setup lang="ts">
import { computed, watch } from 'vue'
import {
  SchemaRenderer,
  reportDiagnostic,
  resolveAmisEmbed,
  useEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'

const props = defineProps<{ schema: SchemaObject; data: Record<string, unknown> }>()
const env = useEnv()
const resolution = computed(() => resolveAmisEmbed(props.schema, props.data))
const inner = computed(() => resolution.value.inner)

watch(
  () => resolution.value.error,
  (error) => {
    if (!error) return
    const raw = resolution.value.raw
    const name = typeof props.schema.name === 'string' ? props.schema.name : undefined
    // 对齐 Amis AMISRenderer：console.warn('amis value must be json string', e)，内层不渲染。
    if (typeof console !== 'undefined') {
      console.warn('amis value must be json string', error)
    }
    reportDiagnostic(env, {
      type: 'renderer',
      message: '内嵌 schema JSON 解析失败',
      path: name || 'amis',
      detail: { raw, name },
      error,
    })
  },
  { immediate: true },
)
</script>

<template>
  <SchemaRenderer v-if="inner" :schema="inner" />
</template>
