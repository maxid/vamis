<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { VamisIcon } from '@maxid-open/vamis-ui'
import {
  createVamisEvent,
  dataMapping,
  eventEvalData,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { INPUT_EXCEL_RUNTIME_LOCALES } from './InputExcel.locale'
import FormItem from '../FormItem.vue'

type ExcelState = 'pending' | 'parsed' | 'error'
interface ExcelFileItem {
  id: string
  name: string
  file: File
  state: ExcelState
  error?: string
  data?: unknown
}

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const data = useData()
const env = useEnv()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()
registerComponentRuntimeLocales(INPUT_EXCEL_RUNTIME_LOCALES)

function excelText(suffix: string, data?: Record<string, unknown>): string {
  return translateComponentRuntime(env, `InputExcel.runtime.${suffix}`, { data })
}

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const pristine = name.value ? fieldApi.getValue(name.value) : props.schema.value
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const multiple = computed(() => props.schema.multiple === true)
const maxLength = computed(() => {
  const n = Number(props.schema.maxLength)
  return Number.isFinite(n) && n > 0 ? n : 0
})
const rawValue = computed(() => (name.value ? fieldApi.getValue(name.value) : props.schema.value))
const placeholder = computed(() =>
  props.schema.placeholder != null && props.schema.placeholder !== ''
    ? String(props.schema.placeholder)
    : excelText('placeholder'),
)
const files = ref<ExcelFileItem[]>([])
const dragActive = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
let seq = 0

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function pickFiles() {
  if (locked.value) return
  fileInput.value?.click()
}

function onInputChange(event: Event) {
  const list = (event.target as HTMLInputElement).files
  if (list) void handleFiles(Array.from(list))
  ;(event.target as HTMLInputElement).value = ''
}

function onDragOver(event: DragEvent) {
  if (locked.value) return
  event.preventDefault()
  dragActive.value = true
}

function onDragLeave() {
  dragActive.value = false
}

function onDrop(event: DragEvent) {
  dragActive.value = false
  if (locked.value) return
  event.preventDefault()
  const list = event.dataTransfer?.files
  if (list?.length) void handleFiles(Array.from(list))
}

function updateFile(id: string, patch: Partial<ExcelFileItem>) {
  files.value = files.value.map((item) => (item.id === id ? { ...item, ...patch } : item))
}

function remainingSlots() {
  if (!maxLength.value) return Number.POSITIVE_INFINITY
  return Math.max(maxLength.value - files.value.length, 0)
}

async function handleFiles(picked: File[]) {
  if (!picked.length || locked.value) return
  if (!multiple.value) {
    files.value = []
  } else {
    const slots = remainingSlots()
    if (slots <= 0) return
    picked = picked.slice(0, slots)
  }
  const added: ExcelFileItem[] = picked.map((file) => ({
    id: `excel-${Date.now()}-${seq++}`,
    name: file.name,
    file,
    state: 'pending',
  }))
  files.value = [...files.value, ...added]
  await Promise.all(added.map((item) => processExcelFile(item.file, item.id)))
  await updateFormValue()
}

function richTextToPlain(value: any): string {
  if (!value || !Array.isArray(value.richText)) return ''
  return value.richText.map((part: any) => String(part?.text ?? '')).join('')
}

function plainCell(cellValue: any, ExcelJS: any, cell: any): unknown {
  const ValueType = ExcelJS?.ValueType
  if (cell.type === ValueType?.Hyperlink) {
    let link = cell.value?.hyperlink
    if (typeof link === 'string' && link.startsWith('mailto:')) link = link.substring(7)
    return link
  }
  if (cell.type === ValueType?.Formula) return cell.value?.result
  if (cell.type === ValueType?.RichText) return richTextToPlain(cell.value)
  if (cell.type === ValueType?.Error) return ''
  if (isPlainObject(cellValue) && 'hyperlink' in cellValue) {
    const link = String((cellValue as any).hyperlink ?? '')
    return link.startsWith('mailto:') ? link.substring(7) : link
  }
  if (isPlainObject(cellValue) && 'result' in cellValue) return (cellValue as any).result
  if (isPlainObject(cellValue) && 'richText' in cellValue) return richTextToPlain(cellValue)
  if (cellValue instanceof Date) return cellValue
  return cellValue
}

function readWorksheet(worksheet: any, plainText: boolean, ExcelJS: any): any[] {
  const result: any[] = []
  const parseMode = String(props.schema.parseMode || 'object')
  const includeEmpty = props.schema.includeEmpty !== false
  if (parseMode === 'array') {
    worksheet.eachRow((row: any) => {
      let values: any[] = Array.isArray(row.values) ? row.values.slice(1) : []
      if (plainText) values = values.map((item) => plainCell(item, ExcelJS, { type: undefined, value: item }))
      result.push(values)
    })
    return result
  }
  let firstRowValues: any[] = []
  worksheet.eachRow((row: any, rowNumber: number) => {
    if (rowNumber === 1) {
      firstRowValues = (row.values ?? []).map((item: any) =>
        item && typeof item === 'object' && Array.isArray(item.richText) ? richTextToPlain(item) : item,
      )
      return
    }
    const record: Record<string, unknown> = {}
    if (includeEmpty) {
      firstRowValues.forEach((item, index) => {
        if (index > 0 && item != null && item !== '') record[String(item)] = ''
      })
    }
    row.eachCell((cell: any, colNumber: number) => {
      const key = firstRowValues[colNumber]
      if (!key) return
      record[String(key)] = plainText ? plainCell(cell.value, ExcelJS, cell) : cell.value
    })
    result.push(record)
  })
  return result
}

function readImages(worksheet: any, workbook: any): string[] {
  const images = typeof worksheet.getImages === 'function' ? worksheet.getImages() : []
  const out: string[] = []
  for (const image of images) {
    const media = workbook.getImage(Number(image.imageId))
    if (!media?.buffer) continue
    const bytes = new Uint8Array(media.buffer)
    let binary = ''
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    }
    const base64 = typeof btoa === 'function' ? btoa(binary) : ''
    if (props.schema.imageDataURI === false) out.push(base64)
    else out.push(`data:image/${media.extension || 'png'};base64,${base64}`)
  }
  return out
}

