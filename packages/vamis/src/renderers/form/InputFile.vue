<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  SchemaRenderer,
  createObject,
  createVamisEvent,
  dataMapping,
  eventEvalData,
  fileAcceptOf,
  fileChunkSize,
  fileConcurrency,
  fileEventSnapshot,
  fileFieldName,
  fileGuid,
  fileItemName,
  fileItemUrl,
  fileJoinValues,
  fileMatchesAccept,
  fileShouldChunk,
  filesToFormValue,
  filterTpl,
  frameImageWidthFrom,
  interpolateFileMsg,
  nativeFilesFromList,
  parseFileValue,
  prettyBytes,
  requestApi,
  resolveClassName,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  buildImageCrop,
  imageCropFormat,
  imageCropQuality,
  imageDropCrop,
  imageReCropable,
  type FileItem,
  type SchemaApi,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { Button, VamisClose, VamisIcon } from '@maxid-open/vamis-ui'
import { useFieldValue, useForm } from '../../formContext'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { INPUT_FILE_RUNTIME_LOCALES } from './InputFile.locale'
import { INPUT_IMAGE_RUNTIME_LOCALES } from './InputImage.locale'
import FormItem from '../FormItem.vue'
import ImageCropper from './ImageCropper.vue'
import ImageGallery, { type ImageGalleryItem } from '../../overlay/ImageGallery.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()

const form = useForm()

const fieldApi = useFieldValue(() => props.schema)
const env = useEnv()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()
const viewData = useData()

const inputEl = ref<HTMLInputElement | null>(null)
const files = ref<FileItem[]>([])
const uploading = ref(false)
const dragging = ref(false)
const error = ref('')
const emitValue = ref<unknown>(undefined)
let currentId: string | null = null
let tickQueued = false
const pristine = ref<unknown>(undefined)
const pendingValidationKey = Symbol('input-file')
const pendingSubmitResolvers = new Set<(result: boolean | string) => void>()

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const imageMode = computed(() => String(props.schema.type || '') === 'input-image')
registerComponentRuntimeLocales(INPUT_FILE_RUNTIME_LOCALES)
registerComponentRuntimeLocales(INPUT_IMAGE_RUNTIME_LOCALES)

function uploadText(suffix: string, data?: Record<string, unknown>): string {
  return translateComponentRuntime(env, `Upload.runtime.${suffix}`, { data })
}

function modeText(suffix: string, data?: Record<string, unknown>): string {
  const prefix = imageMode.value ? 'InputImage' : 'InputFile'
  return translateComponentRuntime(env, `${prefix}.runtime.${suffix}`, { data })
}

