<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { VamisSpinnerMark } from '@maxid-open/vamis-ui'
import {
  createVamisEvent,
  dataMapping,
  eventEvalData,
  filterTpl,
  formItemStatic,
  formItemStaticSchema,
  normalizeApi,
  requestApi,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { useFieldValue, useForm } from '../../formContext'
import { INPUT_RICH_TEXT_RUNTIME_LOCALES } from './InputRichText.locale'
import FormItem from '../FormItem.vue'
import { sanitizeRichHtml } from './rich-text-html'
import {
  FROALA_DEFAULT_BUTTONS,
  createRichTextEditor,
  type RichTextEditorHandle,
  type RichTextUploadApiInfo,
  type RichTextUploadResult,
  type RichTextVendor,
} from './rich-text-editor'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const env = useEnv()
const data = useData()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()
registerComponentRuntimeLocales(INPUT_RICH_TEXT_RUNTIME_LOCALES)

interface RichTextEnvExtension {
  richTextToken?: string
  loadTinymcePlugin?: (tinymce: any) => void | Promise<void>
}
const richEnv = env as unknown as RichTextEnvExtension

const editorHost = ref<HTMLElement | null>(null)
const focused = ref(false)
const loading = ref(false)
const error = ref('')
const mounted = ref(false)

let editorHandle: RichTextEditorHandle | null = null
let initSeq = 0

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const rawValue = computed(() => (name.value ? fieldApi.getValue(name.value) : props.schema.value))
const displayValue = computed(() => {
  const raw = rawValue.value
  if (raw == null) return ''
  return typeof raw === 'string' ? raw : String(raw)
})
const readOnly = computed(() => props.schema.readOnly === true)
const effectiveDisabled = computed(() => props.disabled === true || readOnly.value)
const isStatic = computed(() =>
  formItemStatic(props.schema, data.value, form?.isStatic?.() === true, undefined),
)
const customStatic = computed(() => isStatic.value && !formItemStaticSchema(props.schema))
const formItemSchema = computed(() =>
  customStatic.value ? ({ ...props.schema, static: false } as SchemaObject) : props.schema,
)
const staticHtml = computed(() => sanitizeRichHtml(displayValue.value))

const vendor = computed<RichTextVendor>(() => {
  const raw = String(props.schema.vendor || '')
  if (raw === 'froala') return 'froala'
  if (raw === 'tinymce') return 'tinymce'
  return richEnv.richTextToken ? 'froala' : 'tinymce'
})
const locale = computed(() => String(env.locale || 'zh-CN'))

const placeholder = computed(() => {
  const raw =
    props.schema.placeholder === undefined || props.schema.placeholder === null
      ? 'placeholder.enter'
      : String(props.schema.placeholder)
  const translated = String(env.translate(raw) ?? raw)
  if (raw === 'placeholder.enter') return translated
  return translated === raw ? filterTpl(raw, data.value) : translated
})

const borderMode = computed(() => {
  const raw = String(props.schema.borderMode || '')
  return raw === 'full' || raw === 'half' || raw === 'none' ? raw : ''
})
const controlClass = computed(() => [
  borderMode.value ? `vamis-rich-text-control--border-${borderMode.value}` : '',
  {
    'is-focused': focused.value,
    'is-disabled': effectiveDisabled.value,
    'is-readonly': readOnly.value,
  },
])

const fileField = computed(() => {
  const raw = props.schema.fileField
  return raw != null && String(raw) !== '' ? String(raw) : 'file'
})
const buttons = computed(() => {
  const raw = props.schema.buttons
  if (!Array.isArray(raw)) return undefined
  return raw.map((item) => String(item))
})
const optionsObject = computed<Record<string, any>>(() => {
  const raw = props.schema.options
  if (raw === undefined) return { toolbarButtons: [...FROALA_DEFAULT_BUTTONS] }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, any>
      }
    } catch {
      /* ignore invalid JSON */
    }
    return {}
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, any>
  }
  return {}
})

