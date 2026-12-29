<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, type PropType } from 'vue'
import { dataMapping, requestApi, useData, useEnv, useScoped, type ApiResult, type PlainObject, type SchemaObject } from '@maxid-open/vamis-core'
import { resolveBlockProps } from '@maxid-open/vamis/blocks'
import { PIPELINE_MOVE_API_URL, PIPELINE_SOURCE_API_URL, type PipelineCard, type PipelineStage } from './pipeline-board'

const props = defineProps({
  schema: { type: Object as PropType<SchemaObject>, required: true },
})

const env = useEnv()
const data = useData()
const scoped = useScoped()

const schemaProps = computed(() => resolveBlockProps(props.schema, data.value))
const sourceUrl = computed(() => String(schemaProps.value.sourceUrl || props.schema.sourceUrl || PIPELINE_SOURCE_API_URL))
const moveUrl = computed(() => String(schemaProps.value.moveUrl || props.schema.moveUrl || PIPELINE_MOVE_API_URL))

const stages = ref<PipelineStage[]>([])
const cards = ref<PipelineCard[]>([])
const loading = ref(false)
const lastError = ref('')
const movingIds = ref<Set<string>>(new Set())
const draggingCardId = ref('')

function resultMessage(result: ApiResult | undefined, fallback: string): string {
  const direct = (result as unknown as { msg?: unknown } | undefined)?.msg
  if (typeof direct === 'string' && direct.trim()) return direct
  const fromPayload = result?.payload?.msg
  if (typeof fromPayload === 'string' && fromPayload.trim()) return fromPayload
  return fallback
}

function cardsInStage(stageKey: string): PipelineCard[] {
  return cards.value.filter((c) => c.stage === stageKey)
}

function stageIndexOf(key: string): number {
  return stages.value.findIndex((s) => s.key === key)
}

function prevStageKey(key: string): string {
  const idx = stageIndexOf(key)
  return idx > 0 ? stages.value[idx - 1]!.key : key
}

function nextStageKey(key: string): string {
  const idx = stageIndexOf(key)
  return idx >= 0 && idx < stages.value.length - 1 ? stages.value[idx + 1]!.key : key
}

async function loadBoard(): Promise<void> {
  loading.value = true
  try {
    const result = await requestApi(
      { method: 'get', url: sourceUrl.value },
      { env, data: data.value },
    )
    if (result.ok) {
      const payload = (result.data && typeof result.data === 'object' ? result.data : {}) as {
        stages?: PipelineStage[]
        cards?: PipelineCard[]
      }
      stages.value = Array.isArray(payload.stages) ? payload.stages : []
      cards.value = Array.isArray(payload.cards) ? payload.cards : []
      lastError.value = ''
    } else {
      const msg = resultMessage(result, '看板数据加载失败')
      lastError.value = msg
      env.notify?.('error', msg)
    }
  } catch (err) {
    const msg = err instanceof Error && err.message ? err.message : '看板数据加载异常'
    lastError.value = msg
    env.notify?.('error', msg)
  } finally {
    loading.value = false
  }
}

async function moveCard(card: PipelineCard, toStage: string): Promise<void> {
  if (!card || card.stage === toStage) return
  if (movingIds.value.has(card.id)) return
  const nextMoving = new Set(movingIds.value)
  nextMoving.add(card.id)
  movingIds.value = nextMoving
  try {
    const result = await requestApi(
      {
        method: 'post',
        url: moveUrl.value,
        dataType: 'json',
        data: { id: card.id, fromStage: card.stage, toStage },
      },
      { env, data: data.value },
      { autoAppend: false },
    )
    if (result.ok) {
      const returned = (result.data as { card?: PipelineCard } | undefined)?.card
      cards.value = cards.value.map((item) =>
        item.id === card.id
          ? { ...item, ...(returned && typeof returned === 'object' ? returned : {}), stage: toStage }
          : item,
      )
      lastError.value = ''
    } else {
      const msg = resultMessage(result, '移动卡片失败')
      lastError.value = msg
      env.notify?.('error', msg)
    }
  } catch (err) {
    const msg = err instanceof Error && err.message ? err.message : '移动卡片请求异常'
    lastError.value = msg
    env.notify?.('error', msg)
  } finally {
    const rest = new Set(movingIds.value)
    rest.delete(card.id)
    movingIds.value = rest
  }
}

function onDragStart(card: PipelineCard, event: DragEvent) {
  draggingCardId.value = card.id
  try {
    event.dataTransfer?.setData('text/plain', card.id)
  } catch { /* synthetic events without writable dataTransfer */ }
}

