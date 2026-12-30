<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, createApp, h, type App } from 'vue'
import { VamisRoot } from '@maxid-open/vamis'
import { ModalPortalTargetKey } from '@maxid-open/vamis-ui'
import { attachIframeHostBodyLock } from './iframe-body-lock'
import {
  EditorSelectionKey,
  createPinia,
  getDefaultLocale,
  makeTranslator,
  normalizeLocale,
  type EditorSelection,
  type LocalRendererEntry,
  type RendererEnv,
  type SchemaObject,
  type TranslateFn,
} from '@maxid-open/vamis-core'

const props = defineProps<{
  schema: SchemaObject
  renderers?: Record<string, LocalRendererEntry>
  env?: Partial<RendererEnv>
  selection?: EditorSelection
}>()

const emit = defineEmits<{
  ready: []
  frameClick: [event: MouseEvent]
  frameDragOver: [event: DragEvent]
  frameDragLeave: [event: DragEvent]
  frameDrop: [event: DragEvent]
  frameContextMenu: [event: MouseEvent]
  frameKeydown: [event: KeyboardEvent]
}>()

const frame = ref<HTMLIFrameElement | null>(null)
const ready = ref(false)
let app: App | null = null
let frameDoc: Document | null = null
let observer: MutationObserver | null = null
let stopIframeBodyLock: (() => void) | null = null
let mounted = false

const state = reactive({
  schema: props.schema,
  env: props.env || {},
})

watch(
  () => props.schema,
  (value) => {
    state.schema = value
  },
)
watch(
  () => [props.env, props.env?.locale, props.env?.translate] as const,
  () => {
    state.env = props.env || {}
  },
)
const rootLocale = computed(() => normalizeLocale(state.env.locale || getDefaultLocale()))
const rootTranslate: TranslateFn = (key, data) => {
  const hostTranslate = state.env.translate
  return hostTranslate ? hostTranslate(key, data) : makeTranslator(rootLocale.value)(key, data)
}
const iframeTitle = computed(() => rootTranslate('Editor.frame.mobileTitle'))

function copyStyleTags(target: Document) {
  const head = target.head
  if (!head) return
  head.querySelectorAll('[data-vamis-editor-frame-style]').forEach((node) => node.remove())
  for (const source of Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))) {
    if (source.closest('iframe')) continue
    const clone = source.cloneNode(true) as HTMLElement
    clone.setAttribute('data-vamis-editor-frame-style', '')
    head.appendChild(clone)
  }
  const baseStyle = target.createElement('style')
  baseStyle.setAttribute('data-vamis-editor-frame-style', '')
  baseStyle.textContent =
    'html,body{margin:0;padding:0;min-height:100%;}body{background:transparent;}*{box-sizing:border-box;}'
  head.appendChild(baseStyle)
}

function syncRootAttributes(target: Document) {
  const html = target.documentElement
  const body = target.body
  if (!html || !body) return
  const sourceHtml = document.documentElement
  const sourceBody = document.body
  html.className = sourceHtml.className
  html.setAttribute('style', sourceHtml.getAttribute('style') || '')
  html.setAttribute('data-theme', sourceHtml.getAttribute('data-theme') || '')
  body.className = sourceBody.className
  body.setAttribute('style', sourceBody.getAttribute('style') || '')
}

function observeTheme() {
  if (typeof MutationObserver === 'undefined') return
  observer = new MutationObserver(() => {
    if (frameDoc) syncRootAttributes(frameDoc)
  })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] })
  observer.observe(document.body, { attributes: true, attributeFilter: ['class', 'style'] })
}

function onFrameClick(event: MouseEvent) {
  emit('frameClick', event)
}
function onFrameDragOver(event: DragEvent) {
  emit('frameDragOver', event)
}
function onFrameDragLeave(event: DragEvent) {
  emit('frameDragLeave', event)
}
function onFrameDrop(event: DragEvent) {
  emit('frameDrop', event)
}
function onFrameContextMenu(event: MouseEvent) {
  emit('frameContextMenu', event)
}
function onFrameKeydown(event: KeyboardEvent) {
  emit('frameKeydown', event)
}

function attachEvents(doc: Document) {
  doc.addEventListener('click', onFrameClick, true)
  doc.addEventListener('dragover', onFrameDragOver, true)
  doc.addEventListener('dragleave', onFrameDragLeave, true)
  doc.addEventListener('drop', onFrameDrop, true)
  doc.addEventListener('contextmenu', onFrameContextMenu, true)
  doc.addEventListener('keydown', onFrameKeydown, true)
}

function detachEvents(doc: Document | null) {
  if (!doc) return
  doc.removeEventListener('click', onFrameClick, true)
  doc.removeEventListener('dragover', onFrameDragOver, true)
  doc.removeEventListener('dragleave', onFrameDragLeave, true)
  doc.removeEventListener('drop', onFrameDrop, true)
  doc.removeEventListener('contextmenu', onFrameContextMenu, true)
  doc.removeEventListener('keydown', onFrameKeydown, true)
}

function mountFrame() {
  const el = frame.value
  if (!el || mounted) return
  const doc = el.contentDocument
  if (!doc || !doc.body) return
  mounted = true
  frameDoc = doc
  copyStyleTags(doc)
  syncRootAttributes(doc)
  doc.body.innerHTML = ''
  const mountEl = doc.createElement('div')
  mountEl.className = 'vamis-editor-frame-root'
  mountEl.style.minHeight = '100%'
  doc.body.appendChild(mountEl)
  const innerApp = createApp({
    render: () =>
      h(VamisRoot, {
        schema: state.schema,
        renderers: props.renderers,
        env: {
          ...state.env,
          mobileUI: true,
          parseLocation: false,
          getModalContainer: () => frameDoc?.body || undefined,
        },
        locale: rootLocale.value,
        translate: rootTranslate,
      }),
  })
  innerApp.use(createPinia())
  innerApp.provide(
    ModalPortalTargetKey,
    computed(() => frame.value?.contentDocument?.body || null),
  )
  if (props.selection) innerApp.provide(EditorSelectionKey, props.selection)
  innerApp.mount(mountEl)
  app = innerApp
  attachEvents(doc)
  stopIframeBodyLock?.()
  const iframeBodyLock = attachIframeHostBodyLock(doc, document)
  stopIframeBodyLock = () => iframeBodyLock.stop()
  observeTheme()
  ready.value = true
  emit('ready')
}

onMounted(() => {
  // 不设置 src/srcdoc，直接写入 about:blank 文档；同步挂载，避免 load 事件覆盖已挂载的节点。
  if (frame.value?.contentDocument?.body) mountFrame()
})

watch(frame, (value) => {
  if (value?.contentDocument?.body) mountFrame()
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
  stopIframeBodyLock?.()
  stopIframeBodyLock = null
  if (frameDoc) {
    detachEvents(frameDoc)
    frameDoc = null
  }
  app?.unmount()
  app = null
  mounted = false
})
</script>

<template>
  <iframe
    ref="frame"
    class="vamis-editor-frame"
    :title="iframeTitle"
  />
</template>
