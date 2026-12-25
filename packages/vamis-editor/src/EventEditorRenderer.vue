<script setup lang="ts">
import { computed, inject } from 'vue'
import { EnvKey, getByPath, makeTranslator, useData, useValueHost, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import EventEditor from './EventEditor.vue'
import { EditorManagerKey } from './manager'
import { editorActionOptionsFromPlugin, editorEventOptionsFromPlugin } from './event-actions'
import { EditorEventTranslateKey, registerActionEventLocales } from './event-locale'

const props = defineProps<{
  schema: SchemaObject
  disabled?: boolean
}>()
const data = useData()
const host = useValueHost()
const value = computed(
  () => (props.schema.name ? (getByPath(data.value, props.schema.name) as Record<string, any> | undefined) : undefined),
)
const componentType = computed(() => String((data.value as Record<string, any>)?.type || ''))
const manager = inject(EditorManagerKey, undefined)
const env = inject(EnvKey, undefined)
const editorTranslate = inject(EditorEventTranslateKey, undefined)
const translator = computed<TranslateFn>(() => {
  registerActionEventLocales()
  if (editorTranslate) return editorTranslate.value
  const locale = env?.locale
  const custom = env?.translate
  return (str, data) => (custom ? custom(str, data) : makeTranslator(locale)(str, data))
})
const rendererNames = computed(() => {
  const schema = (data.value || {}) as SchemaObject
  const names = [String(schema.type || '')]
  const active = manager?.activeNode
  if (active && (!schema.$$id || active.id === String(schema.$$id))) {
    if (active.info?.rendererName) names.push(active.info.rendererName)
    if (active.info?.plugin.rendererName) names.push(active.info.plugin.rendererName)
  }
  return Array.from(new Set(names.filter(Boolean)))
})
const pluginEvents = computed(() => {
  if (!manager) return undefined
  const translate = translator.value
  const schema = (data.value || {}) as SchemaObject
  for (const name of rendererNames.value) {
    const list = manager.getPluginEvents(name, schema)
    if (list) return editorEventOptionsFromPlugin(list, translate)
  }
  return undefined
})
const pluginActions = computed(() => {
  if (!manager) return undefined
  for (const name of rendererNames.value) {
    const list = manager.getPluginActions(name)
    if (list) return editorActionOptionsFromPlugin(list)
  }
  return undefined
})
const isDisabled = computed(() => props.disabled === true || props.schema.disabled === true)

function change(next: Record<string, any>) {
  if (props.schema.name && !isDisabled.value) host?.setValue(props.schema.name, next)
}
</script>

<template>
  <EventEditor
    :value="value"
    :component-type="componentType"
    :events="pluginEvents"
    :translate="translator"
    :actions="pluginActions"
    :disabled="isDisabled"
    @change="change"
  />
</template>
