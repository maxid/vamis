<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PlainObject, SchemaObject } from '@maxid-open/vamis-core'
import { useData } from '@maxid-open/vamis-core'
import { resolveBlockProps, useBlockEvents } from '@maxid-open/vamis/blocks'

const props = defineProps<{ schema: SchemaObject }>()

const data = useData()
const { emitEvent } = useBlockEvents()

const resolved = computed<PlainObject>(() => resolveBlockProps(props.schema, data.value))
const presetVersion = ref(0)

const DOMAIN_METRICS = ['空气温度', '相对湿度', '二氧化碳', '光照强度', '土壤湿度', '基质温度', '通风风速', '灌溉流量', '光合辐射', '棚内压差']

const rows = computed(() => {
  const max = Math.max(1, Math.min(10, Number(resolved.value.maxRows ?? 3) || 3))
  return DOMAIN_METRICS.slice(0, max).map((name, i) => ({
    key: `${resolved.value.zoneCode || 'A'}-${i}`,
    name,
    threshold: `${(20 + i * 2.5).toFixed(1)}`,
  }))
})

async function applyPreset() {
  presetVersion.value += 1
  await emitEvent('presetApplied', {
    zoneCode: String(resolved.value.zoneCode || 'A'),
    preset: 'standard',
    version: presetVersion.value,
  })
}
</script>

<template>
  <section class="gh-env-matrix border rounded p-3" data-gh-matrix>
    <header class="flex items-center justify-between gap-2">
      <strong data-gh-matrix-title>{{ resolved.title || '环境矩阵' }}</strong>
      <button type="button" class="gh-matrix-apply" data-gh-matrix-apply @click="applyPreset">应用标准预设</button>
    </header>
    <p data-gh-matrix-zone>分区：{{ resolved.zoneCode }}（预设已应用 {{ presetVersion }} 次）</p>
    <ul class="gh-matrix-list">
      <li v-for="row in rows" :key="row.key" data-gh-matrix-row>{{ row.name }} ≤ {{ row.threshold }}</li>
    </ul>
  </section>
</template>
