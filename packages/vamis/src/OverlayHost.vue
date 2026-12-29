<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, reactive, unref, watch } from 'vue'
import {
  CustomStyle,
  SchemaRenderer,
  createVamisEvent,
  dialogActions,
  dialogBody,
  dialogCloseOnEsc,
  dialogCloseOnOutside,
  dialogDisabled,
  dialogDraggable,
  dialogShowClose,
  dialogShowError,
  dialogShowLoading,
  dialogSizeClass,
  dialogTitle,
  dialogTitleNode,
  drawerActions,
  drawerBody,
  drawerCloseOnEsc,
  drawerCloseOnOutside,
  drawerHasHeader,
  drawerPosition,
  drawerShowClose,
  drawerShowOverlay,
  drawerSize,
  drawerTitle,
  drawerTitleNode,
  eventEvalData,
  overlayFrameStyle,
  resolveClassName,
  resolveInlineStyle,
  runOnEvent,
  setThemeClassName,
  useEnv,
  useOverlay,
  useOverlayOwner,
  useScoped,
  type CustomStyleClassName,
  type OverlayLayerState,
  type ScopedComponent,
  type ScopedContext,
} from '@maxid-open/vamis-core'
import {
  Dialog,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  ModalPortalTargetKey,
  provideModalPortalTarget,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  VamisIcon,
} from '@maxid-open/vamis-ui'
import RowValueHost from './renderers/data/RowValueHost.vue'
import Spinner from './renderers/Spinner.vue'
import OverlayScope from './OverlayScope.vue'
import { provideActionLoading } from './actionLoadingContext'

const overlay = useOverlay()
const outerModalPortalTarget = inject(ModalPortalTargetKey, undefined)
provideModalPortalTarget(computed(() => overlay?.state?.modalPortalTarget || (outerModalPortalTarget ? unref(outerModalPortalTarget) : undefined) || undefined))
const env = useEnv()
const scoped = useScoped()
const overlayOwner = useOverlayOwner()
const extra = computed(() => overlay?.state.data || {})

const DIALOG_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  { key: 'dialogClassName', weights: { default: { important: true } } },
  { key: 'dialogMaskClassName', weights: { default: { important: true } } },
  { key: 'dialogHeaderClassName', weights: { default: { important: true } } },
  { key: 'dialogTitleClassName', weights: { default: { important: true } } },
  { key: 'dialogBodyClassName', weights: { default: { important: true } } },
  { key: 'dialogFooterClassName', weights: { default: { important: true } } },
]
const DRAWER_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  { key: 'drawerClassName', weights: { default: { important: true } } },
  { key: 'drawerMaskClassName', weights: { default: { important: true } } },
  { key: 'drawerHeaderClassName', weights: { default: { important: true } } },
  { key: 'drawerTitleClassName', weights: { default: { important: true } } },
  { key: 'drawerBodyClassName', weights: { default: { important: true } } },
  { key: 'drawerFooterClassName', weights: { default: { important: true } } },
]

function layerStyleId(layer: OverlayLayerState): string | undefined {
  const id = layer.schema.id
  return id == null || id === '' ? undefined : String(id)
}

function layerThemeClass(layer: OverlayLayerState, name: string): string {
  return setThemeClassName({
    name,
    id: layerStyleId(layer),
    themeCss: layer.schema.themeCss,
    data: layer.data,
  })
}

function layerWrapperClass(layer: OverlayLayerState): string {
  return setThemeClassName({
    name: 'wrapperCustomStyle',
    id: layerStyleId(layer),
    themeCss: layer.schema.wrapperCustomStyle,
    data: layer.data,
  })
}

const drawerLayers = computed<OverlayLayerState[]>(() => {
  if (overlay?.state.drawers?.length) return overlay.state.drawers
  const schema = overlay?.state.drawer
  return schema
    ? [{ key: 0, level: 1, schema, data: extra.value, loading: false, error: '' }]
    : []
})
const dialogLayers = computed<OverlayLayerState[]>(() => {
  if (overlay?.state.dialogs?.length) return overlay.state.dialogs
  const schema = overlay?.state.dialog
  return schema
    ? [{ key: 0, schema, data: extra.value, loading: false, error: '' }]
    : []
})