const imageDraggable = computed(() => imageMode.value && props.schema.draggable === true)
const imageDraggableTip = computed(() =>
  props.schema.draggableTip != null ? String(props.schema.draggableTip) : uploadText('draggableTip'),
)
const multiple = computed(() => props.schema.multiple === true)
const autoUpload = computed(() => props.schema.autoUpload !== false)
const hideUploadButton = computed(() => props.schema.hideUploadButton === true)
const drag = computed(() => props.schema.drag === true)
const asBase64 = computed(() => props.schema.asBase64 === true)
const asBlob = computed(() => props.schema.asBlob === true)
const accept = computed(() => {
  if (imageMode.value && props.schema.accept == null) return 'image/jpeg, image/jpg, image/png, image/gif'
  return fileAcceptOf(props.schema)
})
/** Amis `capture` 是 string，原样交给 input；类型收窄只为满足 Vue DOM 类型。 */
const captureAttr = computed<'user' | 'environment' | undefined>(() => {
  const raw = props.schema.capture
  return raw == null ? undefined : (String(raw) as 'user' | 'environment')
})
const maxSize = computed(() => {
  const n = Number(props.schema.maxSize)
  return Number.isFinite(n) && n > 0 ? n : 0
})
const maxLength = computed(() => {
  const n = Number(props.schema.maxLength)
  return Number.isFinite(n) && n > 0 ? n : 0
})
const receiver = computed(() => {
  if (props.schema.receiver != null) return props.schema.receiver as SchemaApi
  return imageMode.value ? '/api/upload' : '/api/upload/file'
})
const startChunkApi = computed(() => (props.schema.startChunkApi == null ? '/api/upload/startChunk' : (props.schema.startChunkApi as SchemaApi)))
const chunkApi = computed(() => (props.schema.chunkApi == null ? '/api/upload/chunk' : (props.schema.chunkApi as SchemaApi)))
const finishChunkApi = computed(() => (props.schema.finishChunkApi == null ? '/api/upload/finishChunk' : (props.schema.finishChunkApi as SchemaApi)))
const btnLabel = computed(() => {
  const raw = props.schema.btnLabel
  if (raw != null && raw !== '') return filterTpl(String(raw), viewData.value)
  if (!multiple.value && files.value.length) return uploadText('selectAgain')
  if (multiple.value && files.value.length) return uploadText('addMore')
  return modeText('upload')
})
const selectDisabled = computed(
  () =>
    props.disabled ||
    (multiple.value && !!maxLength.value && files.value.length >= maxLength.value),
)
const hasPending = computed(() => files.value.some((item) => item.state === 'pending'))
const failedCount = computed(() => files.value.filter((item) => item.state === 'error').length)
const uploadedCount = computed(() => files.value.filter((item) => item.state === 'uploaded').length)
const downloadUrl = computed(() => props.schema.downloadUrl)
const templateUrl = computed(() => props.schema.templateUrl)
const documentation = computed(() =>
  props.schema.documentation != null ? String(props.schema.documentation) : uploadText('documentation'),
)
// Amis 源码 InputImage / InputFile 的 initAutoFill 默认都是 true（属性表写 false 是文档笔误）。
const initAutoFill = computed(() => props.schema.initAutoFill !== false)
const nameField = computed(() => fileFieldName(props.schema, 'name'))
const valueField = computed(() => fileFieldName(props.schema, 'value'))
const fileField = computed(() => fileFieldName(props.schema, 'file'))
const uploadLabel = computed(() => {
  const raw = props.schema.uploadBtnText
  if (raw != null && raw !== '' && typeof raw !== 'object') return filterTpl(String(raw), viewData.value)
  return modeText('upload')
})
const uploadTextSchemas = computed<SchemaObject[]>(() => {
  const raw = props.schema.uploadBtnText
  if (!raw || typeof raw !== 'object') return []
  const list = Array.isArray(raw) ? raw : [raw]
  return list.map((item) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? ({ inline: true, ...(item as SchemaObject), type: String((item as SchemaObject).type || 'tpl') } as SchemaObject)
      : ({ type: 'tpl', tpl: String(item ?? ''), inline: true } as SchemaObject),
  )
})
const frameImageSrc = computed(() => {
  const raw = props.schema.frameImage
  if (typeof raw !== 'string' || !raw) return ''
  return filterTpl(raw, viewData.value)
})
const imageClass = computed(() => resolveClassName(props.schema.imageClassName, viewData.value))
const canAddImage = computed(() => {
  if (props.disabled) return false
  if (multiple.value && maxLength.value) return files.value.length < maxLength.value
  return multiple.value || files.value.length === 0
})
const cropOptions = computed(() => buildImageCrop(props.schema.crop, multiple.value))
const cropFile = ref<{ preview?: string; name?: string; file?: File } | null>(null)
const cropFileName = ref('')
const cropFormat = computed(() => imageCropFormat(props.schema, cropFile.value?.file?.type))
const cropQuality = computed(() => imageCropQuality(props.schema))
const showRecrop = computed(
  () => !!cropOptions.value && imageReCropable(props.schema) && !props.disabled,
)
const addEl = ref<HTMLLabelElement | null>(null)
const cropperRef = ref<{ confirm(): void } | null>(null)
const frameImageWidth = ref(0)
const frameImageStyle = computed(() => {
  if (props.schema.fixedSize !== true || !props.schema.fixedSizeClassName || !frameImageWidth.value) return undefined
  return { width: `${frameImageWidth.value}px` }
})
const fixedSizeClass = computed(() => {
  if (props.schema.fixedSize !== true) return ''
  return resolveClassName(props.schema.fixedSizeClassName, viewData.value)
})
const dragIndex = ref<number | null>(null)
const previewUrls = new Set<string>()
const galleryOpen = ref(false)
const galleryIndex = ref(0)
const galleryItems = computed<ImageGalleryItem[]>(() =>
  files.value
    .map((item) => {
      const src = imageSrcOf(item)
      return {
        src,
        originalSrc: src,
        title: fileItemName(item, props.schema),
      }
    })
    .filter((item) => !!item.src),
)

function currentFormValue(): unknown {
  return name.value ? fieldApi.getValue(name.value) : props.schema.value
}

function hydrate(raw: unknown, prev = files.value) {
  files.value = parseFileValue(raw, props.schema, prev)
  emitValue.value = raw == null ? '' : raw
}

function formValueOf(list = files.value): unknown {
  return filesToFormValue(list, props.schema)
}

