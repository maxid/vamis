<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { VamisSpinnerMark } from '@maxid-open/vamis-ui'
import {
  filterTpl,
  getByPath,
  resolveValue,
  useEnv,
  useScoped,
  type ApiObject,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { registerComponentRuntimeLocales } from '../../component-runtime-locale'
import { OFFICE_VIEWER_RUNTIME_LOCALES } from './OfficeViewer.locale'
import { loadOfficeViewer, type OfficeViewerNs } from './office-preview'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
registerComponentRuntimeLocales(OFFICE_VIEWER_RUNTIME_LOCALES)
const env = useEnv()
const scoped = useScoped()

const rootEl = ref<HTMLElement | null>(null)
const loading = ref(false)
const errorUrl = ref('')
const loadingFailedText = computed(() => String(env.translate('loadingFailed')))
const errorText = computed(() => (errorUrl.value ? `${loadingFailedText.value} url:${errorUrl.value}` : ''))

let officeNs: OfficeViewerNs | null = null
let officeInstance: any = null
let documentData: ArrayBuffer | null = null
let documentFileName = ''
let loadSeq = 0
let renderSeq = 0
let fetchController: AbortController | null = null

function asRecord(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {}
}

function fileNameFrom(url: string): string {
  if (!url) return ''
  const clean = url.split('?')[0].split('#')[0]
  const last = clean.split('/').filter(Boolean).pop() || ''
  try {
    return decodeURIComponent(last)
  } catch {
    return last
  }
}

function resolveSourceBinding(raw: unknown): { url: string; fileName: string } {
  if (raw == null || raw === '') return { url: '', fileName: '' }
  let value: unknown = raw
  if (typeof raw === 'string') {
    value = /\$\{/.test(raw) ? resolveValue(raw, props.data) : filterTpl(raw, props.data)
  }
  if (typeof value === 'string') {
    return value ? { url: value, fileName: fileNameFrom(value) } : { url: '', fileName: '' }
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const rec = value as Record<string, unknown>
    const url = typeof rec.value === 'string'
      ? rec.value
      : typeof rec.url === 'string'
        ? rec.url
        : ''
    if (!url) return { url: '', fileName: '' }
    const name = typeof rec.name === 'string' && rec.name ? rec.name : fileNameFrom(url)
    return { url, fileName: name }
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    const url = String(value)
    return { url, fileName: fileNameFrom(url) }
  }
  return { url: '', fileName: '' }
}

const rawSrcBinding = computed(() => props.schema.src ?? props.schema.url)
const sourceInfo = computed(() => resolveSourceBinding(rawSrcBinding.value))
const hasSrcField = computed(() => rawSrcBinding.value != null && rawSrcBinding.value !== '')
const nameField = computed(() => (props.schema.name != null ? String(props.schema.name) : ''))
const hasNameField = computed(() => nameField.value !== '')
const hasSourceProp = computed(() => hasSrcField.value || hasNameField.value)
const namedValue = computed(() => {
  if (!hasNameField.value) return undefined
  const rawName = nameField.value
  const name = /\$\{/.test(rawName) ? String(resolveValue(rawName, props.data) ?? '') : rawName
  return name ? getByPath(props.data, name) : undefined
})
const display = computed(() => props.schema.display !== false)
const showEmpty = computed(() => display.value && !hasSourceProp.value)
const showLoading = computed(() => props.schema.loading === true && loading.value)

const wordOptions = computed(() => {
  const merged = {
    ...(props.schema.enableVar !== undefined ? { enableVar: props.schema.enableVar === true } : {}),
    ...asRecord(props.schema.wordOptions),
  }
  return merged
})
const excelOptions = computed(() => asRecord(props.schema.excelOptions))

function sanitizeValue(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value == null || typeof value !== 'object') {
    return typeof value === 'function' ? undefined : value
  }
  if (seen.has(value)) return '[Circular]'
  seen.add(value)
  if (Array.isArray(value)) return value.map((item) => sanitizeValue(item, seen))
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return `[Blob:${value.size}:${value.type}]`
  }
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (key === '__scoped' || key === '__env') continue
    const next = sanitizeValue((value as Record<string, unknown>)[key], seen)
    if (next !== undefined) out[key] = next
  }
  return out
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(sanitizeValue(value)) ?? ''
  } catch {
    return String(value)
  }
}

