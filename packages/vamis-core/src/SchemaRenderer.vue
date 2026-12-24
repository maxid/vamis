<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onErrorCaptured, provide, ref, shallowRef, unref, watch } from 'vue'
import { rendererScopeMode, resolveRenderer } from './factory'
import { isDisabled, isVisible } from './formula'
import { fillsLayoutSlot, resolveClassName, resolveCssVars, resolveInlineStyle, schemaNodeDisplayClass } from './style'
import {
  DebugActiveKey,
  DebugChainKey,
  FieldValueOverrideKey,
  provideData,
  provideScope,
  provideValueHost,
  useData,
  useDefinitions,
  useEnv,
  useScope,
  useValueHost,
} from './context'
import { createRendererApi, provideRendererApi } from './renderer-api'
import { createScope, type Scope } from './scope'
import { useScoped } from './scoped'
import { useOverlay } from './overlay'
import { useFormApi } from './form-api'
import { cancelEventDebounce, createVamisEvent, eventEvalData, runOnEvent } from './actions/run'
import { reportDiagnostic } from './diagnostic'
import { resolveSchemaRef } from './utils/definitions'
import { EDITOR_PATH_MIME, useEditorSelection } from './editor-selection'
import { statusDisabledOf, statusStaticOf, statusVisibleOf } from './status-store'
import { formItemStatic } from './utils/form-item'
import {
  createDebugNodeId,
  debugDisabled,
  emptyDebugChain,
  registerDebugNode,
  unregisterDebugNode,
  type DebugDataLevel,
} from './debug'
import type { FieldValueOverride } from './context'

import Placeholder from './Placeholder.vue'
import type { PlainObject, SchemaNode, SchemaObject } from './types'

const SELF_CLICK_TYPES = new Set([
  'action',
  'button',
  'submit',
  'reset',
  'nav',
  'navigation',
  'input-text',
  'input-email',
  'input-password',
  'input-url',
  'text',
  'native-date',
  'native-time',
  'native-number',
  'image',
  'static-image',
  'tag',
])

/** Action 自己在按钮/容器上派 mouseenter/leave（兼 tooltip）。宿主再派会 toast 两次。 */
const SELF_POINTER_TYPES = new Set(['action', 'button', 'submit', 'reset', 'tag'])

const props = defineProps<{
  schema?: SchemaNode | null
  extraData?: Record<string, unknown>
  disabled?: boolean
  /** 对应 Amis `render(region, schema, { value })`：把 value 作为子节点 props / 表单项受控初值。 */
  value?: unknown
}>()