async function emitEvent(
  eventName: string,
  extra: Record<string, unknown> = {},
  options: { value?: unknown; files?: FileItem[] } = {},
): Promise<boolean> {
  const list = options.files ?? files.value
  const value = Object.prototype.hasOwnProperty.call(options, 'value') ? options.value : formValueOf(list)
  const fileKey = name.value || 'file'
  const payload = {
    ...viewData.value,
    ...extra,
    value,
    [fileKey]: value,
    file: extra.file ?? (multiple.value ? list.map(fileEventSnapshot) : fileEventSnapshot(list[0] || {})),
  }
  const event = createVamisEvent(eventName, payload)
  await runOnEvent(props.schema, eventName, {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  return !event.prevented
}

function syncAutoFill() {
  const autoFill = props.schema.autoFill
  if (!autoFill || typeof autoFill !== 'object' || Array.isArray(autoFill)) return
  if (Object.prototype.hasOwnProperty.call(autoFill, 'api')) return
  const mapping = { ...(autoFill as Record<string, unknown>) }
  if (name.value) delete mapping[name.value]
  if (!Object.keys(mapping).length) return
  const kept = files.value.filter((item) => item.state === 'uploaded' || item.state === 'init' || item.state === 'ready')
  const ctx = createObject(viewData.value, multiple.value ? { items: kept } : kept[0] || {})
  const toSync = dataMapping(mapping, ctx) as Record<string, unknown>
  for (const [key, val] of Object.entries(toSync)) {
    fieldApi.setValue(key, val)
  }
}

async function commitChange() {
  const next = formValueOf()
  if (!(await emitEvent('change', {}, { value: next }))) return
  emitValue.value = next
  if (name.value) fieldApi.setValue(name.value, next)
  syncAutoFill()
}

function sizeLimitTip(file?: FileItem | File) {
  const size = file && 'size' in file ? Number(file.size) || 0 : 0
  const vars = {
    filename: file && 'name' in file ? String((file as FileItem).name || (file as File).name || '') : '',
    actualSize: prettyBytes(size),
    maxSize: prettyBytes(maxSize.value),
  }
  if (props.schema.invalidSizeMessage != null && props.schema.invalidSizeMessage !== '') {
    return interpolateFileMsg(String(props.schema.invalidSizeMessage), vars)
  }
  return uploadText('invalidSizeMessage', vars)
}

function rejectTypeAlert(rejected: File[]) {
  const vars = {
    files: rejected.map((item) => `「${item.name}」`).join(' '),
    accept: accept.value,
  }
  if (props.schema.invalidTypeMessage != null && props.schema.invalidTypeMessage !== '') {
    env.alert(interpolateFileMsg(String(props.schema.invalidTypeMessage), vars))
    return
  }
  env.alert(uploadText('invalidTypeMessage', vars))
}

function rememberPreview(file: File): string | undefined {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return undefined
  const url = URL.createObjectURL(file)
  previewUrls.add(url)
  return url
}

function releasePreview(url?: unknown) {
  if (typeof url !== 'string' || !previewUrls.has(url)) return
  URL.revokeObjectURL(url)
  previewUrls.delete(url)
}

function imageSrcOf(item: FileItem): string {
  if (typeof item.preview === 'string' && item.preview) return item.preview
  const url = fileItemUrl(item, props.schema)
  if (typeof url === 'string' && url) return url
  if (typeof item.value === 'string' && item.value) return item.value
  return ''
}

function openImage(item: FileItem) {
  const src = imageSrcOf(item)
  if (!src) return
  const index = galleryItems.value.findIndex((entry) => entry.src === src)
  galleryIndex.value = index >= 0 ? index : 0
  galleryOpen.value = true
}

function imageSizeOf(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(uploadText('imageReadFailed')))
    }
    img.src = url
  })
}

/** Amis `limit`：宽 / 高 / 最小 / 最大 / 宽高比，超出标 invalid、不传上传。 */
async function validateImageLimit(file: File): Promise<string | undefined> {
  const limit = props.schema.limit
  if (!limit || typeof limit !== 'object' || Array.isArray(limit)) return
  const conf = limit as Record<string, unknown>
  const num = (key: string) => {
    const n = Number(conf[key])
    return Number.isFinite(n) && n > 0 ? n : 0
  }
  const expectedWidth = num('width')
  const expectedHeight = num('height')
  const minWidth = num('minWidth')
  const minHeight = num('minHeight')
  const maxWidth = num('maxWidth')
  const maxHeight = num('maxHeight')
  const ratio = Number(conf.aspectRatio)
  if (!expectedWidth && !expectedHeight && !minWidth && !minHeight && !maxWidth && !maxHeight && !ratio) return
  const size = await imageSizeOf(file)
  if (expectedWidth && size.width !== expectedWidth) {
    return uploadText('imageLimitWidth', { width: expectedWidth })
  }
  if (expectedHeight && size.height !== expectedHeight) {
    return uploadText('imageLimitHeight', { height: expectedHeight })
  }
  if (minWidth && size.width < minWidth) {
    return uploadText('imageLimitMinWidth', { minWidth })
  }
  if (minHeight && size.height < minHeight) {
    return uploadText('imageLimitMinHeight', { minHeight })
  }
  if (maxWidth && size.width > maxWidth) {
    return uploadText('imageLimitMaxWidth', { maxWidth })
  }
  if (maxHeight && size.height > maxHeight) {
    return uploadText('imageLimitMaxHeight', { maxHeight })
  }
  if (Number.isFinite(ratio) && ratio > 0) {
    const actual = size.width / size.height
    if (Math.abs(actual - ratio) > 0.01) {
      return uploadText('imageLimitRatio', { ratio: Number(ratio.toFixed(4)) })
    }
  }
  return
}

function onImageDragStart(index: number, event: DragEvent) {
  if (!imageDraggable.value || props.disabled) return
  dragIndex.value = index
  event.dataTransfer?.setData('text/plain', String(index))
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}

function onImageDrop(index: number, event: DragEvent) {
  event.preventDefault()
  const from = dragIndex.value
  dragIndex.value = null
  if (from == null || from === index) return
  const next = files.value.slice()
  const [moved] = next.splice(from, 1)
  next.splice(index, 0, moved)
  files.value = next
  void commitChange()
}

function onImageDragEnd() {
  dragIndex.value = null
}

function openCrop(file: File) {
  cropFile.value = {
    preview: rememberPreview(file),
    name: file.name,
    file,
  }
  cropFileName.value = file.name
}

