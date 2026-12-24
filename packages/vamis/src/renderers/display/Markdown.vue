<script setup lang="ts">
import { computed, nextTick, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import {
  isApiOutdated,
  requestApi,
  resolveClassName,
  resolveInlineStyle,
  resolveValue,
  useEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { renderMarkdown } from './markdown'
import { readRaw, readText } from './prop'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const env = useEnv()
const remote = ref('')
const bodyRef = ref<HTMLElement | null>(null)
let loadToken = 0

function pickContent(raw: unknown): string {
  if (typeof raw === 'string') return raw
  if (raw && typeof raw === 'object') {
    const rec = raw as Record<string, unknown>
    if (typeof rec.markdown === 'string') return rec.markdown
    if (typeof rec.md === 'string') return rec.md
    if (typeof rec.content === 'string') return rec.content
  }
  return raw == null ? '' : String(raw)
}

const local = computed(() => {
  if (props.schema.value != null) {
    const raw = props.schema.value
    if (typeof raw === 'string' && raw.includes('${')) return resolveValue(raw, props.data) ?? ''
    return raw
  }
  if (props.schema.name != null && props.schema.name !== '') {
    const name = String(props.schema.name)
    if (/\$\{/.test(name)) return resolveValue(name, props.data)
    return props.data[name]
  }
  return readRaw(props.schema, props.data)
})

const content = computed<string>(() => {
  if (props.schema.src) return remote.value
  const val = local.value
  if (val == null) return ''
  return typeof val === 'string' ? val : pickContent(val)
})

const html = computed(() => renderMarkdown(content.value || '', (props.schema.options as Record<string, unknown>) || undefined))
const className = computed(() => resolveClassName(props.schema.className, props.data))
const rootStyle = computed(() => resolveInlineStyle(props.schema.style, props.data))

async function load() {
  const src = props.schema.src
  if (!src) {
    remote.value = ''
    return
  }
  const token = ++loadToken
  try {
    const result = await requestApi(src as any, { env, data: props.data, reason: 'init' })
    if (token !== loadToken) return
    const body = result?.data
    remote.value = typeof body === 'string' ? body : pickContent(body)
  } catch (error) {
    if (token !== loadToken) return
    remote.value = error instanceof Error ? error.message : 'markdown 加载失败'
  }
}

function renderMath() {
  const el = bodyRef.value
  const fn = (globalThis as any).renderMathInElement
  if (!el || typeof fn !== 'function') return
  try {
    fn(el, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
      ],
    })
  } catch {
    /* katex 扩展由宿主提供，失败不阻断正文 */
  }
}

onMounted(() => {
  void load()
  void nextTick(renderMath)
})
watch(html, () => {
  void nextTick(renderMath)
})
onMounted(() => {
  if (typeof window !== 'undefined' && window.location.protocol === 'https:' && typeof props.schema.src === 'string' && props.schema.src.startsWith('http://')) {
    env.notify('error', env.translate('Iframe.invalidProtocol'))
  }
})
watch(
  () => [props.schema.src, props.data] as const,
  (curr, prev) => {
    if (!curr[0]) {
      remote.value = ''
      return
    }
    if (!prev || isApiOutdated(prev[0] as any, curr[0] as any, prev[1], curr[1])) void load()
  },
)
onBeforeUnmount(() => {
  loadToken += 1
})
</script>

<template>
  <div data-slot="markdown" class="vamis-markdown" :class="className" :style="rootStyle">
    <div ref="bodyRef" data-testid="markdown-body" class="markdown-body vamis-markdown__body" v-html="html"></div>
  </div>
</template>
