<script setup lang="ts">
import { computed } from 'vue'
import {
  SchemaRenderer,
  asArray,
  resolveClassName,
  useCustomStyle,
  useData,
  type CustomStyleClassName,
  type SchemaObject,
} from '@maxid-open/vamis-core'

const SAFE_WRAPPER_TAGS = new Set([
  'div',
  'section',
  'article',
  'main',
  'header',
  'footer',
  'aside',
  'nav',
  'pre',
  'span',
])

const props = defineProps<{
  schema: SchemaObject
}>()

const data = useData()
const body = computed(() => asArray(props.schema.body))
const tag = computed(() => {
  const raw = props.schema.wrapperComponent
  if (typeof raw !== 'string') return 'div'
  const name = raw.trim().toLowerCase()
  return SAFE_WRAPPER_TAGS.has(name) ? name : 'div'
})
const wrapBody = computed(() => props.schema.wrapperBody !== false)
const flattenSelf = computed(() => tag.value === 'div')
const bodyClass = computed(() => resolveClassName(props.schema.bodyClassName, data.value))
const CONTAINER_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  { key: 'baseControlClassName' },
]
const { themeClass, wrapperClass } = useCustomStyle(() => props.schema, {
  classNames: CONTAINER_CUSTOM_STYLE_CLASSES,
})
// 默认 div 外壳是 display: contents，没有盒子；themeCss 要落在真正有盒子的 body 上。
const customStyleOnBody = computed(() => flattenSelf.value && wrapBody.value)
const customClasses = computed(() => [
  themeClass('baseControlClassName'),
  wrapperClass.value,
])
const outerCustomClasses = computed(() => (customStyleOnBody.value ? [] : customClasses.value))
const bodyCustomClasses = computed(() => (customStyleOnBody.value ? customClasses.value : []))
// 默认 div 外壳平时是 display:contents（无盒子）；wrapperBody:false 时没有 body 盒子可承接皮肤，
// 有 themeCss / wrapperCustomStyle 就让外壳成为真实盒子，否则皮肤无处生效。
const outerHasCustomStyle = computed(() => flattenSelf.value && outerCustomClasses.value.some(Boolean))
</script>

<template>
  <component
    :is="tag"
    :class="[flattenSelf && !outerHasCustomStyle ? undefined : 'w-full min-w-0', outerCustomClasses]"
    :style="flattenSelf && !outerHasCustomStyle ? { display: 'contents' } : undefined"
  >
    <div
      v-if="wrapBody"
      class="vamis-container-body"
      :class="[bodyClass, bodyCustomClasses]"
    >
      <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" />
    </div>
    <template v-else>
      <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" />
    </template>
  </component>
</template>
