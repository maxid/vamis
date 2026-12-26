<script setup lang="ts">
import { computed, ref } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
  VamisSwitch,
} from '@maxid-open/vamis-ui'
import {
  REMARK_COMMON_ICONS,
  createRemarkDialogDraft,
  localizeRemarkPlacements,
  localizeRemarkTriggerOptions,
  isRemarkSwitchChecked,
  mergeRemarkDialogDraft,
  normalizeRemarkTrigger,
  remarkControlLabel,
  remarkSwitchWriteValue,
  remarkTriggerLabel,
  type RemarkDialogDraft,
} from './remark-control'
import { useEditorTranslate } from './editor-i18n'
import './remark-control.css'

const props = defineProps<{
  schema: SchemaObject
  disabled?: boolean
}>()

const data = useData()
const host = useValueHost()

const translator = useEditorTranslate()
const t: TranslateFn = (key, params) => translator.value(key, params)
const fieldName = computed(() => String(props.schema.name || 'remark'))
const rowLabel = computed(() => remarkControlLabel(props.schema, undefined, translator.value))
const dialogTitle = computed(() => remarkControlLabel(props.schema, undefined, translator.value))
const localizedPlacements = computed(() => localizeRemarkPlacements(translator.value))
const localizedTriggers = computed(() => localizeRemarkTriggerOptions(translator.value))
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const value = computed(() => getByPath(data.value, fieldName.value))
const checked = computed(() => isRemarkSwitchChecked(value.value))
const rootCloseVisible = computed(() => draft.value.trigger.includes('click'))

function onSwitchChange(next: boolean) {
  if (locked.value) return
  host?.setValue(fieldName.value, remarkSwitchWriteValue(value.value, next))
}

const dialogOpen = ref(false)
const triggerOpen = ref(false)
const draft = ref<RemarkDialogDraft>(createRemarkDialogDraft(undefined))

function openDialog() {
  if (locked.value || !checked.value) return
  draft.value = createRemarkDialogDraft(value.value)
  triggerOpen.value = false
  dialogOpen.value = true
}

function closeDialog() {
  dialogOpen.value = false
  triggerOpen.value = false
}

function confirmDialog() {
  if (locked.value) return
  host?.setValue(fieldName.value, mergeRemarkDialogDraft(value.value, draft.value))
  closeDialog()
}

function toggleTrigger(value: string) {
  const current = normalizeRemarkTrigger(draft.value.trigger)
  const next = current.includes(value)
    ? current.filter((item) => item !== value)
    : [...current, value]
  draft.value = { ...draft.value, trigger: next }
}
</script>

