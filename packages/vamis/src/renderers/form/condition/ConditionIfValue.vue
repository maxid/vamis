<script setup lang="ts">
import { ref } from 'vue'
import { VamisIcon } from '@maxid-open/vamis-ui'
import { useEnv, type SchemaObject } from '@maxid-open/vamis-core'
import ConditionFormulaDialog from './ConditionFormulaDialog.vue'

const props = defineProps<{
  modelValue?: string
  formula?: SchemaObject | null
  disabled?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const env = useEnv()
const open = ref(false)

function update(value: unknown) {
  emit('update:modelValue', value == null ? '' : String(value))
}
</script>

<template>
  <span class="vamis-cb-if-wrap">
    <button
      type="button"
      class="vamis-cb-if"
      :class="{ 'is-active': !!modelValue }"
      :disabled="disabled"
      :title="env.translate('Condition.if_tooltip')"
      :aria-label="env.translate('Condition.if_title')"
      @click="open = true"
    >
      <VamisIcon name="if" />
    </button>
    <ConditionFormulaDialog
      v-model:open="open"
      :model-value="modelValue || ''"
      :formula="formula || undefined"
      :title="env.translate('Condition.if_title')"
      :eval-mode="true"
      :mixed-mode="false"
      @update:model-value="update"
    />
  </span>
</template>
