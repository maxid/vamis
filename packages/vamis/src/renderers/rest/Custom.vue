<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  SchemaRenderer,
  asArray,
  cloneCustomData,
  createVamisEvent,
  customWrapperTag,
  formValuesEqual,
  publicScopeData,
  reportDiagnostic,
  resolveClassName,
  resolveCssVars,
  resolveCustomHook,
  resolveInlineStyle,
  runAction,
  useEnv,
  useFormApi,
  useOverlay,
  useRendererApi,
  useScope,
  useScoped,
  type ActionSchema,
  type ChangeReason,
  type CustomHookKind,
  type CustomHookProps,
  type CustomOnChange,
  type CustomOnMount,
  type CustomOnUnmount,
  type CustomOnUpdate,
  type PlainObject,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'

const props = defineProps<{
  schema: SchemaObject
  data?: Record<string, any>
  disabled?: boolean
}>()

const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()
const scope = useScope()
const form = useForm()
const formApi = useFormApi()
const rendererApi = useRendererApi()
const fieldApi = useFieldValue(() => props.schema)

const rootEl = ref<HTMLElement | null>(null)
const publicData = computed<PlainObject>(() => publicScopeData(props.data || {}))
const bodyNodes = computed(() => asArray(props.schema.body))
const hasHtml = computed(() => !!props.schema.html)
const htmlValue = computed(() => (hasHtml.value ? String(props.schema.html) : undefined))
const tag = computed(() => customWrapperTag(props.schema))
const nodeId = computed(() => {
  const id = props.schema.id
  return id == null || id === '' ? undefined : String(id)
})
const rootClass = computed(() => resolveClassName(props.schema.className, publicData.value))
const rootStyle = computed(() => ({
  ...resolveCssVars(
    props.schema.cssVars && typeof props.schema.cssVars === 'object'
      ? (props.schema.cssVars as Record<string, string>)
      : undefined,
  ),
  ...resolveInlineStyle(props.schema.style, publicData.value),
}))
const fieldName = computed(() => {
  const name = props.schema.name
  return typeof name === 'string' && name ? name : ''
})
const fieldValue = computed(() => (fieldName.value ? fieldApi.getValue(fieldName.value) : props.schema.value))

const CHANGE_REASONS: readonly ChangeReason[] = ['init', 'input', 'api', 'formula', 'hide', 'action']

function changeReasonOf(raw: unknown): ChangeReason {
  const value = raw && typeof raw === 'object' ? (raw as { type?: unknown }).type : raw
  return typeof value === 'string' && CHANGE_REASONS.includes(value as ChangeReason)
    ? (value as ChangeReason)
    : 'action'
}

/** Amis `Form.handleChange(value, name, submit, ...)`：name 省略时落到本组件 schema.name。 */
const applyChange: CustomOnChange = (value, name, submit, changeReason) => {
  const target = typeof name === 'string' && name ? name : fieldName.value
  if (!target) return
  // 回调里的 setValue 是离散写入，立即进 store（Amis store.changeValue 同步生效）。
  fieldApi.setValue(target, value, changeReasonOf(changeReason))
  if (submit === true) void form?.submit()
}

function onCustomAction(event: unknown, action: unknown, actionData?: unknown) {
  if (!action || typeof action !== 'object' || Array.isArray(action)) return Promise.resolve(false)
  const given =
    actionData && typeof actionData === 'object' && !Array.isArray(actionData)
      ? (actionData as PlainObject)
      : {}
  const data: PlainObject = { ...publicData.value, ...given }
  const nativeEvent =
    event && typeof event === 'object' && typeof (event as { type?: unknown }).type === 'string'
      ? (event as { type: string; target?: unknown })
      : undefined
  const vEvent = createVamisEvent('click', data, nativeEvent)
  try {
    return runAction(action as ActionSchema, {
      env,
      data,
      scoped,
      overlay,
      form: formApi,
      scope: scope.value,
      event: vEvent,
    }).catch((error) => {
      reportHookError('onAction', error)
      return false
    })
  } catch (error) {
    reportHookError('onAction', error)
    return Promise.resolve(false)
  }
}

