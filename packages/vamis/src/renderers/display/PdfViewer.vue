<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { VamisIcon, VamisSpinnerMark } from '@maxid-open/vamis-ui'
import {
  filterTpl,
  getByPath,
  resolveValue,
  useEnv,
  type ApiObject,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { registerComponentRuntimeLocales } from '../../component-runtime-locale'
import { PDF_VIEWER_RUNTIME_LOCALES } from './PdfViewer.locale'
import { loadPdfJs } from './pdf-preview'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
registerComponentRuntimeLocales(PDF_VIEWER_RUNTIME_LOCALES)
const env = useEnv()

const wrapperEl = ref<HTMLElement | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)

const inited = ref(false)
const loading = ref(false)
const docLoading = ref(false)
const error = ref(false)
const loaded = ref(false)
const total = ref(1)
const page = ref(1)
const scale = ref(1)
const fileData = ref<ArrayBuffer | null>(null)
const measuredWidth = ref(0)
const containerWidth = ref(0)

let loadSeq = 0
let fetchController: AbortController | null = null
let pdfLoadingTask: any = null
let pdfDoc: any = null
let renderTask: any = null
let resizeObserver: ResizeObserver | null = null

function rawSrcBinding(): unknown {
  return props.schema.src ?? props.schema.url
}

const hasSrcField = computed(() => {
  const raw = rawSrcBinding()
  return raw != null && raw !== ''
})
const nameField = computed(() => (props.schema.name != null ? String(props.schema.name) : ''))
const hasNameField = computed(() => nameField.value !== '')
const hasSourceProp = computed(() => hasSrcField.value || hasNameField.value)

function resolveUrl(raw: unknown): string {
  if (raw == null) return ''
  let value: unknown = raw
  if (typeof raw === 'string') {
    if (!raw) return ''
    value = /\$\{/.test(raw) ? resolveValue(raw, props.data) : filterTpl(raw, props.data)
  }
  if (typeof value === 'string') return value
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const rec = value as Record<string, unknown>
    if (typeof rec.value === 'string') return rec.value
    if (typeof rec.url === 'string') return rec.url
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

const resolvedSrc = computed(() => resolveUrl(rawSrcBinding()))
const namedValue = computed(() => {
  if (!hasNameField.value) return undefined
  const rawName = nameField.value
  const name = /\$\{/.test(rawName) ? String(resolveValue(rawName, props.data) ?? '') : rawName
  return name ? getByPath(props.data, name) : undefined
})
const backgroundStyle = computed(() => ({
  backgroundColor: props.schema.background != null && props.schema.background !== ''
    ? String(props.schema.background)
    : '#fff',
}))
const loadingFailedText = computed(() => String(env.translate('loadingFailed')))
const errorUrl = computed(() => resolvedSrc.value || nameField.value)

function abortActive() {
  if (fetchController) {
    try {
      fetchController.abort()
    } catch {
      /* ignore */
    }
    fetchController = null
  }
  if (renderTask) {
    try {
      renderTask.cancel()
    } catch {
      /* ignore */
    }
    renderTask = null
  }
  if (pdfLoadingTask) {
    try {
      pdfLoadingTask.destroy()
    } catch {
      /* ignore */
    }
    pdfLoadingTask = null
  }
  if (pdfDoc) {
    try {
      pdfDoc.destroy()
    } catch {
      /* ignore */
    }
    pdfDoc = null
  }
}

async function toArrayBuffer(raw: unknown): Promise<ArrayBuffer> {
  if (raw instanceof ArrayBuffer) return raw
  if (ArrayBuffer.isView(raw)) {
    return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer
  }
  if (raw && typeof raw === 'object') {
    const rec = raw as { arrayBuffer?: () => Promise<ArrayBuffer>; size?: number }
    if (typeof rec.arrayBuffer === 'function') return await rec.arrayBuffer()
    if (typeof FileReader !== 'undefined' && typeof Blob !== 'undefined' && raw instanceof Blob) {
      return await new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as ArrayBuffer)
        reader.onerror = () => reject(reader.error || new Error('read failed'))
        reader.readAsArrayBuffer(raw)
      })
    }
  }
  throw new Error('unsupported pdf data')
}

function workerOverride(): string | undefined {
  const value = (env as unknown as { pdfjsWorkerSrc?: unknown }).pdfjsWorkerSrc
  return typeof value === 'string' && value ? value : undefined
}

