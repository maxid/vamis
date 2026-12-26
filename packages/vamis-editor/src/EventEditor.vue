<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  VamisIcon,
} from '@maxid-open/vamis-ui'
import { cloneSchema, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import EventActionDialog from './EventActionDialog.vue'
import EventSchemaForm from './EventSchemaForm.vue'
import {
  actionLabel,
  actionSummaryOf,
  cloneOnEvent,
  eventOptionFor,
  eventsForType,
  flattenEventVariables,
  reorderActions,
  type EditorActionOption,
  type EditorEventOption,
} from './event-actions'
import { EVENT_ICON_DEFS } from './event-icons'
import eventEmptyImg from './icons/event-empty.png'
import { useEditorTranslate } from './editor-i18n'
import './event-editor.css'

const props = withDefaults(
  defineProps<{
    value?: Record<string, any>
    componentType?: string
    events?: EditorEventOption[]
    translate?: TranslateFn
    actions?: EditorActionOption[]
    disabled?: boolean
  }>(),
  { value: undefined, componentType: '', events: undefined, translate: undefined, actions: undefined, disabled: false },
)
const emit = defineEmits<{
  change: [value: Record<string, any>]
}>()

const translator = useEditorTranslate()
const t: TranslateFn = (key, data) => translator.value(key, data)
const eventTranslate = computed<TranslateFn>(() => props.translate ?? translator.value)

const menuOpen = ref(false)
const dropdownRef = ref<HTMLElement | null>(null)
const expandedMap = reactive<Record<string, boolean>>({})

const availableEvents = computed(() => props.events ?? eventsForType(props.componentType, eventTranslate.value))
const cleanValue = computed(() => cloneOnEvent(props.value))

function defaultEventNames(): string[] {
  if (props.value != null) return []
  return availableEvents.value.filter((item) => item.defaultShow).map((item) => item.name)
}

const eventNames = computed(() => {
  const names = Object.keys(cleanValue.value).filter(
    (key) => !key.startsWith('$$') && cleanValue.value[key] && typeof cleanValue.value[key] === 'object',
  )
  for (const name of defaultEventNames()) {
    if (!names.includes(name)) names.push(name)
  }
  return names
})

const usedEvents = computed(() => new Set(eventNames.value))

function commit(next: Record<string, any>) {
  if (props.disabled) return
  emit('change', cloneOnEvent(next))
}

function eventConfig(name: string): Record<string, any> {
  const raw = cleanValue.value[name]
  if (raw && typeof raw === 'object') return raw
  return { actions: [] }
}

function actionsOf(name: string): SchemaObject[] {
  const actions = eventConfig(name).actions
  return Array.isArray(actions) ? actions : []
}

function optionForEvent(name: string): EditorEventOption {
  return availableEvents.value.find((item) => item.name === name) || eventOptionFor(name, props.componentType, eventTranslate.value)
}

function labelOfEvent(name: string): string {
  return optionForEvent(name).label
}

function labelOfAction(type: string): string {
  return props.actions?.find((item) => item.type === type)?.label || actionLabel(type, translator.value)
}

function summaryOfAction(action: SchemaObject): string {
  return actionSummaryOf(action, translator.value)
}

function descriptionOfEvent(name: string): string {
  return optionForEvent(name).description || name
}

function strongDescOfEvent(name: string): string {
  return optionForEvent(name).strongDesc || ''
}

function isExpanded(name: string): boolean {
  return expandedMap[name] !== false
}

function showHeaderBottomBorder(name: string): boolean {
  return (actionsOf(name).length > 0 && isExpanded(name)) || !!strongDescOfEvent(name)
}

function onToggleCollapse(name: string) {
  expandedMap[name] = !isExpanded(name)
}

function isEventAdded(name: string): boolean {
  return usedEvents.value.has(name)
}

function ensureEventInNext(next: Record<string, any>, name: string): Record<string, any> {
  if (!next[name] || typeof next[name] !== 'object') next[name] = { actions: [] }
  return next[name]
}

function addEvent(name: string) {
  if (!name || isEventAdded(name) || props.disabled) return
  const next = cloneOnEvent(props.value)
  for (const defName of defaultEventNames()) {
    if (!next[defName]) next[defName] = { actions: [] }
  }
  next[name] = { actions: [] }
  expandedMap[name] = true
  menuOpen.value = false
  commit(next)
}

function removeEvent(name: string) {
  if (props.disabled) return
  const next = cloneOnEvent(props.value)
  delete next[name]
  for (const defName of defaultEventNames()) {
    if (defName !== name && !next[defName]) next[defName] = { actions: [] }
  }
  commit(next)
}

function removeAction(name: string, index: number) {
  if (props.disabled) return
  const next = cloneOnEvent(props.value)
  const config = ensureEventInNext(next, name)
  config.actions = actionsOf(name).filter((_item, itemIndex) => itemIndex !== index)
  commit(next)
}

function duplicateAction(name: string, index: number) {
  if (props.disabled) return
  const next = cloneOnEvent(props.value)
  const config = ensureEventInNext(next, name)
  const list = actionsOf(name).map((item) => cloneSchema(item))
  if (index < 0 || index >= list.length) return
  list.splice(index + 1, 0, cloneSchema(list[index]))
  config.actions = list
  commit(next)
}

function moveActionTo(name: string, from: number, to: number) {
  if (props.disabled || from === to) return
  const next = cloneOnEvent(props.value)
  const config = ensureEventInNext(next, name)
  config.actions = reorderActions(actionsOf(name), from, to)
  commit(next)
}

const dragState = ref<{ eventName: string; index: number } | null>(null)

function onDragStart(eventName: string, index: number, event: DragEvent) {
  if (props.disabled) {
    event.preventDefault()
    return
  }
  dragState.value = { eventName, index }
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
  }
}

