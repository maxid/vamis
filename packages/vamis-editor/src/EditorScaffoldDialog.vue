<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue'
import { createDefaultEnv, type RendererEnv, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@maxid-open/vamis-ui'
import type { EditorManager, ScaffoldRequest } from './manager'
import type { ScaffoldFooterAction, ScaffoldWizardState } from './scaffold-steps'
import {
  SCAFFOLD_FETCHER_KEY,
  createScaffoldWizardState,
  goToNextScaffoldStep,
  goToPrevScaffoldStep,
  cleanScaffoldSubmitValues,
  patchScaffoldWizardValues,
  scaffoldCurrentStepNodes,
  scaffoldFooterActions,
  scaffoldSteps,
} from './scaffold-steps'
import SchemaControls from './SchemaControls.vue'
import { useEditorTranslate } from './editor-i18n'

const props = defineProps<{
  request: ScaffoldRequest | null
  manager: EditorManager
  fetcher?: RendererEnv['fetcher']
}>()

const translate = useEditorTranslate()
const t: TranslateFn = (key, data) => translate.value(key, data)

const defaultEnv = createDefaultEnv({ parseLocation: false })
provide(SCAFFOLD_FETCHER_KEY, () => props.fetcher || defaultEnv.fetcher)

const wizard = ref<ScaffoldWizardState>({ step: 0, values: {} })
const stepErrors = ref<Array<{ name: string; label: string }>>([])
const errorText = computed(() =>
  stepErrors.value.length
    ? stepErrors.value.map((item) => t('Editor.scaffold.requiredField', { label: item.label })).join('；')
    : '',
)

const FOOTER_LABEL_KEYS: Record<ScaffoldFooterAction, string> = {
  skip: 'Editor.scaffold.skip',
  prev: 'Editor.scaffold.prev',
  next: 'Editor.scaffold.next',
  confirm: 'Editor.action.confirm',
  cancel: 'Editor.action.cancel',
}
const footerLabel = (action: ScaffoldFooterAction) => t(FOOTER_LABEL_KEYS[action])

watch(
  () => props.request,
  (request) => {
    stepErrors.value = []
    if (!request) {
      wizard.value = { step: 0, values: {} }
      return
    }
    wizard.value = createScaffoldWizardState(request.form, request.value)
  },
  { immediate: true },
)

const form = computed(() => props.request?.form || null)
const steps = computed(() => scaffoldSteps(form.value))
const isStepsWizard = computed(() => !!form.value?.stepsBody && steps.value.length > 0)
const currentNodes = computed<SchemaObject[]>(() =>
  scaffoldCurrentStepNodes(form.value, wizard.value.step),
)
const footerActions = computed<ScaffoldFooterAction[]>(() =>
  scaffoldFooterActions(form.value, wizard.value.step),
)
const modalWidth = computed(() => form.value?.modalWidth || 700)
const dialogStyle = computed(() => ({
  width: `${modalWidth.value}px`,
  maxWidth: 'calc(100vw - 32px)',
}))

function onPatch(field: string, value: unknown) {
  wizard.value = {
    ...wizard.value,
    values: patchScaffoldWizardValues(wizard.value.values, field, value),
  }
}

function onNext() {
  if (!form.value) return
  const result = goToNextScaffoldStep(form.value, wizard.value)
  if (!result.validation.ok) {
    stepErrors.value = result.validation.errors
    return
  }
  stepErrors.value = []
  wizard.value = result.state
}

function onPrev() {
  stepErrors.value = []
  if (!form.value) return
  wizard.value = goToPrevScaffoldStep(form.value, wizard.value)
}

function onConfirm() {
  stepErrors.value = []
  props.manager.completeScaffold(cleanScaffoldSubmitValues(wizard.value.values))
}

function onSkip() {
  stepErrors.value = []
  props.manager.completeScaffold(cleanScaffoldSubmitValues(wizard.value.values))
}

function onCancel() {
  stepErrors.value = []
  props.manager.cancelScaffold()
}

function onOpenChange(open: boolean) {
  if (!open) onCancel()
}

function onAction(action: ScaffoldFooterAction) {
  if (action === 'skip') onSkip()
  else if (action === 'prev') onPrev()
  else if (action === 'next') onNext()
  else if (action === 'confirm') onConfirm()
  else onCancel()
}

function isPrimaryAction(action: ScaffoldFooterAction): boolean {
  return action === 'confirm' || action === 'next'
}

function onEscapeKeyDown(event: Event) {
  event.preventDefault()
  onCancel()
}
</script>

<template>
  <Dialog :open="!!request" @update:open="onOpenChange">
    <DialogContent
      v-if="request && form"
      class="vamis-editor-scaffold-dialog"
      data-scaffold-dialog
      :data-scaffold-kind="form.scaffoldKind || 'generic'"
      :style="dialogStyle"
      :aria-describedby="undefined"
      @escape-key-down="onEscapeKeyDown"
      @pointer-down-outside.prevent
      @interact-outside.prevent
    >
      <DialogHeader class="vamis-editor-scaffold-dialog__header">
        <DialogTitle class="vamis-editor-scaffold-dialog__title">{{ form.title || t('Editor.scaffold.defaultTitle') }}</DialogTitle>
      </DialogHeader>

      <div
        v-if="isStepsWizard"
        class="vamis-editor-scaffold-steps"
        data-scaffold-steps
        role="list"
        :aria-label="t('Editor.scaffold.stepsAria')"
      >
        <template v-for="(stepItem, index) in steps" :key="`${index}-${stepItem.title}`">
          <div
            v-if="index > 0"
            class="vamis-editor-scaffold-step-line"
            :class="{ 'is-done': index <= wizard.step }"
            aria-hidden="true"
          />
          <div
            class="vamis-editor-scaffold-step"
            :class="{
              'is-active': index === wizard.step,
              'is-done': index < wizard.step,
            }"
            role="listitem"
            :aria-current="index === wizard.step ? 'step' : undefined"
            :data-step-index="index"
          >
            <span class="vamis-editor-scaffold-step-dot">{{ index + 1 }}</span>
            <span class="vamis-editor-scaffold-step-title">{{ stepItem.title }}</span>
          </div>
        </template>
      </div>

      <div class="vamis-editor-scaffold-body">
        <SchemaControls
          :nodes="currentNodes"
          :value="wizard.values"
          :identity="`${request.targetId}:${wizard.step}`"
          @patch="onPatch"
        />
        <p v-if="errorText" class="vamis-editor-scaffold-error" data-scaffold-error role="alert">{{ errorText }}</p>
      </div>

      <DialogFooter class="vamis-editor-scaffold-footer" data-scaffold-footer>
        <Button
          v-for="action in footerActions"
          :key="action"
          type="button"
          :variant="isPrimaryAction(action) ? 'default' : 'outline'"
          :data-scaffold-action="action"
          @click="onAction(action)"
        >{{ footerLabel(action) }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