function toUploadApiInfo(raw: unknown, defaultUrl: string): RichTextUploadApiInfo {
  const value = raw === undefined ? defaultUrl : raw
  if (value == null || value === false || (typeof value === 'string' && value.trim() === '')) {
    return { url: '', data: {} }
  }
  try {
    const normalized = normalizeApi(value as any, data.value, 'post')
    const rawData = normalized.data
    let payload: Record<string, unknown> = {}
    if (rawData && typeof rawData === 'object' && !Array.isArray(rawData)) {
      const mapped = dataMapping(rawData, data.value)
      if (mapped && typeof mapped === 'object' && !Array.isArray(mapped)) {
        payload = mapped as Record<string, unknown>
      }
    }
    return { url: normalized.url || '', data: payload }
  } catch {
    return { url: '', data: {} }
  }
}
const imageApiInfo = computed<RichTextUploadApiInfo>(() => toUploadApiInfo(props.schema.receiver, '/api/upload/image'))
const videoApiInfo = computed<RichTextUploadApiInfo>(() =>
  toUploadApiInfo(props.schema.videoReceiver, '/api/upload/video'),
)

function uploadText(key: 'uploadFailed', fallback: string) {
  return translateComponentRuntime(env, `InputRichText.runtime.${key}`, { fallback })
}

function hasUploadUrl(raw: unknown): boolean {
  if (raw == null || raw === false) return false
  if (typeof raw === 'string') return raw.trim() !== ''
  if (typeof raw === 'object') {
    const rec = raw as Record<string, unknown>
    if (typeof rec.operation === 'string' && rec.operation.trim() !== '') return true
    return typeof rec.url === 'string' ? rec.url.trim() !== '' : false
  }
  return false
}

function uploadApiObject(raw: unknown, file: Blob): Record<string, any> {
  if (typeof raw === 'string') {
    return { url: raw, method: 'post', dataType: 'form-data', data: { [fileField.value]: file } }
  }
  const base = raw && typeof raw === 'object' ? { ...(raw as Record<string, any>) } : {}
  const extra = base.data && typeof base.data === 'object' && !Array.isArray(base.data) ? base.data : {}
  return {
    ...base,
    method: base.method || 'post',
    dataType: base.dataType || 'form-data',
    data: { ...extra, [fileField.value]: file },
  }
}

function readBlobAsDataUrl(blob: Blob, filename: string): Promise<RichTextUploadResult> {
  return new Promise<RichTextUploadResult>((resolve, reject) => {
    try {
      const reader = new FileReader()
      reader.onload = () =>
        resolve({
          link: String(reader.result || ''),
          meta: {
            alt: filename,
            text: filename,
            title: filename,
            type: 'image',
            size: blob.size,
          },
        })
      reader.onerror = () => reject(reader.error || new Error(uploadText('uploadFailed', '上传失败')))
      reader.readAsDataURL(blob)
    } catch (err) {
      reject(err)
    }
  })
}

async function uploadFile(
  blob: Blob,
  filename: string,
  mediaType: 'file' | 'image' | 'media',
): Promise<RichTextUploadResult> {
  const imageRaw = props.schema.receiver === undefined ? '/api/upload/image' : props.schema.receiver
  const videoRaw = props.schema.videoReceiver === undefined ? '/api/upload/video' : props.schema.videoReceiver
  const fileRaw = props.schema.fileReceiver ? props.schema.fileReceiver : imageRaw
  const chosen = mediaType === 'file' ? fileRaw : mediaType === 'media' ? videoRaw : imageRaw

  if (!hasUploadUrl(chosen)) {
    return readBlobAsDataUrl(blob, filename)
  }
  let file: File | Blob = blob
  try {
    if (typeof File !== 'undefined') {
      file = new File([blob], filename, { type: blob.type || 'application/octet-stream' })
    }
  } catch {
    file = blob
  }
  const api = uploadApiObject(chosen, file)
  if (api.fileField) delete api.fileField
  const result = await requestApi(
    api as any,
    { env, data: data.value, reason: 'action' },
    { defaultMethod: 'post' },
  )
  if (!result.ok || result.data == null) {
    throw new Error(String(result.payload?.msg || uploadText('uploadFailed', '上传失败')))
  }
  const dataObj =
    result.data && typeof result.data === 'object' && !Array.isArray(result.data)
      ? (result.data as Record<string, any>)
      : {}
  const nestedObj =
    dataObj.data && typeof dataObj.data === 'object' && !Array.isArray(dataObj.data)
      ? (dataObj.data as Record<string, any>)
      : {}
  const location =
    dataObj.link ??
    dataObj.url ??
    dataObj.value ??
    nestedObj.link ??
    nestedObj.url ??
    nestedObj.value
  if (!location) {
    throw new Error(uploadText('uploadFailed', '上传失败'))
  }
  return {
    link: String(location),
    meta: {
      alt: filename,
      text: filename,
      title: filename,
      ...nestedObj,
      ...dataObj,
      type: mediaType === 'image' ? 'image' : mediaType,
      size: blob.size,
    },
  }
}