const parentData = useData()
const parentScope = useScope()
const parentValueOverride = inject(FieldValueOverrideKey, undefined)
const ownValueActive = ref(props.value !== undefined && props.value !== null)
watch(
  () => props.value,
  (next) => {
    if (next !== undefined && next !== null) ownValueActive.value = true
  },
)
const valueOverride = computed<FieldValueOverride | undefined>(() => {
  if (ownValueActive.value && props.value !== undefined && props.value !== null) {
    return {
      get active() {
        return ownValueActive.value
      },
      get value() {
        return props.value
      },
      clear() {
        ownValueActive.value = false
      },
    }
  }
  return parentValueOverride?.value
})
provide(FieldValueOverrideKey, valueOverride)
const definitions = useDefinitions()
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()
const form = useFormApi()
const debugActive = inject(DebugActiveKey, debugDisabled)
const parentDebugChain = inject(DebugChainKey, emptyDebugChain)
const debugNodeId = createDebugNodeId()
const normalized = computed<SchemaObject | null>(() => {
  const schema = props.schema
  if (schema == null || schema === false) return null
  if (typeof schema === 'string') return { type: 'tpl', tpl: schema }
  if (typeof schema !== 'object') return { type: 'tpl', tpl: String(schema) }
  const node = schema as SchemaObject
  if (!node.$ref) return node
  const ref = node.$ref
  const resolved = resolveSchemaRef(node, definitions?.value)
  if (resolved) return resolved
  reportDiagnostic(env, {
    type: 'renderer',
    message: `未知 definitions 引用 ${ref}`,
    path: ref,
    detail: { $ref: ref },
  })
  return null
})
const renderer = computed(() => resolveRenderer(normalized.value?.type, normalized.value || undefined))
const schemaData = computed(() => {
  const schema = normalized.value
  if (schema?.data && typeof schema.data === 'object') {
    return schema.data as Record<string, unknown>
  }
  return {}
})
const overlayInit = computed(() => ({
  ...schemaData.value,
  ...(props.extraData || {}),
}))
const scopeMode = computed<'inherit' | 'self' | 'isolate'>(() => rendererScopeMode(renderer.value))
const needsChildScope = computed(() => scopeMode.value !== 'inherit')
const childScope = shallowRef<Scope | null>(null)
watch(
  () => [needsChildScope.value, scopeMode.value] as const,
  () => {
    childScope.value?.dispose()
    if (!needsChildScope.value) {
      childScope.value = null
      return
    }
    childScope.value = createScope(
      overlayInit.value,
      scopeMode.value === 'isolate' ? undefined : parentScope.value,
      { isolate: scopeMode.value === 'isolate' },
    )
  },
  { immediate: true },
)
watch(
  () => props.extraData,
  (val) => {
    if (!childScope.value || !val || typeof val !== 'object') return
    childScope.value.merge({ ...val })
  },
  { deep: true },
)
watch(
  schemaData,
  (next, prev) => {
    if (!childScope.value) return
    const stripInternal = (source: Record<string, unknown> | undefined) => {
      const out: Record<string, unknown> = {}
      for (const [key, val] of Object.entries(source || {})) {
        if (!key.startsWith('$')) out[key] = val
      }
      return out
    }
    const prevClean = stripInternal(prev as Record<string, unknown> | undefined)
    const nextClean = stripInternal(next as Record<string, unknown>)
    const patch: Record<string, unknown> = {}
    for (const key of Object.keys(nextClean)) {
      if (JSON.stringify(prevClean[key]) !== JSON.stringify(nextClean[key])) patch[key] = nextClean[key]
    }
    for (const key of Object.keys(prevClean)) {
      if (!(key in nextClean)) childScope.value.set(key, undefined)
    }
    if (Object.keys(patch).length) childScope.value.merge(patch)
  },
  { deep: true },
)
const currentScope = computed(() => childScope.value ?? parentScope.value)
provideScope(currentScope)
/**
 * 脱离表单的表单项写值：有自己数据域的渲染器（page / service / card…）只写本层；
 * 只有行宿主显式允许时，card 等子域才继续上交给外层 ValueHost 换新行记录。
 * 对齐 Amis `Page.handleChange` + `Cards.handleQuickChange` / `Dialog.handleFormChange`。
 */
const parentValueHost = useValueHost()
provideValueHost({
  setValue(name, value, reason = 'input') {
    if (childScope.value) childScope.value.set(name, value, reason)
    if (parentValueHost && (!childScope.value || parentValueHost.forwardFromChildScope)) {
      parentValueHost.setValue(name, value, reason)
    } else if (!childScope.value) parentScope.value?.set(name, value, reason)
  },
})
const data = computed(() => {
  const extra = props.extraData || {}
  const overlay: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(extra)) {
    if (!key.startsWith('__')) overlay[key] = value
  }
  // inherit 必须吃父级 provideData（含 extraData 行记录），不能退回 page Scope，
  // 否则 cards 里 type:container 的 image/tpl 拿不到 ${image}/${title}。
  const base = needsChildScope.value
    ? (currentScope.value?.resolved() ?? parentData.value)
    : parentData.value
  return { ...base, ...overlay, __scoped: scoped, __env: env }
})
provideData(data)

/**
 * D7：每个渲染器节点拿到自己的 RendererApi。事件派发与动作执行都从这里进共享管线，
 * 组件不再各自拼 ActionContext / 直接 runOnEvent。
 */
const rendererApi = createRendererApi({
  getSchema: () => normalized.value || undefined,
  getData: () => data.value,
  env,
  scoped,
  overlay,
  form,
  getScope: () => currentScope.value,
})
provideRendererApi(rendererApi)