function hookPropsFor(data: PlainObject): CustomHookProps {
  return {
    ...props.schema,
    schema: props.schema,
    data,
    env,
    name: fieldName.value || undefined,
    id: props.schema.id,
    value: fieldValue.value,
    disabled: props.disabled === true,
    onChange: applyChange,
    onAction: onCustomAction,
  }
}

const reportedSkips = new Set<string>()

function reportHookError(kind: string, error: unknown) {
  reportDiagnostic(env, {
    type: 'renderer',
    message: `custom ${kind} 执行失败`,
    detail: { component: 'custom', hook: kind, id: props.schema.id, name: props.schema.name },
    error,
  })
}

/** 每次生命周期都读取当前 schema：Amis 在 props 变化后重编译钩子，onUnmount 用最新函数。 */
function hookFor(kind: CustomHookKind) {
  const raw = props.schema[kind]
  const resolved = resolveCustomHook(kind, raw, env.trusted === true)
  if (resolved.fn) return resolved.fn
  if (resolved.skipped) {
    const key = `${kind}:${String(raw)}`
    if (!reportedSkips.has(key)) {
      reportedSkips.add(key)
      reportDiagnostic(env, {
        type: 'renderer',
        message:
          resolved.skipped === 'untrusted'
            ? `custom ${kind} 字符串函数体需要 env.trusted，已跳过`
            : `custom ${kind} 函数体无法编译`,
        detail: { component: 'custom', hook: kind, id: props.schema.id, name: props.schema.name },
      })
    }
  }
  return null
}

function callHook(kind: CustomHookKind, invoke: (hook: (...args: any[]) => unknown) => unknown) {
  const hook = hookFor(kind)
  if (!hook) return
  try {
    const result = invoke(hook)
    if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
      void Promise.resolve(result).catch((error) => reportHookError(kind, error))
    }
  } catch (error) {
    reportHookError(kind, error)
  }
}

let mounted = false
let lastData: PlainObject = cloneCustomData(publicData.value)

onMounted(() => {
  const dom = rootEl.value
  if (!dom) return
  mounted = true
  lastData = cloneCustomData(publicData.value)
  callHook('onMount', (hook) => {
    ;(hook as CustomOnMount)(dom, fieldValue.value, applyChange, hookPropsFor(publicData.value))
  })
})

/**
 * Amis `componentDidUpdate`：`onUpdate` 身份变化或 data 深比较变化时调用。
 * Vamis 的 data 带 `__scoped` / `__env`，公共数据过滤后再比较与传参。
 */
watch(
  () => [publicData.value, props.schema.onUpdate] as const,
  (current, previous) => {
    if (!mounted || !rootEl.value) return
    const data = current[0]
    const dataChanged = !formValuesEqual(data, lastData)
    const hookChanged = !!previous && current[1] !== previous[1]
    if (!dataChanged && !hookChanged) return
    const prevData = lastData
    if (dataChanged) lastData = cloneCustomData(data)
    callHook('onUpdate', (hook) => {
      ;(hook as CustomOnUpdate)(rootEl.value!, data, prevData, hookPropsFor(data))
    })
  },
  { deep: true, flush: 'post' },
)

onBeforeUnmount(() => {
  mounted = false
  callHook('onUnmount', (hook) => {
    ;(hook as CustomOnUnmount)(hookPropsFor(publicData.value))
  })
  rootEl.value = null
})

async function onHostEvent(native: Event, name: 'click' | 'mouseenter' | 'mouseleave') {
  if (!props.schema.onEvent?.[name]) return
  const event = await rendererApi?.dispatch(name, undefined, native)
  if (event?.prevented) native.preventDefault()
  if (event?.stopped) native.stopPropagation()
}
</script>

<template>
  <component
    :is="tag"
    ref="rootEl"
    :id="nodeId"
    :class="rootClass"
    :style="rootStyle"
    :innerHTML="htmlValue"
    @click="onHostEvent($event, 'click')"
    @mouseenter="onHostEvent($event, 'mouseenter')"
    @mouseleave="onHostEvent($event, 'mouseleave')"
  >
    <template v-if="!hasHtml">
      <SchemaRenderer v-for="(node, i) in bodyNodes" :key="i" :schema="node" />
    </template>
  </component>
</template>