function onDrop(eventName: string, index: number, event: DragEvent) {
  event.preventDefault()
  const state = dragState.value
  dragState.value = null
  if (!state || state.eventName !== eventName) return
  moveActionTo(eventName, state.index, index)
}

function onDragEnd() {
  dragState.value = null
}

const draftAction = ref<SchemaObject | null>(null)
const draftEventName = ref('')
const draftIndex = ref(-1)
const draftEventVariables = computed(() =>
  draftEventName.value ? flattenEventVariables(optionForEvent(draftEventName.value).dataSchema) : [],
)

function openAddAction(name: string) {
  if (props.disabled) return
  draftEventName.value = name
  draftIndex.value = -1
  draftAction.value = { actionType: '' }
}

function openEditAction(name: string, index: number) {
  if (props.disabled) return
  const current = actionsOf(name)[index]
  if (!current) return
  draftEventName.value = name
  draftIndex.value = index
  draftAction.value = cloneSchema(current)
}

function onDraftOpenChange(open: boolean) {
  if (!open) closeDraft()
}

function closeDraft() {
  draftAction.value = null
  draftEventName.value = ''
  draftIndex.value = -1
}

function confirmDraft(action: SchemaObject) {
  const name = draftEventName.value
  if (!name || !action?.actionType) return
  const next = cloneOnEvent(props.value)
  const config = ensureEventInNext(next, name)
  const list = actionsOf(name).map((item) => cloneSchema(item))
  const copy = cloneSchema(action)
  if (draftIndex.value >= 0 && draftIndex.value < list.length) list.splice(draftIndex.value, 1, copy)
  else list.push(copy)
  config.actions = list
  closeDraft()
  commit(next)
}

const settingOpen = ref(false)
const settingEventName = ref('')
const settingDraft = ref<Record<string, any>>({})
const settingErrorKey = ref('')

const settingEventLabel = computed(() => labelOfEvent(settingEventName.value))
const settingError = computed(() => (settingErrorKey.value ? t(settingErrorKey.value) : ''))

