<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button } from '@maxid-open/vamis-ui'
import type { TranslateFn } from '@maxid-open/vamis-core'
import { useEditorTranslate } from './editor-i18n'

const translator = useEditorTranslate()
const t: TranslateFn = (key, data) => translator.value(key, data)

const props = defineProps<{
  name?: string
  value: unknown
  depth: number
  collapsedDepth: number
}>()

const expanded = ref(props.depth < props.collapsedDepth)

const kind = computed(() => {
  const v = props.value
  if (v === null || v === undefined) return 'null'
  if (Array.isArray(v)) return 'array'
  return typeof v
})

const isContainer = computed(() => kind.value === 'array' || kind.value === 'object')
const entries = computed<Array<[string, unknown]>>(() => {
  if (Array.isArray(props.value)) return props.value.map((item, index) => [String(index), item])
  if (props.value && typeof props.value === 'object') return Object.entries(props.value as Record<string, unknown>)
  return []
})
const itemCountLabel = computed(() =>
  t(entries.value.length === 1 ? 'Editor.jsonTree.itemsOne' : 'Editor.jsonTree.itemsOther', { count: entries.value.length }),
)
const displayValue = computed(() => {
  if (kind.value === 'string') {
    const text = JSON.stringify(String(props.value))
    return text.length > 1000 ? `${text.slice(0, 1000)}..."` : text
  }
  return String(props.value)
})
</script>

<template>
  <div class="vamis-json-tree-node" :data-depth="depth">
    <div class="vamis-json-tree-row">
      <Button
        v-if="isContainer"
        type="button"
        variant="ghost"
        size="icon-xs"
        class="vamis-json-tree-toggle"
        :aria-expanded="expanded"
        :aria-label="expanded ? t('Editor.jsonTree.collapse') : t('Editor.jsonTree.expand')"
        @click.stop="expanded = !expanded"
        @dblclick.stop
      >
        <svg width="11" height="11" viewBox="0 0 11 11" fill="none" aria-hidden="true">
          <rect x="0.5" y="0.5" width="10" height="10" rx="1.5" stroke="currentColor" stroke-width="1" />
          <path d="M3 5.5h5" stroke="currentColor" stroke-width="1" stroke-linecap="round" />
          <path v-if="!expanded" d="M5.5 3v5" stroke="currentColor" stroke-width="1" stroke-linecap="round" />
        </svg>
      </Button>
      <span v-else class="vamis-json-tree-toggle-spacer" aria-hidden="true" />

      <template v-if="name !== undefined">
        <span class="vamis-json-tree-key">{{ name }}</span>
        <span class="vamis-json-tree-colon">: </span>
      </template>

      <template v-if="isContainer">
        <span class="vamis-json-tree-bracket">{{ kind === 'array' ? '[' : '{' }}</span>
        <template v-if="!expanded">
          <span class="vamis-json-tree-summary">…</span>
          <span class="vamis-json-tree-count">{{ itemCountLabel }}</span>
          <span class="vamis-json-tree-bracket">{{ kind === 'array' ? ']' : '}' }}</span>
        </template>
      </template>
      <span
        v-else
        class="vamis-json-tree-value"
        :class="`is-${kind}`"
      >{{ kind === 'null' ? 'null' : displayValue }}</span>
    </div>

    <div v-if="isContainer && expanded" class="vamis-json-tree-children">
      <ContextJsonTreeNode
        v-for="([childKey, childValue], index) in entries"
        :key="`${index}:${childKey}`"
        :name="childKey"
        :value="childValue"
        :depth="depth + 1"
        :collapsed-depth="collapsedDepth"
      />
      <div class="vamis-json-tree-close-bracket">
        {{ kind === 'array' ? ']' : '}' }}
      </div>
    </div>
  </div>
</template>