function parseWorkbook(workbook: any, ExcelJS: any): unknown {
  const plainText = props.schema.plainText !== false
  const allSheets = props.schema.allSheets === true
  const parseImage = props.schema.parseImage === true
  if (allSheets) {
    const sheets: any[] = []
    workbook.eachSheet((worksheet: any) => {
      if ((worksheet.state || 'visible') === 'hidden') return
      const sheet: Record<string, unknown> = {
        sheetName: worksheet.name,
        data: readWorksheet(worksheet, plainText, ExcelJS),
      }
      if (parseImage) sheet.images = readImages(worksheet, workbook)
      sheets.push(sheet)
    })
    return sheets
  }
  const worksheet = workbook.worksheets.find((sheet: any) => sheet.state !== 'hidden')
  if (!worksheet) return []
  const rows = readWorksheet(worksheet, plainText, ExcelJS)
  return parseImage ? { data: rows, images: readImages(worksheet, workbook) } : rows
}

async function processExcelFile(file: File, id: string) {
  if (!file.name.toLowerCase().endsWith('.xlsx') && !file.name.toLowerCase().endsWith('.xls')) {
    updateFile(id, { state: 'error', error: excelText('unsupportedType') })
    return
  }
  if (file.name.toLowerCase().endsWith('.xls')) {
    updateFile(id, { state: 'error', error: excelText('xlsUnsupported') })
    return
  }
  try {
    const buffer = await file.arrayBuffer()
    const ExcelJSModule: any = await import('exceljs')
    const ExcelJS = ExcelJSModule.default || ExcelJSModule
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(buffer)
    const parsed = parseWorkbook(workbook, ExcelJS)
    updateFile(id, { state: 'parsed', data: parsed, error: '' })
  } catch (error) {
    updateFile(id, {
      state: 'error',
      error: error instanceof Error ? error.message : excelText('parseError'),
    })
  }
}

function currentFormValue(): unknown {
  const parsed = files.value.filter((file) => file.state === 'parsed')
  if (!parsed.length) return undefined
  if (multiple.value) {
    return parsed.map((file) => {
      const fileData = Array.isArray(file.data) ? file.data : [file.data]
      return {
        fileName: file.name,
        data: fileData.map((sheet: any) => {
          const sheetData: Record<string, unknown> = {
            sheetName: sheet && typeof sheet === 'object' && 'sheetName' in sheet ? sheet.sheetName : 'Sheet1',
            data: sheet && typeof sheet === 'object' && 'data' in sheet ? sheet.data : sheet,
          }
          if (props.schema.parseImage === true && sheet && sheet.images) sheetData.images = sheet.images
          return sheetData
        }),
      }
    })
  }
  const file = parsed[0]
  if (props.schema.allSheets === true) {
    if (props.schema.parseImage === true) return file.data
    return Array.isArray(file.data) ? file.data : [file.data]
  }
  if (props.schema.parseImage === true) {
    return file.data && typeof file.data === 'object' && 'data' in (file.data as any)
      ? (file.data as any).data
      : file.data
  }
  return file.data
}

async function emitEvent(eventName: string, value: unknown): Promise<boolean> {
  const payload = { ...data.value, value, ...(name.value ? { [name.value]: value } : {}) }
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
  if (!isPlainObject(autoFill) || 'api' in autoFill) return
  const parsed = files.value.filter((file) => file.state === 'parsed')
  if (!parsed.length) return
  const last = parsed[parsed.length - 1]
  const mapping: Record<string, unknown> = { ...autoFill }
  if (name.value) delete mapping[name.value]
  const context = multiple.value
    ? {
        items: parsed.map((file) => ({ filename: file.name, data: file.data })),
        currentFile: { filename: last.name, data: last.data },
      }
    : { filename: last.name }
  const filled = dataMapping(mapping as never, context) as Record<string, unknown>
  for (const [key, val] of Object.entries(filled || {})) {
    if (key) fieldApi.setValue(key, val)
  }
}