const settingNodes = computed<SchemaObject[]>(() => {
  const nodes: SchemaObject[] = [
    {
      type: 'switch',
      name: 'debounce.open',
      label: t('Editor.event.debounceLabel'),
      description: t('Editor.event.debounceDesc'),
    },
  ]
  if (settingDraft.value.debounce?.open) {
    nodes.push({
      type: 'input-number',
      name: 'debounce.wait',
      label: t('Editor.event.debounceWaitLabel'),
      required: true,
      min: 0,
      max: 10000,
      suffix: 'ms',
    })
  }
  nodes.push({
    type: 'switch',
    name: 'track.open',
    label: t('Editor.event.trackLabel'),
    description: t('Editor.event.trackDesc'),
  })
  if (settingDraft.value.track?.open) {
    nodes.push({ type: 'input-text', name: 'track.id', label: 'track-id', required: true })
    nodes.push({ type: 'input-text', name: 'track.name', label: 'track-name', required: true })
  }
  return nodes
})

function openEventSettings(name: string) {
  const conf = eventConfig(name)
  settingEventName.value = name
  settingErrorKey.value = ''
  settingDraft.value = {
    debounce: {
      open: !!conf.debounce,
      wait: conf.debounce?.wait ?? 100,
    },
    track: {
      open: !!conf.track,
      id: conf.track?.id ?? '',
      name: conf.track?.name ?? '',
    },
  }
  settingOpen.value = true
}

function confirmEventSettings() {
  if (props.disabled) return
  const name = settingEventName.value
  if (!name) return
  const draft = settingDraft.value
  const debounceOn = draft.debounce?.open === true
  const trackOn = draft.track?.open === true
  const wait = Number(draft.debounce?.wait)
  if (debounceOn && (!Number.isFinite(wait) || wait < 0 || wait > 10000)) {
    settingErrorKey.value = 'Editor.event.debounceInvalid'
    return
  }
  const trackId = draft.track?.id == null ? '' : String(draft.track.id)
  const trackName = draft.track?.name == null ? '' : String(draft.track.name)
  if (trackOn && (!trackId.trim() || !trackName.trim())) {
    settingErrorKey.value = 'Editor.event.trackRequired'
    return
  }

  const next = cloneOnEvent(props.value)
  const config: Record<string, any> = { ...eventConfig(name) }
  delete config.debounce
  delete config.track
  if (debounceOn) config.debounce = { wait }
  if (trackOn) config.track = { id: trackId, name: trackName }
  next[name] = config
  settingOpen.value = false
  commit(next)
}

function onDocumentClick(event: MouseEvent) {
  if (!menuOpen.value) return
  const root = dropdownRef.value
  if (root && event.target instanceof Node && !root.contains(event.target)) menuOpen.value = false
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') menuOpen.value = false
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onDocumentKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onDocumentKeydown)
})
</script>

