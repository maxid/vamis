<script setup lang="ts">
import { computed, ref } from 'vue'
import { VamisCaret, VamisIcon } from '@maxid-open/vamis-ui'
import { useEnv } from '@maxid-open/vamis-core'
import VamisOverlay from '../../../overlay/VamisOverlay.vue'

export type ConditionPickerOption = {
  label: string
  value: string
  disabled?: boolean
  header?: boolean
}

const props = defineProps<{
  modelValue: string
  options: ConditionPickerOption[]
  placeholder: string
  disabled?: boolean
  searchable?: boolean
  chip?: boolean
  pickerClass?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const env = useEnv()
const open = ref(false)
const query = ref('')
const triggerEl = ref<HTMLElement | null>(null)

const selected = computed(() => props.options.find((item) => !item.header && item.value === props.modelValue))
const visible = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return props.options
  return props.options.filter((item) => item.header || item.label.toLowerCase().includes(q))
})

function toggle() {
  if (props.disabled) return
  open.value = !open.value
  if (!open.value) query.value = ''
}
function close() {
  open.value = false
  query.value = ''
}
function pick(item: ConditionPickerOption) {
  if (item.header || item.disabled) return
  emit('update:modelValue', item.value)
  close()
}
</script>

<template>
  <div class="vamis-cb-picker" :class="[pickerClass, { 'is-chip': chip, 'is-open': open, 'is-disabled': disabled }]">
    <button
      ref="triggerEl"
      type="button"
      class="vamis-cb-picker__trigger"
      :disabled="disabled"
      :data-value="modelValue"
      @click="toggle"
    >
      <span :class="selected ? 'vamis-cb-picker__value' : 'vamis-cb-picker__placeholder'">
        {{ selected ? selected.label : placeholder }}
      </span>
      <VamisCaret v-if="!chip" class="vamis-cb-picker__caret" :open="open" />
    </button>
    <VamisOverlay :show="open" :target="triggerEl" :gap="4" layer-class="vamis-cb-picker__overlay vamis-overlay--popover" @outside="close">
      <div class="vamis-cb-picker__menu" :class="{ 'is-chip-menu': chip }">
        <div v-if="searchable && !chip" class="vamis-cb-picker__search">
          <input
            v-model="query"
            type="text"
            class="vamis-cb-picker__search-input"
            :placeholder="env.translate('placeholder.enter')"
            @mousedown.stop
          >
          <VamisIcon name="search" class="vamis-cb-picker__search-icon" />
        </div>
        <button
          v-for="item in visible"
          :key="`${item.header ? 'h' : 'v'}-${item.value}-${item.label}`"
          type="button"
          class="vamis-cb-picker__option"
          :class="{ 'is-header': item.header, 'is-active': !item.header && item.value === modelValue, 'is-disabled': item.disabled }"
          :data-cb-option="item.header ? undefined : item.value"
          :disabled="item.disabled || item.header"
          @click="pick(item)"
        >{{ item.label }}</button>
      </div>
    </VamisOverlay>
  </div>
</template>
