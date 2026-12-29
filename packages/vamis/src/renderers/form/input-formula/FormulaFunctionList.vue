<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VamisIcon } from '@maxid-open/vamis-ui'
import { useEnv } from '@maxid-open/vamis-core'

export interface FormulaFunctionDoc {
  name: string
  description?: string
  example?: string
  params?: Array<{ name?: string; type?: string; description?: string }>
  [propName: string]: unknown
}

export interface FormulaFunctionGroup {
  groupName: string
  items: FormulaFunctionDoc[]
}

const props = withDefaults(
  defineProps<{
    groups: FormulaFunctionGroup[]
    functionClassName?: string
    disabled?: boolean
  }>(),
  { functionClassName: '', disabled: false },
)

const emit = defineEmits<{ select: [name: string] }>()

const env = useEnv()
const keyword = ref('')
const activeGroup = ref('')
const activeGroupPicked = ref(false)
const activeFunc = ref<FormulaFunctionDoc | null>(null)

const filteredGroups = computed<FormulaFunctionGroup[]>(() => {
  const q = keyword.value.trim().toUpperCase()
  if (!q) return props.groups
  return props.groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.name.toUpperCase().includes(q)),
    }))
    .filter((group) => group.items.length)
})

watch(
  filteredGroups,
  (groups) => {
    if (!groups.length) {
      activeGroup.value = ''
      return
    }
    if (!activeGroupPicked.value || !groups.some((group) => group.groupName === activeGroup.value)) {
      activeGroup.value = groups[0].groupName
    }
  },
  { immediate: true },
)

function toggleGroup(name: string) {
  activeGroupPicked.value = true
  activeGroup.value = activeGroup.value === name ? '' : name
}

function pick(item: FormulaFunctionDoc) {
  if (props.disabled) return
  activeFunc.value = item
  emit('select', item.name)
}
</script>

<template>
  <div class="vamis-input-formula-funclist" :class="[{ 'with-doc': !!activeFunc }, functionClassName]">
    <div class="vamis-input-formula-funclist__main">
      <div class="vamis-input-formula-panel__header">{{ env.translate('FormulaEditor.function') }}</div>
      <div class="vamis-input-formula-funclist__box">
      <div class="vamis-input-formula-funclist__search">
        <div class="vamis-input-formula-varlist__searchbox">
          <input
            v-model="keyword"
            type="text"
            :placeholder="env.translate('placeholder.enter')"
            autocomplete="off"
          >
          <span class="vamis-input-formula-varlist__search-icon" aria-hidden="true">
            <VamisIcon name="search" />
          </span>
        </div>
      </div>
      <div class="vamis-input-formula-funclist__body">
        <div
          v-for="group in filteredGroups"
          :key="group.groupName"
          class="vamis-input-formula-funclist__group"
          :class="{ 'is-open': activeGroup === group.groupName }"
        >
          <button
            type="button"
            class="vamis-input-formula-funclist__group-title"
            :aria-expanded="activeGroup === group.groupName"
            @click="toggleGroup(group.groupName)"
          >
            <VamisIcon name="right-arrow-bold" class="vamis-input-formula-funclist__chevron" />
            <span>{{ group.groupName }}</span>
          </button>
          <div v-if="activeGroup === group.groupName" class="vamis-input-formula-funclist__items">
            <button
              v-for="item in group.items"
              :key="item.name"
              type="button"
              class="vamis-input-formula-funclist__item"
              :class="{ 'is-active': activeFunc?.name === item.name }"
              :disabled="disabled"
              @mouseenter="activeFunc = item"
              @click="pick(item)"
            >
              {{ item.name }}
            </button>
          </div>
        </div>
        </div>
      </div>
    </div>
    <div v-if="activeFunc" class="vamis-input-formula-funclist__doc">
      <div class="vamis-input-formula-panel__header">{{ activeFunc.name }}</div>
      <div class="vamis-input-formula-funclist__doc-body">
        <pre v-if="activeFunc.example"><code>{{ activeFunc.example }}</code></pre>
        <div class="vamis-input-formula-funclist__doc-desc">{{ activeFunc.description }}</div>
      </div>
    </div>
  </div>
</template>