<template>
  <div class="vamis-event-editor" data-editor-event-designer>
    <div ref="dropdownRef" class="vamis-event-header-wrap">
      <header class="vamis-event-control-header" :class="{ 'no-bd-btm': !eventNames.length }">
        <Button
          type="button"
          variant="outline"
          class="vamis-event-add-btn add-event-dropdown"
          aria-haspopup="menu"
          :aria-expanded="menuOpen"
          :disabled="disabled"
          data-add-event
          @click.stop="menuOpen = !menuOpen"
        >
          {{ t('Editor.event.addEvent') }}
        </Button>
      </header>
      <ul v-if="menuOpen" role="menu" data-event-menu class="vamis-event-menu">
        <li
          v-for="item in availableEvents"
          :key="item.name"
          role="menuitem"
          tabindex="0"
          class="vamis-event-menu-item"
          :class="{ 'is-disabled': isEventAdded(item.name) || disabled }"
          :aria-disabled="isEventAdded(item.name) || disabled"
          :data-event-option="item.name"
          :title="isEventAdded(item.name) ? t('Editor.event.alreadyAdded') : undefined"
          @click="addEvent(item.name)"
          @keydown.enter.prevent="addEvent(item.name)"
        >
          <a class="vamis-event-menu-link">{{ item.label }}</a>
        </li>
      </ul>
    </div>

    <ul class="vamis-event-control-content">
      <li v-for="eventName in eventNames" :key="eventName" class="vamis-event-item" :data-event-name="eventName" data-event-item>
        <div
          class="vamis-event-item-header"
          :class="{ 'no-bd-btm': !showHeaderBottomBorder(eventName) }"
          :data-event-header="eventName"
        >
          <div class="vamis-event-item-title" :title="descriptionOfEvent(eventName)">
            {{ labelOfEvent(eventName) }}
          </div>
          <div class="vamis-event-item-toolbar">
            <div
              class="vamis-event-tool"
              :class="{ 'is-disabled': disabled }"
              role="button"
              tabindex="0"
              :title="t('Editor.event.addAction')"
              :aria-label="t('Editor.event.addAction')"
              data-event-add-action
              @click.stop="openAddAction(eventName)"
              @keydown.enter.prevent.stop="openAddAction(eventName)"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" v-html="EVENT_ICON_DEFS.add.body" />
            </div>
            <div
              class="vamis-event-tool"
              :class="{ 'is-disabled': disabled }"
              role="button"
              tabindex="0"
              :title="t('Editor.event.removeEvent')"
              :aria-label="t('Editor.event.removeEvent')"
              data-event-delete
              @click.stop="removeEvent(eventName)"
              @keydown.enter.prevent.stop="removeEvent(eventName)"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" v-html="EVENT_ICON_DEFS.deleteEvent.body" />
            </div>
            <div
              class="vamis-event-tool"
              :class="{ 'is-disabled': disabled }"
              role="button"
              tabindex="0"
              :title="t('Editor.event.settings')"
              :aria-label="t('Editor.event.settings')"
              data-event-settings
              @click.stop="openEventSettings(eventName)"
              @keydown.enter.prevent.stop="openEventSettings(eventName)"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" v-html="EVENT_ICON_DEFS.eventSetting.body" />
            </div>
            <div
              class="vamis-event-tool"
              role="button"
              tabindex="0"
              :title="isExpanded(eventName) ? t('Editor.event.collapse') : t('Editor.event.expand')"
              :aria-label="isExpanded(eventName) ? t('Editor.event.collapse') : t('Editor.event.expand')"
              :aria-expanded="isExpanded(eventName)"
              data-event-toggle
              @click.stop="onToggleCollapse(eventName)"
              @keydown.enter.prevent.stop="onToggleCollapse(eventName)"
            >
              <svg
                viewBox="0 0 16 16"
                class="vamis-event-chevron"
                :class="{ 'is-collapsed': !isExpanded(eventName) }"
                aria-hidden="true"
                v-html="EVENT_ICON_DEFS.chevron.body"
              />
            </div>
          </div>
        </div>

        <div v-if="strongDescOfEvent(eventName)" class="vamis-event-strong-desc">
          <VamisIcon name="info" class="vamis-event-strong-icon" />
          <span class="vamis-event-strong-text">{{ t('Editor.event.strongTip', { text: strongDescOfEvent(eventName) }) }}</span>
        </div>

        <ul v-if="actionsOf(eventName).length && isExpanded(eventName)" class="vamis-event-item-content">
          <li
            v-for="(action, index) in actionsOf(eventName)"
            :key="index"
            class="vamis-option-control-item"
            :class="{ 'is-dragging': dragState?.eventName === eventName && dragState?.index === index }"
            :data-action-index="index"
            data-action-row
            draggable="true"
            @dragstart="onDragStart(eventName, index, $event)"
            @dragover.prevent
            @drop="onDrop(eventName, index, $event)"
            @dragend="onDragEnd"
          >
            <div class="vamis-action-control-header">
              <div class="vamis-action-control-left">
                <div class="vamis-action-drag-bar" :title="t('Editor.event.dragSort')" :aria-label="t('Editor.event.dragSort')" data-action-drag>
                  <svg viewBox="0 0 16 16" aria-hidden="true" v-html="EVENT_ICON_DEFS.drag.body" />
                </div>
                <div class="vamis-action-item-type" data-action-label>{{ labelOfAction(String(action.actionType || '')) }}</div>
                <span v-if="action.description" class="vamis-action-desc-tip" :title="String(action.description)">
                  <VamisIcon name="question" />
                </span>
              </div>
              <div class="vamis-action-control-right">
                <div
                  class="vamis-action-tool"
                  :class="{ 'is-disabled': disabled }"
                  role="button"
                  tabindex="0"
                  :title="t('Editor.event.editAction')"
                  :aria-label="t('Editor.event.editAction')"
                  data-action-edit
                  @click.stop="openEditAction(eventName, index)"
                  @keydown.enter.prevent.stop="openEditAction(eventName, index)"
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true" v-html="EVENT_ICON_DEFS.setting.body" />
                </div>
                <div
                  class="vamis-action-tool vamis-action-copy-tool"
                  :class="{ 'is-disabled': disabled }"
                  role="button"
                  tabindex="0"
                  :title="t('Editor.event.copyAction')"
                  :aria-label="t('Editor.event.copyAction')"
                  data-action-copy
                  @click.stop="duplicateAction(eventName, index)"
                  @keydown.enter.prevent.stop="duplicateAction(eventName, index)"
                >
                  <VamisIcon name="copy" />
                </div>
                <div
                  class="vamis-action-tool"
                  :class="{ 'is-disabled': disabled }"
                  role="button"
                  tabindex="0"
                  :title="t('Editor.event.removeAction')"
                  :aria-label="t('Editor.event.removeAction')"
                  data-action-delete
                  @click.stop="removeAction(eventName, index)"
                  @keydown.enter.prevent.stop="removeAction(eventName, index)"
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true" v-html="EVENT_ICON_DEFS.deleteAction.body" />
                </div>
              </div>
            </div>
            <div
              v-if="summaryOfAction(action)"
              class="vamis-action-control-content"
              data-action-summary
              :title="summaryOfAction(action)"
            >
              {{ summaryOfAction(action) }}
            </div>
          </li>
        </ul>
      </li>

      <div v-if="!eventNames.length" class="vamis-event-placeholder" data-event-empty-hint>
        {{ t('Editor.event.emptyHint') }}
      </div>
    </ul>

    <EventActionDialog
      :open="!!draftAction"
      :initial-action="draftAction"
      :actions="actions"
      :event-variables="draftEventVariables"
      :disabled="disabled"
      @update:open="onDraftOpenChange"
      @confirm="confirmDraft"
    />

    <Dialog :open="settingOpen" @update:open="(next) => (settingOpen = next)">
      <DialogContent v-if="settingOpen" class="vamis-event-setting-dialog" :show-close-button="false" data-event-setting-dialog>
        <DialogHeader class="vamis-event-dialog-header">
          <DialogTitle class="vamis-event-dialog-title">{{ t('Editor.event.settingsTitle', { label: settingEventLabel }) }}</DialogTitle>
          <DialogDescription class="sr-only">{{ t('Editor.event.settingsDesc') }}</DialogDescription>
        </DialogHeader>
        <div class="vamis-event-setting-body">
          <EventSchemaForm v-model="settingDraft" :nodes="settingNodes" :label-width="112" :disabled="disabled" />
          <p v-if="settingError" class="vamis-event-form-error" data-event-setting-error>{{ settingError }}</p>
        </div>
        <DialogFooter class="vamis-event-dialog-footer">
          <Button
            variant="outline"
            class="vamis-event-dialog-btn"
            data-event-setting-cancel
            @click="settingOpen = false"
          >
            {{ t('Editor.action.cancel') }}
          </Button>
          <Button
            class="vamis-event-dialog-btn vamis-event-dialog-btn--primary"
            data-event-setting-confirm
            :disabled="disabled"
            @click="confirmEventSettings"
          >
            {{ t('Editor.action.confirm') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
