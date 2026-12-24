<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import {
  Badge,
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

const actionOptions = ACTION_OPTIONS
const menuOpen = ref(false)
const dropdownRef = ref<HTMLElement | null>(null)
const collapsed = reactive<Record<string, boolean>>({})
const availableEvents = computed(() => eventsForType(props.componentType))
const events = computed(() => cloneOnEvent(props.value))
const eventNames = computed(() => Object.keys(events.value))
const usedEvents = computed(() => new Set(eventNames.value))

const draftAction = ref<SchemaObject | null>(null)
const draftEventName = ref('')
const draftIndex = ref(-1)
const isNewAction = computed(() => draftIndex.value < 0)
const draftFields = computed(() => (draftAction.value ? fieldsOf(draftAction.value) : []))
const draftType = computed(() => String(draftAction.value?.actionType || ''))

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

function isCollapsed(name: string): boolean {
  return collapsed[name] ?? true
}

function onToggleCollapse(name: string) {
  collapsed[name] = !isCollapsed(name)
}

function isEventAdded(name: string): boolean {
  return usedEvents.value.has(name)
}

function addEvent(name: string) {
  if (!name || isEventAdded(name)) return
  const next = cloneOnEvent(props.value)
  next[name] = { actions: [] }
  collapsed[name] = false
  menuOpen.value = false
  commit(next)
}

function removeEvent(name: string) {
  const next = cloneOnEvent(props.value)
  delete next[name]
  commit(next)
}

function patchEvent(name: string, patch: Record<string, any>, removeKeys: string[] = []) {
  const next = cloneOnEvent(props.value)
  const config = { ...(next[name] || { actions: [] }), ...patch }
  for (const key of removeKeys) delete config[key]
  next[name] = config
  commit(next)
}

function removeAction(name: string, index: number) {
  const next = cloneOnEvent(props.value)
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
  const next = cloneOnEvent(props.value)
  next[name] = { ...(next[name] || {}), actions }
  commit(next)
}

function duplicateAction(name: string, index: number) {
  const actions = [...actionsOf(name)]
  actions.splice(index + 1, 0, cloneSchema(actions[index]))
  const next = cloneOnEvent(props.value)
  next[name] = { ...(next[name] || {}), actions }
  commit(next)
}

function openAddAction(name: string) {
  draftEventName.value = name
  draftIndex.value = -1
  draftAction.value = createAction('toast')
}

function openEditAction(name: string, index: number) {
  const current = actionsOf(name)[index]
  if (!current) return
  draftEventName.value = name
  draftIndex.value = index
  draftAction.value = cloneSchema(current)
}

function closeDraft() {
  draftAction.value = null
  draftEventName.value = ''
  draftIndex.value = -1
}

function onDraftOpenChange(open: boolean) {
  if (!open) closeDraft()
}

function confirmDraft() {
  if (!draftAction.value || !draftEventName.value) return
  const name = draftEventName.value
  const next = cloneOnEvent(props.value)
  const config = { ...(next[name] || {}), actions: [...actionsOf(name)] }
  const copy = cloneSchema(draftAction.value)
  const index = draftIndex.value
  if (index >= 0 && index < config.actions.length) config.actions.splice(index, 1, copy)
  else config.actions.push(copy)
  next[name] = config
  closeDraft()
  commit(next)
}

function onDraftTypeChange(type: string) {
  if (!draftAction.value || !type) return
  draftAction.value = changeActionType(draftAction.value, type)
}

function updateDraftField(key: string, value: unknown) {
  if (!draftAction.value) return
  draftAction.value = setActionValue(draftAction.value, key, value)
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

function onDraftBoolean(field: EditorActionField, checked: boolean) {
  updateDraftField(field.key, checked)
}

function onDraftText(field: EditorActionField, raw: unknown) {
  if (field.control === 'number') {
    const num = Number(raw)
    updateDraftField(field.key, raw === '' || !Number.isFinite(num) ? undefined : num)
    return
  }
  updateDraftField(field.key, raw === '' ? undefined : raw)
}

function onDraftJson(field: EditorActionField, value: unknown) {
  updateDraftField(field.key, value)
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

function fieldsOf(action: SchemaObject): EditorActionField[] {
  return actionOptionFor(String(action.actionType || ''))?.fields || []
}

function actionLabelOf(action: SchemaObject): string {
  const type = String(action.actionType || '')
  return actionOptionFor(type)?.label || type || '动作'
}

function shortText(value: unknown): string {
  if (value == null || value === '') return ''
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  if (!text) return ''
  return text.length > 48 ? `${text.slice(0, 48)}…` : text
}

function actionSummary(action: SchemaObject): string {
  const type = String(action.actionType || '')
  const preferred: Record<string, string[]> = {
    toast: ['msg'],
    ajax: ['api', 'url'],
    setValue: ['componentId', 'value'],
    url: ['url'],
    link: ['link'],
    dialog: ['dialog.title'],
    drawer: ['drawer.title'],
    reload: ['componentId'],
    broadcast: ['eventName'],
    custom: ['args.script'],
    confirmDialog: ['msg'],
  }
  for (const key of preferred[type] || []) {
    const text = shortText(getActionValue(action, key))
    if (text) return text
  }
  for (const field of fieldsOf(action)) {
    const text = shortText(getActionValue(action, field.key))
    if (text) return `${field.label}：${text}`
  }
  return ''
}

function expressionValue(action: SchemaObject): string {
  return String(getActionValue(action, 'expression') ?? '')
}

function confirmTextValue(action: SchemaObject): string {
  return String(getActionValue(action, 'confirmText') ?? '')
}

function onDocumentClick(event: MouseEvent) {
  if (!menuOpen.value) return
  const root = dropdownRef.value
  if (root && event.target instanceof Node && !root.contains(event.target)) menuOpen.value = false
}

onMounted(() => document.addEventListener('click', onDocumentClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick))
</script>

<template>
  <div class="space-y-3" data-editor-event-designer>
    <div ref="dropdownRef" class="relative" data-add-event-dropdown>
      <Button
        type="button"
        class="add-event-dropdown w-full"
        aria-haspopup="menu"
        :aria-expanded="menuOpen"
        data-add-event
        @click="menuOpen = !menuOpen"
      >
        <span>添加事件</span>
        <svg class="ml-1 size-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="m4 6 4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </Button>
      <div
        v-if="menuOpen"
        role="menu"
        data-event-menu
        class="absolute left-0 right-0 z-20 mt-1 max-h-60 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
      >
        <button
          v-for="item in availableEvents"
          :key="item.name"
          type="button"
          role="menuitem"
          class="flex w-full items-center rounded px-2 py-1.5 text-left text-sm hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
          :data-event-option="item.name"
          :disabled="isEventAdded(item.name)"
          :title="isEventAdded(item.name) ? '您已添加该事件' : item.description"
          @click="addEvent(item.name)"
        >
          {{ item.label }}
        </button>
      </div>
    </div>

    <p v-if="!eventNames.length" class="text-center text-xs text-muted-foreground" data-event-empty-hint>
      快去添加事件，让你的产品动起来吧
    </p>

    <section
      v-for="eventName in eventNames"
      :key="eventName"
      class="rounded-md border bg-card"
      :data-event-name="eventName"
      data-event-item
    >
      <header class="flex items-center gap-1 px-2 py-1.5" :class="isCollapsed(eventName) ? '' : 'border-b'">
        <button
          type="button"
          data-event-toggle
          class="flex min-w-0 flex-1 items-center gap-1.5 text-left"
          :title="descriptionOfEvent(eventName)"
          :aria-expanded="!isCollapsed(eventName)"
          @click="onToggleCollapse(eventName)"
        >
          <span class="text-xs text-muted-foreground">{{ isCollapsed(eventName) ? '▸' : '▾' }}</span>
          <span class="truncate text-sm font-medium">{{ labelOfEvent(eventName) }}</span>
          <span class="ml-auto shrink-0 text-[11px] text-muted-foreground">{{ actionsOf(eventName).length }} 个动作</span>
        </button>
        <Button size="sm" variant="ghost" class="h-7 shrink-0 px-2 text-xs text-destructive" data-event-delete @click="removeEvent(eventName)">
          删除事件
        </Button>
      </header>

      <div v-show="!isCollapsed(eventName)" class="space-y-2 p-2">
        <div
          v-for="(action, index) in actionsOf(eventName)"
          :key="index"
          class="flex flex-wrap items-center gap-1.5 rounded-md border bg-muted/20 px-2 py-1.5"
          :data-action-index="index"
          data-action-row
        >
          <Badge variant="outline" class="font-mono text-[10px]">{{ index + 1 }}</Badge>
          <span class="shrink-0 text-xs font-medium" data-action-label>{{ actionLabelOf(action) }}</span>
          <span class="min-w-0 flex-1 truncate text-xs text-muted-foreground" data-action-summary :title="actionSummary(action)">
            {{ actionSummary(action) }}
          </span>
          <span class="ml-auto flex items-center gap-0.5">
            <Button size="sm" variant="ghost" class="h-7 px-1.5 text-xs" data-action-edit title="编辑动作" @click="openEditAction(eventName, index)">
              编辑
            </Button>
            <Button size="sm" variant="ghost" class="h-7 px-1.5 text-xs" data-action-copy title="复制动作" @click="duplicateAction(eventName, index)">
              复制
            </Button>
            <Button
              size="sm"
              variant="ghost"
              class="h-7 px-1.5 text-xs"
              data-action-move-up
              :disabled="index === 0"
              title="上移动作"
              @click="moveAction(eventName, index, -1)"
            >
              上移
            </Button>
            <Button
              size="sm"
              variant="ghost"
              class="h-7 px-1.5 text-xs"
              data-action-move-down
              :disabled="index === actionsOf(eventName).length - 1"
              title="下移动作"
              @click="moveAction(eventName, index, 1)"
            >
              下移
            </Button>
            <Button
              size="sm"
              variant="ghost"
              class="h-7 px-1.5 text-xs text-destructive"
              data-action-delete
              title="删除动作"
              @click="removeAction(eventName, index)"
            >
              删除
            </Button>
          </span>
        </div>

        <div class="flex items-center pt-1">
          <Button size="sm" variant="outline" class="w-full" data-add-action @click="openAddAction(eventName)">添加动作</Button>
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

    <Dialog :open="!!draftAction" @update:open="onDraftOpenChange">
      <DialogContent v-if="draftAction" class="max-w-xl max-h-[85vh] overflow-y-auto" data-event-action-dialog>
        <div class="px-6 pt-6">
          <DialogHeader>
            <DialogTitle>{{ isNewAction ? '添加动作' : '编辑动作' }}</DialogTitle>
          </DialogHeader>
        </div>

        <div class="grid gap-4 px-6 py-4">
          <div class="grid gap-1.5">
            <Label class="text-xs">动作类型</Label>
            <select
              data-field="actionType"
              aria-label="动作类型"
              class="h-9 w-full rounded-md border bg-background px-3 text-sm"
              :value="draftType"
              @change="onDraftTypeChange(($event.target as HTMLSelectElement).value)"
            >
              <option v-if="!actionOptionFor(draftType)" :value="draftType">{{ draftType || 'action' }}</option>
              <option v-for="option in actionOptions" :key="option.type" :value="option.type">
                {{ option.label }}
              </option>
            </select>
          </div>

          <p v-if="actionOptionFor(draftType)?.description" class="text-xs text-muted-foreground">
            {{ actionOptionFor(draftType)?.description }}
          </p>

          <div v-if="draftFields.length" class="grid gap-3 sm:grid-cols-2">
            <template v-for="field in draftFields" :key="field.key">
              <div
                :data-action-field="field.key"
                :class="field.control === 'boolean' ? 'flex items-end' : 'grid gap-1.5'"
              >
                <label v-if="field.control === 'boolean'" class="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    :data-field="field.key"
                    :checked="!!fieldValue(draftAction, field)"
                    @change="onDraftBoolean(field, ($event.target as HTMLInputElement).checked)"
                  />
                  {{ field.label }}
                </label>
                <template v-else>
                  <Label class="text-xs">{{ field.label }}</Label>
                  <select
                    v-if="field.control === 'select'"
                    class="h-9 w-full rounded-md border bg-background px-3 text-sm"
                    :data-field="field.key"
                    :value="fieldString(draftAction, field)"
                    :aria-label="field.label"
                    @change="onDraftText(field, ($event.target as HTMLSelectElement).value)"
                  >
                    <option value="">（空）</option>
                    <option v-for="opt in field.options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                  </select>
                  <Textarea
                    v-else-if="field.control === 'textarea'"
                    :model-value="fieldString(draftAction, field)"
                    :placeholder="field.placeholder"
                    :data-field="field.key"
                    class="min-h-20 font-mono text-xs"
                    :aria-label="field.label"
                    @update:model-value="onDraftText(field, $event)"
                  />
                  <JsonValueInput
                    v-else-if="field.control === 'json'"
                    :model-value="fieldValue(draftAction, field)"
                    :placeholder="field.placeholder"
                    @update:model-value="onDraftJson(field, $event)"
                  />
                  <Input
                    v-else
                    :type="field.control === 'number' ? 'number' : 'text'"
                    :model-value="field.control === 'number' ? fieldNumber(draftAction, field) : fieldString(draftAction, field)"
                    :placeholder="field.placeholder"
                    :data-field="field.key"
                    :aria-label="field.label"
                    @update:model-value="onDraftText(field, $event)"
                  />
                </template>
              </div>
            </template>
          </div>
          <p v-else-if="draftType === 'close'" class="text-xs text-muted-foreground">该动作没有必填参数。</p>

          <div class="grid gap-3 border-t pt-3 sm:grid-cols-2">
            <div class="grid gap-1.5">
              <Label class="text-xs">执行条件</Label>
              <Input
                :model-value="expressionValue(draftAction)"
                placeholder="例如：${status === 1}"
                data-field="expression"
                aria-label="执行条件"
                @update:model-value="updateDraftField('expression', $event === '' ? undefined : $event)"
              />
            </div>
            <div class="grid gap-1.5">
              <Label class="text-xs">确认文案</Label>
              <Input
                :model-value="confirmTextValue(draftAction)"
                placeholder="执行前弹出确认"
                data-field="confirmText"
                aria-label="确认文案"
                @update:model-value="updateDraftField('confirmText', $event === '' ? undefined : $event)"
              />
            </div>
          </div>
        </div>

        <DialogFooter class="px-6 pb-6">
          <Button variant="outline" data-dialog-cancel @click="closeDraft">取消</Button>
          <Button data-dialog-confirm @click="confirmDraft">确定</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
