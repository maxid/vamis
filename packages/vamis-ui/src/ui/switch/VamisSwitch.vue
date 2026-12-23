<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue?: boolean
    disabled?: boolean
    ariaLabel?: string
  }>(),
  { modelValue: false, disabled: false },
)

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const checked = computed(() => props.modelValue === true)

function onChange(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).checked)
}
</script>

<template>
  <label class="vamis-switch" :class="{ 'is-checked': checked, 'is-disabled': disabled }">
    <input
      class="vamis-switch__input"
      type="checkbox"
      :checked="checked"
      :disabled="disabled"
      :aria-label="ariaLabel"
      @change="onChange"
    />
    <span class="vamis-switch__text"></span>
    <span class="vamis-switch__slider" aria-hidden="true"></span>
  </label>
</template>
