<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch, type Directive } from 'vue'
import {
  SchemaRenderer,
  asArray,
  useRendererApi,
  webComponentBody,
  webComponentProps,
  webComponentTag,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue } from '../../formContext'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ schema: SchemaObject; data: Record<string, unknown> }>()
const tag = computed(() => webComponentTag(props.schema))
const attrs = computed(() => {
  const raw = webComponentProps(props.schema, props.data)
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (value == null || value === false) continue
    out[key] = value === true ? '' : String(value)
  }
  return out
})
const nodes = computed(() => asArray(webComponentBody(props.schema)))
const root = ref<Element | null>(null)
const rendererApi = useRendererApi()
const fieldApi = useFieldValue(() => props.schema)
const boundName = computed(() => {
  const name = props.schema.name
  return typeof name === 'string' && name ? name : ''
})

/**
 * 直接写 attribute，不走 Vue 的 DOM prop 推断：`prefix` 这类名字命中 Node.prefix，
 * Vue 会当只读 property 写而丢掉 attribute，导致自定义元素 connectedCallback 读不到 props。
 * 指令 `created` 在子节点挂载后、元素插入文档前执行，因此 connectedCallback 能看到属性。
 */
function applyAttributes(el: Element, next: Record<string, string>) {
  const previous = ((el as unknown as { __vamisAttrs?: Record<string, string> }).__vamisAttrs) || {}
  for (const key of Object.keys(previous)) {
    if (!Object.prototype.hasOwnProperty.call(next, key)) el.removeAttribute(key)
  }
  for (const [key, value] of Object.entries(next)) {
    if (el.getAttribute(key) !== value) el.setAttribute(key, value)
  }
  ;(el as unknown as { __vamisAttrs?: Record<string, string> }).__vamisAttrs = { ...next }
}
const vWcAttrs: Directive<Element, Record<string, string>> = {
  created(el, binding) {
    applyAttributes(el, binding.value || {})
  },
  beforeUpdate(el, binding) {
    applyAttributes(el, binding.value || {})
  },
}

/**
 * 宿主 `customElements.define` 注册的元素通过 DOM 自定义事件回写：
 * - 事件类型出现在 `onEvent` 里就按同名派发 Vamis 事件（`event.detail` 作为载荷）；
 * - `name`（Vamis 扩展）绑定时，`change` 的 detail（或 detail.value）写回数据域字段。
 */
const listeners = new Map<string, (native: Event) => void>()
let boundEl: Element | null = null
/** 宿主三鼠标事件统一由外层 .vamis-node 的 SchemaRenderer 派发，组件内不再重复监听。 */
const HOST_MOUSE_EVENTS = new Set(['click', 'mouseenter', 'mouseleave'])

function detailValue(native: Event): unknown {
  return 'detail' in native ? (native as CustomEvent).detail : undefined
}

function payloadOf(detail: unknown): unknown {
  if (detail && typeof detail === 'object' && !Array.isArray(detail)) return detail
  if (detail === undefined) return {}
  return { value: detail }
}

function writeBack(native: Event) {
  const name = boundName.value
  if (!name) return
  const detail = detailValue(native)
  if (detail === undefined) return
  const value =
    detail && typeof detail === 'object' && !Array.isArray(detail) && 'value' in detail
      ? (detail as Record<string, unknown>).value
      : detail
  fieldApi.setValue(name, value, 'input')
}

function syncListeners() {
  if (boundEl) {
    for (const [name, handler] of listeners) boundEl.removeEventListener(name, handler)
  }
  listeners.clear()
  const el = root.value
  boundEl = el
  if (!el) return
  const onEvent =
    props.schema.onEvent && typeof props.schema.onEvent === 'object'
      ? Object.keys(props.schema.onEvent)
      : []
  const wanted = new Set(onEvent)
  if (boundName.value) wanted.add('change')
  for (const name of wanted) {
    if (HOST_MOUSE_EVENTS.has(name)) continue
    const handler = (native: Event) => {
      if (name === 'change') writeBack(native)
      void rendererApi?.dispatch(name, payloadOf(detailValue(native)), {
        type: native.type,
        target: native.target,
      })
    }
    listeners.set(name, handler)
    el.addEventListener(name, handler)
  }
}

watch(
  [root, () => props.schema, boundName],
  () => syncListeners(),
  { flush: 'post', immediate: true },
)

onBeforeUnmount(() => {
  if (boundEl) {
    for (const [name, handler] of listeners) boundEl.removeEventListener(name, handler)
  }
  listeners.clear()
  boundEl = null
})
</script>

<template>
  <component :is="tag" v-wc-attrs="attrs" ref="root">
    <SchemaRenderer v-for="(node, i) in nodes" :key="i" :schema="node" />
  </component>
</template>
