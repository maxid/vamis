<script setup lang="ts">
import { computed } from 'vue'
import {
  createVamisEvent,
  eventEvalData,
  resolveClassName,
  resolveInlineStyle,
  resolveValue,
  runAction,
  useEnv,
  useOverlay,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import BadgeHost from '../BadgeHost.vue'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()

function isPureVariable(value: unknown): boolean {
  return typeof value === 'string' && /^\s*\$\{[^}]+\}\s*$/.test(value)
}
function addUnit(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined
  const text = String(value)
  if (/^\d+(\.\d+)?$/.test(text)) return `${text}px`
  return text
}

const items = computed<SchemaObject[]>(() => {
  const schema = props.schema
  const value =
    schema.value !== undefined && schema.value !== null
      ? schema.value
      : schema.name
        ? props.data[String(schema.name)]
        : undefined
  let list: any = []
  if (typeof schema.source === 'string' && isPureVariable(schema.source)) {
    list = resolveValue(schema.source, props.data) || undefined
  } else if (Array.isArray(value)) {
    list = value
  } else if (Array.isArray(schema.options)) {
    list = schema.options
  }
  if (!list) return []
  if (!Array.isArray(list)) list = [list]
  return list as SchemaObject[]
})

const columnNum = computed(() => Number(props.schema.columnNum) || 4)
const square = computed(() => props.schema.square === true)
const center = computed(() => props.schema.center !== false)
const border = computed(() => props.schema.border !== false)
const reverse = computed(() => props.schema.reverse === true)
const direction = computed(() => (props.schema.direction === 'horizontal' ? 'horizontal' : 'vertical'))
const gutter = computed(() => props.schema.gutter)
const gutterValue = computed(() => addUnit(gutter.value) || '')
const iconRatio = computed(() => {
  const ratio = props.schema.iconRatio
  return ratio !== undefined && ratio !== null && ratio !== '' ? ratio : 60
})
const itemClassName = computed(() => resolveClassName(props.schema.itemClassName, props.data))
const contentClassName = computed(() => resolveClassName(props.schema.contentClassName, props.data))
const rootClass = computed(() => [
  'vamis-grid-nav',
  { 'vamis-grid-nav--top': border.value && !gutterValue.value },
  resolveClassName(props.schema.className, props.data),
])
const rootStyle = computed<Record<string, string | number>>(() => {
  const base: Record<string, string | number> = {}
  const left = addUnit(gutter.value)
  if (left) base.paddingLeft = left
  return { ...base, ...(resolveInlineStyle(props.schema.style, props.data) as Record<string, string | number>) }
})

function itemStyle(item: SchemaObject, index: number) {
  const percent = `${100 / columnNum.value}%`
  const style: Record<string, string> = { flexBasis: percent }
  if (square.value) style.paddingTop = percent
  else if (gutterValue.value) {
    style.paddingRight = gutterValue.value
    if (index >= columnNum.value) style.marginTop = gutterValue.value
  }
  applyItemStyle(item, style)
  return style
}
function applyItemStyle(item: SchemaObject, style: Record<string, string>) {
  const extra = resolveInlineStyle(item.style, props.data) as Record<string, string>
  Object.assign(style, extra)
}
function contentStyle(item: SchemaObject) {
  const extra = resolveInlineStyle(item.contentStyle, props.data) as Record<string, string>
  if (square.value && gutterValue.value) {
    return { ...extra, right: gutterValue.value, bottom: gutterValue.value, height: 'auto' }
  }
  return extra
}
function contentClasses(item: SchemaObject) {
  return [
    'vamis-grid-nav__content',
    `vamis-grid-nav__content--${direction.value}`,
    contentClassName.value,
    resolveClassName(item.contentClassName, props.data),
    {
      'vamis-grid-nav__content--center': center.value,
      'vamis-grid-nav__content--square': square.value,
      'vamis-grid-nav__content--reverse': reverse.value,
      'vamis-grid-nav__content--clickable': !!(item.clickAction || item.link),
      'vamis-grid-nav__content--surround': border.value && !!gutterValue.value,
      'vamis-grid-nav__content--border': border.value,
    },
  ]
}

function iconOf(item: SchemaObject) {
  if (typeof item.icon !== 'string') return ''
  return item.icon
}
function textOf(item: SchemaObject) {
  return item.text != null ? String(item.text) : ''
}
function isUrl(value: string) {
  return /^(https?:\/\/|\/\/)/i.test(value)
}

async function handleClick(event: MouseEvent, item: SchemaObject) {
  if (!item.clickAction && !item.link) return
  let action: Record<string, unknown>
  if (item.link) {
    const link = String(item.link)
    action = isUrl(link)
      ? { type: 'button', actionType: 'url', url: link, blank: item.blank }
      : { type: 'button', actionType: 'link', link }
  } else {
    action = item.clickAction as Record<string, unknown>
  }
  const data = { ...props.data, ...item }
  const vEvent = createVamisEvent('click', data, event)
  await runAction(action as any, {
    env,
    data: eventEvalData(data, vEvent),
    scoped,
    overlay,
    event: vEvent,
  })
}
</script>

<template>
  <div v-if="items.length" :class="rootClass" :style="rootStyle">
    <div
      v-for="(item, index) in items"
      :key="index"
      class="vamis-grid-nav__item"
      :class="[itemClassName, { 'vamis-grid-nav__item--square': square }]"
      :style="itemStyle(item, index)"
    >
      <div
        :role="item.clickAction || item.link ? 'button' : undefined"
        :class="contentClasses(item)"
        :style="contentStyle(item)"
        @click="handleClick($event, item)"
      >
        <template v-if="iconOf(item)">
          <BadgeHost v-if="item.badge" :schema="{ badge: item.badge }" :data="data">
            <div class="vamis-grid-nav__image">
              <img :src="iconOf(item)" :style="{ width: `${iconRatio}%` }" alt="" />
            </div>
          </BadgeHost>
          <div v-else class="vamis-grid-nav__image">
            <img :src="iconOf(item)" :style="{ width: `${iconRatio}%` }" alt="" />
          </div>
        </template>
        <span v-if="textOf(item)" class="vamis-grid-nav__text">{{ textOf(item) }}</span>
      </div>
    </div>
  </div>
</template>