interface DragOffset {
  left: number
  top: number
}

interface DragSession {
  key: number
  startX: number
  startY: number
  originLeft: number
  originTop: number
  width: number
  height: number
}

const dragPositions = reactive<Record<number, DragOffset>>({})
const dialogActionLoadingCounts = reactive<Record<number, number>>({})
const dialogErrorTimers = new Map<number, { error: string; timer: ReturnType<typeof setTimeout> }>()
let dragSession: DragSession | null = null
let resizeFrame = 0
interface RegisteredLayer {
  type: 'dialog' | 'drawer'
  component: ScopedComponent
  scope?: ScopedContext
}
const registeredLayers = new Map<number, RegisteredLayer>()

function onOverlayFieldChange(layerKey: number, payload: { name: string; value: unknown }) {
  if (!payload.name) return
  overlay?.setValueAt?.(layerKey, payload.name, payload.value)
}

provideActionLoading({
  begin(actionType) {
    const key = overlay?.getActiveDialogKey?.()
    if (key == null) return { end() {} }
    dialogActionLoadingCounts[key] = (dialogActionLoadingCounts[key] || 0) + 1
    const hasForm = overlay?.hasDialogForm?.(key) === true
    const endFormLoading =
      actionType === 'ajax' && hasForm
        ? overlay?.beginDialogFormLoading?.(key)
        : undefined
    let dialogActive = true
    let formActive = !!endFormLoading
    const endDialog = () => {
      if (!dialogActive) return
      dialogActive = false
      const next = Math.max(0, (dialogActionLoadingCounts[key] || 0) - 1)
      if (next) dialogActionLoadingCounts[key] = next
      else delete dialogActionLoadingCounts[key]
    }
    const endForm = () => {
      if (!formActive) return
      formActive = false
      endFormLoading?.()
    }
    return {
      end() {
        endForm()
        endDialog()
      },
      endRequest:
        actionType === 'ajax'
          ? hasForm
            ? endForm
            : endDialog
          : undefined,
    }
  },
})

async function dispatchDialogEvent(
  layer: OverlayLayerState,
  eventName: 'confirm' | 'cancel',
  native?: Event,
) {
  const event = createVamisEvent(eventName, layer.data, native)
  await runOnEvent(layer.schema, eventName, {
    env,
    data: eventEvalData(layer.data, event),
    scoped,
    overlay,
    event,
  })
  return event
}

async function dispatchDrawerEvent(
  layer: OverlayLayerState,
  eventName: 'confirm' | 'cancel',
  native?: Event,
) {
  const event = createVamisEvent(eventName, layer.data, native)
  await runOnEvent(layer.schema, eventName, {
    env,
    data: eventEvalData(layer.data, event),
    scoped: layer.scoped || scoped,
    overlay,
    event,
  })
  return event
}

async function closeDialogLayer(layer: OverlayLayerState, native?: Event) {
  const event = await dispatchDialogEvent(layer, 'cancel', native)
  if (event.prevented) return false
  if (overlay?.closeDialogByKey) overlay.closeDialogByKey(layer.key)
  else overlay?.closeDialog()
  return true
}

function setDialogOpen(layer: OverlayLayerState, open: boolean) {
  if (!open) void closeDialogLayer(layer)
}

function onDialogOutside(layer: OverlayLayerState, event: Event) {
  event.preventDefault()
  if (dialogCloseOnOutside(layer.schema)) void closeDialogLayer(layer, event)
}

function onDialogEscape(layer: OverlayLayerState, event: Event) {
  event.preventDefault()
  if (dialogCloseOnEsc(layer.schema)) void closeDialogLayer(layer, event)
}

function isTopDrawer(layer: OverlayLayerState): boolean {
  return drawerLayers.value.at(-1)?.key === layer.key
}

async function closeDrawerLayer(layer: OverlayLayerState, native?: Event) {
  const event = await dispatchDrawerEvent(layer, 'cancel', native)
  if (event.prevented) return false
  if (overlay?.closeDrawerByKey) overlay.closeDrawerByKey(layer.key)
  else if (overlay?.state.drawer) overlay.closeDrawer()
  return true
}

function setDrawerOpen(layer: OverlayLayerState, open: boolean) {
  if (!open) void closeDrawerLayer(layer)
}