async function renderCurrentPage(seq: number) {
  if (!pdfDoc || !canvasEl.value) return
  const pageNumber = page.value
  if (renderTask) {
    try {
      renderTask.cancel()
    } catch {
      /* ignore */
    }
    renderTask = null
  }
  try {
    const pdfPage = await pdfDoc.getPage(pageNumber)
    if (seq !== loadSeq || pageNumber !== page.value) return
    const base = pdfPage.getViewport({ scale: 1 })
    const schemaWidth = Number(props.schema.width)
    const schemaHeight = Number(props.schema.height)
    const targetWidthInput = Number.isFinite(schemaWidth) && schemaWidth > 0
      ? schemaWidth
      : measuredWidth.value > 0
        ? measuredWidth.value
        : 0
    let targetWidth = Math.max(targetWidthInput, 300)
    if (containerWidth.value > 0) targetWidth = Math.min(targetWidth, containerWidth.value)
    let baseScale = targetWidth / base.width
    if (!(schemaWidth > 0) && measuredWidth.value <= 0 && Number.isFinite(schemaHeight) && schemaHeight > 0) {
      baseScale = schemaHeight / base.height
    }
    const viewport = pdfPage.getViewport({ scale: baseScale * scale.value })
    const canvas = canvasEl.value
    if (!canvas) return
    const dpr = typeof window !== 'undefined' && window.devicePixelRatio
      ? Math.min(window.devicePixelRatio, 2)
      : 1
    const cssWidth = Math.floor(viewport.width)
    const cssHeight = Math.floor(viewport.height)
    canvas.width = Math.max(1, Math.floor(viewport.width * dpr))
    canvas.height = Math.max(1, Math.floor(viewport.height * dpr))
    canvas.style.width = `${cssWidth}px`
    canvas.style.height = `${cssHeight}px`
    if (Number.isFinite(schemaHeight) && schemaHeight > 0) {
      canvas.style.maxHeight = `${schemaHeight}px`
    } else {
      canvas.style.maxHeight = ''
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const task = pdfPage.render({
      canvasContext: ctx,
      viewport,
      transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
    })
    renderTask = task
    await task.promise
  } catch (err) {
    if ((err as { name?: string })?.name === 'RenderingCancelledException') return
    if (seq !== loadSeq) return
    error.value = true
    loaded.value = false
  }
}

async function openDocument(buffer: ArrayBuffer, seq: number) {
  docLoading.value = true
  loaded.value = false
  total.value = 1
  page.value = 1
  scale.value = 1
  try {
    const pdfjs = await loadPdfJs(workerOverride())
    if (seq !== loadSeq) return
    const task = pdfjs.getDocument({ data: new Uint8Array(buffer.slice(0)) })
    pdfLoadingTask = task
    const doc = await task.promise
    if (seq !== loadSeq) {
      try {
        doc.destroy()
      } catch {
        /* ignore */
      }
      return
    }
    pdfLoadingTask = null
    pdfDoc = doc
    total.value = typeof doc.numPages === 'number' && doc.numPages > 0 ? doc.numPages : 1
    page.value = 1
    docLoading.value = false
    loaded.value = true
    await nextTick()
    await renderCurrentPage(seq)
  } catch {
    if (seq !== loadSeq) return
    docLoading.value = false
    loaded.value = false
    loading.value = false
    error.value = true
  }
}

async function loadSrc(url: string) {
  abortActive()
  const seq = ++loadSeq
  inited.value = true
  loading.value = true
  docLoading.value = false
  error.value = false
  loaded.value = false
  fileData.value = null
  const api: ApiObject = { url, method: 'get', responseType: 'arraybuffer' }
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
  fetchController = ctrl
  try {
    const fetcher = env.fetcher
    const result = ctrl && fetcher.length >= 3
      ? await (fetcher as unknown as (a: ApiObject, d: Record<string, unknown>, o: { signal: AbortSignal }) => Promise<unknown>)(
          api,
          props.data,
          { signal: ctrl.signal },
        )
      : await fetcher(api, props.data)
    if (seq !== loadSeq) return
    if (result && typeof result === 'object' && (result as { ok?: unknown }).ok === false) {
      throw new Error('fetch failed')
    }
    const raw = result && typeof result === 'object' && 'data' in result
      ? (result as { data: unknown }).data
      : result
    const buffer = await toArrayBuffer(raw)
    if (seq !== loadSeq) return
    if (!buffer.byteLength) throw new Error('empty pdf')
    fileData.value = buffer
    loading.value = false
    await openDocument(buffer, seq)
  } catch (err) {
    if (seq !== loadSeq) return
    if ((err as { name?: string })?.name === 'AbortError') return
    loading.value = false
    docLoading.value = false
    loaded.value = false
    error.value = true
  }
}

async function loadNamed(raw: unknown) {
  abortActive()
  const seq = ++loadSeq
  error.value = false
  loaded.value = false
  docLoading.value = false
  fileData.value = null
  if (raw == null || raw === '') {
    inited.value = false
    loading.value = false
    return
  }
  inited.value = true
  loading.value = true
  try {
    const buffer = await toArrayBuffer(raw)
    if (seq !== loadSeq) return
    if (!buffer.byteLength) throw new Error('empty pdf')
    fileData.value = buffer
    loading.value = false
    await openDocument(buffer, seq)
  } catch {
    if (seq !== loadSeq) return
    loading.value = false
    docLoading.value = false
    loaded.value = false
    error.value = true
  }
}

async function loadFromState() {
  const url = resolvedSrc.value
  if (url) {
    await loadSrc(url)
    return
  }
  if (hasNameField.value) {
    const raw = namedValue.value
    if (typeof raw === 'string' && raw) {
      await loadSrc(raw)
      return
    }
    await loadNamed(raw)
    return
  }
  abortActive()
  loadSeq += 1
  inited.value = false
  loading.value = false
  docLoading.value = false
  loaded.value = false
  error.value = false
  fileData.value = null
  pdfDoc = null
}

function changePage(delta: number) {
  const next = page.value + delta
  if (next <= 0 || next > total.value) return
  page.value = next
}

function onPageBlur(event: Event) {
  const input = event.target as HTMLInputElement
  const value = Number(input.value)
  if (!Number.isFinite(value) || !Number.isInteger(value) || value <= 0 || value > total.value) {
    input.value = String(page.value)
    return
  }
  if (value !== page.value) page.value = value
}

function onPageKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    ;(event.target as HTMLInputElement).blur()
  }
}