function editImage(index: number) {
  const item = files.value[index]
  if (!item || !cropOptions.value) return
  const preview = imageSrcOf(item)
  if (!preview) return
  cropFile.value = { preview, name: item.name }
  cropFileName.value = String(item.name || '')
}

function cancelCrop() {
  const preview = cropFile.value?.preview
  cropFile.value = null
  cropFileName.value = ''
  if (typeof preview === 'string') releasePreview(preview)
  void commitChange()
  if (pendingSubmitResolvers.size) settlePendingSubmit(true)
}

async function onCropped(file: File) {
  const preview = cropFile.value?.preview
  cropFile.value = null
  if (typeof preview === 'string') releasePreview(preview)
  await addFiles([file], { skipCrop: true })
  if (pendingSubmitResolvers.size && !uploading.value && hasPending.value) void startUpload()
}

function onFrameImageLoad(event: Event) {
  const img = event.currentTarget as HTMLImageElement
  const host = addEl.value
  if (!host || !img.naturalHeight) return
  frameImageWidth.value = frameImageWidthFrom(img.naturalWidth, img.naturalHeight, host.clientHeight)
}

async function addFiles(picked: File[], opts?: { skipCrop?: boolean }) {
  if (!picked.length || props.disabled) return
  const allowed = multiple.value && maxLength.value ? Math.max(0, maxLength.value - files.value.length) : picked.length
  const accepted: File[] = []
  const rejected: File[] = []
  for (const file of picked.slice(0, allowed)) {
    if (accept.value && !fileMatchesAccept(file, accept.value)) rejected.push(file)
    else accepted.push(file)
  }
  if (rejected.length) rejectTypeAlert(rejected)
  if (!accepted.length) return
  if (
    imageMode.value &&
    cropOptions.value &&
    imageDropCrop(props.schema) &&
    !opts?.skipCrop &&
    !multiple.value
  ) {
    openCrop(accepted[0]!)
    return
  }
  const incoming: FileItem[] = accepted.map((file) => {
    const oversize = maxSize.value > 0 && file.size > maxSize.value
    return {
      id: fileGuid(),
      name: file.name,
      [nameField.value]: file.name,
      filename: file.name,
      size: file.size,
      state: oversize ? ('invalid' as const) : ('pending' as const),
      error: oversize ? sizeLimitTip(file) : undefined,
      progress: 0,
      file,
    }
  })
  if (imageMode.value) {
    for (const item of incoming) {
      if (!item.file) continue
      item.preview = rememberPreview(item.file)
      if (item.state === 'invalid') continue
      try {
        const limitError = await validateImageLimit(item.file)
        if (limitError) {
          item.state = 'invalid'
          item.error = limitError
        }
      } catch {
        item.state = 'invalid'
        item.error = uploadText('imageReadFailed')
      }
    }
  }
  files.value = multiple.value ? files.value.concat(incoming) : incoming
  error.value = ''
  if (autoUpload.value) void startUpload()
}

function onNativeChange(event: Event) {
  const el = event.target as HTMLInputElement
  void addFiles(nativeFilesFromList(el.files))
  el.value = ''
}

function openPicker() {
  if (selectDisabled.value) return
  inputEl.value?.click()
}

function onDrop(event: DragEvent) {
  event.preventDefault()
  dragging.value = false
  if (selectDisabled.value) return
  void addFiles(nativeFilesFromList(event.dataTransfer?.files))
}

async function removeFile(index: number) {
  const item = files.value[index]
  if (!item) return
  if (
    !(await emitEvent('remove', {
      ...item,
      item,
      path: fileItemName(item, props.schema),
    }))
  ) {
    return
  }
  if (currentId === item.id) currentId = null
  releasePreview(item.preview)
  files.value = files.value.filter((_, i) => i !== index)
  if (uploading.value && !currentId) queueTick()
  else await commitChange()
}

async function clearFiles() {
  for (const item of files.value) releasePreview(item.preview)
  files.value = []
  currentId = null
  uploading.value = false
  emitValue.value = ''
  if (name.value) fieldApi.setValue(name.value, '')
}

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error(reader.error?.message || uploadText('readFailed')))
    reader.readAsDataURL(file)
  })
}

function asPostApi(api: SchemaApi, data: Record<string, unknown>, dataType?: 'json' | 'form-data'): SchemaApi {
  if (typeof api === 'string') return { url: api, method: 'post', data, dataType }
  const extra = api.data && typeof api.data === 'object' && !Array.isArray(api.data) ? (api.data as Record<string, unknown>) : {}
  const payload = { ...extra, ...data }
  if ('operation' in api && typeof api.operation === 'string') {
    return { operation: api.operation, method: 'post', data: payload }
  }
  return { ...api, method: 'post', dataType, data: payload }
}

async function uploadFile(file: File): Promise<Record<string, unknown>> {
  const result = await requestApi(
    asPostApi(receiver.value, { [fileField.value]: file }, 'form-data'),
    { env, data: viewData.value, reason: 'action' },
    { defaultMethod: 'post' },
  )
  if (!result.ok || result.data == null) {
    throw new Error(result.payload.msg || uploadText('uploadFailed'))
  }
  return (result.data && typeof result.data === 'object' ? result.data : { value: result.data }) as Record<string, unknown>
}