<template>
  <div
    class="vamis-editor-remark-field vamis-form-item vamis-form-item--horizontal vamis-form-item--horizontal-justify"
    data-panel-control="remark-switch-control"
    :data-name="fieldName"
  >
    <div class="vamis-form-item__label">
      <span class="vamis-form-item__label-inner">{{ rowLabel }}</span>
    </div>
    <div class="vamis-form-item__value">
      <div class="vamis-remark-switch-more" :class="{ 'is-checked': checked }">
        <div v-if="checked && !locked" class="vamis-remark-switch-actions" data-role="switch-more-actions">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            class="vamis-remark-setting-entry"
            data-action="edit-remark"
            :data-tooltip="t('Editor.remark.editDetail')"
            data-position="bottom"
            :title="t('Editor.remark.editDetail')"
            @click="openDialog"
          >
            <span class="vamis-remark-setting-label">{{ t('Editor.remark.settings') }}</span>
            <span class="vamis-remark-setting-edit" aria-hidden="true">
              <svg viewBox="0 0 14 14" width="12" height="12" xmlns="http://www.w3.org/2000/svg">
                <path
                  d="m10.496.834 2.672 2.672a.797.797 0 0 1 0 1.128l-2.264 2.264L4.4 13.402H.6v-3.8l7.248-7.248 1.52-1.52a.797.797 0 0 1 1.128 0ZM7.67 3.663 1.4 9.933v2.669h2.669l6.269-6.271L7.67 3.663Zm2.262-2.262L8.235 3.098l2.669 2.669 1.697-1.697-2.669-2.669ZM7 12.6h4.8v.8H7v-.8Z"
                  fill="currentColor"
                />
              </svg>
            </span>
          </Button>
          <hr class="vamis-remark-switch-divider" />
        </div>
        <VamisSwitch
          :model-value="checked"
          :disabled="locked"
          :aria-label="rowLabel"
          data-field="switch"
          @update:model-value="onSwitchChange"
        />
      </div>
    </div>

    <Dialog :open="dialogOpen" @update:open="(open: boolean) => { if (!open) closeDialog() }">
      <DialogContent
        class="vamis-remark-dialog w-[800px] max-w-[calc(100vw-32px)]"
        :aria-describedby="undefined"
        data-panel-dialog="remark-switch"
      >
        <DialogHeader class="vamis-remark-dialog__header">
          <DialogTitle class="vamis-remark-dialog__title">{{ dialogTitle }}</DialogTitle>
        </DialogHeader>

        <div class="vamis-remark-dialog__grid grid grid-cols-2 gap-6 px-6 py-4">
          <div class="vamis-remark-dialog__col space-y-3" data-col="left">
            <div class="space-y-1.5" data-field-row="title">
              <Label class="vamis-remark-dialog__label">{{ t('Editor.remark.titleLabel') }}</Label>
              <Input
                :model-value="draft.title"
                type="text"
                name="title"
                data-field="title"
                :aria-label="t('Editor.remark.titleLabel')"
                :placeholder="t('Editor.remark.titlePlaceholder')"
                @input="draft.title = ($event.target as HTMLInputElement).value"
              />
            </div>
            <div class="space-y-1.5" data-field-row="content">
              <Label class="vamis-remark-dialog__label">{{ t('Editor.remark.contentLabel') }}</Label>
              <Textarea
                :model-value="draft.content"
                name="content"
                data-field="content"
                :aria-label="t('Editor.remark.contentLabel')"
                class="min-h-[67px]"
                @input="draft.content = ($event.target as HTMLTextAreaElement).value"
              />
            </div>
          </div>

          <div class="vamis-remark-dialog__col space-y-3" data-col="right">
            <div class="space-y-1.5" data-field-row="placement">
              <Label class="vamis-remark-dialog__label">{{ t('Editor.remark.placementLabel') }}</Label>
              <div class="vamis-remark-placement-group" data-field="placement" role="group" :aria-label="t('Editor.remark.placementLabel')">
                <Button
                  v-for="opt in localizedPlacements"
                  :key="opt.value"
                  type="button"
                  :variant="draft.placement === opt.value ? 'default' : 'outline'"
                  size="sm"
                  :data-value="opt.value"
                  :aria-pressed="draft.placement === opt.value"
                  :class="[
                    'vamis-remark-placement-btn',
                    draft.placement === opt.value ? 'is-active' : '',
                  ]"
                  @click="draft.placement = opt.value"
                >
                  {{ opt.label }}
                </Button>
              </div>
            </div>

            <div class="space-y-1.5" data-field-row="icon">
              <Label class="vamis-remark-dialog__label">{{ t('Editor.remark.iconLabel') }}</Label>
              <div class="vamis-remark-icon-picker">
                <div class="vamis-remark-icon-input">
                  <span class="vamis-remark-icon-preview">
                    <i v-if="draft.icon" :class="draft.icon" aria-hidden="true" />
                  </span>
                  <Input
                    :model-value="draft.icon"
                    type="text"
                    name="icon"
                    data-field="icon"
                    :aria-label="t('Editor.remark.iconLabel')"
                    :placeholder="t('Editor.remark.iconPlaceholder')"
                    @input="draft.icon = ($event.target as HTMLInputElement).value"
                  />
                  <Button
                    v-if="draft.icon"
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    class="vamis-remark-icon-clear"
                    data-action="clear-icon"
                    :aria-label="t('Editor.remark.clearIcon')"
                    :title="t('Editor.remark.clearIcon')"
                    @click="draft.icon = ''"
                  >
                    ×
                  </Button>
                </div>
                <div class="vamis-remark-icon-grid" data-role="icon-grid">
                  <Button
                    v-for="icon in REMARK_COMMON_ICONS"
                    :key="icon"
                    type="button"
                    variant="outline"
                    size="sm"
                    :data-icon="icon"
                    :title="icon"
                    :aria-label="icon"
                    :class="['vamis-remark-icon-choice', { 'is-active': draft.icon === icon }]"
                    @click="draft.icon = icon"
                  >
                    <i :class="icon" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>

            <div class="space-y-1.5" data-field-row="className">
              <Label class="vamis-remark-dialog__label">{{ t('Editor.remark.classNameLabel') }}</Label>
              <Input
                :model-value="draft.className"
                type="text"
                name="className"
                data-field="className"
                :aria-label="t('Editor.remark.classNameLabel')"
                @input="draft.className = ($event.target as HTMLInputElement).value"
              />
            </div>

            <div class="space-y-1.5" data-field-row="trigger">
              <Label class="vamis-remark-dialog__label">{{ t('Editor.remark.triggerLabel') }}</Label>
              <div class="vamis-remark-trigger-select" data-field="trigger" role="group" :aria-label="t('Editor.remark.triggerLabel')">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  class="vamis-remark-trigger-toggle"
                  data-action="toggle-trigger"
                  aria-haspopup="true"
                  :aria-expanded="triggerOpen"
                  @click="triggerOpen = !triggerOpen"
                >
                  <span class="vamis-remark-trigger-tags">
                    <span
                      v-for="item in draft.trigger"
                      :key="item"
                      class="vamis-remark-trigger-tag"
                      :data-trigger-value="item"
                    >{{ remarkTriggerLabel(item, translator) }}</span>
                  </span>
                  <span class="vamis-remark-trigger-arrow" aria-hidden="true">{{ triggerOpen ? '▴' : '▾' }}</span>
                </Button>
                <div v-if="triggerOpen" class="vamis-remark-trigger-options" role="group" :aria-label="t('Editor.remark.triggerOptionsAria')">
                  <div
                    v-for="opt in localizedTriggers"
                    :key="opt.value"
                    class="vamis-remark-trigger-option"
                    :data-option-value="opt.value"
                    @click="toggleTrigger(opt.value)"
                  >
                    <Checkbox
                      :model-value="draft.trigger.includes(opt.value)"
                      :value="opt.value"
                      :data-value="opt.value"
                      :aria-label="opt.label"
                      @click.stop
                      @update:model-value="toggleTrigger(opt.value)"
                    />
                    <span>{{ opt.label }}</span>
                  </div>
                </div>
              </div>
            </div>

            <div v-if="rootCloseVisible" class="vamis-remark-rootclose-row" data-field-row="rootClose">
              <Label class="vamis-remark-dialog__label">{{ t('Editor.remark.rootCloseLabel') }}</Label>
              <div data-field="rootClose">
                <VamisSwitch
                  :model-value="draft.rootClose"
                  :aria-label="t('Editor.remark.rootCloseLabel')"
                  @update:model-value="draft.rootClose = $event"
                />
              </div>
            </div>
          </div>
        </div>

        <DialogFooter class="px-6 pb-4">
          <Button type="button" variant="outline" data-action="cancel" @click="closeDialog">{{ t('Editor.action.cancel') }}</Button>
          <Button type="button" data-action="confirm" @click="confirmDialog">{{ t('Editor.action.confirm') }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
