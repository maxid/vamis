<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Checkbox } from '@maxid-open/vamis-ui'
import {
  createVamisEvent,
  eventEvalData,
  filterTpl,
  normalizeOptions,
  requestApi,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type OptionItem,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { MATRIX_CHECKBOXES_RUNTIME_LOCALES } from './MatrixCheckboxes.locale'
import FormItem from '../FormItem.vue'

type MatrixCell = Record<string, unknown> & { checked: boolean }

registerComponentRuntimeLocales(MATRIX_CHECKBOXES_RUNTIME_LOCALES)

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const data = useData()
const env = useEnv()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const pristine = name.value ? fieldApi.getValue(name.value) : props.schema.value
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const multiple = computed(() => props.schema.multiple !== false)
const singleSelectMode = computed(() => {
  const mode = String(props.schema.singleSelectMode || 'column')
  return ['cell', 'row', 'column'].includes(mode) ? mode : 'column'
})
const remoteRows = ref<OptionItem[] | null>(null)
const remoteColumns = ref<OptionItem[] | null>(null)
const loading = ref(false)
const loadError = ref('')

const columns = computed(() => remoteColumns.value ?? normalizeOptions(props.schema.columns))
const rows = computed(() => remoteRows.value ?? normalizeOptions(props.schema.rows))
const rawValue = computed(() => (name.value ? fieldApi.getValue(name.value) : props.schema.value))

function buildDefault(): MatrixCell[][] {
  return columns.value.map((column) =>
    rows.value.map((row) => ({ ...row, ...column, checked: false })),
  )
}

function mergeCell(x: number, y: number, item: unknown): MatrixCell {
  const base = { ...columns.value[x], ...rows.value[y], checked: false }
  const raw = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
  return { ...base, ...raw, checked: raw.checked === true } as MatrixCell
}

function normalize(raw: unknown): MatrixCell[][] {
  if (!Array.isArray(raw) || !raw.length) return buildDefault()
  return raw.map((column, x) =>
    (Array.isArray(column) ? column : []).map((item, y) => mergeCell(x, y, item)),
  )
}

const matrix = computed(() => normalize(rawValue.value))

function cellChecked(x: number, y: number): boolean {
  return !!(matrix.value[x] && matrix.value[x][y] && matrix.value[x][y].checked)
}

function columnChecked(x: number): boolean {
  if (!rows.value.length) return false
  return rows.value.every((_, y) => cellChecked(x, y))
}

function columnPartial(x: number): boolean {
  if (rows.value.length <= 1) return false
  const first = cellChecked(x, 0)
  const any = rows.value.some((_, y) => cellChecked(x, y))
  return any && !rows.value.every((_, y) => cellChecked(x, y) === first)
}

function rowChecked(y: number): boolean {
  if (!columns.value.length) return false
  return columns.value.every((_, x) => cellChecked(x, y))
}

function rowPartial(y: number): boolean {
  if (columns.value.length <= 1) return false
  const any = columns.value.some((_, x) => cellChecked(x, y))
  return any && !columns.value.every((_, x) => cellChecked(x, y))
}

async function emitChange(next: MatrixCell[][]): Promise<boolean> {
  const value = next.slice()
  const payload = { ...data.value, value, ...(name.value ? { [name.value]: value } : {}) }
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
  return !event.prevented
}

function cloneMatrix(): MatrixCell[][] {
  return matrix.value.map((column) => column.map((cell) => ({ ...cell })))
}

async function commit(next: MatrixCell[][]) {
  if (locked.value) return
  if (!(await emitChange(next))) return
  if (name.value) fieldApi.setValue(name.value, next)
}

async function toggleCell(x: number, y: number, checked: boolean) {
  if (locked.value) return
  if (!multiple.value && !checked) return
  const next = cloneMatrix()
  if (!next[x]) next[x] = []
  if (!next[x][y]) next[x][y] = mergeCell(x, y, { checked: false })
  if (multiple.value) {
    next[x][y] = { ...next[x][y], checked }
  } else if (singleSelectMode.value === 'row') {
    for (let x2 = 0; x2 < columns.value.length; x2++) {
      if (!next[x2]) next[x2] = []
      if (!next[x2][y]) next[x2][y] = mergeCell(x2, y, { checked: false })
      next[x2][y] = { ...next[x2][y], checked: x === x2 ? checked : false }
    }
  } else if (singleSelectMode.value === 'column') {
    for (let y2 = 0; y2 < rows.value.length; y2++) {
      if (!next[x][y2]) next[x][y2] = mergeCell(x, y2, { checked: false })
      next[x][y2] = { ...next[x][y2], checked: y === y2 ? checked : false }
    }
  } else {
    for (let x2 = 0; x2 < columns.value.length; x2++) {
      for (let y2 = 0; y2 < rows.value.length; y2++) {
        if (!next[x2]) next[x2] = []
        if (!next[x2][y2]) next[x2][y2] = mergeCell(x2, y2, { checked: false })
        next[x2][y2] = { ...next[x2][y2], checked: x === x2 && y === y2 ? checked : false }
      }
    }
  }
  await commit(next)
}

async function toggleColumn(x: number, checked: boolean) {
  if (locked.value) return
  if (!multiple.value) return
  const next = cloneMatrix()
  for (let y = 0; y < rows.value.length; y++) {
    if (!next[x]) next[x] = []
    if (!next[x][y]) next[x][y] = mergeCell(x, y, { checked: false })
    next[x][y] = { ...next[x][y], checked }
  }
  await commit(next)
}

async function toggleRow(y: number, checked: boolean) {
  if (locked.value) return
  if (!multiple.value) return
  const next = cloneMatrix()
  for (let x = 0; x < columns.value.length; x++) {
    if (!next[x]) next[x] = []
    if (!next[x][y]) next[x][y] = mergeCell(x, y, { checked: false })
    next[x][y] = { ...next[x][y], checked }
  }
  await commit(next)
}

function mergeSourceValue(value: unknown, nextColumns: OptionItem[], nextRows: OptionItem[]): unknown {
  if (!Array.isArray(value)) return value
  return value.map((column, x) =>
    (Array.isArray(column) ? column : []).map((item, y) => ({
      ...(nextColumns[x] || {}),
      ...(nextRows[y] || {}),
      ...(item && typeof item === 'object' ? item : {}),
    })),
  )
}

let sourceSeq = 0
async function reload() {
  if (!props.schema.source) return
  const seq = ++sourceSeq
  loading.value = true
  loadError.value = ''
  try {
    const result = await requestApi(props.schema.source as never, { env, data: data.value, reason: 'init' })
    if (seq !== sourceSeq) return
    if (result.skipped || !result.ok) return
    const payload = (result.data || {}) as Record<string, unknown>
    if (Array.isArray(payload.columns)) remoteColumns.value = normalizeOptions(payload.columns)
    if (Array.isArray(payload.rows)) remoteRows.value = normalizeOptions(payload.rows)
    if (payload.value) {
      if (name.value) {
        fieldApi.setValue(
          name.value,
          mergeSourceValue(payload.value, remoteColumns.value ?? [], remoteRows.value ?? []),
        )
      }
    }
  } catch (error) {
    if (seq === sourceSeq) {
      loadError.value = error instanceof Error ? error.message : translateComponentRuntime(env, 'MatrixCheckboxes.runtime.loadFailed')
    }
  } finally {
    if (seq === sourceSeq) loading.value = false
  }
}

async function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  const type = action?.actionType
  if (type === 'clear') {
    if (name.value) fieldApi.setValue(name.value, '')
    return
  }
  if (type === 'reset') {
    const resetValue = props.schema.resetValue !== undefined ? props.schema.resetValue : pristine
    if (name.value) fieldApi.setValue(name.value, resetValue ?? '')
    return
  }
  if (type === 'setValue' && name.value) {
    fieldApi.setValue(name.value, action.args?.value ?? action.value)
    return
  }
  if (type === 'reload') await reload()
}