async function uploadBigFile(file: File, onProgress: (n: number) => void): Promise<Record<string, unknown>> {
  const chunkSize = fileChunkSize(props.schema)
  const concurrency = fileConcurrency(props.schema)
  const start = await requestApi(
    startChunkApi.value,
    {
      env,
      data: { ...viewData.value, filename: file.name, [nameField.value]: file.name },
      reason: 'action',
    },
    { defaultMethod: 'post', autoAppend: true },
  )
  if (!start.ok || !start.data) throw new Error(start.payload.msg || uploadText('apiError'))
  const uploadId = String((start.data as { uploadId?: unknown }).uploadId || '')
  const key = String((start.data as { key?: unknown }).key || '')
  onProgress(0.2)
  const tasks: { partNumber: number; start: number; stop: number; partSize: number }[] = []
  let left = file.size
  let offset = 0
  let partNumber = 1
  while (left > 0) {
    const partSize = Math.min(left, chunkSize)
    tasks.push({ partNumber, start: offset, stop: offset + partSize - 1, partSize })
    left -= partSize
    offset += partSize
    partNumber += 1
  }
  const partList: { partNumber: number; eTag: string }[] = []
  const progressArr = tasks.map(() => 0)
  const bump = () => {
    const avg = progressArr.reduce((sum, n) => sum + n, 0) / (progressArr.length || 1)
    onProgress(0.2 + 0.7 * avg)
  }
  let cursor = 0
  async function runOne(task: (typeof tasks)[number]) {
    const blob = file.slice(task.start, task.stop + 1)
    const part = new File([blob], file.name, { type: file.type })
    const result = await requestApi(
      asPostApi(
        chunkApi.value,
        {
          key,
          uploadId,
          partNumber: String(task.partNumber),
          partSize: String(task.partSize),
          [fileField.value]: part,
        },
        'form-data',
      ),
      { env, data: viewData.value, reason: 'action' },
      { defaultMethod: 'post' },
    )
    if (!result.ok) throw new Error(result.payload.msg || uploadText('uploadFailed'))
    progressArr[task.partNumber - 1] = 1
    bump()
    partList.push({
      partNumber: task.partNumber,
      eTag: String((result.data as { eTag?: unknown } | undefined)?.eTag || ''),
    })
  }
  const workers: Promise<void>[] = []
  const launch = async () => {
    while (cursor < tasks.length) {
      const task = tasks[cursor]
      cursor += 1
      await runOne(task)
    }
  }
  for (let i = 0; i < Math.min(concurrency, tasks.length); i++) workers.push(launch())
  await Promise.all(workers)
  onProgress(0.9)
  const finish = await requestApi(
    finishChunkApi.value,
    {
      env,
      data: {
        ...viewData.value,
        filename: file.name,
        [nameField.value]: file.name,
        key,
        uploadId,
        partList,
      },
      reason: 'action',
    },
    { defaultMethod: 'post', autoAppend: true },
  )
  if (!finish.ok || finish.data == null) throw new Error(finish.payload.msg || uploadText('uploadFailed'))
  return (finish.data && typeof finish.data === 'object' ? finish.data : { value: finish.data }) as Record<string, unknown>
}

async function sendFile(item: FileItem): Promise<FileItem> {
  const raw = item.file
  if (!raw) throw new Error(uploadText('uploadFailed'))
  if (asBase64.value) {
    const encoded = await readAsBase64(raw)
    return {
      ...item,
      state: 'ready',
      [valueField.value]: encoded,
      value: encoded,
      [nameField.value]: raw.name,
      name: raw.name,
    }
  }
  if (asBlob.value) {
    return {
      ...item,
      state: 'ready',
      [valueField.value]: raw,
      value: raw,
      [nameField.value]: raw.name,
      name: raw.name,
    }
  }
  const onProgress = (n: number) => {
    const idx = files.value.findIndex((row) => row.id === item.id)
    if (idx < 0) return
    const next = files.value.slice()
    next[idx] = { ...next[idx], progress: n }
    files.value = next
  }
  const ret = fileShouldChunk(raw.size, props.schema) ? await uploadBigFile(raw, onProgress) : await uploadFile(raw)
  onProgress(1)
  const value = ret.value ?? ret.url ?? ret
  const next: FileItem = {
    ...item,
    ...ret,
    value,
    state: 'uploaded',
    id: item.id,
    [valueField.value]: value,
    [nameField.value]: ret[nameField.value] ?? item.name ?? raw.name,
    name: String(ret[nameField.value] ?? item.name ?? raw.name),
    progress: 1,
  }
  const nextFiles = files.value.map((row) => (row.id === item.id ? next : row))
  const nextValue = formValueOf(nextFiles)
  if (
    !(await emitEvent('success', {
      ...next,
      item: next,
      result: ret,
      value: nextValue,
      path: next.name,
      file: multiple.value ? nextFiles.map(fileEventSnapshot) : fileEventSnapshot(next),
    }, { value: nextValue, files: nextFiles }))
  ) {
    throw new Error('prevented')
  }
  return next
}

function queueTick() {
  if (tickQueued) return
  tickQueued = true
  void nextTick(() => {
    tickQueued = false
    void tick()
  })
}

function settlePendingSubmit(result: boolean | string) {
  const resolvers = [...pendingSubmitResolvers]
  pendingSubmitResolvers.clear()
  for (const resolve of resolvers) resolve(result)
}

