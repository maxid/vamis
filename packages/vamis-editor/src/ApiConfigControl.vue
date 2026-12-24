<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject } from '@maxid-open/vamis-core'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
} from '@maxid-open/vamis-ui'

const props = defineProps<{
  schema: SchemaObject
}>()

const data = useData()
const host = useValueHost()

const value = computed(() =>
  props.schema.name ? getByPath(data.value, props.schema.name) : undefined,
)

function urlOf(source: unknown): string {
  if (typeof source === 'string') return source
  if (source && typeof source === 'object' && !Array.isArray(source)) {
    const url = (source as Record<string, unknown>).url
    return url == null ? '' : String(url)
  }
  return ''
}

const urlDraft = ref(urlOf(value.value))
let lastEmittedUrl: string | null = null

watch(
  () => urlOf(value.value),
  (next) => {
    if (lastEmittedUrl !== null && next === lastEmittedUrl) return
    lastEmittedUrl = null
    urlDraft.value = next
  },
)

function onUrlInput(raw: string | number) {
  const next = String(raw)
  urlDraft.value = next
  lastEmittedUrl = next
  const current = value.value
  if (props.schema.name) {
    if (current && typeof current === 'object' && !Array.isArray(current)) {
      host?.setValue(props.schema.name, { ...(current as Record<string, unknown>), url: next })
    } else {
      host?.setValue(props.schema.name, next)
    }
  }
}

const dialogOpen = ref(false)
const draftUrl = ref('')
const draftMethod = ref('get')
const draftData = ref('')
const draftHeaders = ref('')
const draftQs = ref('')
const dataError = ref('')
const headersError = ref('')
const qsError = ref('')

function formatJsonDraft(source: unknown): string {
  if (source === undefined || source === null) return ''
  try {
    return JSON.stringify(source, null, 2)
  } catch {
    return String(source)
  }
}

function clearErrors() {
  dataError.value = ''
  headersError.value = ''
  qsError.value = ''
}

function openDialog() {
  const current = value.value
  if (typeof current === 'string') {
    draftUrl.value = current
    draftMethod.value = 'get'
    draftData.value = ''
    draftHeaders.value = ''
    draftQs.value = ''
  } else if (current && typeof current === 'object' && !Array.isArray(current)) {
    const obj = current as Record<string, unknown>
    draftUrl.value = urlOf(obj)
    draftMethod.value = String(obj.method || 'get').toLowerCase()
    draftData.value = formatJsonDraft(obj.data)
    draftHeaders.value = formatJsonDraft(obj.headers)
    draftQs.value = formatJsonDraft(obj.qs)
  } else {
    draftUrl.value = ''
    draftMethod.value = 'get'
    draftData.value = ''
    draftHeaders.value = ''
    draftQs.value = ''
  }
  clearErrors()
  dialogOpen.value = true
}

function closeDialog() {
  dialogOpen.value = false
}

function parseJsonObject(
  text: string,
  errorRef: { value: string },
): { ok: true; value?: Record<string, unknown> } | { ok: false } {
  errorRef.value = ''
  const trimmed = text.trim()
  if (!trimmed) return { ok: true }
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    errorRef.value = 'JSON 格式错误'
    return { ok: false }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    errorRef.value = 'JSON 格式错误（需为对象）'
    return { ok: false }
  }
  return { ok: true, value: parsed as Record<string, unknown> }
}

function confirmDialog() {
  const dataResult = parseJsonObject(draftData.value, dataError)
  const headersResult = parseJsonObject(draftHeaders.value, headersError)
  const qsResult = parseJsonObject(draftQs.value, qsError)
  if (!dataResult.ok || !headersResult.ok || !qsResult.ok) return

  const url = draftUrl.value.trim()
  const method = draftMethod.value
  let output: string | Record<string, unknown>
  if (method === 'get' && !dataResult.value && !headersResult.value && !qsResult.value) {
    output = url
  } else {
    const obj: Record<string, unknown> = { url, method }
    if (dataResult.value) obj.data = dataResult.value
    if (headersResult.value) obj.headers = headersResult.value
    if (qsResult.value) obj.qs = qsResult.value
    output = obj
  }
  if (props.schema.name) host?.setValue(props.schema.name, output)
  closeDialog()
}
</script>

<template>
  <div
    class="vamis-editor-api-field vamis-form-item vamis-form-item--horizontal"
    data-panel-control="api-config-control"
    :data-name="schema.name"
  >
    <div class="vamis-form-item__label">{{ schema.label }}</div>
    <div class="vamis-form-item__value">
      <div class="vamis-editor-api-field__row">
        <Input
          :model-value="urlDraft"
          class="vamis-editor-api-url min-w-0 flex-1"
          :placeholder="String(schema.placeholder || 'http://')"
          aria-label="接口地址输入"
          data-field="url"
          @update:model-value="onUrlInput"
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          class="vamis-editor-api-settings shrink-0 px-2"
          aria-label="配置接口"
          title="配置接口"
          @click="openDialog"
        >
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path
              d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
            />
          </svg>
        </Button>
      </div>
    </div>

    <Dialog :open="dialogOpen" @update:open="(open: boolean) => { if (!open) closeDialog() }">
      <DialogContent class="vamis-editor-api-dialog max-w-xl" :aria-describedby="undefined">
        <DialogHeader>
          <DialogTitle>接口配置</DialogTitle>
        </DialogHeader>
        <div class="vamis-editor-api-dialog__body space-y-3 px-6 py-4">
          <div class="space-y-1.5">
            <Label>接口地址</Label>
            <Input
              v-model="draftUrl"
              data-field="url"
              aria-label="接口地址"
              placeholder="http://"
            />
          </div>
          <div class="space-y-1.5">
            <Label>请求方法</Label>
            <select
              v-model="draftMethod"
              data-field="method"
              aria-label="请求方法"
              class="border-input bg-card h-[var(--control-h)] w-full rounded border px-2.5 text-sm"
            >
              <option value="get">GET</option>
              <option value="post">POST</option>
              <option value="put">PUT</option>
              <option value="delete">DELETE</option>
            </select>
          </div>
          <div class="space-y-1.5">
            <Label>请求参数 data</Label>
            <Textarea
              v-model="draftData"
              data-field="data"
              aria-label="请求参数 data"
              placeholder="{ }"
              class="min-h-20 font-mono text-xs"
              :class="dataError ? 'border-destructive' : ''"
            />
            <p v-if="dataError" class="text-destructive text-xs" data-error-for="data">{{ dataError }}</p>
          </div>
          <div class="space-y-1.5">
            <Label>请求头 headers</Label>
            <Textarea
              v-model="draftHeaders"
              data-field="headers"
              aria-label="请求头 headers"
              placeholder="{ }"
              class="min-h-20 font-mono text-xs"
              :class="headersError ? 'border-destructive' : ''"
            />
            <p v-if="headersError" class="text-destructive text-xs" data-error-for="headers">{{ headersError }}</p>
          </div>
          <div class="space-y-1.5">
            <Label>URL参数 qs</Label>
            <Textarea
              v-model="draftQs"
              data-field="qs"
              aria-label="URL参数 qs"
              placeholder="{ }"
              class="min-h-20 font-mono text-xs"
              :class="qsError ? 'border-destructive' : ''"
            />
            <p v-if="qsError" class="text-destructive text-xs" data-error-for="qs">{{ qsError }}</p>
          </div>
        </div>
        <DialogFooter class="px-6 pb-4">
          <Button type="button" variant="outline" data-action="cancel" @click="closeDialog">取消</Button>
          <Button type="button" data-action="confirm" @click="confirmDialog">确定</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
