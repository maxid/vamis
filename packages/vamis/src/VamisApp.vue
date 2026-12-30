<script setup lang="ts">
import { ref } from 'vue'
import { VamisRoot } from '@maxid-open/vamis-core'
import type { DirectionInput, LocalRendererEntry } from '@maxid-open/vamis-core'
import OverlayHost from './OverlayHost.vue'
import ConfirmHost from './ConfirmHost.vue'
import DataTooltipHost from './overlay/DataTooltipHost.vue'
import ToastHost from './ToastHost.vue'
import type {
  PlainObject,
  RendererEnv,
  RuntimeAppearanceConfig,
  ScopedContext,
  TranslateFn,
} from '@maxid-open/vamis-core'

defineProps<{
  schema: unknown
  data?: PlainObject
  locale?: string
  translate?: TranslateFn
  direction?: DirectionInput
  env?: Partial<RendererEnv>
  renderers?: Record<string, LocalRendererEntry>
  appearanceScope?: 'local' | 'document'
  appearance?: RuntimeAppearanceConfig
}>()

const rootRef = ref<{
  scoped?: ScopedContext
  setAppearance?: (partial: Partial<RuntimeAppearanceConfig>) => RuntimeAppearanceConfig
} | null>(null)
defineExpose({
  get scoped() {
    return rootRef.value?.scoped
  },
  get setAppearance() {
    return rootRef.value?.setAppearance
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
    :appearance="appearance"
  >
    <OverlayHost />
    <DataTooltipHost />
    <ConfirmHost />
    <ToastHost />
  </VamisRoot>
</template>