function onDrawerOutside(layer: OverlayLayerState, event: Event) {
  event.preventDefault()
  if (!isTopDrawer(layer)) return
  if (drawerCloseOnOutside(layer.schema)) void closeDrawerLayer(layer, event)
}

function onDrawerEscape(layer: OverlayLayerState, event: Event) {
  event.preventDefault()
  if (!isTopDrawer(layer)) return
  if (drawerCloseOnEsc(layer.schema)) void closeDrawerLayer(layer, event)
}

function dialogClass(layer: OverlayLayerState): Array<string | Record<string, unknown>> {
  return [
    dialogSizeClass(layer.schema),
    resolveClassName(layer.schema.className, layer.data),
    layerThemeClass(layer, 'dialogClassName'),
    layerWrapperClass(layer),
  ]
}

function dialogStyle(layer: OverlayLayerState, index: number) {
  const full = String(layer.schema.size || '') === 'full'
  const position = dragPositions[layer.key]
  const baseTop = full ? 30 : 60 + index * 30
  const inlineStyle = resolveInlineStyle(layer.schema.style, layer.data)
  if (position) {
    return {
      ...inlineStyle,
      ...overlayFrameStyle(layer.schema, 'dialog'),
      left: `${position.left}px`,
      top: `${position.top}px`,
      transform: 'none',
      translate: 'none',
    }
  }
  return {
    ...inlineStyle,
    ...overlayFrameStyle(layer.schema, 'dialog'),
    left: '50%',
    top: `${baseTop}px`,
  }
}

function dialogBodyClass(layer: OverlayLayerState): string {
  return resolveClassName(layer.schema.bodyClassName, layer.data)
}

function drawerClass(layer: OverlayLayerState): Array<string | Record<string, unknown>> {
  return [
    'vamis-drawer-panel',
    resolveClassName(layer.schema.className, layer.data),
    layerThemeClass(layer, 'drawerClassName'),
    layerWrapperClass(layer),
  ]
}

function drawerStyle(layer: OverlayLayerState) {
  return {
    ...resolveInlineStyle(layer.schema.style, layer.data),
    ...overlayFrameStyle(layer.schema, 'drawer'),
  }
}

function overlayDialogTitle(layer: OverlayLayerState): string {
  return dialogTitle(layer.schema, layer.data, env.translate('Dialog.title'))
}

function dialogInfo(layer: OverlayLayerState): boolean {
  return (dialogShowLoading(layer.schema) && dialogBusy(layer)) ||
    (dialogShowError(layer.schema) && !!layer.error)
}

function dialogActionLoading(layer: OverlayLayerState): boolean {
  return (dialogActionLoadingCounts[layer.key] || 0) > 0
}

function dialogBusy(layer: OverlayLayerState): boolean {
  return layer.loading || dialogActionLoading(layer)
}

function layerDisabled(layer: OverlayLayerState): boolean {
  return dialogDisabled(layer.schema) || dialogBusy(layer)
}

function stopDragging() {
  dragSession = null
  document.removeEventListener('pointermove', moveDialog)
  document.removeEventListener('pointerup', stopDragging)
  document.removeEventListener('pointercancel', stopDragging)
}

function moveDialog(event: PointerEvent) {
  if (!dragSession) return
  event.preventDefault()
  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
  const maxLeft = Math.max(10, window.innerWidth - dragSession.width - 10)
  const maxTop = Math.max(10, window.innerHeight - dragSession.height - 10)
  dragPositions[dragSession.key] = {
    left: clamp(dragSession.originLeft + event.clientX - dragSession.startX, 10, maxLeft),
    top: clamp(dragSession.originTop + event.clientY - dragSession.startY, 10, maxTop),
  }
}