function changeScale(factor: number) {
  scale.value = scale.value * factor
}

watch(
  () => [resolvedSrc.value, props.schema.src, props.schema.url, props.schema.name] as const,
  () => {
    void loadFromState()
  },
)
watch(
  () => namedValue.value,
  () => {
    if (resolvedSrc.value) return
    void loadFromState()
  },
)
watch([page, scale], () => {
  if (loaded.value) void renderCurrentPage(loadSeq)
})
watch(
  () => [props.schema.width, props.schema.height] as const,
  () => {
    if (loaded.value) void renderCurrentPage(loadSeq)
  },
)

function measureWidth() {
  const el = wrapperEl.value
  if (!el) return
  const width = el.clientWidth || 0
  containerWidth.value = width
  const fallback = width - 100
  measuredWidth.value = Number.isFinite(fallback) ? fallback : 0
}

onMounted(() => {
  measureWidth()
  const el = wrapperEl.value
  if (el && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      const prev = containerWidth.value
      measureWidth()
      if (containerWidth.value !== prev && loaded.value) void renderCurrentPage(loadSeq)
    })
    resizeObserver.observe(el)
  }
  void loadFromState()
})

onBeforeUnmount(() => {
  loadSeq += 1
  resizeObserver?.disconnect()
  resizeObserver = null
  abortActive()
})
</script>

<template>
  <div
    ref="wrapperEl"
    class="vamis-pdf-viewer-wrapper"
    data-slot="pdf-viewer"
  >
    <svg
      v-if="!hasSourceProp"
      width="100%"
      height="100"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect
        x="0"
        y="0"
        width="100%"
        height="100"
        style="fill: #f7f7f9"
      />
      <text
        x="50%"
        y="50%"
        font-size="18"
        text-anchor="middle"
        alignment-baseline="middle"
        font-family="monospace, sans-serif"
        fill="#555555"
      >PDF viewer</text>
    </svg>
    <template v-else-if="inited">
      <div
        v-if="error"
        class="vamis-pdf-viewer__error"
      >{{ loadingFailedText }} url:{{ errorUrl }}</div>
      <div
        v-else
        class="vamis-pdf-viewer"
      >
        <div
          v-if="!fileData || loading"
          class="vamis-pdf-viewer__loading"
        >
          <VamisSpinnerMark class="vamis-pdf-viewer__spinner" />
        </div>
        <template v-else>
          <div
            class="vamis-pdf-viewer__content"
            :class="{ 'is-loaded': loaded }"
          >
            <div
              v-if="docLoading || !loaded"
              class="vamis-pdf-viewer__loading"
            >
              <VamisSpinnerMark class="vamis-pdf-viewer__spinner" />
            </div>
            <div
              v-else
              class="vamis-pdf-viewer__page"
              :style="backgroundStyle"
            >
              <canvas
                ref="canvasEl"
                class="vamis-pdf-viewer__canvas"
              />
            </div>
          </div>
          <div
            v-if="loaded"
            class="vamis-pdf-viewer__tool"
          >
            <span
              class="vamis-pdf-viewer__icon"
              role="button"
              tabindex="0"
              @click="changePage(-1)"
              @keydown.enter.prevent="changePage(-1)"
            ><VamisIcon name="left-arrow" /></span>
            <input
              class="page-input"
              :value="page"
              @blur="onPageBlur"
              @keydown="onPageKeydown"
            />
            <span class="gap">/</span>
            <span>{{ total }}</span>
            <span
              class="vamis-pdf-viewer__icon"
              role="button"
              tabindex="0"
              @click="changePage(1)"
              @keydown.enter.prevent="changePage(1)"
            ><VamisIcon name="right-arrow" /></span>
            <span
              class="vamis-pdf-viewer__icon"
              role="button"
              tabindex="0"
              @click="changeScale(1.2)"
              @keydown.enter.prevent="changeScale(1.2)"
            ><VamisIcon name="zoom-in" /></span>
            <span
              class="vamis-pdf-viewer__icon"
              role="button"
              tabindex="0"
              @click="changeScale(0.8)"
              @keydown.enter.prevent="changeScale(0.8)"
            ><VamisIcon name="zoom-out" /></span>
          </div>
        </template>
      </div>
    </template>
  </div>
</template>
