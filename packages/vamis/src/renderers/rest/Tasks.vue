<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  SchemaRenderer,
  isApiOutdated,
  isEffectiveApi,
  requestApi,
  resolveClassName,
  taskBtnText,
  taskInterval,
  taskItems,
  taskLabel,
  taskNameLabel,
  taskOperationLabel,
  taskRemarkLabel,
  taskRetryBtnText,
  taskStatus,
  taskStatusClass,
  taskStatusCodes,
  taskStatusLabel,
  taskStatusText,
  useData,
  useEnv,
  useScoped,
  type PlainObject,
  type SchemaObject,
  type TaskItem,
} from '@maxid-open/vamis-core'
import { Button, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, VamisSpinnerMark } from '@maxid-open/vamis-ui'

const props = defineProps<{
  schema: SchemaObject
  data?: Record<string, unknown>
  disabled?: boolean
}>()
const env = useEnv()
const parentData = useData()
const scoped = useScoped()
const items = ref<TaskItem[]>([])
const error = ref('')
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
  () => {
    items.value = sourceItems()
  },
)

function currentData(): PlainObject {
  return { ...(parentData.value || {}) } as PlainObject
}

function handleLoaded(data: unknown) {
  if (!Array.isArray(data)) {
    env.alert('返回格式不正确, 期望 response.data 为数组, 包含每个 task 的状态信息')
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
      error.value = String(result.payload?.msg || '获取任务状态失败')
      return
    }
    error.value = ''
    handleLoaded(result.data)
  } catch (e) {
    if (disposed || seq !== fetchSeq) return
    error.value = e instanceof Error ? e.message : String(e)
  }
}

/** 对齐 Amis Task.tick：仅在有进行中任务（或 force）时轮询 checkApi。 */
function tick(force = false) {
  clearTimeout(timer)
  const data = currentData()
  if (!force && !items.value.some((item) => taskStatus(item) === codes.value.loading)) return
  const checkApi = props.schema.checkApi
  if (interval.value && !isEffectiveApi(checkApi as never, data)) {
    env.alert('checkApi 没有设置, 不能及时获取任务状态')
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
    env.alert('submitApi 没有配置')
    return
  }
  if (retry && !isEffectiveApi(api as never, data)) {
    env.alert('reSubmitApi 没有配置')
    return
  }
  items.value = items.value.map((row, i) =>
    i === index ? { ...row, status: codes.value.loading } : row,
  )
  error.value = ''
  try {
    const result = await requestApi(api as never, {
      env,
      data: { ...data, ...(item as PlainObject) },
      reason: 'action',
    })
    if (disposed || result.skipped) return
    if (!result.ok) throw new Error(String(result.payload?.msg || '提交失败'))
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
      i === index ? { ...item, status: codes.value.error, remark: message } : row,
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

const nameCol = computed(() => taskNameLabel(props.schema))
const statusCol = computed(() => taskStatusLabel(props.schema))
const remarkCol = computed(() => taskRemarkLabel(props.schema))
const opCol = computed(() => taskOperationLabel(props.schema))
const goText = computed(() => taskBtnText(props.schema))
const retryText = computed(() => taskRetryBtnText(props.schema))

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
        <TableRow v-if="error">
          <TableCell colspan="4"><span class="text-danger">{{ error }}</span></TableCell>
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
            <span class="label" :class="taskStatusClass(schema, item)">{{ taskStatusText(schema, item) }}</span>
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
