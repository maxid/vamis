<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  SchemaRenderer,
  filterTpl,
  isApiOutdated,
  isEffectiveApi,
  requestApi,
  resolveClassName,
  resolveInlineStyle,
  resolveValue,
  useEnv,
  useScoped,
  type PlainObject,
  type SchemaObject,
} from '@maxid-open/vamis-core'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const env = useEnv()
const scoped = useScoped()
const remote = ref<unknown>(undefined)
let loadedKey = ''
let lastSource: unknown
let lastData: PlainObject | undefined

function isPureVariable(value: unknown): boolean {
  return typeof value === 'string' && /^\s*\$\{[^}]+\}\s*$/.test(value)
}
function isObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

async function loadRemote(force = false) {
  const source = props.schema.source
  if (!isEffectiveApi(source as any, props.data)) {
    remote.value = undefined
    loadedKey = ''
    lastSource = undefined
    lastData = undefined
    return
  }
  const key = JSON.stringify(source)
  if (!force && key === loadedKey) return
  loadedKey = key
  lastSource = source
  lastData = props.data
  try {
    const result = await requestApi(source as any, { env, data: props.data, reason: 'init' })
    const payload = result?.data
    remote.value = isObject(payload) && payload.items !== undefined ? payload.items : payload
  } catch {
    remote.value = undefined
  }
}

if (isEffectiveApi(props.schema.source as any, props.data) && !isPureVariable(props.schema.source)) {
  void loadRemote()
}

watch(
  () => [props.schema.source, props.data] as const,
  (curr) => {
    const source = curr[0]
    if (!source || isPureVariable(source)) return
    if (!isEffectiveApi(source as any, curr[1])) return
    if (loadedKey && JSON.stringify(source) === loadedKey) return
    if (lastSource === undefined || isApiOutdated(lastSource as any, source as any, lastData, curr[1] as any)) {
      void loadRemote()
    }
  },
)

const api = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id ? String(props.schema.id) : undefined,
  reload: () => loadRemote(true),
}
scoped?.register(api as never)
onBeforeUnmount(() => scoped?.unregister(api as never))

const commonCardSchema = computed(() => props.schema.cardSchema as SchemaObject | undefined)

const baseItems = computed<unknown[]>(() => {
  const source = props.schema.source
  let config: unknown
  if (isPureVariable(source)) {
    config = resolveValue(source as string, props.data)
  } else if (isEffectiveApi(source as any, props.data)) {
    config = remote.value
  }
  if (config) {
    if (Array.isArray(config)) return config
    if (isObject(config)) return Object.keys(config).map((key) => ({ time: key, title: config[key] }))
  }
  if (Array.isArray(props.schema.items)) return props.schema.items as unknown[]
  return []
})

interface TimelineResolved {
  raw: Record<string, any>
  ctx: Record<string, any>
  icon: unknown
  time: unknown
  title: unknown
  detail: unknown
  hasTitle: boolean
  cardSchema?: SchemaObject
  item: Record<string, any>
}

function resolveText(value: unknown, data: Record<string, any>): unknown {
  if (typeof value === 'string') return filterTpl(value, data)
  if (Array.isArray(value)) return value
  if (isObject(value)) return value
  return value
}

const displayItems = computed<TimelineResolved[]>(() => {
  const list = [...baseItems.value]
  if (props.schema.reverse) list.reverse()
  const itemKeyName = String(props.schema.itemKeyName || 'item')
  const indexKeyName = String(props.schema.indexKeyName || 'index')
  return list.map((rawItem, index) => {
    const raw = isObject(rawItem) ? rawItem : {}
    const ctx: Record<string, any> = {
      ...props.data,
      ...(isObject(rawItem) ? { index, ...raw } : { [String(props.schema.name || 'item')]: rawItem }),
      [itemKeyName]: rawItem,
      [indexKeyName]: index,
    }
    const icon = isPureVariable(raw.icon) ? resolveValue(raw.icon as string, ctx) : raw.icon
    const titleSchema = props.schema.itemTitleSchema as SchemaObject | undefined
    if (titleSchema) {
      return {
        raw,
        ctx,
        item: raw,
        icon,
        time: resolveText(raw.time, props.data),
        title: titleSchema,
        detail: resolveText(raw.detail, props.data),
        hasTitle: true,
        cardSchema: (raw.cardSchema as SchemaObject | undefined) || commonCardSchema.value,
      }
    }
    return {
      raw,
      ctx,
      item: raw,
      icon,
      time: resolveText(raw.time, props.data),
      title: resolveText(raw.title, props.data),
      detail: resolveText(raw.detail, props.data),
      hasTitle: raw.title !== undefined && raw.title !== null && raw.title !== '',
      cardSchema: (raw.cardSchema as SchemaObject | undefined) || commonCardSchema.value,
    }
  })
})

