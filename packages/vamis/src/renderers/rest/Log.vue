<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  normalizeApi,
  isApiOutdated,
  resolveClassName,
  resolveValue,
  useEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisIcon } from '@maxid-open/vamis-ui'
import { readText } from '../display/prop'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { LOG_RUNTIME_LOCALES } from './Log.locale'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
registerComponentRuntimeLocales(LOG_RUNTIME_LOCALES)
const env = useEnv()
const logRef = ref<HTMLElement | null>(null)
const filterInput = ref('')

const logs = ref<string[]>([])
const lastLine = ref('')
const originLogs = ref<string[]>([])
const originLastLine = ref('')
const filterWord = ref('')
const showLineNumber = ref(false)
const refresh = ref(true)
const scrollTop = ref(0)
const autoScrollEnabled = ref(props.schema.autoScroll !== false)
let activeAbort: AbortController | null = null
let streamToken = 0

const height = computed(() => {
  const raw = props.schema.height
  if (raw === undefined || raw === null || raw === '') return 500
  return raw as number | string
})
const rowHeight = computed(() => {
  const n = Number(props.schema.rowHeight)
  return Number.isFinite(n) && n > 0 ? n : 0
})
const operations = computed<string[]>(() => {
  const raw = props.schema.operation
  return Array.isArray(raw) ? raw.map(String) : []
})
const placeholder = computed(() =>
  !props.schema.source ? env.translate('Log.mustHaveSource') : env.translate(String(props.schema.placeholder ?? 'loading')),
)
const rootClass = computed(() => ['vamis-log', resolveClassName(props.schema.className, props.data)])

const displayed = computed(() =>
  lastLine.value ? logs.value.concat([lastLine.value]) : logs.value,
)

