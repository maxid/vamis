<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  createVamisEvent,
  eventEvalData,
  filterTpl,
  isApiOutdated,
  resolveClassName,
  resolveInlineStyle,
  resolveValue,
  runAction,
  runOnEvent,
  useEnv,
  useOverlay,
  useScoped,
  type PlainObject,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { readSrc } from './prop'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()
const iframeRef = ref<HTMLIFrameElement | null>(null)
const widthState = ref<string | number>(props.schema.width || '100%')
const heightState = ref<string | number>(props.schema.height || '100%')

const src = computed(() => {
  const raw = props.schema.src
  if (raw == null) return undefined
  if (typeof raw === 'string') {
    if (raw.includes('${')) return filterTpl(raw, props.data)
    return raw
  }
  if (typeof raw === 'object' && typeof (raw as { url?: string }).url === 'string') {
    return filterTpl((raw as { url: string }).url, props.data)
  }
  return undefined
})

function validateURL(url: unknown): boolean {
  if (url && typeof url === 'string' && /^data:([a-zA-Z0-9]+\/[a-zA-Z0-9]+);base64,.*/.test(url)) return true
  if (url && typeof url === 'string' && !/^(\.\/|\.\.\/|\/|(blob:)?https?\:\/\/|\/\/)/.test(url)) return false
  return true
}
const valid = computed(() => validateURL(src.value))

function cssUnit(value: string | number | undefined): string | undefined {
  if (value === undefined || value === null || value === '') return undefined
  if (typeof value === 'number') return `${value}px`
  return /^\d+(\.\d+)?$/.test(String(value)) ? `${value}px` : String(value)
}
const iframeStyle = computed<Record<string, string | number | undefined>>(() => {
  const style: Record<string, string | number | undefined> = {}
  if (widthState.value !== undefined) style.width = cssUnit(widthState.value)
  if (heightState.value !== undefined) style.height = cssUnit(heightState.value)
  return { ...style, ...(resolveInlineStyle(props.schema.style, props.data) as Record<string, string | number | undefined>) }
})

function postMessage(type: string, data: unknown) {
  try {
    const target = iframeRef.value?.contentWindow
    if (!target) return
    target.postMessage({ type: `amis:${type}`, data: JSON.parse(JSON.stringify(data ?? {})) }, '*')
  } catch {
    /* 不可序列化的宿主数据跳过 */
  }
}

function onLoad() {
  if (!src.value) return
  postMessage('init', props.data)
}

async function onMessage(e: MessageEvent) {
  const payload = e?.data
  if (!payload || typeof payload !== 'object' || typeof payload.type !== 'string') return
  const [prefix, type] = payload.type.split(':')
  if (prefix !== 'amis' || !type) return
  if (type === 'resize' && payload.data) {
    widthState.value = payload.data.width || '100%'
    heightState.value = payload.data.height || '100%'
    return
  }
  const incoming = payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data) ? payload.data : {}
  const merged: PlainObject = { ...props.data, ...incoming }
  const event = createVamisEvent(type, merged, e)
  await runOnEvent(props.schema, type, {
    env,
    data: eventEvalData(merged, event),
    scoped,
    overlay,
    event,
  })
  if (event.prevented) return
  const legacy = (props.schema.events as Record<string, unknown> | undefined)?.[type]
  if (legacy) {
    await runAction(legacy as never, {
      env,
      data: merged,
      scoped,
      overlay,
      event,
    })
  }
}

function reload(subpath?: unknown, query?: PlainObject) {
  if (query) {
    receive(query)
    return
  }
  if (src.value && iframeRef.value) {
    iframeRef.value.src = src.value
  }
}

function receive(values: PlainObject) {
  const nextData: PlainObject = { ...props.data, ...(values || {}) }
  postMessage('receive', nextData)
  if (isApiOutdated(props.schema.src, props.schema.src, props.data, nextData) && iframeRef.value) {
    iframeRef.value.src = filterTpl(String(props.schema.src || ''), nextData)
  }
}

const api = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id ? String(props.schema.id) : undefined,
  reload,
  receive,
}
scoped?.register(api as never)
onMounted(() => {
  if (typeof window !== 'undefined') window.addEventListener('message', onMessage)
  if (typeof window !== 'undefined' && window.location.protocol === 'https:' && src.value && src.value.startsWith('http://')) {
    env.notify('error', env.translate('Iframe.invalidProtocol'))
  }
})
onBeforeUnmount(() => {
  if (typeof window !== 'undefined') window.removeEventListener('message', onMessage)
  scoped?.unregister(api as never)
})

watch(
  () => props.data,
  (next, prev) => {
    if (next !== prev) postMessage('update', next)
  },
)
watch(
  () => [props.schema.width, props.schema.height] as const,
  (curr) => {
    widthState.value = curr[0] || '100%'
    heightState.value = curr[1] || '100%'
  },
)

const rootClass = computed(() => ['vamis-iframe', resolveClassName(props.schema.className, props.data)])
</script>

<template>
  <p v-if="!valid">{{ env.translate('Iframe.invalid') }}</p>
  <iframe
    v-else
    ref="iframeRef"
    :class="rootClass"
    :style="iframeStyle"
    :name="schema.name"
    :src="src"
    :allow="schema.allow"
    :referrerpolicy="schema.referrerpolicy"
    :sandbox="schema.sandbox"
    :frameBorder="schema.frameBorder !== undefined ? schema.frameBorder : 0"
    @load="onLoad"
  />
</template>