function setData(values: Record<string, unknown>) {
  if (!values || typeof values !== 'object' || !('value' in values)) return
  if (name.value) fieldApi.setValue(name.value, values.value)
}

function makeApi(id: string) {
  return {
    name: id,
    doAction,
    reload,
    setData,
    getData: () => ({ value: matrix.value, ...(name.value ? { [name.value]: matrix.value } : {}) }),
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

const sourceKey = computed(() => {
  const source = props.schema.source
  if (!source) return ''
  if (typeof source === 'string') return filterTpl(source, data.value)
  if (typeof source === 'object') {
    const api = source as Record<string, unknown>
    if (api.autoRefresh === false) return JSON.stringify(source)
    return filterTpl(String(api.url ?? ''), data.value)
  }
  return ''
})

let lastSourceKey = ''
onMounted(() => {
  lastSourceKey = sourceKey.value
  void reload()
})
watch(sourceKey, (key) => {
  if (!key || key === lastSourceKey) return
  lastSourceKey = key
  void reload()
})
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-matrix-control">
      <div v-if="loadError" class="vamis-matrix-control__error">{{ loadError }}</div>
      <div class="vamis-matrix-wrap">
        <table class="vamis-matrix">
          <thead>
            <tr>
              <th class="vamis-matrix__corner">{{ schema.rowLabel || '' }}</th>
              <th
                v-for="(column, x) in columns"
                :key="x"
                class="vamis-matrix__th"
                :class="`vamis-matrix__text--${schema.textAlign || (multiple ? 'left' : 'center')}`"
              >
                <Checkbox
                  v-if="multiple && schema.yCheckAll"
                  class="vamis-matrix__check"
                  :model-value="columnPartial(x) ? 'indeterminate' : columnChecked(x)"
                  :disabled="locked"
                  :aria-label="column.label"
                  @update:model-value="() => toggleColumn(x, !(columnChecked(x) || columnPartial(x)))"
                />
                <span>{{ column.label }}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, y) in rows" :key="y">
              <td class="vamis-matrix__row-label">
                <Checkbox
                  v-if="multiple && schema.xCheckAll"
                  class="vamis-matrix__check"
                  :model-value="rowPartial(y) ? 'indeterminate' : rowChecked(y)"
                  :disabled="locked"
                  :aria-label="row.label"
                  @update:model-value="() => toggleRow(y, !(rowChecked(y) || rowPartial(y)))"
                />
                <span>{{ row.label }}</span>
                <span v-if="row.description || row.desc" class="vamis-matrix__row-desc">
                  {{ row.description || row.desc }}
                </span>
              </td>
              <td
                v-for="(column, x) in columns"
                :key="x"
                class="vamis-matrix__td"
                :class="`vamis-matrix__text--${schema.textAlign || (multiple ? 'left' : 'center')}`"
              >
                <Checkbox
                  :class="['vamis-matrix__check', { 'vamis-matrix__check--radio': !multiple }]"
                  :model-value="cellChecked(x, y)"
                  :disabled="locked"
                  :aria-label="`${column.label} ${row.label}`"
                  @update:model-value="(checked: boolean | 'indeterminate') => toggleCell(x, y, checked === true)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </FormItem>
</template>