const visible = computed(() => {
  if (!normalized.value) return false
  return statusVisibleOf(normalized.value, data.value) ?? isVisible(normalized.value, data.value)
})
/** Amis `wrap: false`：功能性组件（hidden）没有 DOM 包装，也不能拖拽选中。 */
const rendererWrap = computed(() => renderer.value?.wrap !== false)
const disabled = computed(() =>
  props.disabled === true ||
  (normalized.value
    ? (statusDisabledOf(normalized.value, data.value) ?? isDisabled(normalized.value, data.value))
    : false),
)
function shouldHandleHostEvent(eventName: string): boolean {
  const schema = normalized.value
  if (!schema?.onEvent?.[eventName]) return false
  const type = schema.type || ''
  if (eventName === 'click' && SELF_CLICK_TYPES.has(type)) return false
  if ((eventName === 'mouseenter' || eventName === 'mouseleave') && SELF_POINTER_TYPES.has(type)) return false
  return true
}
const editor = useEditorSelection()
const editorPath = computed(() => {
  const schema = normalized.value
  if (!editor || !unref(editor.enabled) || !schema) return undefined
  return typeof schema.__editorPath === 'string' ? (schema.__editorPath as string) : undefined
})
const editorId = computed(() => {
  const id = normalized.value?.$$id
  return editor && unref(editor.enabled) && typeof id === 'string' ? id : undefined
})
const editorSelected = computed(
  () => !!editor && editorPath.value != null && editor.selectedPath.value === editorPath.value,
)
const editorDrop = computed(
  () => !!editor && editorPath.value != null && editor.dropPath?.value === editorPath.value,
)
const canDrag = computed(() => !!editor && !!editorPath.value)
const formItemStaticClass = computed(() => {
  const schema = normalized.value
  if (!schema || !renderer.value?.isFormItem) return false
  if (schema.staticClassName == null || schema.staticClassName === '') return false
  return formItemStatic(
    schema,
    data.value,
    form?.isStatic?.() === true,
    statusStaticOf(schema, data.value),
  )
})
const nodeClass = computed(() => {
  if (formItemStaticClass.value) return ''
  return resolveClassName(normalized.value?.className, data.value)
})
const nodeDisplayClass = computed(() => schemaNodeDisplayClass(normalized.value, data.value))
const nodeStyle = computed(() => ({
  ...resolveCssVars(
    normalized.value?.cssVars && typeof normalized.value.cssVars === 'object'
      ? (normalized.value.cssVars as Record<string, string>)
      : undefined,
  ),
  ...(renderer.value?.styleToComponent ? {} : resolveInlineStyle(normalized.value?.style, data.value)),
}))
const nodeId = computed(() => {
  const id = normalized.value?.id
  return typeof id === 'string' && id ? id : undefined
})

function onEditorDragStart(event: DragEvent) {
  if (!canDrag.value || editorPath.value == null) return
  const tag = (event.target as HTMLElement | null)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    event.preventDefault()
    return
  }
  event.stopPropagation()
  event.dataTransfer?.setData(EDITOR_PATH_MIME, editorPath.value)
  event.dataTransfer!.effectAllowed = 'move'
  editor?.select(editorPath.value)
}

async function onHostEvent(native: Event, eventName: string) {
  if (!normalized.value || !shouldHandleHostEvent(eventName)) return
  const event = await rendererApi.dispatch(eventName, undefined, native)
  if (event.prevented) native.preventDefault()
  if (event.stopped) native.stopPropagation()
}

