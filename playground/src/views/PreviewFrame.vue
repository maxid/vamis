<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import { preloadLazyRenderers, VamisRoot } from '@maxid-open/vamis/lazy'
import { loadTinymcePlugin } from '../tinymce-example-plugin'
import {
  applyPreviewChrome,
  PREVIEW_PAINTED,
  PREVIEW_READY,
  PREVIEW_SCHEMA,
  subscribePreviewChrome,
  type PreviewChrome,
} from '../docs/preview-frame'

const schema = ref<unknown>(null)
const schemaKey = ref(0)
let messageSeq = 0

function notifyPainted() {
  window.parent.postMessage({ type: PREVIEW_PAINTED }, window.location.origin)
}

async function onMessage(event: MessageEvent) {
  if (event.origin !== window.location.origin) return
  if (event.source !== window.parent) return
  if (event.data?.type !== PREVIEW_SCHEMA) return
  const seq = ++messageSeq
  applyPreviewChrome(event.data.chrome as PreviewChrome | undefined)
  const next = event.data.schema
  try {
    // 先按 schema 的 type 预取按需渲染器分块，再挂载，避免首帧空白。
    await preloadLazyRenderers(next)
  } catch (err) {
    console.error('[vamis-preview] 预取渲染器失败，交给异步组件继续尝试', err)
  }
  if (seq !== messageSeq) return
  schema.value = next
  schemaKey.value += 1
  await nextTick()
  await nextTick()
  if (seq === messageSeq) notifyPainted()
}

let unsubscribeChrome: (() => void) | undefined

onMounted(() => {
  window.addEventListener('message', onMessage)
  unsubscribeChrome = subscribePreviewChrome(applyPreviewChrome)
  window.parent.postMessage({ type: PREVIEW_READY }, window.location.origin)
})

onUnmounted(() => {
  window.removeEventListener('message', onMessage)
  unsubscribeChrome?.()
})
</script>

<template>
  <div class="vamis-preview-page">
    <VamisRoot
      v-if="schema"
      :key="schemaKey"
      :schema="schema"
      :env="{ trusted: true, mobileUI: true, parseLocation: false, affixHeader: false, replaceText: { VAMIS_HOST: 'https://maxid.github.io/vamis/' }, loadTinymcePlugin }"
    />
  </div>
</template>