async function tick() {
  if (currentId || !uploading.value) return
  const pending = files.value.find((item) => item.state === 'pending')
  if (!pending) {
    uploading.value = false
    await commitChange()
    const failed = files.value.find((item) => item.state === 'error')
    settlePendingSubmit(
      failed ? failed.error || uploadText('uploadFailed') : true,
    )
    return
  }
  currentId = pending.id
  const idx = files.value.findIndex((item) => item.id === pending.id)
  if (idx >= 0) {
    const next = files.value.slice()
    next[idx] = { ...next[idx], state: 'uploading', progress: 0 }
    files.value = next
  }
  try {
    const uploaded = await sendFile(pending)
    const at = files.value.findIndex((item) => item.id === pending.id)
    if (at >= 0) {
      const next = files.value.slice()
      next[at] = uploaded
      files.value = next
    }
    error.value = ''
  } catch (err) {
    if ((err as Error).message === 'prevented') {
      currentId = null
      queueTick()
      return
    }
    const message = err instanceof Error ? err.message : uploadText('uploadFailed')
    const failItem = { ...pending, state: 'error' as const, error: message }
    const failFiles = files.value.map((row) => (row.id === pending.id ? failItem : row))
    const failValue = formValueOf(failFiles)
    await emitEvent(
      'fail',
      {
        item: failItem,
        error: err,
        path: failItem.name,
        file: multiple.value ? failFiles.map(fileEventSnapshot) : fileEventSnapshot(failItem),
      },
      { value: failValue, files: failFiles },
    )
    const at = files.value.findIndex((item) => item.id === pending.id)
    if (at >= 0) {
      const next = files.value.slice()
      next[at] = failItem
      files.value = next
    }
    error.value = message
  }
  currentId = null
  queueTick()
}

async function startUpload(retry = false) {
  if (uploading.value) return
  if (retry) {
    files.value = files.value.map((item) =>
      item.state === 'error' ? { ...item, state: 'pending', progress: 0, error: undefined } : item,
    )
  }
  if (!files.value.some((item) => item.state === 'pending')) return
  uploading.value = true
  queueTick()
}

function validatePendingSubmit(): boolean | string | Promise<boolean | string> {
  if (cropFile.value) {
    return new Promise<boolean | string>((resolve) => {
      pendingSubmitResolvers.add(resolve)
      cropperRef.value?.confirm()
    })
  }
  if (!hasPending.value && !uploading.value) {
    const failed = files.value.find((item) => item.state === 'error')
    return failed ? failed.error || uploadText('uploadFailed') : true
  }
  return new Promise<boolean | string>((resolve) => {
    pendingSubmitResolvers.add(resolve)
    if (!uploading.value) void startUpload()
  })
}

function stopUpload() {
  uploading.value = false
}

function toggleUpload() {
  if (uploading.value) stopUpload()
  else void startUpload()
}

function fileHref(item: FileItem): string | undefined {
  const url = fileItemUrl(item, props.schema)
  if (typeof downloadUrl.value === 'boolean' && !downloadUrl.value) return undefined
  if (typeof url !== 'string' || !url) return undefined
  if (typeof downloadUrl.value === 'string' && downloadUrl.value && !downloadUrl.value.includes('$')) {
    return `${downloadUrl.value}${url}`
  }
  return url
}

function onClickFile(item: FileItem, event: Event) {
  event.preventDefault()
  event.stopPropagation()
  const href = fileHref(item)
  if (href && typeof window !== 'undefined') window.open(href, '_blank', 'noopener')
}

function downloadTpl(event: Event) {
  event.preventDefault()
  event.stopPropagation()
  const api = templateUrl.value
  if (!api) return
  const url = typeof api === 'string' ? filterTpl(api, viewData.value) : filterTpl(String(api.url || ''), viewData.value)
  if (url && typeof window !== 'undefined') window.open(url, '_blank', 'noopener')
}

function setData(values: Record<string, unknown>) {
  const next = name.value && Object.prototype.hasOwnProperty.call(values, name.value) ? values[name.value] : values.value
  if (next === undefined) return
  hydrate(next)
}

async function doAction(raw: unknown) {
  const action = raw as { actionType?: string; value?: unknown; args?: { value?: unknown } }
  const type = action?.actionType
  if (type === 'clear') {
    await clearFiles()
    return
  }
  if (type === 'setValue') {
    hydrate(action.args?.value ?? action.value)
  }
}

function validateField(): boolean | string | Promise<boolean | string> {
  const normalize = (result: boolean | string) => {
    if (result === true || result == null) return true
    if (result === false) return uploadText('uploadFailed')
    return result
  }
  const result = validatePendingSubmit()
  if (result && typeof (result as Promise<boolean | string>).then === 'function') {
    return (result as Promise<boolean | string>).then(normalize)
  }
  return normalize(result as boolean | string)
}

function makeApi(apiName: string) {
  return {
    name: apiName,
    setData,
    doAction,
    validateControl: validateField,
    getValue: () => currentFormValue(),
    getData: () => (name.value ? { value: currentFormValue(), [name.value]: currentFormValue() } : { value: currentFormValue() }),
  }
}

