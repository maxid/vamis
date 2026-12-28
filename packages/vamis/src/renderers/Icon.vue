<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { filterTpl, iconVendor, type SchemaObject, useData, useEnv } from '@maxid-open/vamis-core'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import BadgeHost from './BadgeHost.vue'
import IconMark from './IconMark.vue'
import { resolveVamisIcon, type VamisResolvedIcon } from '../icon-registry'
import { ICON_RUNTIME_LOCALES } from './Icon.locale'

const props = defineProps<{ schema: SchemaObject }>()
const data = useData()
const env = useEnv()
registerComponentRuntimeLocales(ICON_RUNTIME_LOCALES)
const missingIconText = computed(() =>
  translateComponentRuntime(env, 'Icon.runtime.missing', {
    data: { icon: props.schema.icon == null ? '' : String(props.schema.icon) },
    fallback: `没有 icon ${props.schema.icon == null ? '' : String(props.schema.icon)}`,
  }),
)
const resolved = computed<VamisResolvedIcon>(() => {
  const raw = props.schema.icon
  const icon = typeof raw === 'string' ? filterTpl(raw, data.value) : raw
  return resolveVamisIcon(icon, { vendor: iconVendor(props.schema, 'fa') })
})

/**
 * Amis amis-ui Icon 的 `iconContent` 通道：不画 icon，改为给 div 挂 class，
 * 再从计算样式的 `content` 里取出 `(<svg…</svg>)` 注入 innerHTML。
 * 主题 / 宿主 CSS 用普通 class 的 content 提供 SVG（例如 `.my-icon { content: url("data:image/svg+xml,…") }`）。
 */
const iconContent = computed(() => {
  const raw = props.schema.iconContent
  if (raw == null || raw === '' || raw === false) return ''
  return typeof raw === 'string' ? filterTpl(raw, data.value) : String(raw)
})
const contentEl = ref<HTMLElement | null>(null)

async function syncIconContent() {
  await nextTick()
  const el = contentEl.value
  if (!el) return
  const computedContent = getComputedStyle(el).getPropertyValue('content')
  const match = /(<svg.*<\/svg>)/.exec(computedContent)
  if (!match) return
  const svg = match[1].replace(/\\"/g, '"')
  if (el.dataset.vamisSvg !== svg) {
    el.innerHTML = svg
    el.dataset.vamisSvg = svg
  }
}

onMounted(syncIconContent)
watch(iconContent, syncIconContent)
</script>

<template>
  <BadgeHost :schema="schema">
    <div v-if="iconContent" ref="contentEl" :class="iconContent" class="vamis-icon-content" />
    <template v-else>
      <span v-if="resolved.kind === 'missing'" class="text-danger">{{ missingIconText }}</span>
      <span
        v-else-if="resolved.kind === 'svg' && resolved.registered"
        class="vamis-icon-host is-builtin is-registered"
      >
        <IconMark :icon="resolved" />
      </span>
      <span v-else-if="resolved.kind === 'svg'" class="vamis-icon-host is-inline-svg">
        <IconMark :icon="resolved" />
      </span>
      <IconMark v-else :icon="resolved" />
    </template>
  </BadgeHost>
</template>
