<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  SchemaRenderer,
  asArray,
  collapseBodyMounted,
  collapseFieldSetEnabled,
  collapseItemKey,
  filterTpl,
  standaloneCollapsed,
  useData,
  useEnv,
  useRendererApi,
  useScoped,
  type SchemaNode,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisCaret } from '@maxid-open/vamis-ui'
import { useCollapseGroup } from './collapseGroup'
import { translateComponentRuntime } from '../component-runtime-locale'

const props = defineProps<{
  schema: SchemaObject
  disabled?: boolean
}>()

const data = useData()
const env = useEnv()
const rendererApi = useRendererApi()
const scoped = useScoped()
const group = useCollapseGroup()
const root = ref<HTMLElement | null>(null)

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
const mobileUI = computed(() => env.mobileUI === true)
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
  return translateComponentRuntime(env, 'Panel.collapse', { fallback: '折叠' })
})
const body = computed(() => asArray(props.schema.body))
const headingClass = computed(() => String(props.schema.headingClassName || ''))
const bodyClass = computed(() => String(props.schema.bodyClassName || ''))
const mountOnEnter = computed(() => props.schema.mountOnEnter === true)
const unmountOnExit = computed(() => props.schema.unmountOnExit === true)

/**
 * Amis `.Form .Collapse` 是 DOM 祖先选择器：只看真实 DOM 的 `.vamis-form`，
 * 不用 inject 到的 form（Dialog / Drawer Teleport 后 Vue provide 仍在，但 DOM 已不在 Form 内）。
 */
const inFormDom = ref(false)
onMounted(() => {
  inFormDom.value = !!root.value?.closest('.vamis-form')
})
const fieldsetEnabled = computed(() => {
  if (group) return group.enableFieldSetStyle.value
  return collapseFieldSetEnabled(props.schema.enableFieldSetStyle, data.value)
})
const fieldset = computed(() => inFormDom.value && fieldsetEnabled.value)

/** 对齐 Amis UI `Collapse` 的 mountOnEnter / unmountOnExit 与 0.2s 高度过渡。 */
const hasOpened = ref(open.value)
const leaving = ref(false)
const animating = ref(false)
const wrapperEl = ref<HTMLElement | null>(null)
const wrapperStyle = ref<Record<string, string>>({})
let animTimer: ReturnType<typeof setTimeout> | undefined
let animGeneration = 0
const bodyMounted = computed(() =>
  collapseBodyMounted(open.value, mountOnEnter.value, unmountOnExit.value, hasOpened.value, leaving.value),
)
const wrapperCollapsed = computed(() => !open.value && !animating.value)

function clearAnimTimer() {
  if (animTimer) {
    clearTimeout(animTimer)
    animTimer = undefined
  }
}

watch(open, async (next) => {
  if (next) hasOpened.value = true
  if (typeof window === 'undefined') return
  clearAnimTimer()
  const generation = ++animGeneration
  const finish = () => {
    if (generation !== animGeneration) return
    animating.value = false
    leaving.value = false
    wrapperStyle.value = {}
    animTimer = undefined
  }
  if (next) {
    leaving.value = false
    animating.value = true
    wrapperStyle.value = { height: '0px', overflow: 'hidden' }
    await nextTick()
    const el = wrapperEl.value
    if (!el || !el.scrollHeight) {
      finish()
      return
    }
    void el.offsetHeight
    wrapperStyle.value = { height: `${el.scrollHeight}px`, overflow: 'hidden' }
    animTimer = setTimeout(finish, 200)
    return
  }
  if (unmountOnExit.value) leaving.value = true
  const el = wrapperEl.value
  if (!el) {
    finish()
    return
  }
  const height = el.offsetHeight
  if (!height) {
    finish()
    return
  }
  animating.value = true
  wrapperStyle.value = { height: `${height}px`, overflow: 'hidden' }
  await nextTick()
  // 先让浏览器记下显式 px 高度，再从 auto 直接跳到 0 不会触发布局过渡。
  void el.offsetHeight
  if (generation !== animGeneration) return
  wrapperStyle.value = { height: '0px', overflow: 'hidden' }
  animTimer = setTimeout(finish, 200)
})

onBeforeUnmount(() => {
  animGeneration++
  clearAnimTimer()
})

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
    ref="root"
    class="vamis-collapse w-full min-w-0"
    :class="[
      fieldset ? 'vamis-collapse--fieldset' : '',
      mobileUI ? 'is-mobile' : '',
      open ? 'is-active' : '',
      locked ? 'is-disabled' : '',
    ]"
  >
    <button
      type="button"
      class="vamis-collapse__header"
      :class="[
        headingClass,
        iconRight ? 'is-icon-right' : '',
        mobileUI ? 'is-mobile' : '',
      ]"
      :disabled="locked"
      :aria-expanded="open"
      @click="onToggle"
    >
      <span
        v-if="showArrow && collapsable"
        class="vamis-collapse__arrow"
        :class="{ 'vamis-collapse__arrow--custom': !!expandIcon }"
        aria-hidden="true"
      >
        <SchemaRenderer v-if="expandIcon" :schema="expandIcon" />
        <VamisCaret v-else variant="tree" :open="open" />
      </span>
      <span class="vamis-collapse__title min-w-0">
        <SchemaRenderer v-if="headerIsSchema" :schema="headerNode" />
        <template v-else>{{ headerText }}</template>
      </span>
    </button>
    <div
      v-if="bodyMounted"
      ref="wrapperEl"
      class="vamis-collapse__wrapper"
      :class="{ 'is-collapsed': wrapperCollapsed }"
      :style="wrapperStyle"
    >
      <div class="vamis-collapse__body" :class="bodyClass">
        <div class="vamis-collapse__content">
          <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" />
        </div>
      </div>
    </div>
  </div>
</template>
