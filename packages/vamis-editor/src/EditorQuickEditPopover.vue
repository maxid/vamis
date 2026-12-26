<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@maxid-open/vamis-ui'
import type { TranslateFn } from '@maxid-open/vamis-core'
import type { EditorManager, EditorNode } from './manager'
import { computeQuickEditPopoverPosition, isTplRichContentMode, localizeTplWrapperFormatOptions, tplWrapperFormatModel, tplWrapperFormatValue } from './interactions'
import { useEditorTranslate } from './editor-i18n'
import { findOverlayNodeElement, toHostViewportRect } from './selection-overlay'

const props = defineProps<{
  node?: EditorNode | null
  manager: EditorManager
  canvas?: HTMLElement | null
}>()

const translator = useEditorTranslate()
const t: TranslateFn = (key, data) => translator.value(key, data)
const formatOptions = computed(() => localizeTplWrapperFormatOptions(translator.value))

const popoverRef = ref<HTMLElement | null>(null)
const contentTextareaRef = ref<{ $el?: unknown } | null>(null)
const position = reactive({ left: 0, top: 0, placement: 'bottom' as 'top' | 'bottom' })

const wrapperComponent = computed(() => props.node?.schema.wrapperComponent)
const richContent = computed(() => isTplRichContentMode(wrapperComponent.value))
const wrapperFormatModel = computed(() => tplWrapperFormatModel(wrapperComponent.value))
const tplText = computed(() => {
  const raw = props.node?.schema.tpl
  return raw == null ? '' : String(raw)
})

const popoverStyle = computed<Record<string, string>>(() => ({
  left: `${position.left}px`,
  top: `${position.top}px`,
}))

let rafId = 0
let observer: ResizeObserver | null = null
let observedEl: Element | null = null
let boundFrameDoc: Document | null = null
let sessionBaseLength: number | null = null

function iframeInfo() {
  const iframe = props.canvas?.querySelector<HTMLIFrameElement>('iframe.vamis-editor-frame')
  if (!iframe?.contentDocument) return null
  const rect = iframe.getBoundingClientRect()
  return {
    iframe,
    doc: iframe.contentDocument,
    rect: {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      clientWidth: iframe.clientWidth,
      clientHeight: iframe.clientHeight,
    },
  }
}

function findAnchor() {
  const node = props.node
  if (!node) return null
  const frame = iframeInfo()
  if (frame) {
    const el = findOverlayNodeElement(frame.doc, node.path, node.id)
    if (el) return { el, iframeRect: frame.rect, doc: frame.doc }
  }
  if (props.canvas) {
    const el = findOverlayNodeElement(props.canvas, node.path, node.id)
    if (el) {
      const doc = props.canvas.ownerDocument || document
      return { el, iframeRect: null, doc }
    }
  }
  return null
}

function measure() {
  if (!props.node) return
  const found = findAnchor()
  if (!found) return
  if (found.doc !== boundFrameDoc) bindFrameDocument(found.doc)
  if (observedEl !== found.el) {
    if (observer && observedEl) observer.unobserve(observedEl)
    observedEl = found.el
    if (observer) observer.observe(found.el)
  }
  const rawAnchor = toHostViewportRect(found.el.getBoundingClientRect(), found.iframeRect)
  const anchor = {
    left: rawAnchor.left,
    top: rawAnchor.top,
    width: rawAnchor.width,
    height: rawAnchor.height,
    right: rawAnchor.left + rawAnchor.width,
    bottom: rawAnchor.top + rawAnchor.height,
  }
  const el = popoverRef.value
  const popWidth = el?.offsetWidth || 445
  const popHeight = el?.offsetHeight || 280
  const next = computeQuickEditPopoverPosition({
    anchor,
    popover: { width: popWidth, height: popHeight },
    viewport: { width: window.innerWidth, height: window.innerHeight },
    offset: 4,
  })
  position.left = Math.round(next.left * 10) / 10
  position.top = Math.round(next.top * 10) / 10
  position.placement = next.placement
}

function tick() {
  measure()
  if (props.node && typeof window !== 'undefined') rafId = window.requestAnimationFrame(tick)
}

function startLoop() {
  stopLoop()
  if (typeof window === 'undefined' || !props.node) return
  rafId = window.requestAnimationFrame(tick)
}

function stopLoop() {
  if (rafId && typeof window !== 'undefined') {
    window.cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function isEventInsideFloatingSelect(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== 'function') return false
  const el = target as Element
  return !!el.closest('[data-slot="select-content"], [data-reka-popper-content-wrapper]')
}

function onOutsidePointerDown(event: Event) {
  const target = event.target as Node | null
  const root = popoverRef.value
  if (root && target && root.contains(target)) return
  const el = target && (target as Element).nodeType === 1 ? (target as Element) : (target?.parentElement as Element | null)
  if (el?.closest?.('[data-editor-toolbar] [data-id="edit"]')) return
  if (isEventInsideFloatingSelect(target)) return
  props.manager.closeNodePopOverForm()
}

function onGlobalKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !props.node) return
  if (document.querySelector('[data-slot="select-content"]')) return
  event.preventDefault()
  event.stopPropagation()
  props.manager.closeNodePopOverForm()
}

function bindFrameDocument(doc: Document | null) {
  if (boundFrameDoc === doc) return
  if (boundFrameDoc) {
    boundFrameDoc.removeEventListener('pointerdown', onOutsidePointerDown, true)
    boundFrameDoc.removeEventListener('scroll', measure, true)
  }
  boundFrameDoc = doc
  if (boundFrameDoc) {
    boundFrameDoc.addEventListener('pointerdown', onOutsidePointerDown, true)
    boundFrameDoc.addEventListener('scroll', measure, true)
  }
}

