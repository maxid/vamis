<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  SchemaRenderer,
  asArray,
  collapseItemKey,
  filterTpl,
  standaloneCollapsed,
  useData,
  useRendererApi,
  useScoped,
  type SchemaNode,
  type SchemaObject,
} from '@vamis/core'
import { VamisCaret } from '@vamis/ui'
import { useCollapseGroup } from './collapseGroup'

const props = defineProps<{
  schema: SchemaObject
  disabled?: boolean
}>()

const data = useData()
const rendererApi = useRendererApi()
const scoped = useScoped()
const group = useCollapseGroup()

const itemKey = computed(() => collapseItemKey(props.schema, 0))
const collapsable = computed(() => props.schema.collapsable !== false)
const localCollapsed = ref(standaloneCollapsed(props.schema))

watch(
  () => [props.schema.collapsed, props.schema.active] as const,
  () => {
    if (!group) localCollapsed.value = standaloneCollapsed(props.schema)
  },
)

const collapsed = computed(() => {
  if (!collapsable.value) return false
  if (group) return group.isCollapsed(itemKey.value)
  return localCollapsed.value
})
const open = computed(() => !collapsed.value)
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const showArrow = computed(() => props.schema.showArrow !== false)
const iconRight = computed(() => {
  const pos = props.schema.expandIconPosition || group?.expandIconPosition.value
  return pos === 'right'
})
const expandIcon = computed(() => (props.schema.expandIcon as SchemaNode | undefined) || group?.expandIcon.value)
const headerNode = computed(() => {
  const raw = props.schema.header ?? props.schema.title ?? props.schema.label
  return raw as SchemaNode | undefined
})
const headerIsSchema = computed(() => {
  const raw = headerNode.value
  return raw != null && typeof raw === 'object'
})
const headerText = computed(() => {
  const raw = headerNode.value
  if (typeof raw === 'string' || typeof raw === 'number') return filterTpl(String(raw), data.value)
  return '折叠'
})
const body = computed(() => asArray(props.schema.body))
const headingClass = computed(() => String(props.schema.headingClassName || ''))
const bodyClass = computed(() => String(props.schema.bodyClassName || ''))
const grouped = computed(() => Boolean(group))
const fieldset = computed(() => Boolean(group?.enableFieldSetStyle.value))

/** 对齐 Amis Collapse.handleCollapseChange：先派 change，再派 collapse / expand；任一 prevented 不改状态。 */
async function emitChange(nextCollapsed: boolean): Promise<boolean> {
  const changeEvent = await rendererApi?.dispatch('change', { collapsed: nextCollapsed })
  const toggleEvent = await rendererApi?.dispatch(
    nextCollapsed ? 'collapse' : 'expand',
    { collapsed: nextCollapsed },
  )
  return !changeEvent?.prevented && !toggleEvent?.prevented
}

/** 组件动作 expand / collapse 与点击共用这一条状态变更路径。 */
async function setCollapsed(nextCollapsed: boolean) {
  if (locked.value || !collapsable.value) return
  if (collapsed.value === nextCollapsed) return
  if (!(await emitChange(nextCollapsed))) return
  if (group) await group.setCollapsed(itemKey.value, nextCollapsed)
  else localCollapsed.value = nextCollapsed
}

async function onToggle() {
  await setCollapsed(!collapsed.value)
}

const collapseApi = {
  getData: () => ({ collapsed: collapsed.value }),
  async doAction(raw: unknown) {
    const type =
      raw && typeof raw === 'object' ? String((raw as { actionType?: string }).actionType || '') : ''
    if (type === 'expand') await setCollapsed(false)
    else if (type === 'collapse') await setCollapsed(true)
  },
}
const collapseId =
  props.schema.id != null && props.schema.id !== '' ? String(props.schema.id) : ''
const collapseName =
  props.schema.name != null && props.schema.name !== '' ? String(props.schema.name) : ''
const collapseRegistrations = [
  ...(collapseId ? [{ ...collapseApi, name: collapseId, id: collapseId }] : []),
  ...(collapseName && collapseName !== collapseId ? [{ ...collapseApi, name: collapseName }] : []),
]
for (const api of collapseRegistrations) scoped?.register(api)
onBeforeUnmount(() => {
  for (const api of collapseRegistrations) scoped?.unregister(api)
})
</script>

<template>
  <div
    class="vamis-collapse w-full min-w-0"
    :class="grouped ? '' : 'overflow-hidden rounded-md border'"
  >
    <button
      type="button"
      class="vamis-collapse__header flex w-full items-center gap-2 px-3 py-2 text-left text-[14px] font-normal leading-[21px]"
      :class="[
        headingClass,
        iconRight ? 'flex-row-reverse' : '',
        locked || !collapsable ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
        fieldset ? 'font-medium' : '',
      ]"
      :disabled="locked || !collapsable"
      :aria-expanded="open"
      @click="onToggle"
    >
      <span
        v-if="showArrow && collapsable"
        class="vamis-collapse__arrow inline-flex size-4 shrink-0 items-center justify-center"
        aria-hidden="true"
      >
        <SchemaRenderer v-if="expandIcon" :schema="expandIcon" />
        <VamisCaret v-else variant="tree" :open="open" />
      </span>
      <span class="vamis-collapse__title min-w-0 flex-1">
        <SchemaRenderer v-if="headerIsSchema" :schema="headerNode" />
        <template v-else>{{ headerText }}</template>
      </span>
    </button>
    <div v-show="open" class="vamis-collapse__body border-t px-3 py-3" :class="bodyClass">
      <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" />
    </div>
  </div>
</template>
