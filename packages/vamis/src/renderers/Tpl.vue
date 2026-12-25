<script setup lang="ts">
import { computed } from 'vue'
import { eachResolvedValue, evalTemplate, tplMaxLine, tplPlainPlaceholder, tplPlainText, tplPlainValue, tplWrapperTag, useEnv, type SchemaObject } from '@maxid-open/vamis-core'
import PopOverHost from './PopOverHost.vue'
import BadgeHost from './BadgeHost.vue'

const props = defineProps<{
  schema: SchemaObject
  data: Record<string, any>
  /** SchemaRenderer 一律传入；tpl 无禁用外观，声明以免落到 BadgeHost fragment。 */
  disabled?: boolean
}>()

const env = useEnv()
const tag = computed(() => tplWrapperTag(props.schema))

const rendered = computed(() => {
  void env.locale
  if (props.schema.raw != null && props.schema.raw !== '') {
    const raw = String(props.schema.raw)
    return { text: raw, html: raw, usedFilters: [] as string[], muted: false }
  }
  // Amis `Tpl.getContent` / Plain `getPropValue`：html / tpl / text 都没写时按 `value` / `name` 取值。
  // `type: plain` 必须走 getPathValue，缺字段是 undefined（占位 `-`），不能把 name 当字面量。
  if (!props.schema.html && !props.schema.tpl && !props.schema.text) {
    const value = String(props.schema.type || '') === 'plain'
      ? tplPlainValue(props.schema, props.data)
      : eachResolvedValue(props.schema, props.data)
    const placeholder = tplPlainPlaceholder(props.schema, value)
    if (placeholder != null) {
      return { text: placeholder, html: undefined, usedFilters: [] as string[], muted: true }
    }
    if (value != null && value !== '') {
      const text = typeof value === 'string' ? value : JSON.stringify(value)
      return { text, html: undefined, usedFilters: [] as string[], muted: false }
    }
  }
  const source = props.schema.html ?? props.schema.tpl ?? props.schema.text ?? ''
  const textOnly =
    props.schema.html == null && props.schema.tpl == null && props.schema.text != null
  return { ...evalTemplate(source, props.data, { asHtml: !textOnly }), muted: false }
})

const maxLine = computed(() => tplMaxLine(props.schema))
const htmlContent = computed(() => rendered.value.html ?? rendered.value.text ?? '')
const nativeTitle = computed(() => {
  if (props.schema.showNativeTitle !== true) return undefined
  return tplPlainText(String(htmlContent.value)) || undefined
})
const maxLineStyle = computed(() =>
  maxLine.value > 0 ? { WebkitLineClamp: String(maxLine.value) } : undefined,
)
</script>

<template>
  <BadgeHost :schema="schema" :data="data">
    <PopOverHost :schema="schema" :data="data">
      <component
        v-if="maxLine > 0"
        :is="tag"
        class="vamis-html"
        :title="nativeTitle"
      >
        <span class="vamis-html-max-line" :style="maxLineStyle" v-html="htmlContent" />
      </component>
      <component
        :is="tag"
        v-else-if="rendered.html != null"
        class="vamis-html"
        :title="nativeTitle"
        v-html="rendered.html"
      />
      <component
        :is="tag"
        v-else
        class="vamis-html"
        :class="{ 'text-muted': rendered.muted }"
        :title="nativeTitle"
      >{{ rendered.text }}</component>
    </PopOverHost>
  </BadgeHost>
</template>
