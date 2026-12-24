<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  SchemaRenderer,
  asArray,
  collapseFieldSetEnabled,
  collapseItemKey,
  normalizeActiveKeys,
  toggleCollapse,
  useData,
  useEnv,
  useRendererApi,
  type SchemaNode,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { provideCollapseGroup } from './collapseGroup'
import { useForm } from '../formContext'

const props = defineProps<{ schema: SchemaObject }>()

const data = useData()
const env = useEnv()
const rendererApi = useRendererApi()
const form = useForm()

const accordion = computed(() => props.schema.accordion === true)
const mobileUI = computed(() => env.mobileUI === true)
const activeKeys = ref(normalizeActiveKeys(props.schema.activeKey, accordion.value))
const expandIcon = computed(() => (props.schema.expandIcon as SchemaNode | undefined) || undefined)
const expandIconPosition = computed(() =>
  props.schema.expandIconPosition === 'right' ? 'right' : 'left',
)
const enableFieldSetStyle = computed(() => {
  if (!form) return false
  return collapseFieldSetEnabled(props.schema.enableFieldSetStyle, data.value)
})

watch(
  () => [props.schema.activeKey, accordion.value] as const,
  ([key, acc]) => {
    activeKeys.value = normalizeActiveKeys(key, acc)
  },
)

const items = computed(() =>
  asArray(props.schema.body || props.schema.accordions).map((node, index) => {
    if (node && typeof node === 'object') {
      const item = node as SchemaObject
      const next = item.type ? item : { ...item, type: 'collapse' }
      if (next.key == null || next.key === '') return { ...next, key: collapseItemKey(next, index) }
      return next
    }
    return { type: 'collapse', key: String(index), body: node } as SchemaObject
  }),
)

function isCollapsed(key: string) {
  return !activeKeys.value.includes(String(key))
}

async function emitChange(collapseId: string, collapsed: boolean) {
  return rendererApi?.dispatch('change', {
    activeKeys: activeKeys.value.slice(),
    collapseId,
    collapsed,
  })
}

async function toggle(key: string) {
  const next = toggleCollapse(activeKeys.value, key, accordion.value)
  activeKeys.value = next.activeKeys
  await emitChange(key, next.collapsed)
}

/** expand / collapse 组件动作：已经处于目标态时对齐 Amis changeCollapsedState 直接返回。 */
async function setCollapsed(key: string, collapsed: boolean) {
  const id = String(key)
  const isOpen = activeKeys.value.includes(id)
  if (collapsed === !isOpen) return
  const next = toggleCollapse(activeKeys.value, id, accordion.value)
  activeKeys.value = next.activeKeys
  await emitChange(id, collapsed)
}

provideCollapseGroup({
  grouped: true,
  accordion,
  activeKeys,
  expandIcon,
  expandIconPosition,
  enableFieldSetStyle,
  isCollapsed,
  toggle,
  setCollapsed,
})
</script>

<template>
  <div
    class="vamis-collapse-group w-full min-w-0"
    :class="{
      'is-mobile': mobileUI,
      'icon-position-right': props.schema.expandIconPosition === 'right',
    }"
    :data-fieldset="enableFieldSetStyle ? 'true' : undefined"
  >
    <SchemaRenderer v-for="(node, i) in items" :key="collapseItemKey(node, i)" :schema="node" />
  </div>
</template>
