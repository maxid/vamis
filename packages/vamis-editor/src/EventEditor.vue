<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Badge, Button, Input, Label, Textarea } from '@maxid-open/vamis-ui'
import { cloneSchema, type SchemaObject } from '@maxid-open/vamis-core'
import JsonValueInput from './JsonValueInput.vue'
import {
  ACTION_OPTIONS,
  actionOptionFor,
  changeActionType,
  cloneOnEvent,
  createAction,
  eventOptionFor,
  eventsForType,
  getActionValue,
  setActionValue,
  type EditorActionField,
  type EditorActionOption,
} from './event-actions'

const props = defineProps<{
  value?: Record<string, any>
  componentType?: string
}>()
const emit = defineEmits<{
  change: [value: Record<string, any>]
}>()

const newEventName = ref('')
const actionDrafts = reactive<Record<string, string>>({})
const collapsed = reactive<Record<string, boolean>>({})
const actionOptions = ACTION_OPTIONS
const availableEvents = computed(() => eventsForType(props.componentType))
const events = computed(() => cloneOnEvent(props.value))
const eventNames = computed(() => Object.keys(events.value))
const addableEvents = computed(() => {
  const used = new Set(eventNames.value)
  return availableEvents.value.filter((item) => !used.has(item.name))
})

function commit(next: Record<string, any>) {
  emit('change', next)
}

function eventConfig(name: string): Record<string, any> {
  return events.value[name] || {}
}

function actionsOf(name: string): SchemaObject[] {
  const actions = eventConfig(name).actions
  return Array.isArray(actions) ? actions : []
}

function labelOfEvent(name: string): string {
  return eventOptionFor(name, props.componentType).label
}

function descriptionOfEvent(name: string): string {
  return eventOptionFor(name, props.componentType).description || name
}

function addEvent() {
  const name = newEventName.value || addableEvents.value[0]?.name
  if (!name || events.value[name]) return
  const next = cloneOnEvent(events.value)
  next[name] = { actions: [] }
  newEventName.value = ''
  commit(next)
}

function removeEvent(name: string) {
  const next = cloneOnEvent(events.value)
  delete next[name]
  commit(next)
}

function patchEvent(name: string, patch: Record<string, any>, removeKeys: string[] = []) {
  const next = cloneOnEvent(events.value)
  const config = { ...(next[name] || { actions: [] }), ...patch }
  for (const key of removeKeys) delete config[key]
  next[name] = config
  commit(next)
}

function addAction(name: string) {
  const type = actionDrafts[name] || 'toast'
  const next = cloneOnEvent(events.value)
  const config = { ...(next[name] || {}), actions: [...actionsOf(name), createAction(type)] }
  next[name] = config
  commit(next)
}

function removeAction(name: string, index: number) {
  const next = cloneOnEvent(events.value)
  const actions = [...actionsOf(name)]
  actions.splice(index, 1)
  next[name] = { ...(next[name] || {}), actions }
  commit(next)
}

function moveAction(name: string, index: number, direction: -1 | 1) {
  const actions = [...actionsOf(name)]
  const target = index + direction
  if (target < 0 || target >= actions.length) return
  const [item] = actions.splice(index, 1)
  actions.splice(target, 0, item)
  const next = cloneOnEvent(events.value)
  next[name] = { ...(next[name] || {}), actions }
  commit(next)
}

function duplicateAction(name: string, index: number) {
  const actions = [...actionsOf(name)]
  actions.splice(index + 1, 0, cloneSchema(actions[index]))
  const next = cloneOnEvent(events.value)
  next[name] = { ...(next[name] || {}), actions }
  commit(next)
}

function patchAction(name: string, index: number, patch: SchemaObject) {
  const actions = [...actionsOf(name)]
  actions[index] = patch
  const next = cloneOnEvent(events.value)
  next[name] = { ...(next[name] || {}), actions }
  commit(next)
}

function setField(name: string, index: number, key: string, value: unknown) {
  patchAction(name, index, setActionValue(actionsOf(name)[index], key, value))
}