watch(
  () => (props.node ? props.manager.state.quickEditId || 'open' : ''),
  (sessionKey) => {
    sessionBaseLength = null
    if (!sessionKey) {
      stopLoop()
      bindFrameDocument(null)
      return
    }
    nextTick(() => {
      measure()
      startLoop()
    })
  },
  { immediate: true },
)

watch(
  () => props.manager.state.version,
  () => nextTick(measure),
)

onMounted(() => {
  observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measure()) : null
  if (observer && popoverRef.value) observer.observe(popoverRef.value)
  document.addEventListener('pointerdown', onOutsidePointerDown, true)
  window.addEventListener('keydown', onGlobalKeyDown, true)
  window.addEventListener('resize', measure)
  window.addEventListener('scroll', measure, true)
})

onBeforeUnmount(() => {
  stopLoop()
  observer?.disconnect()
  observer = null
  bindFrameDocument(null)
  document.removeEventListener('pointerdown', onOutsidePointerDown, true)
  window.removeEventListener('keydown', onGlobalKeyDown, true)
  window.removeEventListener('resize', measure)
  window.removeEventListener('scroll', measure, true)
})

function close() {
  props.manager.closeNodePopOverForm()
}

function applyPatch(field: string, value: unknown) {
  const node = props.node
  if (!node) return
  const stack = (props.manager as unknown as { undoStack?: unknown }).undoStack
  const canCoalesce = Array.isArray(stack)
  if (canCoalesce && sessionBaseLength == null) sessionBaseLength = stack.length
  props.manager.updateField(node.id, field, value)
  if (canCoalesce && sessionBaseLength != null && stack.length > sessionBaseLength + 1) {
    stack.splice(sessionBaseLength + 1, stack.length - (sessionBaseLength + 1))
  }
}

function contentTextareaEl(): HTMLTextAreaElement | null {
  const refValue = contentTextareaRef.value as unknown
  const el = refValue && typeof refValue === 'object' && '$el' in refValue
    ? (refValue as { $el?: unknown }).$el
    : refValue
  return typeof HTMLTextAreaElement !== 'undefined' && el instanceof HTMLTextAreaElement ? el : null
}

function onContentInput(value: string | number) {
  applyPatch('tpl', String(value ?? ''))
}

function onWrapperFormat(value: unknown) {
  applyPatch('wrapperComponent', tplWrapperFormatValue(value))
}

function wrapSelection(before: string, after: string) {
  const textarea = contentTextareaEl()
  if (!textarea || !props.node) return
  const current = tplText.value
  const start = textarea.selectionStart ?? current.length
  const end = textarea.selectionEnd ?? current.length
  const selectedText = current.slice(start, end)
  const next = `${current.slice(0, start)}${before}${selectedText}${after}${current.slice(end)}`
  applyPatch('tpl', next)
  nextTick(() => {
    const currentTextarea = contentTextareaEl()
    if (!currentTextarea) return
    currentTextarea.focus()
    const innerStart = start + before.length
    currentTextarea.setSelectionRange(innerStart, innerStart + selectedText.length)
  })
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="node"
      ref="popoverRef"
      class="vamis-editor-quick-popover"
      role="dialog"
      aria-modal="false"
      data-quick-edit-popover
      :style="popoverStyle"
      @mousedown.stop
      @pointerdown.stop
      @click.stop
      @contextmenu.stop
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        class="vamis-editor-quick-close"
        :aria-label="t('Editor.dialog.close')"
        data-quick-edit-close
        @click.stop="close"
      >×</Button>
      <div class="vamis-editor-quick-body">
        <div v-if="richContent" class="vamis-editor-quick-field" data-quick-field="tpl-rich">
          <div class="vamis-editor-quick-label">{{ t('Editor.quickEdit.content') }}</div>
          <div class="vamis-editor-quick-tools">
            <Button type="button" variant="outline" size="sm" data-quick-format="bold" :aria-label="t('Editor.quickEdit.bold')" @mousedown.prevent @click.stop="wrapSelection('<b>', '</b>')"><b>B</b></Button>
            <Button type="button" variant="outline" size="sm" data-quick-format="italic" :aria-label="t('Editor.quickEdit.italic')" @mousedown.prevent @click.stop="wrapSelection('<i>', '</i>')"><i>I</i></Button>
            <Button type="button" variant="outline" size="sm" data-quick-format="paragraph" :aria-label="t('Editor.quickEdit.paragraph')" @mousedown.prevent @click.stop="wrapSelection('<p>', '</p>')">&lt;p&gt;</Button>
          </div>
          <Textarea
            ref="contentTextareaRef"
            class="vamis-editor-quick-textarea"
            data-field="tpl"
            :rows="3"
            :model-value="tplText"
            @update:model-value="onContentInput"
          />
        </div>
        <div v-else class="vamis-editor-quick-field" data-quick-field="tpl-text">
          <label for="vamis-quick-tpl-text" class="vamis-editor-quick-label">{{ t('Editor.quickEdit.textContent') }}</label>
          <Textarea
            id="vamis-quick-tpl-text"
            ref="contentTextareaRef"
            class="vamis-editor-quick-textarea"
            data-field="tpl"
            :rows="4"
            :model-value="tplText"
            @update:model-value="onContentInput"
          />
        </div>
        <div class="vamis-editor-quick-field" data-quick-field="wrapperComponent">
          <div class="vamis-editor-quick-label">{{ t('Editor.quickEdit.textFormat') }}</div>
          <Select :model-value="wrapperFormatModel" @update:model-value="onWrapperFormat">
            <SelectTrigger data-field="wrapperComponent" :aria-label="t('Editor.quickEdit.textFormat')" size="sm">
              <SelectValue :placeholder="t('Editor.quickEdit.formatRichText')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="opt in formatOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  </Teleport>
</template>
