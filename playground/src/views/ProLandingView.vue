<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <section data-pro-landing class="w-full rounded-lg border bg-card p-6 text-card-foreground">
    <p class="font-mono text-xs tracking-wider text-primary">VAMIS PRO</p>
    <h2 class="mt-2 text-xl font-semibold">Vamis Pro 预置企业后台模板</h2>
    <p class="mt-2 text-sm text-muted-foreground">
      接入指南、配置说明与全站示例入口已开放；完整宣传能力矩阵与全站示例业务页将按执行计划后续切片补齐。
    </p>
    <p class="mt-4 flex flex-wrap items-center gap-4 text-sm">
      <RouterLink to="/docs/pro/getting-started" data-pro-guide-cta class="text-primary underline">接入指南</RouterLink>
      <RouterLink to="/pro/demo" data-pro-demo-cta class="text-primary underline">进入全站示例</RouterLink>
      <RouterLink to="/docs/pro/configuration" class="text-primary underline">配置说明</RouterLink>
      <RouterLink to="/components" class="text-primary underline">浏览组件文档</RouterLink>
    </p>
  </section>
</template>
