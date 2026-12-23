<script setup lang="ts">
import { computed, ref } from 'vue'
import { VamisCaret } from '@vamis/ui'
import { SchemaRenderer, asArray, filterTpl, resolveClassName, useData, type SchemaObject } from '@vamis/core'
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
const titleText = computed(() => headingText(collapsed.value ? props.schema.collapseTitle : undefined))
const mode = computed(() => {
  const next = props.schema.subFormMode || props.schema.mode
  return next ? String(next) : parentForm?.mode || parentLayout?.mode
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

function headingText(override?: unknown) {
  const raw = override != null && override !== '' ? override : props.schema.title ?? props.schema.label
  if (raw == null || raw === false) return ''
  if (typeof raw === 'string' || typeof raw === 'number') return filterTpl(String(raw), data.value)
  return ''
}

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
    }"
    :disabled="disabled"
  >
    <legend
      v-if="titleText || collapsable"
      class="vamis-fieldset__legend"
      :class="resolveClassName(schema.headingClassName, data)"
    >
      <button v-if="collapsable" type="button" class="vamis-fieldset__toggle" :disabled="disabled" @click="toggle">
        <VamisCaret variant="tree" :open="open" />
        <span>{{ titleText }}</span>
      </button>
      <span v-else>{{ titleText }}</span>
    </legend>
    <div
      v-show="open"
      class="vamis-fieldset__body"
      :class="resolveClassName(schema.bodyClassName, data)"
    >
      <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" :disabled="disabled" />
    </div>
  </fieldset>
</template>
