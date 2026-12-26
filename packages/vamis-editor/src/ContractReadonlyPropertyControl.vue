<script setup lang="ts">
import { computed, inject } from 'vue'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import { Button } from '@maxid-open/vamis-ui'
import { EditorEventTranslateKey } from './event-locale'
import { EditorManagerKey } from './manager'
import {
  EDITOR_CONTRACT_READONLY_HINT_KEY,
  EDITOR_CONTRACT_READONLY_OPEN_SOURCE_KEY,
  EditorOpenNodeSourceKey,
} from './contract-readonly'

defineProps<{
  schema: SchemaObject
  disabled?: boolean
}>()

const fallbackTranslate = makeTranslator()
const translateRef = inject(EditorEventTranslateKey, undefined)
const t = (key: string) => (translateRef ? translateRef.value : fallbackTranslate)(key)

const openSource = inject(EditorOpenNodeSourceKey, undefined)
const canOpenSource = computed(() => typeof openSource === 'function')
const manager = inject(EditorManagerKey, undefined)

function onOpenSource() {
  if (!canOpenSource.value) return
  openSource?.(manager?.activeId || undefined)
}
</script>

<template>
  <div
    class="rounded-md border border-dashed border-border bg-muted/30 px-3 py-2 text-xs"
    data-contract-readonly=""
    :data-field-name="String(schema.fieldName || '')"
    :data-reason="String(schema.reason || '')"
  >
    <div class="flex items-center justify-between gap-2">
      <span class="vamis-form-item__label font-medium text-foreground">{{ schema.label }}</span>
      <code v-if="schema.fieldName" class="text-[11px] text-muted-foreground">{{ schema.fieldName }}</code>
    </div>
    <p class="mt-1 text-muted-foreground">{{ t(EDITOR_CONTRACT_READONLY_HINT_KEY) }}</p>
    <div class="mt-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        :disabled="!canOpenSource"
        :data-source-entry="canOpenSource ? 'available' : 'unavailable'"
        data-open-node-source=""
        @click="onOpenSource"
      >
        {{ t(EDITOR_CONTRACT_READONLY_OPEN_SOURCE_KEY) }}
      </Button>
    </div>
  </div>
</template>
