<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { VamisCaret, VamisClose, VamisIcon } from '@maxid-open/vamis-ui'
import { filterTpl, resolveClassName, useData, useEnv, type OptionItem } from '@maxid-open/vamis-core'
import { registerComponentRuntimeLocales } from '../../../component-runtime-locale'
import { INPUT_CITY_RUNTIME_LOCALES } from '../InputCity.locale'
import VamisOverlay from '../../../overlay/VamisOverlay.vue'

const props = defineProps<{
  modelValue: number | string | undefined
  options: OptionItem[]
  placeholder?: string
  disabled?: boolean
  searchable?: boolean
  itemClassName?: unknown
  searchPlaceholder?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: number | string] }>()
const env = useEnv()
registerComponentRuntimeLocales(INPUT_CITY_RUNTIME_LOCALES)
const data = useData()
const rootEl = ref<HTMLElement | null>(null)
const triggerEl = ref<HTMLElement | null>(null)
const searchEl = ref<HTMLInputElement | null>(null)
const open = ref(false)
const keyword = ref('')
const triggerWidth = ref(0)

const selected = computed(() =>
  props.options.find((item) => String(item.value) === String(props.modelValue)),
)
const filtered = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  if (!q) return props.options
  return props.options.filter((item) => String(item.label).toLowerCase().includes(q))
})
const itemClass = computed(() => resolveClassName(props.itemClassName, data.value))
const placeholderText = computed(() => filterTpl(String(props.placeholder || ''), data.value))
const popoverStyle = computed(() =>
  triggerWidth.value ? { width: `${Math.max(triggerWidth.value, 120)}px` } : undefined,
)

function measureWidth() {
  triggerWidth.value = rootEl.value?.offsetWidth || triggerEl.value?.offsetWidth || 0
}

function onResize() {
  if (open.value) measureWidth()
}

function toggle() {
  if (props.disabled) return
  open.value = !open.value
  if (open.value) {
    keyword.value = ''
    void nextTick(() => {
      measureWidth()
      searchEl.value?.focus()
    })
  }
}

function close() {
  open.value = false
  keyword.value = ''
}

function pick(option: OptionItem) {
  if (option.disabled) return
  emit('update:modelValue', option.value as number | string)
  close()
}

watch(
  () => props.modelValue,
  () => {
    if (!open.value) keyword.value = ''
  },
  { flush: 'post' },
)

onMounted(() => {
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
})
</script>

<template>
  <div
    ref="rootEl"
    class="vamis-select vamis-city-select"
    :class="[itemClass, { 'is-opened': open, 'is-disabled': disabled, 'is-focused': open }]"
  >
    <div
      ref="triggerEl"
      class="vamis-select__input"
      :class="{ 'is-focused': open, 'is-disabled': disabled }"
      @click="toggle"
    >
      <div class="vamis-select__value">
        <span v-if="selected" class="vamis-select__single">{{ selected.label }}</span>
        <span v-else class="vamis-select__placeholder">{{ placeholderText }}</span>
      </div>
      <span class="vamis-select__suffix">
        <VamisCaret class="vamis-select__caret" :open="open" />
      </span>
    </div>
    <VamisOverlay
      :show="open"
      :target="triggerEl"
      :gap="4"
      layer-class="vamis-city-select__overlay"
      @outside="close"
    >
      <div class="vamis-select__popover vamis-city-select__popover" :style="popoverStyle">
        <div
          v-if="searchable"
          class="vamis-select__search vamis-select__search--line"
          @mousedown.stop
        >
          <div class="vamis-select__search-inner">
            <VamisIcon name="search" class="vamis-select__search-icon" />
            <input
              ref="searchEl"
              v-model="keyword"
              class="vamis-select__search-input"
              :placeholder="searchPlaceholder || env.translate('Select.searchPromptText')"
            >
            <button
              v-if="keyword"
              type="button"
              class="vamis-select__search-clear"
              :aria-label="env.translate('Select.clearSearch')"
              @mousedown.prevent
              @click="keyword = ''"
            ><VamisClose /></button>
          </div>
        </div>
        <div class="vamis-select__list">
          <div
            v-for="option in filtered"
            :key="String(option.value)"
            role="option"
            class="vamis-select__item"
            :class="{ 'is-active': String(option.value) === String(modelValue), 'is-disabled': option.disabled }"
            @click="pick(option)"
          >
            {{ option.label }}
          </div>
          <div v-if="!filtered.length" class="vamis-select__empty">{{ env.translate('InputCity.runtime.noResults') }}</div>
        </div>
      </div>
    </VamisOverlay>
  </div>
</template>
