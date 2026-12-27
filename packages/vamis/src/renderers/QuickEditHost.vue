<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import {
  overlayContainerFrom,
  QUICK_EDIT_OVERLAY_PLACEMENT,
  quickEditConfig,
  quickEditEnabled,
  quickEditExclusiveClear,
  quickEditExclusiveOpen,
  quickEditIsInline,
  resolveClassName,
  resolveIcon,
  useData,
  useEnv,
  type PlainObject,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { Button, VamisIcon } from '@maxid-open/vamis-ui'
import { translateComponentRuntime } from '../component-runtime-locale'
import IconMark from './IconMark.vue'
import QuickEditPane from './QuickEditPane.vue'
import VamisOverlay from '../overlay/VamisOverlay.vue'

/** 未启用时根是 `<slot />` fragment，不能 inherit 落下的 disabled。 */
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  schema: SchemaObject
  data?: Record<string, unknown>
  value?: unknown
}>()

const emit = defineEmits<{
  change: [values: PlainObject, saveImmediately?: boolean | { api?: unknown }]
}>()

const injected = useData()
const env = useEnv()
const data = computed(() => ({ ...injected.value, ...(props.data || {}) }))
const enabled = computed(() => quickEditEnabled(props.schema))
const conf = computed(() => quickEditConfig(props.schema))
const inline = computed(() => quickEditIsInline(props.schema))
const disabled = computed(() => !!props.schema.disabled)
const focusable = computed(() => conf.value?.focusable !== false)
const container = computed(() => overlayContainerFrom(props.schema, env))
const layerClass = computed(() =>
  resolveClassName(conf.value?.popOverClassName, data.value),
)
const customIcon = computed(() => {
  const icon = conf.value?.icon
  if (!icon || icon === 'edit') return null
  return resolveIcon(icon, { vendor: 'fa' })
})
const cancelLabel = computed(() => env.translate?.('cancel') || '取消')
const confirmLabel = computed(() => env.translate?.('confirm') || '确认')
const editAriaLabel = computed(() => translateComponentRuntime(env, 'Select.edit', { fallback: '编辑' }))

const hostEl = ref<HTMLElement | null>(null)
/** 表格单元格里的 QuickEdit 以 td 为锚点（Amis Field--quickEditable 就是 td 本身），
 *  弹层左/上边对齐单元格而不是内容内框，避免 cell padding 造成偏移。 */
const overlayTarget = computed(() => hostEl.value?.closest('td') || hostEl.value)
const opened = ref(false)
const pane = ref<{ snapshot: () => PlainObject } | null>(null)

const seed = computed(() => {
  const rec: PlainObject = { ...data.value }
  const name = props.schema.name ? String(props.schema.name) : ''
  if (name && props.value !== undefined) rec[name] = props.value
  return rec
})

function close() {
  opened.value = false
  quickEditExclusiveClear(close)
}

function open() {
  if (disabled.value) return
  quickEditExclusiveOpen(close)
  opened.value = true
}

function onOutside() {
  close()
}

function onCancel() {
  close()
}

async function onConfirm() {
  const active = document.activeElement as HTMLElement | null
  if (active && typeof active.blur === 'function') active.blur()
  await nextTick()
  await Promise.resolve()
  await Promise.resolve()
  const values = pane.value?.snapshot() || {}
  close()
  emit('change', values, conf.value?.saveImmediately)
}

function onInlineChange(values: PlainObject) {
  if (!inline.value) return
  emit('change', values, conf.value?.saveImmediately)
}

function onKeyup(event: KeyboardEvent) {
  if (disabled.value) return
  const target = event.target as HTMLElement | null
  const tag = target?.tagName || ''
  if (event.key === ' ' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'BUTTON') {
    event.preventDefault()
    event.stopPropagation()
    if (inline.value) return
    if (opened.value) close()
    else open()
  }
}

function onDocKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && opened.value) {
    event.stopPropagation()
    close()
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('keydown', onDocKeydown, true)
}

onBeforeUnmount(() => {
  quickEditExclusiveClear(close)
  if (typeof document === 'undefined') return
  document.removeEventListener('keydown', onDocKeydown, true)
})
</script>

<template>
  <slot v-if="!enabled" />
  <span
    v-else
    ref="hostEl"
    class="vamis-field--quick-editable"
    :class="{ in: opened }"
    data-vamis-quick-edit
    :tabindex="focusable ? 0 : undefined"
    @keyup="onKeyup"
  >
    <template v-if="inline">
      <QuickEditPane :schema="schema" :data="seed" @change="onInlineChange" />
    </template>
    <template v-else>
      <slot />
      <button
        v-if="!disabled"
        type="button"
        class="vamis-field-quick-edit-btn"
        tabindex="-1"
        :aria-label="editAriaLabel"
        @click.stop="open"
      >
        <VamisIcon v-if="!customIcon" name="edit" />
        <IconMark v-else :icon="customIcon" />
      </button>
      <VamisOverlay
        :show="opened"
        :target="overlayTarget"
        :container="container"
        :placement="QUICK_EDIT_OVERLAY_PLACEMENT"
        :gap="0"
        layer-class="vamis-overlay--popover"
        @outside="onOutside"
      >
        <div
          class="vamis-quick-edit-popover"
          :class="layerClass"
          role="dialog"
          data-vamis-quick-edit-layer
          @click.stop
        >
          <div class="vamis-quick-edit-popover__body">
            <QuickEditPane
              v-if="opened"
              ref="pane"
              :schema="schema"
              :data="seed"
            />
          </div>
          <div class="vamis-quick-edit-popover__footer">
            <Button type="button" variant="outline" @click="onCancel">{{ cancelLabel }}</Button>
            <Button type="button" @click="onConfirm">{{ confirmLabel }}</Button>
          </div>
        </div>
      </VamisOverlay>
    </template>
  </span>
</template>