const scopedId = String(props.schema.id || '')
const apis = [
  scopedId ? makeApi(scopedId) : null,
  name.value && name.value !== scopedId ? makeApi(name.value) : null,
].filter(Boolean) as ReturnType<typeof makeApi>[]
for (const api of apis) scoped?.register(api)
onBeforeUnmount(() => {
  form?.unregisterPendingValidator?.(pendingValidationKey)
  settlePendingSubmit(uploadText('uploadPending'))
  for (const api of apis) scoped?.unregister(api)
  for (const url of previewUrls) URL.revokeObjectURL(url)
  previewUrls.clear()
})

watch(
  () => currentFormValue(),
  (raw) => {
    if (raw === emitValue.value) return
    hydrate(raw)
  },
)

watch(
  () => [props.schema.crop, multiple.value] as const,
  ([crop, many]) => {
    if (crop && many) env.alert(env.translate('Image.configError'))
  },
  { immediate: true },
)

onMounted(() => {
  form?.registerPendingValidator?.(pendingValidationKey, validatePendingSubmit)
  pristine.value = currentFormValue()
  hydrate(pristine.value)
  if (initAutoFill.value) syncAutoFill()
  if (imageMode.value && props.schema.initCrop && files.value.length) editImage(0)
})
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-file" :class="{ 'is-disabled': disabled }">
      <input
        ref="inputEl"
        hidden
        type="file"
        :accept="accept"
        :capture="captureAttr"
        :disabled="disabled"
        :multiple="multiple"
        @change="onNativeChange"
        @click.stop
      >
      <template v-if="!imageMode">
      <a
        v-if="templateUrl"
        class="vamis-file__tpl"
        href="#"
        @click="downloadTpl"
      >
        {{ uploadText('downloadTemplate') }}
      </a>
      <div
        class="vamis-file__dropzone"
        :class="{
          'is-empty': !files.length,
          'is-active': dragging,
          disabled: selectDisabled,
        }"
        @dragover.prevent="!selectDisabled && (dragging = true)"
        @dragleave="dragging = false"
        @drop="onDrop"
      >
        <div
          v-if="drag || dragging"
          class="vamis-file__tip"
          @click="openPicker"
        >
          <VamisIcon name="cloud-upload" class="vamis-file__cloud" />
          <span>{{ uploadText('dragHere') }}<span class="vamis-file__tip-click">{{ uploadText('clickUpload') }}</span></span>
          <div v-if="schema.documentLink" class="vamis-file__help">
            <a :href="String(schema.documentLink)" @click.stop>{{ documentation }}</a>
          </div>
          <div v-if="maxSize" class="vamis-file__size">{{ sizeLimitTip() }}</div>
        </div>
        <Button
          v-else
          type="button"
          variant="enhance"
          class="vamis-file__select"
          :class="resolveClassName(schema.btnClassName, viewData)"
          :disabled="selectDisabled"
          @click="openPicker"
        >
          <VamisIcon name="upload" class="vamis-file__upload" />
          <span>{{ btnLabel }}</span>
        </Button>
      </div>
      <div v-if="maxSize && !drag" class="vamis-file__size">{{ sizeLimitTip() }}</div>
      <ul v-if="files.length" class="vamis-file__list">
        <li v-for="(item, index) in files" :key="item.id">
          <div
            class="vamis-file__item"
            :class="{ 'is-invalid': item.state === 'invalid' || item.state === 'error' }"
            :data-tooltip="item.state === 'invalid' || item.state === 'error' ? item.error : fileItemName(item, schema)"
            data-position="top"
            data-tooltip-theme="light"
            data-tooltip-arrow
            :data-tooltip-class="item.state === 'invalid' || item.state === 'error' ? 'vamis-file-tooltip is-invalid' : 'vamis-file-tooltip'"
          >
            <span class="vamis-file__icon">
              <VamisIcon name="file" />
            </span>
            <a
              v-if="fileHref(item)"
              class="vamis-file__name"
              href="#"
              @click="onClickFile(item, $event)"
            >{{ fileItemName(item, schema) }}</a>
            <span v-else class="vamis-file__name">{{ fileItemName(item, schema) }}</span>
            <a
              v-if="!disabled"
              class="vamis-file__clear"
              href="#"
              :data-tooltip="uploadText('remove')"
              data-position="left"
              @click.prevent="removeFile(index)"
            >
              <VamisClose />
            </a>
          </div>
          <div v-if="item.state === 'uploading'" class="vamis-file__progress">
            <div class="vamis-file__bar"><span :style="{ width: `${Math.round((item.progress || 0) * 100)}%` }" /></div>
            <span>{{ Math.round((item.progress || 0) * 100) }}%</span>
          </div>
        </li>
      </ul>
      <div v-if="failedCount" class="vamis-file__sum">
        <span>{{ uploadText('summaryFilePrefix', { uploaded: uploadedCount, failed: failedCount }) }}</span>
        <a href="#" @click.prevent="startUpload(true)">{{ uploadText('retryUpload') }}</a>
        <span>{{ uploadText('summaryFileSuffix') }}</span>
      </div>
      <Button
        v-if="!autoUpload && !hideUploadButton && files.length"
        type="button"
        variant="outline"
        class="vamis-file__upload-btn"
        :class="imageMode ? undefined : resolveClassName(schema.btnUploadClassName, viewData)"
        :disabled="!hasPending && !uploading"
        @click="toggleUpload"
      >
        {{ uploading ? uploadText('pauseUpload') : uploadText('startUpload') }}
      </Button>
      </template>
      <template v-else>
        <ImageCropper
          v-if="cropFile && cropOptions"
          ref="cropperRef"
          :src="String(cropFile.preview || '')"
          :options="cropOptions"
          :format="cropFormat"
          :quality="cropQuality"
          :file-name="cropFileName"
          @confirm="onCropped"
          @cancel="cancelCrop"
        />
        <div
          v-else
          class="vamis-image-control"
          :class="{ 'is-disabled': disabled, 'is-active': dragging }"
          @dragover.prevent="!selectDisabled && (dragging = true)"
          @dragleave="dragging = false"
          @drop.prevent="onDrop"
        >
          <div v-if="files.length" class="vamis-image-control__list">
            <div
              v-for="(item, index) in files"
              :key="item.id"
              class="vamis-image-control__item"
              :class="[
                {
                  'is-invalid': item.state === 'invalid' || item.state === 'error',
                  'is-uploading': item.state === 'uploading',
                  'is-dragging': dragIndex === index,
                  'is-fixed-size': schema.fixedSize === true,
                },
                fixedSizeClass,
              ]"
              :style="frameImageStyle"
              :draggable="imageDraggable && !disabled"
              :data-tooltip="imageDraggable ? imageDraggableTip : undefined"
              @dragstart="onImageDragStart(index, $event)"
              @dragover.prevent
              @drop.prevent="onImageDrop(index, $event)"
              @dragend="onImageDragEnd"
            >
              <img
                v-if="imageSrcOf(item)"
                class="vamis-image-control__img"
                :class="[imageClass, schema.fixedSize === true ? 'is-fixed-thumb' : '']"
                :src="imageSrcOf(item)"
                :alt="String(item.name || '')"
                @click="openImage(item)"
              >
              <div v-else class="vamis-image-control__fallback">
                <span class="vamis-image-control__fallback-name">{{ item.name || uploadText('imagePlaceholderName') }}</span>
                <small v-if="item.error" class="vamis-image-control__fallback-error">{{ item.error }}</small>
              </div>
              <div v-if="item.state === 'uploading'" class="vamis-image-control__progress">
                <i :style="{ width: `${Math.round((item.progress || 0) * 100)}%` }" />
              </div>
              <span
                v-if="item.error && item.state !== 'uploading'"
                class="vamis-image-control__error"
              >{{ item.error }}</span>
              <a
                v-if="showRecrop"
                href="#"
                class="vamis-image-control__recrop"
                :data-tooltip="env.translate('Image.crop')"
                data-position="bottom"
                @click.prevent.stop="editImage(index)"
              >
                <VamisIcon name="pencil" />
              </a>
              <a
                v-if="!disabled"
                href="#"
                class="vamis-image-control__remove"
                :data-tooltip="uploadText('remove')"
                data-position="left"
                @click.prevent="removeFile(index)"
              >
                <VamisClose />
              </a>
            </div>
          </div>
          <label
            v-if="canAddImage"
            ref="addEl"
            class="vamis-image-control__add"
            :class="[{ 'is-disabled': selectDisabled, 'is-fixed-size': schema.fixedSize === true }, fixedSizeClass]"
            :style="frameImageStyle"
            @click.prevent="openPicker"
          >
            <img
              v-if="frameImageSrc"
              :src="frameImageSrc"
              class="vamis-image-control__frame"
              :class="{ 'is-fixed-thumb': schema.fixedSize === true }"
              alt=""
              @load="onFrameImageLoad"
            >
            <VamisIcon name="plus-fine" class="vamis-image-control__plus" />
            <span class="vamis-image-control__add-text">
              <SchemaRenderer
                v-for="(node, i) in uploadTextSchemas"
                :key="i"
                :schema="node"
                :extra-data="viewData"
              />
              <template v-if="!uploadTextSchemas.length">{{ uploadLabel }}</template>
            </span>
          </label>
          <div v-if="maxSize" class="vamis-file__size">{{ sizeLimitTip() }}</div>
          <div v-if="failedCount" class="vamis-file__sum">
            <span>{{ uploadText('summaryImagePrefix', { uploaded: uploadedCount, failed: failedCount }) }}</span>
            <a href="#" @click.prevent="startUpload(true)">{{ uploadText('retryUpload') }}</a>
            <span>{{ uploadText('summaryImageSuffix') }}</span>
          </div>
          <Button
            v-if="!autoUpload && !hideUploadButton && files.length"
            type="button"
            variant="outline"
            class="vamis-file__upload-btn"
            :class="imageMode ? undefined : resolveClassName(schema.btnUploadClassName, viewData)"
            :disabled="!hasPending && !uploading"
            @click="toggleUpload"
          >
            {{ uploading ? uploadText('pauseUpload') : uploadText('startUpload') }}
          </Button>
        </div>
      </template>
    </div>
    <ImageGallery
      v-if="galleryOpen"
      :items="galleryItems"
      :index="galleryIndex"
      @close="galleryOpen = false"
    />
  </FormItem>
</template>