function startDialogDrag(layer: OverlayLayerState, event: PointerEvent) {
  if (dialogBusy(layer) || !dialogDraggable(layer.schema) || event.button !== 0) return
  if ((event.target as HTMLElement | null)?.closest('[data-slot="dialog-close"]')) return
  if (typeof window === 'undefined' || window.matchMedia('(max-width: 768px)').matches) return
  const content = (event.currentTarget as HTMLElement | null)?.closest<HTMLElement>(
    '[data-slot="dialog-content"]',
  )
  if (!content) return
  const rect = content.getBoundingClientRect()
  dragPositions[layer.key] = { left: rect.left, top: rect.top }
  dragSession = {
    key: layer.key,
    startX: event.clientX,
    startY: event.clientY,
    originLeft: rect.left,
    originTop: rect.top,
    width: rect.width,
    height: rect.height,
  }
  event.preventDefault()
  document.addEventListener('pointermove', moveDialog, { passive: false })
  document.addEventListener('pointerup', stopDragging)
  document.addEventListener('pointercancel', stopDragging)
}

/**
 * 对齐 Amis Dialog / Drawer `scoped.registerComponent(this)`：两层都按 name / id 注册，
 * 发起动作所在 scope（无则根 scope）里可 `close: 'name'` / `closeDialog` 找到它。
 * `close` 走 overlay.closeByKey：连同其上嵌套的 dialog / drawer 一起关。
 */
function syncLayerRegistry(layers: OverlayLayerState[], type: 'dialog' | 'drawer') {
  const active = new Set(layers.map((layer) => layer.key))
  for (const [key, record] of registeredLayers) {
    // dialog / drawer 两个 watcher 共用一张表，只清自己类型的旧项（另一个类型此刻的 active 集合不完整）。
    if (record.type !== type || active.has(key)) continue
    record.scope?.unregister(record.component)
    registeredLayers.delete(key)
  }
  for (const layer of layers) {
    if (registeredLayers.has(layer.key)) continue
    if (layer.schema.id == null && layer.schema.name == null) continue
    const targetScope = layer.scoped || scoped
    const component: ScopedComponent = {
      id: layer.schema.id == null ? undefined : String(layer.schema.id),
      name: layer.schema.name == null ? undefined : String(layer.schema.name),
      type,
      schema: layer.schema,
      getData: () => (type === 'dialog' ? dialogLayers : drawerLayers).value
        .find((item) => item.key === layer.key)?.data || {},
      setData: (values, replace) => overlay?.setDataAt?.(layer.key, values, replace),
      close: () => overlay?.closeByKey?.(layer.key),
    }
    targetScope?.register(component)
    registeredLayers.set(layer.key, { type, component, scope: targetScope })
  }
}

function syncDialogRegistry(layers: OverlayLayerState[]) {
  const active = new Set(layers.map((layer) => layer.key))
  for (const key of Object.keys(dragPositions)) {
    if (!active.has(Number(key))) delete dragPositions[Number(key)]
  }
  for (const key of Object.keys(dialogActionLoadingCounts)) {
    if (!active.has(Number(key))) delete dialogActionLoadingCounts[Number(key)]
  }
  for (const [key, record] of dialogErrorTimers) {
    if (active.has(key)) continue
    clearTimeout(record.timer)
    dialogErrorTimers.delete(key)
  }
  for (const layer of layers) {
    if (!layer.error) {
      const record = dialogErrorTimers.get(layer.key)
      if (record) {
        clearTimeout(record.timer)
        dialogErrorTimers.delete(layer.key)
      }
    } else {
      const current = dialogErrorTimers.get(layer.key)
      if (!current || current.error !== layer.error) {
        if (current) clearTimeout(current.timer)
        const timer = setTimeout(() => {
          const pending = dialogErrorTimers.get(layer.key)
          if (!pending || pending.error !== layer.error) return
          dialogErrorTimers.delete(layer.key)
          overlay?.setDialogStatus?.(layer.key, { error: '' })
        }, 3000)
        dialogErrorTimers.set(layer.key, { error: layer.error, timer })
      }
    }
  }
  syncLayerRegistry(layers, 'dialog')
}

function clampDraggedDialogs() {
  if (typeof window === 'undefined') return
  for (const layer of dialogLayers.value) {
    const position = dragPositions[layer.key]
    if (!position) continue
    const el = document.querySelector<HTMLElement>(
      `[data-vamis-dialog-key="${layer.key}"]`,
    )
    if (!el) continue
    const rect = el.getBoundingClientRect()
    const maxLeft = Math.max(10, window.innerWidth - rect.width - 10)
    const maxTop = Math.max(10, window.innerHeight - rect.height - 10)
    dragPositions[layer.key] = {
      left: Math.min(maxLeft, Math.max(10, position.left)),
      top: Math.min(maxTop, Math.max(10, position.top)),
    }
  }
}

