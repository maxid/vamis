<script setup lang="ts">
import { computed, inject } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject } from '@maxid-open/vamis-core'
import EventEditor from './EventEditor.vue'
import { EditorManagerKey } from './manager'
import { ACTION_OPTIONS, editorActionOptionsFromPlugin, editorEventOptionsFromPlugin } from './event-actions'
import type { RendererPluginAction } from './plugin'
import { useEditorTranslate } from './editor-i18n'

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
const translator = useEditorTranslate()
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
const BUILTIN_ACTION_TYPES = new Set(ACTION_OPTIONS.map((item) => item.type))
const pluginActions = computed(() => {
  const m = manager
  if (!m) return undefined
  let own: RendererPluginAction[] = []
  for (const name of rendererNames.value) {
    const list = m.getPluginActions(name)
    if (list) {
      own = list
      break
    }
  }
  // 跨组件专有动作：凡经标准运行时契约注册的组件动作，均可在任意按钮等节点的事件面板通过 componentId 调用。
  const ownTypes = new Set(own.map((item) => String(item.actionType || '')))
  const cross = m
    .getComponentContractActions()
    .filter((item) => {
      const type = String(item.actionType || '')
      return !!type && !ownTypes.has(type) && !BUILTIN_ACTION_TYPES.has(type)
    })
  const merged = [...own, ...cross]
  return merged.length ? editorActionOptionsFromPlugin(merged) : undefined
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