const direction = computed(() => (props.schema.direction === 'horizontal' ? 'horizontal' : 'vertical'))
const rawMode = computed(() => String(props.schema.mode || 'right'))
const mode = computed(() => {
  if (direction.value === 'horizontal') {
    const m = rawMode.value
    return ['top', 'bottom', 'alternate'].includes(m) ? m : 'top'
  }
  return ['left', 'right', 'alternate'].includes(rawMode.value) ? rawMode.value : 'right'
})

function getAlign(item: Record<string, any>): 'left' | 'center' | 'right' | 'top' | 'bottom' {
  const vertical = direction.value === 'vertical'
  let alignVal = (item.align || (vertical ? 'top' : 'center')) as 'left' | 'center' | 'right' | 'top' | 'bottom'
  if ((['left', 'right'].includes(alignVal) && vertical) || (['top', 'bottom'].includes(alignVal) && !vertical)) {
    alignVal = vertical ? 'top' : 'center'
  }
  return alignVal
}

function isColor(color: unknown): boolean {
  return typeof color === 'string' && /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(color)
}
function lineStyle(item: TimelineResolved) {
  return isColor(item.raw.lineColor) ? { backgroundColor: String(item.raw.lineColor) } : undefined
}
function roundStyle(item: TimelineResolved) {
  return isColor(item.raw.backgroundColor) ? { backgroundColor: String(item.raw.backgroundColor) } : undefined
}
function dotStyle(item: TimelineResolved) {
  return isColor(item.raw.color) ? { backgroundColor: String(item.raw.color) } : undefined
}
function levelOf(item: TimelineResolved): string {
  const color = item.raw.color
  return color && !isColor(color) ? String(color) : ''
}
function dotSize(item: TimelineResolved) {
  const size = String(item.raw.dotSize || 'md')
  return ['sm', 'md', 'lg', 'xl'].includes(size) ? size : 'md'
}
function itemClass(item: TimelineResolved, schema: SchemaObject) {
  return [
    item.raw.className,
    resolveClassName(schema.itemClassName, props.data),
  ]
}
function timeClass(item: TimelineResolved) {
  return resolveClassName(item.raw.timeClassName || props.schema.timeClassName, props.data)
}
function titleClass(item: TimelineResolved) {
  return resolveClassName(item.raw.titleClassName || props.schema.titleClassName, props.data)
}
function detailClass(item: TimelineResolved) {
  return resolveClassName(item.raw.detailClassName || props.schema.detailClassName, props.data)
}
function iconClass(item: TimelineResolved) {
  return resolveClassName(item.raw.iconClassName || props.schema.iconClassName, props.data)
}
function isReverseScenario(index: number) {
  return mode.value === 'alternate' ? index % 2 === 0 : false
}
function hasContent(item: TimelineResolved) {
  return !!item.cardSchema || item.hasTitle || !!item.detail
}
</script>

