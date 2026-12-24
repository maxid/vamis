<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { VamisCaret } from '@maxid-open/vamis-ui'
import {
  SchemaRenderer,
  asArray,
  collapseBodyMounted,
  filterTpl,
  resolveClassName,
  useData,
  type SchemaNode,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { provideForm, provideFormLayout, useForm, useFormLayout } from '../../formContext'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const data = useData()
const parentForm = useForm()
const parentLayout = useFormLayout()
const collapsable = computed(() => props.schema.collapsable === true)
const collapsed = ref(props.schema.collapsed === true)
const open = computed(() => !collapsable.value || !collapsed.value)
const titlePosition = computed(() => (props.schema.titlePosition === 'bottom' ? 'bottom' : 'top'))
const body = computed(() => asArray(props.schema.body || props.schema.controls))
const mode = computed(() => {
  const next = props.schema.subFormMode || props.schema.mode
  return next ? String(next) : parentForm?.mode || parentLayout?.mode
})
const mountOnEnter = computed(() => props.schema.mountOnEnter === true)
const unmountOnExit = computed(() => props.schema.unmountOnExit === true)
const showArrow = computed(() => props.schema.showArrow !== false)
const expandIcon = computed<SchemaNode | null>(() => {
  const raw = props.schema.expandIcon
  return raw && typeof raw === 'object' ? (raw as SchemaNode) : null
})

provideFormLayout({
  get mode() {
    return mode.value
  },
  get horizontal() {
    return parentLayout?.horizontal
  },
})
if (parentForm) {
  provideForm({
    ...parentForm,
    get mode() {
      return mode.value
    },
  })
}

/** 对齐 Amis Collapse：收起时渲染 title；展开时优先 collapseTitle / collapseHeader。 */
const headingSource = computed<unknown>(() => {
  if (collapsed.value && collapsable.value) {
    return props.schema.title ?? props.schema.label
  }
  return props.schema.collapseTitle
    ?? props.schema.collapseHeader
    ?? props.schema.title
    ?? props.schema.label
})
const headingIsSchema = computed(() => {
  const raw = headingSource.value
  return raw != null && typeof raw === 'object'
})
const headingText = computed(() => {
  const raw = headingSource.value
  if (raw == null || raw === false) return ''
  if (typeof raw === 'string' || typeof raw === 'number') return filterTpl(String(raw), data.value)
  return ''
})

/** 对齐 Amis Collapse mountOnEnter / unmountOnExit 与 0.2s 高度过渡。 */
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
const bodyHidden = computed(() => !open.value && !animating.value)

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
  void el.offsetHeight
  if (generation !== animGeneration) return
  wrapperStyle.value = { height: '0px', overflow: 'hidden' }
  animTimer = setTimeout(finish, 200)
})

onBeforeUnmount(() => {
  animGeneration++
  clearAnimTimer()
})

function toggle() {
  if (!collapsable.value || props.disabled) return
  collapsed.value = !collapsed.value
}
</script>

<template>
  <fieldset
    class="vamis-fieldset"
    :class="{
      'is-collapsable': collapsable,
      'is-collapsed': collapsable && collapsed,
      'is-bottom': titlePosition === 'bottom',
      'is-disabled': disabled,
    }"
    :disabled="disabled"
  >
    <component
      :is="titlePosition === 'bottom' ? 'div' : 'legend'"
      v-if="headingText || headingIsSchema || collapsable"
      class="vamis-fieldset__legend"
      :class="resolveClassName(schema.headingClassName, data)"
    >
      <button v-if="collapsable" type="button" class="vamis-fieldset__toggle" :disabled="disabled" @click="toggle">
        <span
          v-if="showArrow"
          class="vamis-fieldset__arrow"
          :class="{ 'is-custom': !!expandIcon }"
          aria-hidden="true"
        >
          <SchemaRenderer v-if="expandIcon" :schema="expandIcon" />
          <VamisCaret v-else variant="tree" :open="open" />
        </span>
        <span class="vamis-fieldset__title">
          <SchemaRenderer v-if="headingIsSchema" :schema="headingSource as SchemaObject" />
          <template v-else>{{ headingText }}</template>
        </span>
      </button>
      <template v-else>
        <SchemaRenderer v-if="headingIsSchema" :schema="headingSource as SchemaObject" />
        <span v-else>{{ headingText }}</span>
      </template>
    </component>
    <div
      v-if="bodyMounted"
      ref="wrapperEl"
      class="vamis-fieldset__body"
      :class="[resolveClassName(schema.bodyClassName, data), { 'is-collapsed': bodyHidden }]"
      :style="wrapperStyle"
    >
      <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" :disabled="disabled" />
    </div>
  </fieldset>
</template>
