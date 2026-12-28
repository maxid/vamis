<script setup lang="ts">
import { computed } from 'vue'
import { filterTpl, type SchemaObject, useEnv } from '@maxid-open/vamis-core'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import IconMark from './IconMark.vue'
import { resolveVamisIcon } from '../icon-registry'
import { STATUS_RUNTIME_LOCALES } from './Status.locale'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const data = computed(() => props.data || {})
const env = useEnv()
registerComponentRuntimeLocales(STATUS_RUNTIME_LOCALES)

/**
 * 对齐 Amis 6.13.0 `StatusField.defaultProps`：map 有 0/1 与 5 个状态图标，
 * labelMap 只有成功 / 运行中 / 失败 / 排队中 / 调度中。图标名走 Amis registerIcon 表。
 */
const DEFAULT_MAP: Record<string, string> = {
  '0': 'svg-fail',
  '1': 'svg-success',
  success: 'svg-success',
  pending: 'rolling',
  fail: 'svg-fail',
  queue: 'svg-warning',
  schedule: 'svg-schedule',
}
const DEFAULT_LABEL_MAP: Record<string, string> = {
  success: '成功',
  pending: '运行中',
  fail: '失败',
  queue: '排队中',
  schedule: '调度中',
}
const DEFAULT_LABEL_KEYS: Record<string, string> = {
  success: 'Status.runtime.success',
  pending: 'Status.runtime.pending',
  fail: 'Status.runtime.fail',
  queue: 'Status.runtime.queue',
  schedule: 'Status.runtime.schedule',
}

const raw = computed(() => {
  let value = props.schema.value
  if (value == null && props.schema.name) {
    const key = String(props.schema.name)
    value = data.value[key]
    // Amis 渲染器自带 schema.data 时也能按 name 取值（动态数据示例）。
    const schemaData =
      props.schema.data && typeof props.schema.data === 'object' && !Array.isArray(props.schema.data)
        ? (props.schema.data as Record<string, unknown>)
        : null
    if (value == null && schemaData && key in schemaData) value = schemaData[key]
  }
  if (typeof value === 'boolean') return value ? 1 : 0
  if (value != null && value !== '' && /^\d+$/.test(String(value))) return parseInt(String(value), 10) || 0
  return value
})
const key = computed(() => (raw.value == null ? '' : String(raw.value)))

function customOf(source: Record<string, unknown>, value: string) {
  return source[value] && typeof source[value] === 'object' ? (source[value] as Record<string, unknown>) : undefined
}

const source = computed(() => {
  const rawSource = props.schema.source
  if (!rawSource || typeof rawSource !== 'object' || Array.isArray(rawSource)) return {}
  return rawSource as Record<string, unknown>
})
const custom = computed(() => customOf(source.value, key.value))

const label = computed(() => {
  const sourceLabel = custom.value?.label
  if (sourceLabel != null) return filterTpl(String(sourceLabel), data.value)
  const labelMap = props.schema.labelMap
  if (labelMap && typeof labelMap === 'object' && key.value in (labelMap as Record<string, unknown>)) {
    return filterTpl(String((labelMap as Record<string, unknown>)[key.value]), data.value)
  }
  if (key.value in DEFAULT_LABEL_MAP) {
    return translateComponentRuntime(env, DEFAULT_LABEL_KEYS[key.value], {
      fallback: DEFAULT_LABEL_MAP[key.value],
    })
  }
  // Amis Status：未命中 icon 也没有 label 时画 placeholder，不把原始值当 label。
  return ''
})

/** Amis Status 先把 `svg-xxx` 拆成 registerIcon 名 + className `icon`；不一致的保留原串。 */
const iconRaw = computed(() => {
  const customIcon = custom.value?.icon
  if (customIcon != null) return filterTpl(String(customIcon), data.value)
  const map = props.schema.map
  const mapped =
    map && typeof map === 'object' && key.value in (map as Record<string, unknown>)
      ? (map as Record<string, unknown>)[key.value]
      : undefined
  if (mapped != null) return filterTpl(String(mapped), data.value)
  return DEFAULT_MAP[key.value] || ''
})
const iconParts = computed(() => {
  const icon = iconRaw.value
  if (!icon) return { name: '', className: '', tone: '' }
  const match = /\bsvg-([^\s|$]+)\b/.exec(icon)
  if (match) {
    return { name: match[1], className: 'icon', tone: match[1] }
  }
  return { name: icon, className: icon, tone: '' }
})
const iconResolved = computed(() => {
  const name = iconParts.value.name
  if (!name || name === 'rolling') return null
  return resolveVamisIcon(name)
})
const rolling = computed(() => iconParts.value.name === 'rolling')
const tone = computed(() => {
  const known = (value: string) =>
    value === 'success' || value === 'fail' || value === 'warning' || value === 'schedule'
      ? value
      : ''
  const fromSvg = known(iconParts.value.tone)
  if (fromSvg) return fromSvg
  if (rolling.value) return 'pending'
  return known(iconParts.value.name)
})
const customColor = computed(() => (custom.value?.color != null ? filterTpl(String(custom.value.color), data.value) : undefined))
const className = computed(() => (custom.value?.className != null ? String(custom.value.className) : ''))
const placeholder = computed(() => String(props.schema.placeholder ?? '-'))
const empty = computed(() => !label.value && !iconRaw.value)
</script>

<template>
  <span
    class="vamis-status"
    :class="[className, key !== '' && !empty ? `vamis-status--${key}` : '']"
    :style="customColor ? { color: customColor } : undefined"
  >
    <i v-if="rolling" class="vamis-status__icon is-rolling rolling" aria-hidden="true" />
    <IconMark
      v-else-if="iconResolved"
      :icon="iconResolved"
      img-class="vamis-status__icon"
    />
    <span v-if="label" class="vamis-status__label" :class="tone ? `is-${tone}` : ''">{{ label }}</span>
    <span v-else-if="empty" class="vamis-status__empty">{{ placeholder }}</span>
  </span>
</template>
