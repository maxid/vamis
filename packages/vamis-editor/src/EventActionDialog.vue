<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  VamisClear,
  VamisIcon,
} from '@maxid-open/vamis-ui'
import { cloneSchema, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import EventSchemaForm from './EventSchemaForm.vue'
import {
  ACTION_GROUPS,
  ACTION_OPTIONS,
  actionFieldSchema,
  actionGroupDisplayLabel,
  actionLabel,
  changeActionType,
  getCommonUseActions,
  localizeActionOption,
  recordCommonUseAction,
  type CommonUseAction,
  type EditorActionOption,
  type EventVariableHint,
} from './event-actions'
import { useEditorTranslate } from './editor-i18n'
import { CHECK_ICON_BODY, SEARCH_ICON_BODY } from './event-icons'
import eventEmptyImg from './icons/event-empty.png'

const props = withDefaults(
  defineProps<{
    open: boolean
    initialAction?: SchemaObject | null
    actions?: EditorActionOption[]
    eventVariables?: EventVariableHint[]
    disabled?: boolean
  }>(),
  { initialAction: null, actions: undefined, eventVariables: () => [], disabled: false },
)
const emit = defineEmits<{
  'update:open': [open: boolean]
  confirm: [action: SchemaObject]
}>()

const translator = useEditorTranslate()
const t: TranslateFn = (key, data) => translator.value(key, data)

const draft = ref<SchemaObject>({})
const search = ref('')
const submitErrorKey = ref('')
const submitError = computed(() => (submitErrorKey.value ? t(submitErrorKey.value) : ''))
const commonActions = ref<CommonUseAction[]>([])
const expanded = reactive<Record<string, boolean>>({})

watch(
  () => [props.open, props.initialAction] as const,
  ([open]) => {
    if (!open) return
    draft.value = cloneSchema(props.initialAction || {})
    search.value = ''
    submitErrorKey.value = ''
    commonActions.value = getCommonUseActions()
  },
  { immediate: true },
)

const draftType = computed(() => String(draft.value.actionType || ''))
const combinedOptions = computed(() => {
  const translate = translator.value
  const extra = (props.actions || []).map((item) => localizeActionOption(item, translate))
  const extraTypes = new Set(extra.map((item) => item.type))
  return [
    ...extra,
    ...ACTION_OPTIONS.filter((item) => !extraTypes.has(item.type)).map((item) => localizeActionOption(item, translate)),
  ]
})
const currentOption = computed(() => combinedOptions.value.find((item) => item.type === draftType.value))

const treeGroups = computed(() => {
  const kw = search.value.trim().toLowerCase()
  const groups: { group: string; label: string; items: EditorActionOption[] }[] = ACTION_GROUPS.map((group) => ({
    group,
    label: actionGroupDisplayLabel(group, translator.value),
    items: combinedOptions.value.filter(
      (option) =>
        option.group === group &&
        (!kw || option.label.toLowerCase().includes(kw) || option.type.toLowerCase().includes(kw)),
    ),
  }))
  if (
    draftType.value &&
    !combinedOptions.value.some((item) => item.type === draftType.value) &&
    (!kw || draftType.value.toLowerCase().includes(kw))
  ) {
    groups.push({
      group: '已配置动作',
      label: actionGroupDisplayLabel('已配置动作', translator.value),
      items: [{ type: draftType.value, label: draftType.value, group: '其他', fields: [] }],
    })
  }
  return groups.filter((item) => item.items.length)
})

function groupExpanded(group: string): boolean {
  return expanded[group] !== false
}

function toggleGroup(group: string) {
  expanded[group] = !groupExpanded(group)
}

function selectActionType(type: string) {
  if (props.disabled) return
  if (draftType.value === type) return
  draft.value = changeActionType(draft.value, type, combinedOptions.value)
  submitErrorKey.value = ''
}

const descriptionNodes = computed<SchemaObject[]>(() => [
  {
    type: 'textarea',
    name: 'description',
    label: t('Editor.actionDialog.actionDescLabel'),
    mode: 'horizontal',
    minRows: 3,
    maxLength: 512,
    showCounter: true,
  },
])

const basicNodes = computed<SchemaObject[]>(() => {
  if (!draftType.value) return []
  const option = currentOption.value
  if (!option) return []
  return option.fields
    .filter((field) => (field.visibleOn ? field.visibleOn(draft.value) : true))
    .map((field) => actionFieldSchema(field))
})

const ignoreErrorField = computed<SchemaObject>(() => ({
  type: 'button-group-select',
  name: 'ignoreError',
  label: t('Editor.actionDialog.ignoreErrorLabel'),
  options: [
    { label: t('Editor.actionDialog.ignoreErrorIgnore'), value: '1' },
    { label: t('Editor.actionDialog.ignoreErrorNoIgnore'), value: '2' },
    { label: t('Editor.actionDialog.ignoreErrorPreset'), value: '3' },
  ],
  pipeIn: (value: unknown) => (value === true ? '1' : value === false ? '2' : '3'),
  pipeOut: (value: unknown) => (value === '1' ? true : value === '2' ? false : undefined),
}))

const ignoreErrorRemark = computed(() => {
  const value = draft.value.ignoreError
  if (value === false) return t('Editor.actionDialog.ignoreRemarkFalse')
  if (value === undefined) return t('Editor.actionDialog.ignoreRemarkUndefined')
  return ''
})

const advancedRestNodes = computed<SchemaObject[]>(() => [
  {
    type: 'input-text',
    name: 'stopPropagation',
    label: t('Editor.actionDialog.stopPropagationLabel'),
    placeholder: t('Editor.actionDialog.stopPropagationPlaceholder'),
  },
  {
    type: 'input-text',
    name: 'expression',
    label: t('Editor.actionDialog.expressionLabel'),
    placeholder: t('Editor.actionDialog.expressionPlaceholder'),
  },
  {
    type: 'input-text',
    name: 'confirmText',
    label: t('Editor.actionDialog.confirmTextLabel'),
    placeholder: t('Editor.actionDialog.confirmTextPlaceholder'),
  },
])

const showBasicPlaceholder = computed(() => !!draftType.value && basicNodes.value.length === 0)

function commonActionLabel(item: CommonUseAction): string {
  return combinedOptions.value.find((option) => option.type === item.value)?.label || item.label
}

function close() {
  emit('update:open', false)
}

function confirm() {
  if (props.disabled) return
  if (!draftType.value) {
    submitErrorKey.value = 'Editor.actionDialog.selectPlaceholder'
    return
  }
  recordCommonUseAction({
    label: currentOption.value?.label || actionLabel(draftType.value, translator.value),
    value: draftType.value,
  })
  emit('confirm', cloneSchema(draft.value))
}
</script>

<template>
  <Dialog :open="open" @update:open="(next) => emit('update:open', next)">
    <DialogContent
      v-if="open"
      class="vamis-event-action-dialog"
      data-event-action-dialog
      @pointer-down-outside.prevent
      @escape-key-down.prevent
    >
      <DialogHeader class="vamis-event-dialog-header">
        <DialogTitle class="vamis-event-dialog-title">{{ t('Editor.actionDialog.title') }}</DialogTitle>
        <DialogDescription class="sr-only">{{ t('Editor.actionDialog.description') }}</DialogDescription>
      </DialogHeader>

      <div class="vamis-event-action-body">
        <div v-if="commonActions.length" class="vamis-common-actions" data-common-actions>
          <span class="vamis-common-actions-label">{{ t('Editor.actionDialog.commonActions') }}</span>
          <div
            v-for="item in commonActions"
            :key="item.value"
            class="vamis-common-action-tag"
            role="button"
            tabindex="0"
            :data-common-action-tag="item.value"
            @click="selectActionType(item.value)"
            @keydown.enter.prevent="selectActionType(item.value)"
          >
            {{ commonActionLabel(item) }}
          </div>
        </div>
        <div class="vamis-action-config-panel">
          <div class="vamis-action-left-panel">
            <div class="vamis-action-panel-title">{{ t('Editor.actionDialog.executeAction') }}</div>
            <div class="vamis-action-tree-search">
              <Input
                :model-value="search"
                class="vamis-action-tree-search-input"
                :placeholder="t('Editor.actionDialog.searchPlaceholder')"
                :aria-label="t('Editor.actionDialog.searchPlaceholder')"
                data-action-search
                @update:model-value="search = String($event)"
              />
              <svg
                v-if="!search"
                class="vamis-action-search-icon"
                viewBox="0 0 16 16"
                aria-hidden="true"
                v-html="SEARCH_ICON_BODY"
              />
              <span
                v-else
                class="vamis-action-search-clear"
                role="button"
                tabindex="0"
                :aria-label="t('Editor.actionDialog.clearSearch')"
                @click="search = ''"
                @keydown.enter.prevent="search = ''"
              ><VamisClear /></span>
            </div>

            <div class="vamis-action-tree" role="tree" :aria-label="t('Editor.actionDialog.executeAction')">
              <div v-for="group in treeGroups" :key="group.group" class="vamis-action-tree-group-wrap">
                <div
                  class="vamis-action-tree-group"
                  role="button"
                  tabindex="0"
                  :aria-expanded="groupExpanded(group.group)"
                  :data-action-group="group.group"
                  @click="toggleGroup(group.group)"
                  @keydown.enter.prevent="toggleGroup(group.group)"
                  @keydown.space.prevent="toggleGroup(group.group)"
                >
                  <span>{{ group.label }}</span>
                  <svg
                    class="vamis-action-group-caret"
                    :class="{ 'is-collapsed': !groupExpanded(group.group) }"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="m4 6 4 4 4-4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </div>
                <div v-show="groupExpanded(group.group)" class="vamis-action-tree-children">
                  <div
                    v-for="opt in group.items"
                    :key="opt.type"
                    role="treeitem"
                    :aria-selected="draftType === opt.type"
                    :data-action-type-option="opt.type"
                    class="vamis-action-tree-leaf"
                    :class="{ 'is-checked': draftType === opt.type }"
                    @click="selectActionType(opt.type)"
                    @keydown.enter.prevent="selectActionType(opt.type)"
                  >
                    <span class="vamis-action-tree-leaf-label">{{ opt.label }}</span>
                    <svg
                      v-if="draftType === opt.type"
                      class="vamis-action-tree-check"
                      viewBox="0 0 16 16"
                      aria-hidden="true"
                      v-html="CHECK_ICON_BODY"
                    />
                  </div>
                </div>
              </div>
              <p v-if="!treeGroups.length" class="vamis-action-tree-no-result">{{ t('Editor.actionDialog.noMatch') }}</p>
            </div>
          </div>

          <div class="vamis-action-right-panel">
            <div class="vamis-action-right-container">
              <section v-if="eventVariables.length" class="vamis-event-variables" data-event-variables>
                <div class="vamis-event-variables-title">{{ t('Editor.eventVariables.title') }}</div>
                <ul class="vamis-event-variables-list">
                  <li
                    v-for="item in eventVariables"
                    :key="item.path"
                    class="vamis-event-variable-item"
                    :data-event-variable-path="item.path"
                  >
                    <code class="vamis-event-variable-path">{{ item.path }}</code>
                    <span class="vamis-event-variable-title">{{ item.title }}</span>
                  </li>
                </ul>
              </section>
              <template v-if="!draftType">
                <div class="vamis-action-placeholder" data-action-empty-placeholder>
                  <img :src="eventEmptyImg" alt="" class="vamis-action-placeholder-img" />
                  <span>{{ t('Editor.actionDialog.selectPlaceholder') }}</span>
                </div>
              </template>
              <template v-else>
                <div class="vamis-action-panel-title vamis-action-title-desc">
                  <span>{{ t('Editor.actionDialog.actionDescTitle') }}</span>
                  <span
                    v-if="currentOption?.description"
                    class="vamis-action-help-icon"
                    :title="currentOption.description"
                  >
                    <VamisIcon name="question" />
                  </span>
                </div>
                <EventSchemaForm :model-value="draft" :nodes="descriptionNodes" :disabled="disabled" @update:model-value="draft = $event" />

                <div class="vamis-action-panel-title">{{ t('Editor.actionDialog.basicSettings') }}</div>
                <EventSchemaForm v-if="basicNodes.length" v-model="draft" :nodes="basicNodes" :disabled="disabled" />
                <div
                  v-else-if="showBasicPlaceholder"
                  class="vamis-action-placeholder is-no-settings"
                  data-action-no-settings
                >
                  <img :src="eventEmptyImg" alt="" class="vamis-action-placeholder-img" />
                  <span>{{ t('Editor.actionDialog.noSettings') }}</span>
                </div>

                <div class="vamis-action-panel-title">{{ t('Editor.actionDialog.advancedSettings') }}</div>
                <EventSchemaForm :model-value="draft" :nodes="[ignoreErrorField]" :disabled="disabled" @update:model-value="draft = $event" />
                <p v-if="ignoreErrorRemark" class="vamis-action-ignore-remark">{{ ignoreErrorRemark }}</p>
                <EventSchemaForm :model-value="draft" :nodes="advancedRestNodes" :disabled="disabled" @update:model-value="draft = $event" />
              </template>
              <p v-if="submitError" class="vamis-event-form-error" data-action-submit-error>{{ submitError }}</p>
            </div>
          </div>
        </div>
      </div>

      <DialogFooter class="vamis-event-dialog-footer">
        <Button variant="outline" class="vamis-event-dialog-btn" data-dialog-cancel :disabled="disabled" @click="close">
          {{ t('Editor.action.cancel') }}
        </Button>
        <Button class="vamis-event-dialog-btn vamis-event-dialog-btn--primary" data-dialog-confirm :disabled="disabled" @click="confirm">
          {{ t('Editor.action.confirm') }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
