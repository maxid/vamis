<script setup lang="ts">
import { computed, ref } from 'vue'

defineOptions({ name: 'DebugJson' })

const props = withDefaults(
  defineProps<{
    value: unknown
    name?: string | number | null
    depth?: number
    defaultExpanded?: boolean
    ellipsisThreshold?: number | false
  }>(),
  { name: null, depth: 0, defaultExpanded: false, ellipsisThreshold: false },
)

const isArray = computed(() => Array.isArray(props.value))
const isObject = computed(
  () => props.value !== null && typeof props.value === 'object',
)
const entries = computed<Array<{ key: string | number; value: unknown }>>(() => {
  if (!isObject.value) return []
  if (isArray.value) {
    return (props.value as unknown[]).map((value, key) => ({ key, value }))
  }
  return Object.entries(props.value as Record<string, unknown>).map(([key, value]) => ({
    key,
    value,
  }))
})
const open = ref(props.depth === 0 ? props.defaultExpanded : false)
const kind = computed(() => {
  if (props.value === null) return 'null'
  if (isArray.value) return 'array'
  if (isObject.value) return 'object'
  return typeof props.value
})
const keyLabel = computed(() =>
  props.name == null ? '' : JSON.stringify(String(props.name)),
)
const metaText = computed(() => {
  const count = entries.value.length
  return `${count} ${count === 1 ? 'item' : 'items'}`
})
const primitiveText = computed(() => {
  const value = props.value
  if (typeof value === 'string') {
    const quoted = JSON.stringify(value)
    const threshold = props.ellipsisThreshold
    if (typeof threshold === 'number' && threshold >= 0 && quoted.length > threshold + 2) {
      return `${quoted.slice(0, threshold + 1)}…"`
    }
    return quoted
  }
  if (value === undefined) return 'undefined'
  return String(value)
})
const bracket = computed(() => (isArray.value ? '[' : '{'))
const closingBracket = computed(() => (isArray.value ? ']' : '}'))
const togglePath =
  'M1344 800v64q0 14-9 23t-23 9h-832q-14 0-23-9t-9-23v-64q0-14 9-23t23-9h832q14 0 23 9t9 23zm128 448v-832q0-66-47-113t-113-47h-832q-66 0-113 47t-47 113v832q0 66 47 113t113 47h832q66 0 113-47t47-113zm128-832v832q0 119-84.5 203.5t-203.5 84.5h-832q-119 0-203.5-84.5t-84.5-203.5v-832q0-119 84.5-203.5t203.5-84.5h832q119 0 203.5 84.5t84.5 203.5zM1344 608q0-14-9-23t-23-9h-832q-14 0-23 9t-9 23v64q0 14 9 23t23 9h832q14 0 23-9t9-23v-64z'
const plusPath =
  'M1344 800v64q0 14-9 23t-23 9h-352v352q0 14-9 23t-23 9h-64q-14 0-23-9t-9-23v-352h-352q-14 0-23-9t-9-23v-64q0-14 9-23t23-9h352v-352q0-14 9-23t23-9h64q14 0 23 9t9 23v352h352q14 0 23 9t9 23zm128 448v-832q0-66-47-113t-113-47h-832q-66 0-113 47t-47 113v832q0 66 47 113t113 47h832q66 0 113-47t47-113zm128-832v832q0 119-84.5 203.5t-203.5 84.5h-832q-119 0-203.5-84.5t-84.5-203.5v-832q0-119 84.5-203.5t203.5-84.5h832q119 0 203.5 84.5t84.5 203.5z'
</script>

<template>
  <div class="vamis-debug-json__node">
    <div v-if="isObject" class="vamis-debug-json__line">
      <button
        type="button"
        class="vamis-debug-json__toggle"
        :aria-expanded="open"
        :aria-label="open ? '折叠' : '展开'"
        @click="open = !open"
      >
        <svg viewBox="0 0 1792 1792" fill="currentColor" aria-hidden="true">
          <path :d="open ? togglePath : plusPath" />
        </svg>
      </button>
      <template v-if="name != null">
        <span class="vamis-debug-json__key">{{ keyLabel }}</span>
        <span class="vamis-debug-json__colon">:</span>
      </template>
      <span class="vamis-debug-json__brace">{{ bracket }}</span>
      <template v-if="open">
        <span class="vamis-debug-json__meta">
          <span class="vamis-debug-json__meta-text">{{ metaText }}</span>
        </span>
      </template>
      <template v-else>
        <span class="vamis-debug-json__ellipsis">...</span>
        <span class="vamis-debug-json__brace">{{ closingBracket }}</span>
        <span class="vamis-debug-json__meta">
          <span class="vamis-debug-json__meta-text">{{ metaText }}</span>
        </span>
      </template>
    </div>
    <template v-if="isObject && open">
      <div class="vamis-debug-json__children">
        <DebugJson
          v-for="(entry, index) in entries"
          :key="`${String(entry.key)}:${index}`"
          :name="entry.key"
          :value="entry.value"
          :depth="depth + 1"
          :ellipsis-threshold="ellipsisThreshold"
        />
      </div>
      <div class="vamis-debug-json__line vamis-debug-json__closing">
        <span class="vamis-debug-json__brace">{{ closingBracket }}</span>
      </div>
    </template>
    <div v-else-if="!isObject" class="vamis-debug-json__line vamis-debug-json__primitive">
      <template v-if="name != null">
        <span class="vamis-debug-json__key">{{ keyLabel }}</span>
        <span class="vamis-debug-json__colon">:</span>
      </template>
      <span class="vamis-debug-json__value" :class="`is-${kind}`">{{ primitiveText }}</span>
    </div>
  </div>
</template>
