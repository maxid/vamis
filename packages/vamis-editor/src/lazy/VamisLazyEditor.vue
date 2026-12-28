<script setup lang="ts">
import { computed, onBeforeUnmount, provide, ref, shallowRef, type Component } from 'vue'
import type { EnvelopeCodec, EnvelopeRegistry, RendererEnv, SchemaObject } from '@maxid-open/vamis-core'
import { useEnvelopeRegistry } from '@maxid-open/vamis-core'
import { EditorTranslateKey, provideEditorPanelEnv, useEditorTranslate } from '../editor-i18n'
import type { EditorManager } from '../manager'

const props = defineProps<{
  value?: SchemaObject
  modelValue?: SchemaObject | string
  preview?: boolean
  autoFocus?: boolean
  isMobile?: boolean
  className?: string
  vamisEnv?: Partial<RendererEnv>
  amisEnv?: Partial<RendererEnv>
  mini?: boolean
  readonly?: boolean
  envelopeRegistry?: EnvelopeRegistry
  envelopeCodec?: EnvelopeCodec
}>()

const emit = defineEmits<{
  change: [value: SchemaObject]
  'update:modelValue': [value: SchemaObject | string]
  save: []
}>()

const baseTranslate = useEditorTranslate()
const translate = computed(() => {
  const hostT = props.vamisEnv?.translate ?? props.amisEnv?.translate
  return hostT ? ((s: string, d?: Record<string, unknown>) => hostT(s, d)) : baseTranslate.value
})
provide(EditorTranslateKey, translate)
provideEditorPanelEnv()

const injectedRegistry = useEnvelopeRegistry()
const effectiveRegistry = computed(() => props.envelopeRegistry ?? injectedRegistry)

const innerRef = ref<{ manager?: EditorManager } | null>(null)
const LoadedComp = shallowRef<Component | null>(null)
let disposed = false

onBeforeUnmount(() => {
  disposed = true
})

void import('../VamisEditor.vue')
  .then((mod) => {
    if (disposed) return
    LoadedComp.value = (mod.default || mod) as unknown as Component
  })
  .catch(() => {
    // 加载失败保持占位，不抛未处理拒绝
  })

defineExpose({
  innerRef,
  manager: computed(() => innerRef.value?.manager ?? null),
})

const forwardProps = computed(() => ({
  value: props.value,
  modelValue: props.modelValue,
  preview: props.preview,
  autoFocus: props.autoFocus,
  isMobile: props.isMobile,
  className: props.className,
  vamisEnv: props.vamisEnv,
  amisEnv: props.amisEnv,
  mini: props.mini,
  readonly: props.readonly,
  envelopeRegistry: effectiveRegistry.value,
  envelopeCodec: props.envelopeCodec,
}))
</script>

<template>
  <component
    :is="LoadedComp"
    v-if="LoadedComp"
    ref="innerRef"
    v-bind="forwardProps"
    @change="(v: SchemaObject) => emit('change', v)"
    @update:modelValue="(v: SchemaObject | string) => emit('update:modelValue', v)"
    @save="emit('save')"
  />
  <div v-else class="vamis-lazy-editor-loading p-6 text-center text-xs text-muted-foreground" data-vamis-lazy-editor-loading>
    {{ translate('Editor.lazyEditor.loading') }}
  </div>
</template>