function currentResolvedSource(): unknown {
  const source = props.schema.source
  if (typeof source === 'string') {
    if (/\$\{/.test(source)) return resolveValue(source, props.data)
    return source
  }
  return source
}
function looksLikeApi(value: unknown): boolean {
  if (!value) return false
  if (typeof value === 'object') return !!(value as { url?: unknown }).url
  if (typeof value !== 'string') return false
  return /^(\/|https?:\/\/|\.\/|\.\.\/|(get|post|put|patch|delete):)/i.test(value.trim())
}
function sourceIsApi(): boolean {
  const resolved = currentResolvedSource()
  return looksLikeApi(resolved)
}
function effectiveApiSource(): any {
  const source = props.schema.source
  if (typeof source === 'string' && /\$\{/.test(source)) return resolveValue(source, props.data)
  return source
}

function filterLogs(inputLogs: string[], inputLast: string, word: string) {
  filterWord.value = word
  let nextLogs = inputLogs
  let nextLast = inputLast
  if (word) {
    nextLogs = inputLogs.filter((line) => line.includes(word))
    if (!inputLast.includes(word)) nextLast = ''
  }
  originLogs.value = inputLogs
  originLastLine.value = inputLast
  logs.value = nextLogs
  lastLine.value = nextLast
}

function clearLogs() {
  logs.value = []
  lastLine.value = ''
  originLogs.value = []
  originLastLine.value = ''
}

function scrollToBottom() {
  if (props.schema.autoScroll === false || !autoScrollEnabled.value) return
  const el = logRef.value
  if (el) el.scrollTop = el.scrollHeight
}

function addLines(input: string[]) {
  const lines = input.concat()
  let last = lastLine.value || ''
  let current = logs.value.concat()
  const maxLength = Number(props.schema.maxLength) || 0
  if (lines.length === 1) {
    last += lines[0]
    lastLine.value = last
    void nextTick(scrollToBottom)
    return
  }
  lines[0] = last + (lines[0] || '')
  last = lines.pop() || ''
  if (maxLength && current.length + lines.length > maxLength) {
    current.splice(0, current.length + lines.length - maxLength)
  }
  current = current.concat(lines)
  filterLogs(current, last, filterWord.value)
  void nextTick(scrollToBottom)
}

async function loadLogs() {
  const source = props.schema.source
  if (!source) return
  if (!sourceIsApi()) return
  const api = normalizeApi(effectiveApiSource(), props.data)
  if (!api.url) return
  const token = ++streamToken
  try {
    activeAbort?.abort()
    activeAbort = typeof AbortController !== 'undefined' ? new AbortController() : null
    const method = String(api.method || 'get').toUpperCase()
    const credentials = String(props.schema.credentials || 'include') as RequestCredentials
    const res = await fetch(api.url, {
      method,
      headers: (api.headers as Record<string, string>) || undefined,
      body: api.data ? JSON.stringify(api.data) : undefined,
      credentials,
      signal: activeAbort?.signal,
    })
    if (token !== streamToken) return
    if (res.status !== 200) {
      if (!api.silent) env.notify('error', (api.messages as any)?.failed ?? env.translate('fetchFailed'))
      return
    }
    const encoding = String(props.schema.encoding || 'utf-8')
    const body = res.body
    if (body && typeof body.getReader === 'function') {
      const reader = body.getReader()
      const decoder = new TextDecoder(encoding)
      for (;;) {
        if (token !== streamToken) return
        if (!refresh.value) {
          try {
            await reader.cancel('click cancel button')
          } catch {
            /* ignore */
          }
          env.notify('success', translateComponentRuntime(env, 'Log.runtime.stopped'))
          return
        }
        const { done, value } = await reader.read()
        if (token !== streamToken) return
        if (value) {
          const text = decoder.decode(value, { stream: true })
          addLines(text.split('\n'))
        }
        if (done) return
      }
    } else {
      let text = ''
      if (typeof (res as any).text === 'function') {
        text = decodeBytes(await res.arrayBuffer?.() ?? new TextEncoder().encode(await res.text()).buffer, encoding)
      }
      if (!text) text = await res.text()
      addLines(text.split('\n'))
    }
  } catch (error) {
    if ((error as any)?.name === 'AbortError') return
    if (!sourceIsApi()) return
    if (!(api.messages as any)?.failed) {
      // 网络错误保持静默，避免文档页无服务时打断；仅当显式 message 时提示
    } else {
      env.notify('error', (api.messages as any).failed)
    }
  }
}

function decodeBytes(buffer: ArrayBuffer, encoding: string): string {
  try {
    return new TextDecoder(encoding).decode(buffer)
  } catch {
    return new TextDecoder().decode(buffer)
  }
}

function applyStaticSource() {
  const resolved = currentResolvedSource()
  if (sourceIsApi()) return
  if (typeof resolved === 'string') {
    if (resolved) {
      clearLogs()
      addLines([resolved])
    }
  } else if (Array.isArray(resolved) && resolved.every((item) => typeof item === 'string')) {
    if (resolved.length) {
      clearLogs()
      addLines(resolved as string[])
    }
  }
}

function onRefreshClick() {
  const origin = refresh.value
  refresh.value = !origin
  if (!origin) {
    clearLogs()
    void loadLogs()
  }
}

function onScroll() {
  const el = logRef.value
  if (!el) return
  scrollTop.value = el.scrollTop
  if (props.schema.autoScroll !== false) {
    autoScrollEnabled.value = el.scrollHeight - (el.scrollTop + el.offsetHeight) < 50
  }
}

function onFilterInput() {
  filterLogs(originLogs.value, originLastLine.value, filterInput.value)
}

const FG: Record<string, string> = {
  '30': 'black', '31': 'red', '32': 'green', '33': 'yellow', '34': 'blue', '35': 'magenta', '36': 'cyan', '37': 'white', '90': 'grey',
}
const BG: Record<string, string> = {
  '40': 'black', '41': 'red', '42': 'green', '43': 'yellow', '44': 'blue', '45': 'magenta', '46': 'cyan', '47': 'white',
}
function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
function ansiHtml(line: string): string {
  if (props.schema.disableColor === true) return escapeHtml(line)
  const match = line.match(/\u001b\[([^m]+)m/)
  if (!match) return escapeHtml(line)
  const code = match[1]
  let rest = line.replace(/\u001b[^m]*?m/g, '')
  if (code in FG) return `<span style='color:${FG[code]}'>${escapeHtml(rest)}</span>`
  if (code in BG) return `<span style='background-color:${BG[code]}'>${escapeHtml(rest)}</span>`
  return escapeHtml(rest)
}
function lineHtml(line: string): string {
  const word = filterWord.value
  if (!word) return ansiHtml(line)
  const items = line.split(word)
  return items
    .map((item, index) => {
      if (index < items.length - 1) {
        return `<span>${ansiHtml(item)}<span class="vamis-log__line-highlight">${escapeHtml(word)}</span></span>`
      }
      return escapeHtml(item)
    })
    .join('')
}

const virtualWindow = computed(() => {
  if (!rowHeight.value) return null
  const h = Number(typeof height.value === 'number' ? height.value : parseFloat(String(height.value))) || 500
  const total = displayed.value.length
  const start = Math.max(0, Math.floor(scrollTop.value / rowHeight.value) - 5)
  const count = Math.ceil(h / rowHeight.value) + 10
  return { start, end: Math.min(total, start + count), total, height: total * rowHeight.value }
})

onMounted(() => {
  if (props.schema.source) {
    if (sourceIsApi()) void loadLogs()
    else applyStaticSource()
  }
  void nextTick(scrollToBottom)
})

watch(
  () => [props.schema.source, props.data] as const,
  (curr, prev) => {
    if (!curr[0]) return
    if (sourceIsApi()) {
      if (!prev || isApiOutdated(prev[0] as any, curr[0] as any, prev[1], curr[1])) {
        void loadLogs()
      }
    } else {
      applyStaticSource()
    }
  },
)

onBeforeUnmount(() => {
  streamToken += 1
  activeAbort?.abort()
})

const bodyStyle = computed<Record<string, string | number>>(() => {
  const h = typeof height.value === 'number' ? `${height.value}px` : String(height.value)
  return { height: rowHeight.value ? 'auto' : h }
})
const rootStyle = computed(() => props.schema.style as Record<string, string> | undefined)
</script>

<template>
  <div :class="rootClass" :style="rootStyle">
    <div class="vamis-log__operation">
      <template v-if="operations.length">
        <a
          v-if="operations.includes('stop')"
          :title="env.translate('stop')"
          :class="{ 'is-disabled': !refresh }"
          @click.prevent="onRefreshClick"
        ><VamisIcon name="pause" /></a>
        <a
          v-if="operations.includes('restart')"
          :title="env.translate('reload')"
          :class="{ 'is-disabled': refresh }"
          @click.prevent="onRefreshClick"
        ><VamisIcon name="refresh" /></a>
        <a
          v-if="operations.includes('showLineNumber')"
          :title="env.translate(showLineNumber ? 'Log.notShowLineNumber' : 'Log.showLineNumber')"
          @click.prevent="showLineNumber = !showLineNumber"
        ><VamisIcon :name="showLineNumber ? 'invisible' : 'view'" /></a>
        <a
          v-if="operations.includes('clear')"
          :title="env.translate('clear')"
          @click.prevent="clearLogs"
        ><VamisIcon name="remove" /></a>
        <input
          v-if="operations.includes('filter')"
          v-model="filterInput"
          class="vamis-log__filter"
          :placeholder="translateComponentRuntime(env, 'Log.runtime.filterPlaceholder')"
          @input="onFilterInput"
        />
      </template>
    </div>
    <div
      ref="logRef"
      class="vamis-log__body"
      :style="bodyStyle"
      @scroll="onScroll"
    >
      <template v-if="rowHeight">
        <div class="vamis-log__virtual" :style="{ height: `${virtualWindow?.height || 0}px` }">
          <div
            v-for="(line, offset) in displayed.slice(virtualWindow?.start || 0, virtualWindow?.end || 0)"
            :key="(virtualWindow?.start || 0) + offset"
            class="vamis-log__line"
            :style="{ position: 'absolute', top: `${((virtualWindow?.start || 0) + offset) * rowHeight}px`, left: 0, right: 0, height: `${rowHeight}px`, whiteSpace: 'nowrap', padding: '0 var(--gap-sm)' }"
          >
            <span v-if="showLineNumber" class="vamis-log__line-number">{{ (virtualWindow?.start || 0) + offset + 1 }} </span>
            <span v-html="lineHtml(line)" />
          </div>
        </div>
      </template>
      <template v-else-if="displayed.length">
        <div v-for="(line, index) in displayed" :key="index" class="vamis-log__line">
          <span v-if="showLineNumber" class="vamis-log__line-number">{{ index + 1 }} </span>
          <span v-html="lineHtml(line)" />
        </div>
      </template>
      <template v-else>{{ placeholder }}</template>
    </div>
  </div>
</template>