function evalTrackExpression(expr: string): unknown {
  try {
    if (/\$\{/.test(expr)) return resolveValue(expr, props.data)
    return filterTpl(expr, props.data)
  } catch {
    return undefined
  }
}

const enableVar = computed(() => {
  const wo = wordOptions.value
  return wo.enableVar !== undefined ? wo.enableVar === true : props.schema.enableVar === true
})

const dataSignature = computed(() => (enableVar.value ? safeJson(props.data) : ''))

const trackSignature = computed(() => {
  if (!enableVar.value) return ''
  const track = props.schema.trackExpression
  if (track == null || String(track) === '') return ''
  return safeJson(evalTrackExpression(String(track)))
})

let lastTrackSignature = ''

function evalVar(text: string, data?: Record<string, any>): unknown {
  const local = data && typeof data === 'object' && !Array.isArray(data) ? data : {}
  const merged = { ...(props.data || {}), ...local }
  try {
    return resolveValue(`\${${text}}`, merged)
  } catch {
    return ''
  }
}

function applyOptions(instance: any, ns: OfficeViewerNs) {
  if (!instance) return
  try {
    if (ns.Word && instance instanceof ns.Word) {
      instance.updateOptions({ ...wordOptions.value, data: props.data, evalVar })
    } else if (ns.Excel && instance instanceof ns.Excel) {
      instance.updateOptions({ ...excelOptions.value, data: props.data, evalVar })
    }
  } catch {
    /* UnSupport 等实例不提供 options */
  }
}

function destroyOffice(instance = officeInstance) {
  if (!instance) return
  try {
    instance.destroy?.()
  } catch {
    /* ignore */
  }
}

function resetOffice() {
  renderSeq += 1
  destroyOffice()
  officeInstance = null
  documentData = null
  documentFileName = ''
  lastTrackSignature = ''
  if (rootEl.value) rootEl.value.innerHTML = ''
}

function abortFetch() {
  if (fetchController) {
    try {
      fetchController.abort()
    } catch {
      /* ignore */
    }
    fetchController = null
  }
}

async function toArrayBuffer(raw: unknown): Promise<ArrayBuffer> {
  if (raw instanceof ArrayBuffer) return raw
  if (ArrayBuffer.isView(raw)) {
    return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer
  }
  if (raw && typeof raw === 'object') {
    const rec = raw as { arrayBuffer?: () => Promise<ArrayBuffer> }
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
  throw new Error('unsupported office data')
}

async function createAndRender(buffer: ArrayBuffer, fileName: string, sourceLabel = fileName) {
  const token = ++renderSeq
  const ns = await loadOfficeViewer()
  if (token !== renderSeq) return
  officeNs = ns
  const office = await ns.createOfficeViewer(buffer.slice(0), {}, fileName || undefined)
  if (token !== renderSeq) {
    destroyOffice(office)
    return
  }
  applyOptions(office, ns)
  if (ns.Excel && office instanceof ns.Excel) {
    await office.loadExcel()
  }
  if (token !== renderSeq) {
    destroyOffice(office)
    return
  }
  if (officeInstance && officeInstance !== office) destroyOffice(officeInstance)
  officeInstance = office
  const el = rootEl.value
  if (!el) return
  if (!display.value) {
    el.innerHTML = ''
    return
  }
  try {
    await office.render(el, undefined)
    if (token === renderSeq) lastTrackSignature = trackSignature.value
  } catch {
    if (token === renderSeq) {
      errorUrl.value = sourceLabel
      lastTrackSignature = trackSignature.value
    }
  }
}

async function loadSrc(url: string, fileName: string) {
  abortFetch()
  resetOffice()
  const seq = ++loadSeq
  errorUrl.value = ''
  loading.value = true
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
    if (!buffer.byteLength) throw new Error('empty office document')
    documentData = buffer
    documentFileName = fileName || fileNameFrom(url)
    await createAndRender(buffer, documentFileName, url)
    if (seq === loadSeq) loading.value = false
  } catch (err) {
    if (seq !== loadSeq) return
    if ((err as { name?: string })?.name === 'AbortError') return
    loading.value = false
    errorUrl.value = url
    if (rootEl.value) rootEl.value.innerHTML = ''
  }
}

async function loadNamed(raw: unknown) {
  abortFetch()
  resetOffice()
  const seq = ++loadSeq
  errorUrl.value = ''
  if (raw == null || raw === '') {
    loading.value = false
    return
  }
  if (typeof raw === 'string' && raw) {
    await loadSrc(raw, fileNameFrom(raw))
    return
  }
  loading.value = true
  try {
    const buffer = await toArrayBuffer(raw)
    if (seq !== loadSeq) return
    const fileName = raw && typeof raw === 'object' && typeof (raw as { name?: unknown }).name === 'string'
      ? String((raw as { name?: string }).name)
      : ''
    documentData = buffer
    documentFileName = fileName
    await createAndRender(buffer, fileName, fileName || nameField.value)
    if (seq === loadSeq) loading.value = false
  } catch {
    if (seq !== loadSeq) return
    loading.value = false
    errorUrl.value = documentFileName || nameField.value
  }
}

async function loadFromState() {
  if (sourceInfo.value.url) {
    await loadSrc(sourceInfo.value.url, sourceInfo.value.fileName)
    return
  }
  if (hasNameField.value) {
    await loadNamed(namedValue.value)
    return
  }
  abortFetch()
  loadSeq += 1
  resetOffice()
  loading.value = false
  errorUrl.value = ''
}

async function rerenderCurrent(source = '') {
  const buffer = documentData
  if (!buffer) return
  errorUrl.value = ''
  try {
    await createAndRender(buffer, documentFileName, source || documentFileName || nameField.value)
  } catch {
    errorUrl.value = source || documentFileName || nameField.value
  }
}

function doAction(action: { actionType?: string; args?: { name?: string } }) {
  const type = action?.actionType
  if (type === 'saveAs') {
    const name = action.args?.name || documentFileName || undefined
    return Promise.resolve(officeInstance?.download?.(name)).catch(() => undefined)
  }
  if (type === 'print') {
    return Promise.resolve(officeInstance?.print?.()).catch(() => undefined)
  }
}

function makeApi(id: string) {
  return {
    name: id,
    doAction,
    getData: () => ({ ...(props.data || {}) }),
  }
}
const scopedId = String(props.schema.id || '')
const apis = [
  scopedId ? makeApi(scopedId) : null,
  nameField.value && nameField.value !== scopedId ? makeApi(nameField.value) : null,
].filter(Boolean) as ReturnType<typeof makeApi>[]
for (const api of apis) scoped?.register(api as never)

watch(
  () => (sourceInfo.value.url ? `${sourceInfo.value.url}\u0000${sourceInfo.value.fileName}` : ''),
  (next, prev) => {
    if (next === prev) return
    void loadFromState()
  },
)
watch(
  () => namedValue.value,
  () => {
    if (sourceInfo.value.url) return
    void loadFromState()
  },
)
watch(
  () => nameField.value,
  () => {
    if (!sourceInfo.value.url) void loadFromState()
  },
)
watch(
  () => [safeJson(props.schema.wordOptions), safeJson(props.schema.excelOptions), props.schema.enableVar] as const,
  () => {
    if (documentData) void rerenderCurrent()
  },
)
watch(
  () => props.schema.display,
  () => {
    if (documentData) void rerenderCurrent()
    else if (rootEl.value) rootEl.value.innerHTML = ''
  },
)
function refreshVariables() {
  if (!officeInstance || !documentData || !enableVar.value) return
  const track = props.schema.trackExpression
  if (track != null && String(track) !== '' && trackSignature.value !== lastTrackSignature) {
    lastTrackSignature = trackSignature.value
    void rerenderCurrent(sourceInfo.value.url || documentFileName)
    return
  }
  applyOptions(officeInstance, officeNs || ({} as OfficeViewerNs))
  try {
    officeInstance.updateVariable?.()
  } catch {
    /* ignore */
  }
}

watch(dataSignature, (next, prev) => {
  if (next === prev) return
  refreshVariables()
})

watch(
  () => props.schema.trackExpression,
  () => refreshVariables(),
)

onMounted(() => {
  void loadFromState()
})

onBeforeUnmount(() => {
  loadSeq += 1
  renderSeq += 1
  abortFetch()
  destroyOffice()
  officeInstance = null
  for (const api of apis) scoped?.unregister(api as never)
})
</script>

<template>
  <div
    class="vamis-office-viewer-wrapper"
    :class="{ 'is-loading': showLoading }"
    data-slot="office-viewer"
  >
    <div
      v-if="showEmpty"
      class="vamis-office-viewer__empty"
      role="img"
      aria-label="office viewer"
    >office viewer</div>
    <div
      ref="rootEl"
      class="office-viewer"
    />
    <div
      v-if="errorText"
      class="vamis-office-viewer__error"
    >{{ errorText }}</div>
    <div
      v-if="showLoading"
      class="vamis-office-viewer__loading"
    >
      <VamisSpinnerMark class="vamis-office-viewer__spinner" />
    </div>
  </div>
</template>
