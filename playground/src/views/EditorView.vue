<script setup lang="ts">
import { ref, watch } from 'vue'
import { VamisEditor, createBlockEditorPlugins } from '@maxid-open/vamis-editor'
import formPage from '../examples/form-page.yaml?raw'
import showcasePage from '../examples/editor-showcase.yaml?raw'
import { demoBlockRenderers, demoBlockSources } from '../examples/designer-blocks'
import { createTemplateEditorPlugins } from '../editor/templates/materials'
import {
  NON_PRO_SAMPLE_KEYS,
  NON_PRO_SAMPLE_LABELS,
  createNonProSampleSchema,
  type NonProSampleKey,
} from '../editor/samples'

const baseSamples = {
  form: formPage,
  showcase: showcasePage,
} as const

type BaseSampleKey = keyof typeof baseSamples
type SampleKey = BaseSampleKey | NonProSampleKey

const editorPlugins = [
  ...createTemplateEditorPlugins(),
  ...createBlockEditorPlugins(demoBlockSources, { defaultGroup: '自定义积木' }),
]

function resolveInitialSampleKey(): SampleKey {
  if (typeof window !== 'undefined' && window.location) {
    const params = new URLSearchParams(window.location.search || '')
    const fromQuery = params.get('sample') || params.get('example')
    if (fromQuery === 'form' || fromQuery === 'showcase') return fromQuery
    if ((NON_PRO_SAMPLE_KEYS as readonly string[]).includes(fromQuery || '')) {
      return fromQuery as NonProSampleKey
    }
  }
  return 'workflow'
}

function sampleText(key: SampleKey): string {
  if (key === 'form' || key === 'showcase') return baseSamples[key]
  return JSON.stringify(createNonProSampleSchema(key), null, 2)
}

const initialKey = resolveInitialSampleKey()
const sampleKey = ref<SampleKey>(initialKey)
const modelValue = ref(sampleText(initialKey))

watch(sampleKey, (key) => {
  modelValue.value = sampleText(key)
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
        <option value="form">普通表单页面</option>
        <option value="showcase">普通 Form / CRUD / 事件动作</option>
        <option v-for="key in NON_PRO_SAMPLE_KEYS" :key="key" :value="key">
          {{ NON_PRO_SAMPLE_LABELS[key] }}
        </option>
      </select>
      <span class="text-muted-foreground">
        Schema 树 = 画布组件树 = 大纲树：每块积木（含壳菜单、自定义 Block 及 Block 插槽内组件）均可直接点选、替换与编辑；模板物料在左侧「自定义组件」页签。
      </span>
    </div>
    <VamisEditor
      v-model="modelValue"
      class="min-h-0 flex-1"
      :plugins="editorPlugins"
      :renderers="demoBlockRenderers"
    />
  </div>
</template>
