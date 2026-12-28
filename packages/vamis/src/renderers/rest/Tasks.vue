<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  SchemaRenderer,
  isApiOutdated,
  isEffectiveApi,
  requestApi,
  resolveClassName,
  taskInterval,
  taskItems,
  taskLabel,
  taskStatus,
  taskStatusClass,
  taskStatusCodes,
  useData,
  useEnv,
  useScoped,
  type PlainObject,
  type SchemaObject,
  type TaskItem,
} from '@maxid-open/vamis-core'
import { Button, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, VamisSpinnerMark } from '@maxid-open/vamis-ui'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { TASKS_RUNTIME_LOCALES } from './Tasks.locale'

const props = defineProps<{
  schema: SchemaObject
  data?: Record<string, unknown>
  disabled?: boolean
}>()
registerComponentRuntimeLocales(TASKS_RUNTIME_LOCALES)
const env = useEnv()
const parentData = useData()
const scoped = useScoped()
const items = ref<TaskItem[]>([])
const error = ref('')
const errorKey = ref('')
const errorDisplay = computed(() => error.value || (errorKey.value ? translateComponentRuntime(env, errorKey.value) : ''))
const codes = computed(() => taskStatusCodes(props.schema))
const interval = computed(() => taskInterval(props.schema))
let timer: ReturnType<typeof setTimeout> | undefined
let fetchSeq = 0
let disposed = false

function sourceItems(): TaskItem[] {
  const list = taskItems(props.schema, parentData.value)
  return Array.isArray(list) ? list.map((item) => ({ ...item })) : []
}
items.value = sourceItems()

// Amis componentDidUpdate：items 引用变化时重置本地任务列表。
watch(
  () => props.schema.items,
  (next, prev) => {
    if (next === prev) return
    // VamisRoot 切语言会重算 localizedSchema 生成新节点对象：items 内容未变时不重置本地任务状态。
    try {
      if (JSON.stringify(next) === JSON.stringify(prev)) return
    } catch {
      /* 非 JSON 值继续按引用变化重置 */
    }
    items.value = sourceItems()
  },
)

function currentData(): PlainObject {
  return { ...(parentData.value || {}) } as PlainObject
}

function handleLoaded(data: unknown) {
  if (!Array.isArray(data)) {
    env.alert(translateComponentRuntime(env, 'Tasks.runtime.invalidResponse'))
    return
  }
  items.value = data as TaskItem[]
  clearTimeout(timer)
  timer = setTimeout(() => tick(), interval.value)
}

async function loadCheck(api: unknown, data: PlainObject) {
  const seq = ++fetchSeq
  try {
    const result = await requestApi(api as never, { env, data, reason: 'reload' })
    if (disposed || seq !== fetchSeq || result.skipped) return
    if (!result.ok) {
      const message = result.payload?.msg
      error.value = message == null ? '' : String(message)
      errorKey.value = message == null || message === '' ? 'Tasks.runtime.loadFailed' : ''
      return
    }
    error.value = ''
    errorKey.value = ''
    handleLoaded(result.data)
  } catch (e) {
    if (disposed || seq !== fetchSeq) return
    error.value = e instanceof Error ? e.message : String(e)
    errorKey.value = ''
  }
}

/** 对齐 Amis Task.tick：仅在有进行中任务（或 force）时轮询 checkApi。 */
function tick(force = false) {
  clearTimeout(timer)
  const data = currentData()
  if (!force && !items.value.some((item) => taskStatus(item) === codes.value.loading)) return
  const checkApi = props.schema.checkApi
  if (interval.value && !isEffectiveApi(checkApi as never, data)) {
    env.alert(translateComponentRuntime(env, 'Tasks.runtime.checkApiMissing'))
    return
  }
  if (!isEffectiveApi(checkApi as never, data)) return
  void loadCheck(checkApi, data)
}

/** 对齐 Amis Task.submitTask：submitApi / reSubmitApi，成功回写 data 数组或单条，失败落 errorStatusCode。 */
async function submitTask(item: TaskItem, index: number, retry = false) {
  const data = currentData()
  const api = retry ? props.schema.reSubmitApi : props.schema.submitApi
  if (!retry && !isEffectiveApi(api as never, data)) {
    env.alert(translateComponentRuntime(env, 'Tasks.runtime.submitApiMissing'))
    return
  }
  if (retry && !isEffectiveApi(api as never, data)) {
    env.alert(translateComponentRuntime(env, 'Tasks.runtime.reSubmitApiMissing'))
    return
  }
  items.value = items.value.map((row, i) =>
    i === index ? { ...row, status: codes.value.loading } : row,
  )
  error.value = ''
  errorKey.value = ''
  let failureKey = ''
  try {
    const result = await requestApi(api as never, {
      env,
      data: { ...data, ...(item as PlainObject) },
      reason: 'action',
    })
    if (disposed || result.skipped) return
    if (!result.ok) {
      const message = result.payload?.msg
      if (message == null || message === '') failureKey = 'Tasks.runtime.submitFailed'
      throw new Error(message == null || message === '' ? translateComponentRuntime(env, failureKey) : String(message))
    }
    const retData = result.data
    if (retData) {
      if (Array.isArray(retData)) {
        handleLoaded(retData)
      } else {
        const replace = typeof api === 'object' && api && (api as PlainObject).replaceData
        const next = items.value.map((row) =>
          row.key === (retData as PlainObject).key
            ? { ...(replace ? {} : row), ...(retData as PlainObject) }
            : row,
        )
        handleLoaded(next)
      }
      return
    }
    // 接口没回 data：按 Amis 4ms 后再查一次状态。
    clearTimeout(timer)
    timer = setTimeout(() => tick(), 4)
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    items.value = items.value.map((row, i) =>
      i === index
        ? { ...item, status: codes.value.error, remark: message, ...(failureKey ? { __errorKey: failureKey } : {}) }
        : row,
    )
  }
}

