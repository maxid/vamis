<script setup lang="ts">
/**
 * Amis `HocCopyable`（`packages/amis/src/renderers/Copyable.tsx`）的共享 Host。
 *
 * Amis：外层 `Field--copyable`（`white-space: nowrap`）+ 内容 + `Field-copyBtn`
 * （`<a>` 里 `Icon icon="copy"`，hover tooltip 默认 `Copyable.tip`）。
 * 没有 copyable / 解析到的内容为空时只透传 slot（Amis 同样不画按钮）。
 * Vamis 扩展：`copyable.icon` 可换成 `resolveIcon` 认得的图标；Amis 6.13.0 文档列了 icon 但渲染固定 copy。
 */
import { computed } from 'vue'
import {
  copyToClipboard,
  filterTpl,
  resolveIcon,
  useData,
  useEnv,
  type PlainObject,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisTableIcon } from '@maxid-open/vamis-ui'
import { translateComponentRuntime } from '../component-runtime-locale'
import IconMark from './IconMark.vue'

const props = defineProps<{
  /** `copyable`：`true` 或 `{ content, tooltip, icon }`。 */
  copyable?: unknown
  /** 默认复制内容模板 `${name | raw}` 的字段名。 */
  name?: string
  /** 模板数据域（行记录 / 表单域）。缺省合并 useData()。 */
  data?: Record<string, unknown>
  /** 没有 name 也没有 content 时的内容兜底（Static 已格式化的展示文本）。 */
  fallbackContent?: string
}>()

const injected = useData()
const env = useEnv()

const conf = computed<SchemaObject | null>(() => {
  const raw = props.copyable
  if (raw === true) return {} as SchemaObject
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as SchemaObject) : null
})
const enabled = computed(() => !!conf.value)
const mergedData = computed<PlainObject>(() => ({ ...injected.value, ...(props.data || {}) }))

const content = computed(() => {
  const own = conf.value
  if (!own) return ''
  const raw =
    own.content != null
      ? String(own.content)
      : props.name
        ? '${' + props.name + ' | raw }'
        : ''
  if (!raw) return props.fallbackContent || ''
  return filterTpl(raw, mergedData.value)
})

const tip = computed(() => {
  const own = conf.value
  if (own?.tooltip != null) return filterTpl(String(own.tooltip), mergedData.value)
  return translateComponentRuntime(env, 'Copyable.tip', { fallback: '点击复制' })
})

/** 没写 `copyable.icon` 时画 Amis 的 `copy` 线图（VamisTableIcon 的 copy 已与 Amis 同路径）。 */
const customIcon = computed(() => {
  const icon = conf.value?.icon
  if (!icon) return null
  return resolveIcon(icon, { vendor: 'fa' })
})

async function copy() {
  if (!content.value) return
  try {
    await copyToClipboard(content.value)
  } catch {
    /* 宿主禁用剪贴板时静默失败 */
  }
}
</script>

<template>
  <span v-if="enabled && content" class="vamis-field--copyable">
    <slot />
    <a
      class="vamis-field-copy-btn"
      role="button"
      :data-tooltip="tip"
      data-tooltip-theme="light"
      data-tooltip-arrow
      data-position="right"
      :aria-label="tip"
      @click.stop="copy"
    >
      <IconMark v-if="customIcon" :icon="customIcon" img-class="icon" />
      <VamisTableIcon v-else name="copy" />
    </a>
  </span>
  <slot v-else />
</template>