<template>
  <div
    class="vamis-timeline"
    :class="[
      `vamis-timeline--${direction}`,
      `vamis-timeline--${mode}`,
      resolveClassName(schema.className, data),
    ]"
    :style="resolveInlineStyle(schema.style, data)"
  >
    <template v-if="direction === 'vertical'">
      <div
        v-for="(item, index) in displayItems"
        :key="index"
        class="vamis-timeline__item"
        :class="itemClass(item, schema)"
      >
        <div
          class="vamis-timeline__axle"
          :class="[
            `vamis-timeline__size-${dotSize(item)}`,
            { 'vamis-timeline__hide-dot': item.raw.hideDot },
            `vamis-timeline__point-align--${getAlign(item)}`,
          ]"
        >
          <div class="vamis-timeline__line" :style="lineStyle(item)"></div>
          <template v-if="item.icon">
            <div class="vamis-timeline__icon" :class="iconClass(item)">
              <SchemaRenderer :schema="{ type: 'icon', icon: item.icon }" :extra-data="item.ctx" />
            </div>
          </template>
          <template v-else>
            <div class="vamis-timeline__round-wrapper" :class="iconClass(item)">
              <div
                class="vamis-timeline__round"
                :class="levelOf(item) ? `vamis-timeline__round-background--${levelOf(item)}` : ''"
                :style="roundStyle(item)"
              ></div>
              <div
                class="vamis-timeline__dot"
                :class="levelOf(item) ? `vamis-timeline__dot--${levelOf(item)}` : ''"
                :style="dotStyle(item)"
              ></div>
            </div>
          </template>
        </div>
        <div class="vamis-timeline__content">
          <div class="vamis-timeline__time" :class="timeClass(item)">{{ item.time }}</div>
          <template v-if="item.cardSchema">
            <SchemaRenderer :schema="item.cardSchema" :extra-data="item.ctx" />
          </template>
          <template v-else>
            <div v-if="hasContent(item)" class="vamis-timeline__title" :class="titleClass(item)">
              <template v-if="Array.isArray(item.title)">
                <SchemaRenderer
                  v-for="(node, ni) in (item.title as SchemaObject[])"
                  :key="ni"
                  :schema="node"
                  :extra-data="item.ctx"
                />
              </template>
              <template v-else-if="item.title && typeof item.title === 'object'">
                <SchemaRenderer :schema="item.title as SchemaObject" :extra-data="item.ctx" />
              </template>
              <template v-else>{{ item.title }}</template>
            </div>
            <div v-if="item.detail" class="vamis-timeline__detail">
              <div class="vamis-timeline__detail-visible" :class="detailClass(item)">{{ item.detail }}</div>
            </div>
          </template>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="vamis-timeline__first-line">
        <div
          v-for="(item, index) in displayItems"
          :key="`first-${index}`"
          class="vamis-timeline__content"
          :class="`vamis-timeline__content-align--${getAlign(item)}`"
        >
          <template v-if="isReverseScenario(index) || mode === 'top'">
            <div class="vamis-timeline__time" :class="timeClass(item)">{{ item.time }}</div>
          </template>
          <template v-else>
            <div class="vamis-timeline__inner-content-wrapper">
              <template v-if="item.cardSchema">
                <SchemaRenderer :schema="item.cardSchema" :extra-data="item.ctx" />
              </template>
              <template v-else>
                <div v-if="item.hasTitle" class="vamis-timeline__title" :class="titleClass(item)">
                  <template v-if="Array.isArray(item.title)">
                    <SchemaRenderer
                      v-for="(node, ni) in (item.title as SchemaObject[])"
                      :key="ni"
                      :schema="node"
                      :extra-data="item.ctx"
                    />
                  </template>
                  <template v-else-if="item.title && typeof item.title === 'object'">
                    <SchemaRenderer :schema="item.title as SchemaObject" :extra-data="item.ctx" />
                  </template>
                  <template v-else>{{ item.title }}</template>
                </div>
                <div v-if="item.detail" class="vamis-timeline__detail">
                  <div class="vamis-timeline__detail-visible" :class="detailClass(item)">{{ item.detail }}</div>
                </div>
              </template>
            </div>
          </template>
        </div>
      </div>
      <div class="vamis-timeline__line-row">
        <div
          v-for="(item, index) in displayItems"
          :key="`line-${index}`"
          class="vamis-timeline__axle"
          :class="[
            `vamis-timeline__size-${dotSize(item)}`,
            `vamis-timeline__point-align--${getAlign(item)}`,
            { 'vamis-timeline__hide-dot': item.raw.hideDot },
          ]"
        >
          <div class="vamis-timeline__line" :style="lineStyle(item)"></div>
          <template v-if="item.icon">
            <div class="vamis-timeline__icon" :class="iconClass(item)">
              <SchemaRenderer :schema="{ type: 'icon', icon: item.icon }" :extra-data="item.ctx" />
            </div>
          </template>
          <template v-else>
            <div class="vamis-timeline__round-wrapper" :class="iconClass(item)">
              <div
                class="vamis-timeline__round"
                :class="levelOf(item) ? `vamis-timeline__round-background--${levelOf(item)}` : ''"
                :style="roundStyle(item)"
              ></div>
              <div
                class="vamis-timeline__dot"
                :class="levelOf(item) ? `vamis-timeline__dot--${levelOf(item)}` : ''"
                :style="dotStyle(item)"
              ></div>
            </div>
          </template>
        </div>
      </div>
      <div class="vamis-timeline__second-line">
        <div
          v-for="(item, index) in displayItems"
          :key="`second-${index}`"
          class="vamis-timeline__content"
          :class="`vamis-timeline__content-align--${getAlign(item)}`"
        >
          <template v-if="isReverseScenario(index) || mode === 'top'">
            <div class="vamis-timeline__inner-content-wrapper">
              <template v-if="item.cardSchema">
                <SchemaRenderer :schema="item.cardSchema" :extra-data="item.ctx" />
              </template>
              <template v-else>
                <div v-if="item.hasTitle" class="vamis-timeline__title" :class="titleClass(item)">
                  <template v-if="Array.isArray(item.title)">
                    <SchemaRenderer
                      v-for="(node, ni) in (item.title as SchemaObject[])"
                      :key="ni"
                      :schema="node"
                      :extra-data="item.ctx"
                    />
                  </template>
                  <template v-else-if="item.title && typeof item.title === 'object'">
                    <SchemaRenderer :schema="item.title as SchemaObject" :extra-data="item.ctx" />
                  </template>
                  <template v-else>{{ item.title }}</template>
                </div>
                <div v-if="item.detail" class="vamis-timeline__detail">
                  <div class="vamis-timeline__detail-visible" :class="detailClass(item)">{{ item.detail }}</div>
                </div>
              </template>
            </div>
          </template>
          <template v-else>
            <div class="vamis-timeline__time" :class="timeClass(item)">{{ item.time }}</div>
          </template>
        </div>
      </div>
    </template>
  </div>
</template>
