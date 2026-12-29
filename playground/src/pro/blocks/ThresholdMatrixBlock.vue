<script setup lang="ts">
import { computed, onBeforeUnmount, ref, type PropType } from 'vue'
import { dataMapping, useData, useScoped, type PlainObject, type SchemaObject } from '@maxid-open/vamis-core'
import { resolveBlockProps, useBlockValue } from '@maxid-open/vamis/blocks'
import { THRESHOLD_DEFAULT_ROWS, type ThresholdRow } from './threshold-matrix'

const props = defineProps({
  schema: { type: Object as PropType<SchemaObject>, required: true },
})

const data = useData()
const scoped = useScoped()
const valueApi = useBlockValue(() => props.schema)

const schemaProps = computed(() => resolveBlockProps(props.schema, data.value))
const maxLimit = computed(() => {
  const raw = Number(schemaProps.value.max ?? props.schema.max ?? 100)
  return Number.isFinite(raw) && raw > 0 ? raw : 100
})
const unit = computed(() => String(schemaProps.value.unit ?? props.schema.unit ?? ''))
const maxItems = computed(() => {
  const n = Number(props.schema.maxItems ?? 0)
  return Number.isFinite(n) && n > 0 ? n : 0
})
const isRequired = computed(() => props.schema.required === true)

const rows = computed<ThresholdRow[]>(() => {
  const raw = valueApi.value.value
  return Array.isArray(raw) ? (raw as ThresholdRow[]) : []
})

const localError = ref('')
const overLimitRows = computed(() => rows.value.filter((r) => Number(r.max) > maxLimit.value).length > 0)

const errorText = computed(() => {
  if (valueApi.error.value) return valueApi.error.value
  if (localError.value) return localError.value
  if (overLimitRows.value) return `阈值上限不能超过 ${maxLimit.value}${unit.value}`
  if (isRequired.value && rows.value.length === 0) return '阈值规则至少保留一条（必填）'
  return ''
})

const controlsDisabled = computed(() => valueApi.disabled.value || valueApi.readonly.value)
const addDisabled = computed(() => controlsDisabled.value || (maxItems.value > 0 && rows.value.length >= maxItems.value))

let customSeq = 0
const lastSubmittedMax = new Map<string, number>()
function defaultRows(): ThresholdRow[] {
  return THRESHOLD_DEFAULT_ROWS.map((r) => ({ ...r }))
}

function validateRows(list: ThresholdRow[]): string {
  if (isRequired.value && list.length === 0) return '阈值规则至少保留一条'
  if (maxItems.value > 0 && list.length > maxItems.value) return `最多保留 ${maxItems.value} 条阈值规则`
  return ''
}

async function commitRows(next: ThresholdRow[]): Promise<boolean> {
  const clean = next.map((r) => ({ ...r }))
  const ok = await valueApi.commit(clean, 'action')
  valueApi.flush()
  if (ok) localError.value = validateRows(clean)
  return ok
}

function onMaxChange(index: number, event: Event) {
  if (controlsDisabled.value) return
  const input = event.target as HTMLInputElement | null
  if (!input || input.value.trim() === '') return
  const num = Number(input.value)
  if (!Number.isFinite(num)) return
  const current = rows.value[index]
  if (!current || current.max === num) return
  const key = String(current.id || index)
  if (lastSubmittedMax.get(key) === num) return
  lastSubmittedMax.set(key, num)
  const next = rows.value.map((r, i) => (i === index ? { ...r, max: num } : { ...r }))
  void commitRows(next)
}

function addRow() {
  if (addDisabled.value) return
  customSeq += 1
  const next = [
    ...rows.value.map((r) => ({ ...r })),
    { id: `t-custom-${Date.now()}-${customSeq}`, label: `自定义规则${customSeq}`, min: 0, max: Math.min(80, maxLimit.value) },
  ]
  void commitRows(next)
}

function removeRow(index: number) {
  if (controlsDisabled.value) return
  void commitRows(rows.value.filter((_, i) => i !== index).map((r) => ({ ...r })))
}