function onActionTypeChange(name: string, index: number, type: string) {
  patchAction(name, index, changeActionType(actionsOf(name)[index], type))
}

function fieldValue(action: SchemaObject, field: EditorActionField): unknown {
  const value = getActionValue(action, field.key)
  return value === undefined ? field.defaultValue : value
}

function fieldString(action: SchemaObject, field: EditorActionField): string {
  const value = fieldValue(action, field)
  return value == null ? '' : String(value)
}

function fieldNumber(action: SchemaObject, field: EditorActionField): number | '' {
  const value = fieldValue(action, field)
  if (value == null || value === '') return ''
  const num = Number(value)
  return Number.isFinite(num) ? num : ''
}

function onBoolean(name: string, index: number, field: EditorActionField, checked: boolean) {
  setField(name, index, field.key, checked)
}

function onText(name: string, index: number, field: EditorActionField, raw: unknown) {
  if (field.control === 'number') {
    const num = Number(raw)
    setField(name, index, field.key, raw === '' || !Number.isFinite(num) ? undefined : num)
    return
  }
  if (raw === '') setField(name, index, field.key, undefined)
  else setField(name, index, field.key, raw)
}

function onJson(name: string, index: number, field: EditorActionField, value: unknown) {
  setField(name, index, field.key, value)
}

function toggleDebounce(name: string, enabled: boolean) {
  if (!enabled) {
    patchEvent(name, {}, ['debounce'])
    return
  }
  const current = eventConfig(name).debounce
  patchEvent(name, { debounce: { wait: current?.wait ?? 100 } })
}

function setDebounceWait(name: string, raw: unknown) {
  const num = Number(raw)
  const wait = Number.isFinite(num) && num >= 0 ? num : 100
  patchEvent(name, { debounce: { ...(eventConfig(name).debounce || {}), wait } })
}

function toggleTrack(name: string, enabled: boolean) {
  if (!enabled) {
    patchEvent(name, {}, ['track'])
    return
  }
  const current = eventConfig(name).track
  patchEvent(name, { track: { id: current?.id ?? '', name: current?.name ?? '' } })
}

function setTrackField(name: string, key: 'id' | 'name', raw: unknown) {
  const value = raw === '' ? undefined : raw
  const track = { ...(eventConfig(name).track || {}), [key]: value }
  if (track.id === undefined && track.name === undefined) patchEvent(name, {}, ['track'])
  else patchEvent(name, { track })
}

function actionFields(action: SchemaObject): EditorActionOption | undefined {
  return actionOptionFor(String(action.actionType || ''))
}

function fieldsOf(action: SchemaObject): EditorActionField[] {
  return actionFields(action)?.fields || []
}

const expressionValue = (action: SchemaObject) => String(action.expression ?? '')
const confirmTextValue = (action: SchemaObject) => String(action.confirmText ?? '')

function setCommon(name: string, index: number, key: string, raw: unknown) {
  setField(name, index, key, raw === '' ? undefined : raw)
}

function onToggleCollapse(name: string) {
  collapsed[name] = !collapsed[name]
}

</script>

