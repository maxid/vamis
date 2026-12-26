<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const subPath = computed(() => {
  const raw = route.params.path
  if (Array.isArray(raw)) return raw.filter(Boolean).join('/')
  return raw ? String(raw) : ''
})
</script>

<template>
  <section
    data-pro-demo
    :data-pro-demo-path="subPath"
    class="w-full rounded-lg border bg-card p-6 text-card-foreground"
  >
    <h2 class="text-lg font-semibold">Pro 全站示例宿主入口</h2>
    <p class="mt-2 text-sm text-muted-foreground">
      当前深链子路径：{{ subPath || '（默认入口）' }}。内部应用外壳、宿主路由接口与演示 Mock 将按后续切片接入。
    </p>
  </section>
</template>