function onWindowResize() {
  if (resizeFrame) cancelAnimationFrame(resizeFrame)
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = 0
    clampDraggedDialogs()
  })
}

watch(dialogLayers, syncDialogRegistry, { immediate: true })
watch(drawerLayers, (layers) => syncLayerRegistry(layers, 'drawer'), { immediate: true })
onMounted(() => window.addEventListener('resize', onWindowResize))
onBeforeUnmount(() => {
  window.removeEventListener('resize', onWindowResize)
  if (resizeFrame) cancelAnimationFrame(resizeFrame)
  stopDragging()
  for (const record of registeredLayers.values()) record.scope?.unregister(record.component)
  registeredLayers.clear()
  for (const record of dialogErrorTimers.values()) clearTimeout(record.timer)
  dialogErrorTimers.clear()
})
</script>

<template>
  <OverlayScope
    v-for="(layer, index) in dialogLayers"
    :key="layer.key"
    :scoped="layer.scoped"
  >
    <CustomStyle
      v-if="layerStyleId(layer)"
      :id="layerStyleId(layer)"
      :theme-css="layer.schema.themeCss"
      :wrapper-custom-style="layer.schema.wrapperCustomStyle"
      :class-names="DIALOG_CUSTOM_STYLE_CLASSES"
      :data="layer.data"
    />
    <Dialog
      :open="true"
      @update:open="setDialogOpen(layer, $event)"
    >
      <DialogContent
        :dir="env.direction"
        data-vamis-overlay="dialog"
        :data-vamis-overlay-owner="overlayOwner || undefined"
        :data-vamis-dialog-key="layer.key"
        :class="dialogClass(layer)"
        :style="dialogStyle(layer, index)"
        :show-close-button="false"
        :overlay-class="layerThemeClass(layer, 'dialogMaskClassName')"
        @pointer-down-outside="onDialogOutside(layer, $event)"
        @escape-key-down="onDialogEscape(layer, $event)"
      >
        <DialogHeader
          v-if="
            dialogTitleNode(layer.schema) ||
            overlayDialogTitle(layer) ||
            (dialogShowClose(layer.schema) && !dialogBusy(layer))
          "
          :class="[
            dialogDraggable(layer.schema) && 'cursor-move select-none',
            resolveClassName(layer.schema.headerClassName, layer.data),
            layerThemeClass(layer, 'dialogHeaderClassName'),
          ]"
          @pointerdown="startDialogDrag(layer, $event)"
        >
          <DialogTitle
            v-if="dialogTitleNode(layer.schema) || overlayDialogTitle(layer)"
            :class="layerThemeClass(layer, 'dialogTitleClassName')"
          >
            <SchemaRenderer
              v-if="dialogTitleNode(layer.schema)"
              :schema="dialogTitleNode(layer.schema)"
              :extra-data="layer.data"
            />
            <template v-else>{{ overlayDialogTitle(layer) }}</template>
          </DialogTitle>
          <DialogTitle v-else class="sr-only" :class="layerThemeClass(layer, 'dialogTitleClassName')">
            {{ env.translate('Dialog.title') }}
          </DialogTitle>
          <DialogCloseButton
            v-if="dialogShowClose(layer.schema) && !dialogBusy(layer)"
            :label="env.translate('Dialog.close')"
          />
        </DialogHeader>
        <div
          data-vamis-overlay-body="dialog"
          class="min-h-0 flex-1 overflow-auto"
          :class="[dialogBodyClass(layer), layerThemeClass(layer, 'dialogBodyClassName')]"
        >
          <RowValueHost @change="onOverlayFieldChange(layer.key, $event)">
            <SchemaRenderer
              v-for="(node, i) in dialogBody(layer.schema, layerDisabled(layer))"
              :key="`${layer.key}-${i}`"
              :schema="node"
              :extra-data="layer.data"
            />
          </RowValueHost>
        </div>
        <DialogFooter
          v-if="dialogActions(layer.schema, false, env.translate).length || dialogInfo(layer)"
          :class="[
            resolveClassName(layer.schema.footerClassName, layer.data),
            layerThemeClass(layer, 'dialogFooterClassName'),
          ]"
        >
          <div v-if="dialogInfo(layer)" class="vamis-dialog-info">
            <Spinner
              v-if="dialogShowLoading(layer.schema) && dialogBusy(layer)"
              :schema="{ type: 'spinner', show: true, size: 'sm' }"
            />
            <span v-if="dialogShowError(layer.schema) && layer.error" class="vamis-dialog-error">
              {{ layer.error }}
            </span>
          </div>
          <SchemaRenderer
            v-for="(node, i) in dialogActions(layer.schema, layerDisabled(layer), env.translate)"
            :key="i"
            :schema="node"
            :extra-data="layer.data"
          />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </OverlayScope>
  <OverlayScope
    v-for="(layer, index) in drawerLayers"
    :key="layer.key"
    :scoped="layer.scoped"
  >
    <CustomStyle
      v-if="layerStyleId(layer)"
      :id="layerStyleId(layer)"
      :theme-css="layer.schema.themeCss"
      :wrapper-custom-style="layer.schema.wrapperCustomStyle"
      :class-names="DRAWER_CUSTOM_STYLE_CLASSES"
      :data="layer.data"
    />
    <Sheet :open="true" @update:open="setDrawerOpen(layer, $event)">
      <SheetContent
        :dir="env.direction"
        :class="drawerClass(layer)"
        data-vamis-overlay="drawer"
        :data-vamis-overlay-owner="overlayOwner || undefined"
        :data-vamis-drawer-side="drawerPosition(layer.schema)"
        :data-vamis-drawer-size="drawerSize(layer.schema)"
        :data-vamis-drawer-level="layer.level ?? index + 1"
        :side="drawerPosition(layer.schema)"
        :style="drawerStyle(layer)"
        :show-close-button="false"
        :overlay="drawerShowOverlay(layer.schema)"
        :overlay-class="['vamis-drawer-overlay', layerThemeClass(layer, 'drawerMaskClassName')]"
        @pointer-down-outside="onDrawerOutside(layer, $event)"
        @escape-key-down="onDrawerEscape(layer, $event)"
      >
        <DialogClose
          v-if="drawerShowClose(layer.schema)"
          data-slot="sheet-close"
          class="vamis-drawer-close"
          :aria-label="env.translate('Dialog.close')"
        >
          <VamisIcon name="close" />
        </DialogClose>
        <SheetHeader
          v-if="drawerHasHeader(layer.schema, layer.data)"
          class="vamis-drawer-header"
          :class="[resolveClassName(layer.schema.headerClassName, layer.data), layerThemeClass(layer, 'drawerHeaderClassName')]"
        >
          <SheetTitle class="vamis-drawer-title" :class="layerThemeClass(layer, 'drawerTitleClassName')">
            <SchemaRenderer
              v-if="drawerTitleNode(layer.schema)"
              :schema="drawerTitleNode(layer.schema)"
              :extra-data="layer.data"
            />
            <template v-else>{{ drawerTitle(layer.schema, layer.data) }}</template>
          </SheetTitle>
        </SheetHeader>
        <div
          class="vamis-drawer-body min-h-0 flex-1 overflow-auto"
          :class="[resolveClassName(layer.schema.bodyClassName, layer.data), layerThemeClass(layer, 'drawerBodyClassName')]"
          role="dialog-body"
        >
          <RowValueHost @change="onOverlayFieldChange(layer.key, $event)">
            <SchemaRenderer
              v-for="(node, i) in drawerBody(layer.schema)"
              :key="`${layer.key}-${i}`"
              :schema="node"
              :extra-data="layer.data"
            />
          </RowValueHost>
        </div>
        <SheetFooter
          v-if="drawerActions(layer.schema, env.translate).length"
          class="vamis-drawer-footer"
          :class="[resolveClassName(layer.schema.footerClassName, layer.data), layerThemeClass(layer, 'drawerFooterClassName')]"
        >
          <SchemaRenderer
            v-for="(node, i) in drawerActions(layer.schema, env.translate)"
            :key="i"
            :schema="node"
            :extra-data="layer.data"
          />
        </SheetFooter>
      </SheetContent>
    </Sheet>
  </OverlayScope>
</template>