function onDrop(stageKey: string, event: DragEvent) {
  let id = ''
  try {
    id = event.dataTransfer?.getData('text/plain') || ''
  } catch { /* ignore */ }
  if (!id) id = draggingCardId.value
  draggingCardId.value = ''
  if (!id) return
  const card = cards.value.find((c) => c.id === id)
  if (card) void moveCard(card, stageKey)
}

async function doAction(action: unknown, actionData?: PlainObject): Promise<boolean> {
  const raw: PlainObject = typeof action === 'string'
    ? { actionType: action }
    : (action && typeof action === 'object' ? (action as PlainObject) : {})
  const type = String(raw.actionType || '')
  if (type === 'reload') {
    await loadBoard()
    return true
  }
  const baseData = actionData && typeof actionData === 'object' ? actionData : data.value
  const rawArgs: PlainObject = raw.args && typeof raw.args === 'object' && !Array.isArray(raw.args)
    ? (raw.args as PlainObject)
    : {}
  dataMapping(rawArgs, baseData, false)
  return false
}

const scopedApi = {
  get name() { return props.schema.name != null ? String(props.schema.name) : undefined },
  get id() { return props.schema.id != null ? String(props.schema.id) : undefined },
  get schema() { return props.schema as unknown as PlainObject },
  getData() {
    return { cards: cards.value, stages: stages.value }
  },
  setData(values: PlainObject) {
    if (values && Array.isArray(values.cards)) cards.value = values.cards as PipelineCard[]
  },
  reload: () => loadBoard(),
  doAction: async (action: unknown, actionData?: PlainObject) => {
    await doAction(action, actionData)
  },
}

let rootScoped = scoped
while (rootScoped?.parent) rootScoped = rootScoped.parent
rootScoped?.register(scopedApi)
onBeforeUnmount(() => {
  rootScoped?.unregister(scopedApi)
})
onMounted(() => {
  void loadBoard()
})
</script>

<template>
  <div data-block="demo-pipeline-board" class="w-full min-w-0 space-y-3 text-sm text-card-foreground">
    <div class="flex items-center justify-between text-xs text-muted-foreground">
      <span>拖拽卡片到目标列或使用卡片按钮移动（悲观写：接口成功后才换列）</span>
      <span v-if="loading">刷新中…</span>
    </div>
    <div
      v-if="lastError"
      class="pipeline-error rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive"
      role="alert"
    >{{ lastError }}</div>
    <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
      <div
        v-for="stage in stages"
        :key="stage.key"
        :data-stage-key="stage.key"
        class="pipeline-stage min-h-36 rounded-lg border border-border bg-muted/30 p-3"
        @dragover.prevent
        @drop.prevent="onDrop(stage.key, $event)"
      >
        <div class="pipeline-stage-title mb-2.5 flex items-center justify-between text-xs font-semibold text-foreground">
          <span>{{ stage.label }}</span>
          <span class="text-muted-foreground">{{ cardsInStage(stage.key).length }}</span>
        </div>
        <div class="space-y-2">
          <div
            v-for="card in cardsInStage(stage.key)"
            :key="card.id"
            :data-card-id="card.id"
            draggable="true"
            class="pipeline-card cursor-move rounded-md border border-border bg-card p-2.5 shadow-sm"
            @dragstart="onDragStart(card, $event)"
          >
            <div class="flex items-start justify-between gap-2">
              <span class="text-xs font-medium text-foreground">{{ card.title }}</span>
              <span
                v-if="card.locked"
                class="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
              >已锁定</span>
            </div>
            <div class="mt-1 text-xs text-muted-foreground">金额：{{ card.amount }}</div>
            <div v-if="movingIds.has(card.id)" class="mt-1 text-[11px] text-primary">移动中…</div>
            <div class="mt-2 flex items-center justify-between gap-2">
              <button
                type="button"
                class="pipeline-move-prev rounded border border-border px-2 py-0.5 text-[11px] text-foreground hover:bg-accent disabled:opacity-50"
                :disabled="stageIndexOf(stage.key) <= 0 || movingIds.has(card.id)"
                @click="moveCard(card, prevStageKey(stage.key))"
              >上一阶段</button>
              <button
                type="button"
                class="pipeline-move-next rounded bg-primary px-2 py-0.5 text-[11px] text-primary-foreground hover:opacity-90 disabled:opacity-50"
                :disabled="stageIndexOf(stage.key) === stages.length - 1 || stageIndexOf(stage.key) < 0 || movingIds.has(card.id)"
                @click="moveCard(card, nextStageKey(stage.key))"
              >下一阶段</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