onMounted(() => {
  tick(!!props.schema.checkApi)
})

// Amis componentDidUpdate：checkApi / 数据表达式变化后重查一次。
watch(
  [() => props.schema.checkApi, () => parentData.value],
  ([nextApi, nextData], [prevApi, prevData]) => {
    if (isApiOutdated(prevApi as never, nextApi as never, prevData || {}, nextData || {})) {
      tick(true)
    }
  },
)

onBeforeUnmount(() => {
  disposed = true
  clearTimeout(timer)
  timer = undefined
  fetchSeq += 1
})

const tasksApi = {
  get name() {
    return String(props.schema.name || props.schema.id || '')
  },
  get id() {
    const id = props.schema.id
    return id != null && id !== '' ? String(id) : undefined
  },
  reload: () => {
    tick(true)
  },
  getData: () => ({ ...currentData() }),
}
if (tasksApi.name || tasksApi.id) scoped?.register(tasksApi as never)
onBeforeUnmount(() => scoped?.unregister(tasksApi as never))

function labelOr(field: string, key: string): string {
  const raw = props.schema[field]
  return typeof raw === 'string' && raw ? raw : translateComponentRuntime(env, key)
}

const nameCol = computed(() => labelOr('taskNameLabel', 'Tasks.runtime.taskNameLabel'))
const statusCol = computed(() => labelOr('statusLabel', 'Tasks.runtime.statusLabel'))
const remarkCol = computed(() => labelOr('remarkLabel', 'Tasks.runtime.remarkLabel'))
const opCol = computed(() => labelOr('operationLabel', 'Tasks.runtime.operationLabel'))
const goText = computed(() => labelOr('btnText', 'Tasks.runtime.btnText'))
const retryText = computed(() => labelOr('retryBtnText', 'Tasks.runtime.retryBtnText'))

const DEFAULT_STATUS_KEYS = [
  'Tasks.runtime.statusInitial',
  'Tasks.runtime.statusReady',
  'Tasks.runtime.statusLoading',
  'Tasks.runtime.statusError',
  'Tasks.runtime.statusFinish',
  'Tasks.runtime.statusRetryable',
] as const
const defaultStatusTexts = computed(() =>
  DEFAULT_STATUS_KEYS.map((key) => translateComponentRuntime(env, key)),
)

function statusText(item: TaskItem): string {
  const index = taskStatus(item)
  const rawMap = props.schema.statusTextMap
  const custom = Array.isArray(rawMap) ? rawMap[index] : undefined
  if (custom != null && String(custom)) return String(custom)
  return defaultStatusTexts.value[index] || ''
}

function canRetry(item: TaskItem): boolean {
  return taskStatus(item) === codes.value.canRetry
}
function isReady(item: TaskItem): boolean {
  return taskStatus(item) === codes.value.ready
}
function isBusy(item: TaskItem): boolean {
  return taskStatus(item) === codes.value.loading
}

function remarkSchema(item: TaskItem): SchemaObject {
  const key = (item as { __errorKey?: unknown }).__errorKey
  if (typeof key === 'string' && key) {
    return { type: 'tpl', tpl: translateComponentRuntime(env, key) }
  }
  const raw = item.remark
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as SchemaObject
  return { type: 'tpl', tpl: String(raw ?? '') }
}
</script>

<template>
  <div
    data-vamis-tasks
    :name="typeof schema.name === 'string' ? schema.name : undefined"
    class="vamis-table-wrap vamis-tasks"
    :class="resolveClassName(schema.className, parentData)"
  >
    <Table :class="resolveClassName(schema.tableClassName, parentData)">
      <TableHeader>
        <TableRow>
          <TableHead>{{ nameCol }}</TableHead>
          <TableHead>{{ opCol }}</TableHead>
          <TableHead>{{ statusCol }}</TableHead>
          <TableHead>{{ remarkCol }}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-if="errorDisplay">
          <TableCell colspan="4"><span class="text-danger">{{ errorDisplay }}</span></TableCell>
        </TableRow>
        <TableRow v-for="(item, i) in items" :key="(item.key as string) ?? i">
          <TableCell>{{ taskLabel(item, parentData) }}</TableCell>
          <TableCell>
            <span v-if="isBusy(item)" class="vamis-tasks__spinner">
              <VamisSpinnerMark />
            </span>
            <Button
              v-else-if="canRetry(item)"
              variant="destructive"
              type="button"
              :class="resolveClassName(schema.retryBtnClassName || schema.btnClassName, parentData)"
              @click="submitTask(item, i, true)"
            >{{ retryText }}</Button>
            <Button
              v-else
              variant="outline"
              type="button"
              :class="[
                resolveClassName(schema.btnClassName, parentData),
                { 'is-disabled': !isReady(item) },
              ]"
              :aria-disabled="!isReady(item)"
              @click="submitTask(item, i)"
            >{{ goText }}</Button>
          </TableCell>
          <TableCell>
            <span class="label" :class="taskStatusClass(schema, item)">{{ statusText(item) }}</span>
          </TableCell>
          <TableCell class="vamis-tasks__remark">
            <SchemaRenderer
              v-if="item.remark != null && item.remark !== '' && item.remark !== false"
              :schema="remarkSchema(item)"
            />
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </div>
</template>
