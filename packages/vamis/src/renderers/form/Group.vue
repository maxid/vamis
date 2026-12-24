<script setup lang="ts">
import { computed } from 'vue'
import {
  SchemaRenderer,
  asArray,
  formLayoutSkipCol,
  groupChildSchema,
  groupFormMode,
  groupGapTier,
  groupHasLabelWrapper,
  type SchemaNode,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useForm, useFormLayout } from '../../formContext'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject }>()
const form = useForm()
const formLayout = useFormLayout()
const body = computed(() => asArray(props.schema.body || props.schema.controls))
const vertical = computed(() => props.schema.direction === 'vertical')
const formMode = computed(() => formLayout?.mode || form?.mode)
const groupMode = computed(() => groupFormMode(props.schema, formMode.value))
const hasLabel = computed(() => groupHasLabelWrapper(props.schema))
const gapTier = computed(() => groupGapTier(props.schema.gap))
const groupClass = computed(() => [
  'vamis-form-group',
  vertical.value ? 'vamis-form-group--ver' : 'vamis-form-group--hor',
  vertical.value
    ? `vamis-form-group--${String(props.schema.mode || formMode.value || 'normal')}`
    : `vamis-form-group--${groupMode.value}`,
  !vertical.value && gapTier.value ? `vamis-form-group--${gapTier.value}` : undefined,
])
function childOf(node: SchemaNode) {
  return groupChildSchema(node, props.schema, formMode.value)
}

function ratioStyle(node: SchemaNode) {
  if (!node || typeof node !== 'object') return undefined
  const raw = node.columnRatio
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) return undefined
  const ratio = Math.min(12, Math.max(1, n))
  return {
    flex: `0 0 ${(ratio / 12) * 100}%`,
    maxWidth: `${(ratio / 12) * 100}%`,
    width: `${(ratio / 12) * 100}%`,
  }
}
</script>

<template>
  <FormItem v-if="hasLabel" :schema="schema" container>
    <div :class="groupClass">
      <template v-for="(node, i) in body" :key="i">
        <SchemaRenderer
          v-if="vertical || formLayoutSkipCol(childOf(node))"
          :schema="childOf(node)"
        />
        <div v-else class="vamis-form-group-col" :style="ratioStyle(node)">
          <SchemaRenderer :schema="childOf(node)" />
        </div>
      </template>
    </div>
  </FormItem>
  <div v-else :class="groupClass">
    <template v-for="(node, i) in body" :key="i">
      <SchemaRenderer
        v-if="vertical || formLayoutSkipCol(childOf(node))"
        :schema="childOf(node)"
      />
      <div v-else class="vamis-form-group-col" :style="ratioStyle(node)">
        <SchemaRenderer :schema="childOf(node)" />
      </div>
    </template>
  </div>
</template>
