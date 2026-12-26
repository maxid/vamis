<script setup lang="ts">
import { computed } from 'vue'
import type { TranslateFn } from '@maxid-open/vamis-core'
import { Textarea, VamisSwitch } from '@maxid-open/vamis-ui'
import {
  toggleAdaptorDraft,
  type AdaptorKey,
  type ApiDialogDraft,
} from './api-config'
import { useEditorTranslate } from './editor-i18n'

const props = defineProps<{
  label: string
  field: AdaptorKey
  draft: ApiDialogDraft
  paramsText: string
  returnTip: string
}>()

const translator = useEditorTranslate()
const t: TranslateFn = (key, params) => translator.value(key, params)
const trustedTip = computed(() => t('Editor.api.adaptorTrustedTip'))
const paramsHelp = computed(() =>
  t('Editor.api.adaptorParamsHelp', { params: props.paramsText, returnTip: props.returnTip }),
)

function onSwitch(on: boolean) {
  toggleAdaptorDraft(props.draft, props.field, on)
}

function onCode(value: string | number) {
  props.draft[props.field].code = String(value ?? '')
  props.draft[props.field].touched = true
}
</script>

<template>
  <div class="vamis-api-group" :data-field-group="field">
    <div class="vamis-api-field" :data-api-field="field">
      <div class="vamis-api-field__label">{{ label }}</div>
      <div class="vamis-api-field__control vamis-api-field__control--switch">
        <VamisSwitch
          :model-value="draft[field].enabled"
          :aria-label="label"
          :data-switch-for="field"
          @update:model-value="onSwitch"
        />
      </div>
    </div>
    <div class="vamis-api-group__body">
      <p class="vamis-api-trusted-tip" :data-trusted-tip="field">{{ trustedTip }}</p>
      <template v-if="draft[field].enabled">
        <Textarea
          :model-value="draft[field].code"
          rows="6"
          class="vamis-api-code-textarea font-mono text-xs"
          :data-field="field"
          :aria-label="t('Editor.api.adaptorCodeAria', { label })"
          @update:model-value="onCode"
        />
        <p class="vamis-api-help">{{ paramsHelp }}</p>
      </template>
    </div>
  </div>
</template>