function eventPayload(value: string) {
  return {
    ...data.value,
    value,
    ...(name.value ? { [name.value]: value } : {}),
  }
}

async function handleEditorChange(next: string) {
  if (effectiveDisabled.value) return
  const payload = eventPayload(next)
  const event = createVamisEvent('change', payload)
  await runOnEvent(props.schema, 'change', {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  if (event.prevented) return
  if (name.value) fieldApi.setValue(name.value, next, 'input')
}

function destroyEditor() {
  if (editorHandle) {
    try {
      editorHandle.destroy()
    } catch {
      /* ignore */
    }
    editorHandle = null
  }
  if (editorHost.value) editorHost.value.innerHTML = ''
  focused.value = false
}

async function initEditor() {
  const seq = ++initSeq
  destroyEditor()
  error.value = ''
  if (!mounted.value || isStatic.value) {
    loading.value = false
    return
  }
  await nextTick()
  if (seq !== initSeq) return
  const host = editorHost.value
  if (!host) return
  loading.value = true
  const initialValue = displayValue.value
  try {
    const handle = await createRichTextEditor({
      vendor: vendor.value,
      target: host,
      value: initialValue,
      disabled: effectiveDisabled.value,
      locale: locale.value,
      placeholder: placeholder.value,
      fileField: fileField.value,
      options: optionsObject.value,
      buttons: buttons.value,
      richTextToken: richEnv.richTextToken,
      imageApi: imageApiInfo.value,
      videoApi: videoApiInfo.value,
      uploadFile,
      loadTinymcePlugin: richEnv.loadTinymcePlugin,
      onChange: (next) => {
        void handleEditorChange(next)
      },
      onFocus: () => {
        focused.value = true
      },
      onBlur: () => {
        focused.value = false
      },
    })
    if (seq !== initSeq || !mounted.value) {
      handle.destroy()
      return
    }
    editorHandle = handle
    loading.value = false
    if (displayValue.value !== initialValue) handle.setContent(displayValue.value)
  } catch {
    if (seq !== initSeq) return
    loading.value = false
    error.value = translateComponentRuntime(env, 'InputRichText.runtime.loadFailed', {
      fallback: '富文本编辑器加载失败',
    })
    if (host) host.innerHTML = ''
  }
}

const configKey = computed(() => {
  let optionsKey = ''
  try {
    optionsKey = JSON.stringify(props.schema.options ?? null)
  } catch {
    optionsKey = String(props.schema.options)
  }
  return JSON.stringify([
    vendor.value,
    locale.value,
    placeholder.value,
    effectiveDisabled.value,
    fileField.value,
    optionsKey,
    props.schema.buttons ?? null,
    richEnv.richTextToken || '',
  ])
})

watch(configKey, () => {
  if (mounted.value && !isStatic.value) void initEditor()
})
watch(isStatic, () => {
  if (!mounted.value) return
  if (isStatic.value) {
    initSeq += 1
    destroyEditor()
    loading.value = false
    error.value = ''
  } else {
    void initEditor()
  }
})
watch(displayValue, (next) => {
  if (editorHandle) editorHandle.setContent(next)
})

onMounted(() => {
  mounted.value = true
  if (!isStatic.value) void initEditor()
})
onBeforeUnmount(() => {
  mounted.value = false
  initSeq += 1
  destroyEditor()
})
</script>

<template>
  <FormItem :schema="formItemSchema">
    <div
      class="vamis-rich-text-control"
      :class="controlClass"
    >
      <div
        v-if="customStatic"
        class="vamis-rich-text-control__static"
        v-html="staticHtml"
      />
      <template v-else>
        <div
          ref="editorHost"
          class="vamis-rich-text"
          :data-vendor="vendor"
        />
        <div
          v-if="loading"
          class="vamis-rich-text__loading"
        >
          <VamisSpinnerMark class="vamis-rich-text__spinner" />
        </div>
        <div
          v-if="error"
          class="vamis-rich-text__error"
        >
          {{ error }}
        </div>
      </template>
    </div>
  </FormItem>
</template>
