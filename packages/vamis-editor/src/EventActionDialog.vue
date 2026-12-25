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
import { cloneSchema, type SchemaObject } from '@maxid-open/vamis-core'
import EventSchemaForm from './EventSchemaForm.vue'
import {
  ACTION_GROUPS,
  ACTION_OPTIONS,
  actionFieldSchema,
  actionLabel,
  changeActionType,
  getCommonUseActions,
  recordCommonUseAction,
  type CommonUseAction,
  type EditorActionOption,
} from './event-actions'
import { CHECK_ICON_BODY, SEARCH_ICON_BODY } from './event-icons'
import eventEmptyImg from './icons/event-empty.png'

const props = withDefaults(
  defineProps<{
    open: boolean
    initialAction?: SchemaObject | null
    actions?: EditorActionOption[]
    disabled?: boolean
  }>(),
  { initialAction: null, actions: undefined, disabled: false },
)
const emit = defineEmits<{
  'update:open': [open: boolean]
  confirm: [action: SchemaObject]
}>()

const draft = ref<SchemaObject>({})
const search = ref('')
const submitError = ref('')
const commonActions = ref<CommonUseAction[]>([])
const expanded = reactive<Record<string, boolean>>({})

watch(
  () => [props.open, props.initialAction] as const,
  ([open]) => {
    if (!open) return
    draft.value = cloneSchema(props.initialAction || {})
    search.value = ''
    submitError.value = ''
    commonActions.value = getCommonUseActions()
  },
  { immediate: true },
)

const draftType = computed(() => String(draft.value.actionType || ''))
const combinedOptions = computed(() => {
  const extra = props.actions || []
  const extraTypes = new Set(extra.map((item) => item.type))
  return [...extra, ...ACTION_OPTIONS.filter((item) => !extraTypes.has(item.type))]
})
const currentOption = computed(() => combinedOptions.value.find((item) => item.type === draftType.value))

const treeGroups = computed(() => {
  const kw = search.value.trim().toLowerCase()
  const groups: { group: string; items: EditorActionOption[] }[] = ACTION_GROUPS.map((group) => ({
    group,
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
    groups.push({ group: '已配置动作', items: [{ type: draftType.value, label: draftType.value, group: '其他', fields: [] }] })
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
  submitError.value = ''
}

const descriptionNodes = computed<SchemaObject[]>(() => [
  {
    type: 'textarea',
    name: 'description',
    label: '动作描述',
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
    .map(actionFieldSchema)
})

const ignoreErrorField: SchemaObject = {
  type: 'button-group-select',
  name: 'ignoreError',
  label: '错误忽略',
  options: [
    { label: '忽略', value: '1' },
    { label: '不忽略', value: '2' },
    { label: '预设', value: '3' },
  ],
  pipeIn: (value: unknown) => (value === true ? '1' : value === false ? '2' : '3'),
  pipeOut: (value: unknown) => (value === '1' ? true : value === '2' ? false : undefined),
}

const ignoreErrorRemark = computed(() => {
  const value = draft.value.ignoreError
  if (value === false) return '找不到组件和动作执行失败都中断'
  if (value === undefined) return '找不到组件容忍，动作执行失败才中断'
  return ''
})

const advancedRestNodes: SchemaObject[] = [
  { type: 'input-text', name: 'stopPropagation', label: '阻断条件', placeholder: '点击编写表达式' },
  { type: 'input-text', name: 'expression', label: '执行条件', placeholder: '默认执行该动作' },
  { type: 'input-text', name: 'confirmText', label: '确认文案', placeholder: '执行前弹出确认' },
]

const showBasicPlaceholder = computed(() => !!draftType.value && basicNodes.value.length === 0)

function close() {
  emit('update:open', false)
}

function confirm() {
  if (props.disabled) return
  if (!draftType.value) {
    submitError.value = '请选择执行动作'
    return
  }
  recordCommonUseAction({ label: currentOption.value?.label || actionLabel(draftType.value), value: draftType.value })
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
        <DialogTitle class="vamis-event-dialog-title">动作配置</DialogTitle>
        <DialogDescription class="sr-only">选择执行动作并配置动作参数、高级设置</DialogDescription>
      </DialogHeader>

      <div class="vamis-event-action-body">
        <div v-if="commonActions.length" class="vamis-common-actions" data-common-actions>
          <span class="vamis-common-actions-label">常用动作：</span>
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
            {{ item.label }}
          </div>
        </div>
        <div class="vamis-action-config-panel">
          <div class="vamis-action-left-panel">
            <div class="vamis-action-panel-title">执行动作</div>
            <div class="vamis-action-tree-search">
              <Input
                :model-value="search"
                class="vamis-action-tree-search-input"
                placeholder="请搜索执行动作"
                aria-label="请搜索执行动作"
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
                aria-label="清空搜索"
                @click="search = ''"
                @keydown.enter.prevent="search = ''"
              ><VamisClear /></span>
            </div>

            <div class="vamis-action-tree" role="tree" aria-label="执行动作">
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
                  <span>{{ group.group }}</span>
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
              <p v-if="!treeGroups.length" class="vamis-action-tree-no-result">未匹配到数据</p>
            </div>
          </div>

          <div class="vamis-action-right-panel">
            <div class="vamis-action-right-container">
              <template v-if="!draftType">
                <div class="vamis-action-placeholder" data-action-empty-placeholder>
                  <img :src="eventEmptyImg" alt="" class="vamis-action-placeholder-img" />
                  <span>请选择执行动作</span>
                </div>
              </template>
              <template v-else>
                <div class="vamis-action-panel-title vamis-action-title-desc">
                  <span>动作说明</span>
                  <span
                    v-if="currentOption?.description"
                    class="vamis-action-help-icon"
                    :title="currentOption.description"
                  >
                    <VamisIcon name="question" />
                  </span>
                </div>
                <EventSchemaForm :model-value="draft" :nodes="descriptionNodes" :disabled="disabled" @update:model-value="draft = $event" />

                <div class="vamis-action-panel-title">基础设置</div>
                <EventSchemaForm v-if="basicNodes.length" v-model="draft" :nodes="basicNodes" :disabled="disabled" />
                <div
                  v-else-if="showBasicPlaceholder"
                  class="vamis-action-placeholder is-no-settings"
                  data-action-no-settings
                >
                  <img :src="eventEmptyImg" alt="" class="vamis-action-placeholder-img" />
                  <span>无配置内容</span>
                </div>

                <div class="vamis-action-panel-title">高级设置</div>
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
          取消
        </Button>
        <Button class="vamis-event-dialog-btn vamis-event-dialog-btn--primary" data-dialog-confirm :disabled="disabled" @click="confirm">
          确认
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
