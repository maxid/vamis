<script setup lang="ts">
import { ref, watch } from 'vue'
import { VamisEditor } from '@maxid-open/vamis-editor'
import formPage from '../examples/form-page.yaml?raw'
import showcasePage from '../examples/editor-showcase.yaml?raw'

const samples = {
  form: formPage,
  showcase: showcasePage,
} as const

type SampleKey = keyof typeof samples
const sampleKey = ref<SampleKey>('form')
const yaml = ref(samples.form)

watch(sampleKey, (key) => {
  yaml.value = samples[key]
})
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div class="flex shrink-0 flex-wrap items-center gap-2 border-b bg-card px-3 py-2 text-xs">
      <label for="editor-sample" class="text-muted-foreground">示例</label>
      <select
        id="editor-sample"
        v-model="sampleKey"
        class="h-7 rounded-md border bg-background px-2 text-xs"
      >
        <option value="form">表单页面</option>
        <option value="showcase">Form / CRUD / 事件动作</option>
      </select>
      <span class="text-muted-foreground">切换示例会重置当前编辑内容</span>
    </div>
    <VamisEditor v-model="yaml" class="min-h-0 flex-1" />
  </div>
</template>
