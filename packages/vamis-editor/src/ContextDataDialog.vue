<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@maxid-open/vamis-ui'
import type { EditorManager, EditorNode } from './manager'
import {
  findContextDataChainFromElement,
  sanitizeContextLayer,
  type ContextDataLayer,
} from './context-data'
import { findOverlayNodeElement } from './selection-overlay'
import ContextJsonTree from './ContextJsonTree.vue'

const props = defineProps<{
  node?: EditorNode | null
  manager: EditorManager
  canvas?: HTMLElement | null
}>()

const chain = ref<ContextDataLayer[]>([{ label: '当前', data: {} }])
const activeIndex = ref(0)
let frameRaf = 0
let disposed = false

function findTargetElement(node: EditorNode): Element | null {
  const roots: Array<ParentNode | null | undefined> = []
  const iframe =
    props.canvas?.querySelector<HTMLIFrameElement>('iframe.vamis-editor-frame') ||
    document.querySelector<HTMLIFrameElement>('iframe.vamis-editor-frame')
  try {
    if (iframe?.contentDocument) roots.push(iframe.contentDocument)
  } catch {
    // cross-origin iframe is not expected here
  }
  if (props.canvas) roots.push(props.canvas)
  roots.push(document)
  for (const root of roots) {
    const el = findOverlayNodeElement(root, node.path, node.id)
    if (el) return el
  }
  return null
}

function refreshChain(resetLayer = false) {
  const node = props.node
  if (!node) {
    chain.value = [{ label: '当前', data: {} }]
    activeIndex.value = 0
    return
  }
  const target = findTargetElement(node)
  const next = target
    ? findContextDataChainFromElement(target)
    : [{ label: '当前', data: sanitizeContextLayer(node.schema) }]
  chain.value = next.length ? next : [{ label: '当前', data: {} }]
  if (resetLayer || activeIndex.value >= chain.value.length) activeIndex.value = 0
}

watch(
  () => [props.manager.state.contextDataNodeId, props.node?.id, props.manager.state.version],
  () => {
    if (!props.node) return
    activeIndex.value = 0
    nextTick(() => {
      refreshChain(true)
      if (frameRaf || typeof window === 'undefined') return
      frameRaf = window.requestAnimationFrame(() => {
        frameRaf = 0
        if (!disposed) refreshChain(false)
      })
    })
  },
  { immediate: true },
)

const currentLayer = computed(() => chain.value[activeIndex.value] || chain.value[0])

function close() {
  props.manager.closeContextData()
}

onBeforeUnmount(() => {
  disposed = true
  if (frameRaf && typeof window !== 'undefined') window.cancelAnimationFrame(frameRaf)
})
</script>

<template>
  <Dialog :open="!!node" @update:open="(open) => { if (!open) manager.closeContextData() }">
    <DialogContent
      class="vamis-editor-context-dialog w-[800px] max-w-[800px]"
      data-context-data-dialog
    >
      <DialogHeader class="vamis-editor-context-dialog-header">
        <DialogTitle>上下文数据</DialogTitle>
      </DialogHeader>
      <div class="vamis-data-chain" data-context-data-chain>
        <aside class="vamis-data-chain-aside" data-context-data-layers>
          <ul class="vamis-data-chain-list">
            <li v-for="(layer, index) in chain" :key="index">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                class="vamis-data-chain-item"
                :class="{ 'is-active': index === activeIndex }"
                :data-layer-index="index"
                @click="activeIndex = index"
              >{{ layer.label }}</Button>
            </li>
          </ul>
        </aside>
        <div class="vamis-data-chain-view">
          <ContextJsonTree
            v-if="currentLayer"
            :key="`${node?.id || ''}:${activeIndex}`"
            :data="currentLayer.data"
            :collapsed-depth="2"
          />
        </div>
      </div>
      <DialogFooter class="vamis-editor-context-dialog-footer">
        <Button type="button" data-context-confirm @click="close">确认</Button>
        <Button type="button" variant="outline" data-context-cancel @click="close">取消</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