async function doAction(action: unknown, actionData?: PlainObject): Promise<boolean> {
  const raw: PlainObject = typeof action === 'string'
    ? { actionType: action }
    : (action && typeof action === 'object' ? (action as PlainObject) : {})
  const type = String(raw.actionType || '')
  const baseData = actionData && typeof actionData === 'object' ? actionData : data.value
  const rawArgs: PlainObject = raw.args && typeof raw.args === 'object' && !Array.isArray(raw.args)
    ? (raw.args as PlainObject)
    : (raw.args !== undefined ? { value: raw.args } : {})
  const args = (dataMapping(rawArgs, baseData, false) || {}) as PlainObject

  if (type === 'resetThresholds') {
    await commitRows(defaultRows())
    return true
  }
  if (type === 'setValue') {
    const next = raw.value !== undefined ? raw.value : (args.value !== undefined ? args.value : args.thresholds)
    if (Array.isArray(next)) {
      await commitRows(next as ThresholdRow[])
      return true
    }
  }
  return false
}

const scopedApi = {
  get name() { return props.schema.name != null ? String(props.schema.name) : undefined },
  get id() { return props.schema.id != null ? String(props.schema.id) : undefined },
  get schema() { return props.schema as unknown as PlainObject },
  getData() {
    const list = rows.value
    return { value: list, [String(props.schema.name || 'thresholds')]: list }
  },
  setData(values: PlainObject) {
    if (!values || typeof values !== 'object') return
    const fieldName = String(props.schema.name || 'thresholds')
    const next = Object.prototype.hasOwnProperty.call(values, fieldName) ? values[fieldName] : values.value
    if (Array.isArray(next)) void commitRows(next as ThresholdRow[])
  },
  doAction: async (action: unknown, actionData?: PlainObject) => {
    await doAction(action, actionData)
  },
  validateControl() {
    return validateRows(rows.value) || true
  },
  validate() {
    return validateRows(rows.value) === ''
  },
}

let rootScoped = scoped
while (rootScoped?.parent) rootScoped = rootScoped.parent
rootScoped?.register(scopedApi)
onBeforeUnmount(() => {
  rootScoped?.unregister(scopedApi)
})
</script>

<template>
  <div data-block="demo-threshold-matrix" class="w-full min-w-0 space-y-2.5 text-sm text-card-foreground">
    <div v-if="valueApi.static.value" class="threshold-static rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-foreground">
      {{ rows.length ? rows.map((r) => `${r.label} ${r.min}-${r.max}${unit}`).join('；') : '暂无阈值规则' }}
    </div>
    <template v-else>
      <div class="space-y-2">
        <div
          v-for="(row, index) in rows"
          :key="row.id || index"
          class="threshold-row flex flex-wrap items-center gap-2 rounded-md border border-border bg-card px-3 py-2"
          :data-row-id="row.id"
          :data-row-index="index"
        >
          <span class="min-w-24 flex-1 text-xs font-medium text-foreground">{{ row.label }}</span>
          <span class="text-xs text-muted-foreground">下限 {{ row.min }}{{ unit }}</span>
          <label class="flex items-center gap-1 text-xs text-muted-foreground">
            上限
            <input
              type="number"
              class="threshold-max-input w-20 rounded border border-border bg-background px-2 py-1 text-xs text-foreground"
              :value="row.max"
              min="0"
              :max="maxLimit"
              :disabled="controlsDisabled"
              @input="onMaxChange(index, $event)"
              @change="onMaxChange(index, $event)"
            >
          </label>
          <span class="text-xs text-muted-foreground">{{ unit }}</span>
          <button
            type="button"
            class="threshold-remove-btn rounded border border-border px-2 py-1 text-xs text-foreground hover:bg-accent disabled:opacity-50"
            :disabled="controlsDisabled"
            @click="removeRow(index)"
          >删除</button>
        </div>
      </div>
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="threshold-add-btn rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          :disabled="addDisabled"
          @click="addRow"
        >新增规则</button>
        <span class="text-xs text-muted-foreground">上限范围 0–{{ maxLimit }}{{ unit }}<template v-if="maxItems">，最多 {{ maxItems }} 条</template></span>
      </div>
      <div
        v-if="errorText"
        class="threshold-error rounded-md bg-destructive/10 px-3 py-1.5 text-xs text-destructive"
        role="alert"
      >{{ errorText }}</div>
    </template>
  </div>
</template>