async function updateFormValue() {
  const next = currentFormValue()
  if (!next && files.value.every((file) => file.state !== 'parsed')) {
    await emitEvent('change', next)
    if (name.value) fieldApi.setValue(name.value, next)
    return
  }
  if (!(await emitEvent('change', next))) return
  if (name.value) fieldApi.setValue(name.value, next)
  syncAutoFill()
}

function removeFile(item: ExcelFileItem) {
  files.value = files.value.filter((file) => file.id !== item.id)
  void updateFormValue()
}

watch(
  () => rawValue.value,
  (next) => {
    if (!next && files.value.length) files.value = []
  },
)

async function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  const type = action?.actionType
  if (type === 'clear') {
    files.value = []
    if (name.value) fieldApi.setValue(name.value, '')
    return
  }
  if (type === 'reset') {
    files.value = []
    const resetValue = props.schema.resetValue !== undefined ? props.schema.resetValue : pristine
    if (name.value) fieldApi.setValue(name.value, resetValue ?? '')
    return
  }
  if (type === 'setValue' && name.value) {
    fieldApi.setValue(name.value, action.args?.value ?? action.value)
  }
}

function makeApi(id: string) {
  return {
    name: id,
    setData(values: Record<string, unknown>) {
      if (!values || typeof values !== 'object') return
      const next =
        name.value && Object.prototype.hasOwnProperty.call(values, name.value) ? values[name.value] : values.value
      if (next === undefined) return
      if (name.value) fieldApi.setValue(name.value, next)
    },
    doAction,
    getValue: () => rawValue.value,
    getData: () => ({ value: rawValue.value, ...(name.value ? { [name.value]: rawValue.value } : {}) }),
  }
}
const scopedId = String(props.schema.id || '')
const apis = [
  scopedId ? makeApi(scopedId) : null,
  name.value && name.value !== scopedId ? makeApi(name.value) : null,
].filter(Boolean) as ReturnType<typeof makeApi>[]
for (const api of apis) scoped?.register(api as never)
onBeforeUnmount(() => {
  for (const api of apis) scoped?.unregister(api as never)
})
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-excel-control" :class="{ 'is-single': !multiple, 'is-multiple': multiple }">
      <input
        ref="fileInput"
        class="vamis-excel-control__input"
        type="file"
        accept=".xlsx,.xls"
        :multiple="multiple"
        :disabled="disabled || schema.disabled === true"
        @change="onInputChange"
      >
      <template v-if="!multiple">
        <div class="vamis-excel-control__container">
          <div
            class="vamis-excel-control__dropzone"
            :class="{ 'is-disabled': locked }"
            tabindex="0"
            @click="pickFiles"
            @keydown.enter.prevent="pickFiles"
            @dragover="onDragOver"
            @dragleave="onDragLeave"
            @drop="onDrop"
          >
            <p v-if="files.length && files[0].state === 'parsed'">
              {{ excelText('parsed', { filename: files[0].name }) }}
            </p>
            <p v-else-if="files.length && files[0].state === 'error'">{{ files[0].error }}</p>
            <p v-else>{{ placeholder }}</p>
          </div>
        </div>
      </template>
      <template v-else>
        <div class="vamis-excel-control__container">
          <div
            class="vamis-excel-control__dropzone"
            :class="{
              'is-disabled': locked || (maxLength > 0 && files.length >= maxLength),
              'is-active': dragActive,
              'is-empty': !files.length,
            }"
            @click="pickFiles"
            @dragover="onDragOver"
            @dragleave="onDragLeave"
            @drop="onDrop"
          >
            <div class="vamis-excel-control__accept-tip">
              <p>{{ dragActive ? excelText('dragDrop') : placeholder }}</p>
            </div>
          </div>
          <ul v-if="files.length" class="vamis-excel-control__list">
            <li v-for="file in files" :key="file.id">
              <div
                class="vamis-excel-control__item-info"
                :class="{ 'is-invalid': file.state === 'error' }"
              >
                <span class="vamis-excel-control__item-icon">
                  <VamisIcon name="file" />
                </span>
                <span class="vamis-excel-control__item-name">{{ file.name }}</span>
                <button
                  v-if="!locked"
                  type="button"
                  class="vamis-excel-control__clear"
                  :aria-label="env.translate('Select.clear')"
                  @click.stop="removeFile(file)"
                >
                  <VamisIcon name="close" />
                </button>
              </div>
              <div v-if="file.state === 'pending'" class="vamis-excel-control__progress">
                <p>{{ excelText('parsing') }}</p>
              </div>
              <div v-else-if="file.state === 'error'" class="vamis-excel-control__progress">
                <p>{{ file.error }}</p>
              </div>
            </li>
          </ul>
        </div>
      </template>
    </div>
  </FormItem>
</template>
