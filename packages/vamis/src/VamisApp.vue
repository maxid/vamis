<script setup lang="ts">
import { ref } from 'vue'
import { VamisRoot } from '@maxid-open/vamis-core'
import type { DirectionInput, LocalRendererEntry } from '@maxid-open/vamis-core'
import OverlayHost from './OverlayHost.vue'
import ConfirmHost from './ConfirmHost.vue'
import DataTooltipHost from './overlay/DataTooltipHost.vue'
import ToastHost from './ToastHost.vue'
import type { PlainObject, RendererEnv, ScopedContext, TranslateFn } from '@maxid-open/vamis-core'

defineProps<{
  schema: unknown
  data?: PlainObject
  locale?: string
  translate?: TranslateFn
  direction?: DirectionInput
  env?: Partial<RendererEnv>
  renderers?: Record<string, LocalRendererEntry>
  appearanceScope?: 'local' | 'document'
}>()

const rootRef = ref<{ scoped?: ScopedContext } | null>(null)
defineExpose({
  get scoped() {
    return rootRef.value?.scoped
  },
})
</script>

<template>
  <VamisRoot
    ref="rootRef"
    :schema="schema"
    :data="data"
    :locale="locale"
    :translate="translate"
    :direction="direction"
    :env="env"
    :renderers="renderers"
    :appearance-scope="appearanceScope"
  >
    <OverlayHost />
    <DataTooltipHost />
    <ConfirmHost />
    <ToastHost />
  </VamisRoot>
</template>