<template>
  <div class="space-y-3" data-editor-event-designer>
    <div class="flex flex-wrap items-center gap-2">
      <Label class="text-xs text-muted-foreground">已配置 {{ eventNames.length }} 个事件</Label>
      <div class="ml-auto flex min-w-0 items-center gap-1">
        <select
          v-model="newEventName"
          class="h-8 min-w-0 rounded-md border bg-background px-2 text-sm"
          aria-label="选择事件"
          :disabled="!addableEvents.length"
        >
          <option value="">{{ addableEvents.length ? '选择事件…' : '事件已全部添加' }}</option>
          <option v-for="item in addableEvents" :key="item.name" :value="item.name">
            {{ item.label }}（{{ item.name }}）
          </option>
        </select>
        <Button size="sm" variant="outline" :disabled="!addableEvents.length" @click="addEvent">添加事件</Button>
      </div>
    </div>

    <p v-if="!eventNames.length" class="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground">
      快去添加事件，让你的产品动起来吧
    </p>

    <section
      v-for="eventName in eventNames"
      :key="eventName"
      class="rounded-md border"
      :data-event-name="eventName"
    >
      <header class="flex items-center gap-2 border-b px-2 py-1.5">
        <button type="button" class="flex min-w-0 items-center gap-1 text-left" :title="descriptionOfEvent(eventName)" @click="onToggleCollapse(eventName)">
          <span class="text-xs text-muted-foreground">{{ collapsed[eventName] ? '▸' : '▾' }}</span>
          <span class="truncate text-sm font-medium">{{ labelOfEvent(eventName) }}</span>
          <code class="text-[11px] text-muted-foreground">{{ eventName }}</code>
        </button>
        <span class="ml-auto text-[11px] text-muted-foreground">{{ actionsOf(eventName).length }} 个动作</span>
        <Button size="sm" variant="ghost" class="h-7 px-2 text-xs text-destructive" @click="removeEvent(eventName)">删除事件</Button>
      </header>

      <div v-show="!collapsed[eventName]" class="space-y-2 p-2">
        <div v-for="(action, index) in actionsOf(eventName)" :key="index" class="space-y-2 rounded-md border bg-muted/20 p-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="cursor-grab text-muted-foreground" title="动作顺序" aria-hidden="true">⋮⋮</span>
            <Badge variant="outline" class="font-mono text-[10px]">{{ index + 1 }}</Badge>
            <select
              class="h-7 rounded-md border bg-background px-1.5 text-xs"
              :value="String(action.actionType || '')"
              aria-label="动作类型"
              @change="onActionTypeChange(eventName, index, ($event.target as HTMLSelectElement).value)"
            >
              <option v-if="!actionOptionFor(String(action.actionType || ''))" :value="String(action.actionType || '')">
                {{ action.actionType || 'action' }}
              </option>
              <option v-for="option in actionOptions" :key="option.type" :value="option.type">
                {{ option.label }}（{{ option.type }}）
              </option>
            </select>
            <span class="ml-auto flex items-center gap-0.5">
              <Button size="sm" variant="ghost" class="h-7 px-1.5 text-xs" :disabled="index === 0" title="上移动作" @click="moveAction(eventName, index, -1)">↑</Button>
              <Button size="sm" variant="ghost" class="h-7 px-1.5 text-xs" :disabled="index === actionsOf(eventName).length - 1" title="下移动作" @click="moveAction(eventName, index, 1)">↓</Button>
              <Button size="sm" variant="ghost" class="h-7 px-1.5 text-xs" title="复制动作" @click="duplicateAction(eventName, index)">复制</Button>
              <Button size="sm" variant="ghost" class="h-7 px-1.5 text-xs text-destructive" title="删除动作" @click="removeAction(eventName, index)">删除</Button>
            </span>
          </div>
          <p v-if="actionFields(action)?.description" class="text-[11px] text-muted-foreground">{{ actionFields(action)?.description }}</p>

          <div v-if="fieldsOf(action).length" class="grid gap-2">
            <template v-for="field in fieldsOf(action)" :key="field.key">
              <label v-if="field.control === 'boolean'" class="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  :checked="!!fieldValue(action, field)"
                  @change="onBoolean(eventName, index, field, ($event.target as HTMLInputElement).checked)"
                />
                {{ field.label }}
              </label>
              <div v-else class="grid gap-1">
                <Label class="text-xs">{{ field.label }}</Label>
                <select
                  v-if="field.control === 'select'"
                  class="h-8 rounded-md border bg-background px-2 text-sm"
                  :value="fieldString(action, field)"
                  :aria-label="field.label"
                  @change="onText(eventName, index, field, ($event.target as HTMLSelectElement).value)"
                >
                  <option value="">（空）</option>
                  <option v-for="opt in field.options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                </select>
                <Textarea
                  v-else-if="field.control === 'textarea'"
                  :model-value="fieldString(action, field)"
                  :placeholder="field.placeholder"
                  class="min-h-16 font-mono text-xs"
                  :aria-label="field.label"
                  @update:model-value="onText(eventName, index, field, $event)"
                />
                <JsonValueInput
                  v-else-if="field.control === 'json'"
                  :model-value="fieldValue(action, field)"
                  :placeholder="field.placeholder"
                  @update:model-value="onJson(eventName, index, field, $event)"
                />
                <Input
                  v-else
                  :type="field.control === 'number' ? 'number' : 'text'"
                  :model-value="field.control === 'number' ? fieldNumber(action, field) : fieldString(action, field)"
                  :placeholder="field.placeholder"
                  :aria-label="field.label"
                  @update:model-value="onText(eventName, index, field, $event)"
                />
              </div>
            </template>
          </div>
          <p v-else-if="action.actionType === 'close'" class="text-[11px] text-muted-foreground">该动作没有必填参数。</p>

          <details class="text-xs">
            <summary class="cursor-pointer select-none text-muted-foreground">高级（执行条件 / 确认文案）</summary>
            <div class="mt-2 grid gap-2">
              <div class="grid gap-1">
                <Label class="text-xs">执行条件</Label>
                <Input
                  :model-value="expressionValue(action)"
                  placeholder="例如：${status === 1}"
                  aria-label="执行条件"
                  @update:model-value="setCommon(eventName, index, 'expression', $event)"
                />
              </div>
              <div class="grid gap-1">
                <Label class="text-xs">确认文案</Label>
                <Input
                  :model-value="confirmTextValue(action)"
                  placeholder="执行前弹出确认"
                  aria-label="确认文案"
                  @update:model-value="setCommon(eventName, index, 'confirmText', $event)"
                />
              </div>
            </div>
          </details>
        </div>

        <div class="flex items-center gap-1">
          <select
            class="h-8 min-w-0 flex-1 rounded-md border bg-background px-2 text-xs"
            :value="actionDrafts[eventName] || 'toast'"
            :aria-label="`${labelOfEvent(eventName)} 新增动作类型`"
            @change="actionDrafts[eventName] = ($event.target as HTMLSelectElement).value"
          >
            <option v-for="option in actionOptions" :key="option.type" :value="option.type">
              {{ option.label }}（{{ option.type }}）
            </option>
          </select>
          <Button size="sm" variant="outline" @click="addAction(eventName)">添加动作</Button>
        </div>

        <details class="rounded-md border bg-card/60 p-2 text-xs">
          <summary class="cursor-pointer select-none text-muted-foreground">
            事件设置（防重 {{ eventConfig(eventName).debounce ? '已开启' : '关闭' }} / 埋点 {{ eventConfig(eventName).track ? '已开启' : '关闭' }}）
          </summary>
          <div class="mt-2 grid gap-2">
            <label class="flex items-center gap-2">
              <input
                type="checkbox"
                :checked="!!eventConfig(eventName).debounce"
                @change="toggleDebounce(eventName, ($event.target as HTMLInputElement).checked)"
              />
              事件防重
            </label>
            <div v-if="eventConfig(eventName).debounce" class="grid gap-1">
              <Label class="text-xs">防重时间（ms）</Label>
              <Input
                type="number"
                :model-value="eventConfig(eventName).debounce?.wait ?? 100"
                aria-label="防重时间"
                @update:model-value="setDebounceWait(eventName, $event)"
              />
            </div>
            <label class="flex items-center gap-2">
              <input
                type="checkbox"
                :checked="!!eventConfig(eventName).track"
                @change="toggleTrack(eventName, ($event.target as HTMLInputElement).checked)"
              />
              事件埋点
            </label>
            <template v-if="eventConfig(eventName).track">
              <div class="grid gap-1">
                <Label class="text-xs">track id</Label>
                <Input
                  :model-value="String(eventConfig(eventName).track?.id ?? '')"
                  aria-label="track id"
                  @update:model-value="setTrackField(eventName, 'id', $event)"
                />
              </div>
              <div class="grid gap-1">
                <Label class="text-xs">track name</Label>
                <Input
                  :model-value="String(eventConfig(eventName).track?.name ?? '')"
                  aria-label="track name"
                  @update:model-value="setTrackField(eventName, 'name', $event)"
                />
              </div>
            </template>
          </div>
        </details>
      </div>
    </section>
  </div>
</template>