let unlistenBroadcasts: Array<() => void> = []
watch(
  () => normalized.value?.onEvent,
  (listeners) => {
    if (normalized.value) cancelEventDebounce(normalized.value)
    for (const unlisten of unlistenBroadcasts) unlisten()
    unlistenBroadcasts = []
    if (!listeners || !env.bus) return
    for (const [eventName, conf] of Object.entries(listeners)) {
      if (!conf?.actions?.length) continue
      unlistenBroadcasts.push(env.bus.on(eventName, async (payload) => {
        const schema = normalized.value
        if (!schema) return
        const event = createVamisEvent(eventName, payload)
        await runOnEvent(schema, eventName, {
          env,
          data: eventEvalData(data.value, event),
          scoped,
          overlay,
          form,
          scope: currentScope.value,
          event,
        })
      }, conf.weight || 0))
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  childScope.value?.dispose()
  childScope.value = null
  if (normalized.value) cancelEventDebounce(normalized.value)
  for (const unlisten of unlistenBroadcasts) unlisten()
  unlistenBroadcasts = []
})

const renderError = ref('')
const schemaPath = computed(() => editorPath.value || normalized.value?.type || '(unknown)')
/**
 * D8 数据链检查器：每个节点把自己的公开层（子域 / extraData）叠在父链前面，
 * `__*` 内部字段不进入层级。关闭调试时 computed 立即返回空，不追踪数据。
 */
const debugChain = computed<DebugDataLevel[]>(() => {
  if (!debugActive.value) return []
  const own: PlainObject = {}
  const scope = childScope.value
  if (scope) {
    for (const [key, value] of Object.entries(scope.data)) {
      if (!key.startsWith('__')) own[key] = value
    }
  } else if (props.extraData && typeof props.extraData === 'object' && !Array.isArray(props.extraData)) {
    for (const [key, value] of Object.entries(props.extraData)) {
      if (!key.startsWith('__')) own[key] = value
    }
  }
  // isolateScope 节点看不到父域，检查器也不能展示不可达的父层。
  const ancestors = scopeMode.value === 'isolate' && scope ? [] : parentDebugChain.value
  return Object.keys(own).length ? [{ data: own }, ...ancestors] : ancestors
})
provide(DebugChainKey, debugChain)
watch(
  debugActive,
  (enabled) => {
    if (enabled) {
      registerDebugNode(debugNodeId, {
        getName: () =>
          renderer.value?.name || renderer.value?.type || normalized.value?.type || '(unknown)',
        getDataChain: () => debugChain.value,
        getPath: () => schemaPath.value,
      })
    } else {
      unregisterDebugNode(debugNodeId)
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  unregisterDebugNode(debugNodeId)
})
watch(normalized, (next, previous) => {
  renderError.value = ''
  if (previous && previous !== next) cancelEventDebounce(previous)
})
onErrorCaptured((error) => {
  renderError.value = error instanceof Error ? error.message : String(error)
  reportDiagnostic(env, {
    type: 'renderer',
    message: '渲染器执行错误',
    path: schemaPath.value,
    error,
  })
  return false
})
</script>

<template>
  <div v-if="renderError" class="vamis-renderer-error" role="alert" :data-debug-id="debugActive ? debugNodeId : undefined">
    <strong>渲染失败：{{ schemaPath }}</strong>
    <span>{{ renderError }}</span>
  </div>
  <!-- 编辑器态给 wrap:false 可见节点补选择包装，运行时仍裸渲染 -->
  <component
    :is="renderer.component"
    v-else-if="visible && normalized && renderer && !rendererWrap && !(editor && editorPath != null)"
    :schema="normalized"
    :data="data"
    :disabled="disabled"
  />
  <div
    v-else-if="visible && normalized && !renderError"
    :id="nodeId"
    :data-id="nodeId"
    :data-editor-path="editorPath"
    :data-editor-id="editorId"
    :draggable="canDrag || undefined"
    :data-debug-id="debugActive ? debugNodeId : undefined"
    :class="[
      'vamis-node',
      fillsLayoutSlot(normalized.type) && !nodeDisplayClass ? 'w-full min-w-0' : '',
      nodeDisplayClass,
      nodeClass,
      editor && editorPath != null
        ? [
            'relative',
            canDrag ? 'cursor-grab' : '',
            editorSelected ? 'rounded-sm ring-2 ring-primary ring-offset-1' : 'rounded-sm hover:ring-1 hover:ring-primary/40',
            editorDrop ? 'ring-2 ring-dashed ring-primary' : '',
          ]
        : '',
    ]"
    :style="nodeStyle"
    @click="onHostEvent($event, 'click')"
    @mouseenter="onHostEvent($event, 'mouseenter')"
    @mouseleave="onHostEvent($event, 'mouseleave')"
    @dragstart="onEditorDragStart"
  >
    <button
      v-if="canDrag"
      type="button"
      draggable="true"
      class="absolute -start-1 top-1 z-10 h-4 w-3 cursor-grab rounded-sm bg-primary text-[9px] leading-4 text-primary-foreground"
      aria-label="拖动节点"
      @click.stop
      @dragstart.stop="onEditorDragStart"
    >
      ⋮
    </button>
    <component
      :is="renderer.component"
      v-if="renderer"
      :schema="normalized"
      :data="data"
      :disabled="disabled"
    />
    <Placeholder v-else :schema="normalized" />
  </div>
</template>
