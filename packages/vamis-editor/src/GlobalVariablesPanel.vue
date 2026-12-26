<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { Button } from '@maxid-open/vamis-ui'
import type { TranslateFn } from '@maxid-open/vamis-core'
import type { EditorManager } from './manager'
import { useEditorTranslate } from './editor-i18n'

const props = defineProps<{ manager: EditorManager }>()
const translator = useEditorTranslate()
const t: TranslateFn = (key, data) => translator.value(key, data)

const KEY_PATTERN = /^[\w$\u4e00-\u9fa5][\w$\u4e00-\u9fa5]*$/
const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

const rootData = computed<Record<string, unknown>>(() => {
  void props.manager.state.version
  const d = props.manager.state.schema?.data
  return d && typeof d === 'object' && !Array.isArray(d) ? (d as Record<string, unknown>) : {}
})

const keys = computed(() => Object.keys(rootData.value).filter((k) => !k.startsWith('$')))

function formatValue(value: unknown): string {
  if (typeof value === 'string') return value
  return JSON.stringify(value) ?? ''
}

function onChangeValue(key: string, ev: Event) {
  const raw = (ev.target as HTMLInputElement).value
  let parsed: unknown = raw
  try {
    parsed = JSON.parse(raw)
  } catch {
    parsed = raw
  }
  props.manager.setRootDataValue(key, parsed)
}

function onRenameKey(oldKey: string, ev: Event) {
  const input = ev.target as HTMLInputElement
  const newKey = input.value.trim()
  if (newKey === oldKey) return
  if (
    !newKey ||
    !KEY_PATTERN.test(newKey) ||
    RESERVED_KEYS.has(newKey) ||
    newKey in rootData.value
  ) {
    input.value = oldKey
    return
  }
  const next: Record<string, unknown> = {}
  for (const k of keys.value) {
    next[k === oldKey ? newKey : k] = rootData.value[k]
  }
  props.manager.replaceRootData(next)
}

function removeVariable(key: string) {
  props.manager.removeRootDataValue(key)
}

async function addVariable() {
  let index = 1
  let name = `var${index}`
  while (name in rootData.value) {
    index += 1
    name = `var${index}`
  }
  props.manager.setRootDataValue(name, '')
  await nextTick()
  const input = rootEl.value?.querySelector<HTMLInputElement>(
    `.vamis-editor-global-var-row[data-var-key="${name}"] input[data-var-name]`,
  )
  input?.focus()
  input?.select()
}

const rootEl = ref<HTMLElement | null>(null)
</script>

<template>
  <div ref="rootEl" class="vamis-editor-global-vars p-3 text-xs" data-panel-control="global-vars">
    <p class="mb-2 text-xs text-muted-foreground">{{ t('Editor.globals.listTitle') }}</p>
    <p v-if="keys.length === 0" class="py-6 text-center text-xs text-muted-foreground">{{ t('Editor.globals.empty') }}</p>
    <div
      v-for="key in keys"
      :key="key"
      class="vamis-editor-global-var-row mb-2 rounded-md border p-2"
      :data-var-key="key"
    >
      <div class="flex gap-2">
        <input
          :value="key"
          :data-var-name="key"
          :placeholder="t('Editor.globals.keyLabel')"
          :aria-label="t('Editor.globals.keyLabel')"
          class="h-7 min-w-0 flex-1 rounded border bg-background px-2 text-xs"
          @change="onRenameKey(key, $event)"
        />
        <button
          type="button"
          :aria-label="t('Editor.globals.removeAria', { key })"
          data-remove-var
          class="h-7 shrink-0 rounded border bg-background px-2 text-xs text-destructive hover:bg-accent"
          @click="removeVariable(key)"
        >
          {{ t('Editor.action.delete') }}
        </button>
      </div>
      <div class="mt-1.5">
        <input
          :value="formatValue(rootData[key])"
          :data-var-value="key"
          :placeholder="t('Editor.globals.valueLabel')"
          :aria-label="t('Editor.globals.valueLabel')"
          class="h-7 w-full rounded border bg-background px-2 font-mono text-xs"
          @change="onChangeValue(key, $event)"
        />
      </div>
    </div>
    <Button
      type="button"
      variant="outline"
      size="sm"
      class="mt-1 w-full"
      data-add-global-var
      @click="addVariable"
    >
      {{ t('Editor.globals.add') }}
    </Button>
  </div>
</template>
