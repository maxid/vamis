<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  SchemaRenderer,
  createVamisEvent,
  eventEvalData,
  resolveClassName,
  resolveInlineStyle,
  resolveValue,
  runOnEvent,
  useData,
  useEnv,
  useOverlay,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisIcon } from '@maxid-open/vamis-ui'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const injected = useData()
const viewData = computed(() => ({ ...injected.value, ...props.data }))
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()
const rootRef = ref<HTMLElement | null>(null)
const marqueeRef = ref<HTMLElement | null>(null)
const contentRef = ref<HTMLElement | null>(null)

const current = ref(0)
const leaving = ref<number | null>(null)
const activeAnimation = ref('')
const loading = ref(false)
let intervalTimer: ReturnType<typeof setTimeout> | undefined
let durationTimer: ReturnType<typeof setTimeout> | undefined
let leaveTimer: ReturnType<typeof setTimeout> | undefined
let marqueeFrame = 0
let marqueePos = 0
let marqueeLast = 0
let marqueePaused = false
let mouseStart: number | null = null
let disposed = false

function isObject(value: unknown): value is Record<string, any> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function resolveDataValue(raw: unknown): unknown {
  if (typeof raw === 'string') {
    if (/\$\{/.test(raw)) return resolveValue(raw, viewData.value)
    return raw
  }
  return raw
}

const items = computed<unknown[]>(() => {
  const schema = props.schema
  if (Array.isArray(schema.options)) return schema.options as unknown[]
  let value: unknown = schema.value
  if (value === undefined || value === null) {
    if (schema.name != null) value = viewData.value[String(schema.name)]
  }
  const resolved = resolveDataValue(value)
  return Array.isArray(resolved) ? resolved : []
})

const direction = computed(() => (props.schema.direction === 'vertical' ? 'vertical' : 'horizontal'))
const animation = computed(() => {
  const raw = String(props.schema.animation || 'fade')
  return raw === 'slide' || raw === 'marquee' ? raw : 'fade'
})
const controls = computed<string[]>(() => {
  const raw = props.schema.controls
  return Array.isArray(raw) ? raw.map(String) : ['dots', 'arrows']
})
const controlsTheme = computed(() => (props.schema.controlsTheme === 'dark' ? 'dark' : 'light'))
const alwaysShowArrow = computed(() => props.schema.alwaysShowArrow === true)
const mouseEvent = computed(() => props.schema.mouseEvent === true)
const placeholder = computed(() => (props.schema.placeholder !== undefined ? String(props.schema.placeholder) : '-'))
const intervalMs = computed(() => {
  const raw = props.schema.interval
  if (typeof raw === 'string') {
    const resolved = Number(resolveValue(raw, viewData.value))
    return Number.isFinite(resolved) ? resolved : 5000
  }
  return typeof raw === 'number' ? raw : 5000
})
const durationRaw = computed(() => {
  const raw = props.schema.duration
  if (typeof raw === 'string' && raw.includes('${')) {
    const resolved = resolveValue(raw, viewData.value)
    return Number.isFinite(Number(resolved)) ? Number(resolved) : 500
  }
  return typeof raw === 'number' ? raw : 500
})
const timeout = computed(() => durationRaw.value || 500)
const multipleCount = computed(() => {
  const raw = props.schema.multiple as { count?: unknown } | undefined
  const count = raw && typeof raw === 'object' ? Number(raw.count) : 1
  if (Number.isFinite(count) && count >= 2) {
    return Math.min(Math.floor(count), Math.max(1, items.value.length))
  }
  return 1
})

/** 多图模式：第 i 帧展示 [i, i+1, …] 循环窗口。 */
const windows = computed(() => {
  const list = items.value
  const count = multipleCount.value
  if (!list.length) return []
  return list.map((_, i) => Array.from({ length: count }, (_, j) => list[(i + j) % list.length]))
})

function optionalSize(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '' || value === 0 || value === '0') return undefined
  return !Number.isNaN(Number(value)) ? `${Number(value)}px` : String(value)
}
const rootStyle = computed(() => {
  const style: Record<string, string | number> = {}
  const width = optionalSize(props.schema.width)
  const height = optionalSize(props.schema.height)
  if (width) style.width = width
  if (height) style.height = height
  return { ...style, ...(resolveInlineStyle(props.schema.style, viewData.value) as Record<string, string | number>) }
})
const rootClass = computed(() => [
  'vamis-carousel',
  `vamis-carousel--${controlsTheme.value}`,
  {
    'vamis-carousel--arrow-always': alwaysShowArrow.value,
    'vamis-carousel--vertical': direction.value === 'vertical',
  },
  resolveClassName(props.schema.className, viewData.value),
])
const showDots = computed(() => controls.value.includes('dots') && animation.value !== 'marquee')
const showArrows = computed(() => controls.value.includes('arrows') && animation.value !== 'marquee')

const marqueeItems = computed(() => items.value.concat(items.value))
const marqueeWindows = computed(() => windows.value.concat(windows.value))

const renderedIndices = computed(() => {
  const set = new Set<number>()
  if (items.value.length) set.add(current.value)
  if (leaving.value != null && leaving.value !== current.value && items.value[leaving.value] !== undefined) {
    set.add(leaving.value)
  }
  return [...set].sort((a, b) => a - b)
})

function animationNameForCurrent(): string {
  return activeAnimation.value || animation.value
}

function itemClasses(index: number) {
  const anim = animationNameForCurrent()
  return [
    'vamis-carousel__item',
    anim,
    index === current.value ? 'in' : 'out',
  ]
}
function itemStyleForMultiple() {
  if (multipleCount.value <= 1) return undefined
  const raw = props.schema.duration
  const transitionDuration =
    multipleCount.value > 1 && typeof raw === 'number' ? `${raw}ms` : `${durationRaw.value || 500}ms`
  const style: Record<string, string> = {
    transitionTimingFunction: 'linear',
    transitionDuration,
  }
  if (animation.value === 'slide') {
    if (multipleCount.value === items.value.length || animationNameForCurrent() === 'slide') {
      const exiting = animationNameForCurrent() === 'slideRight'
      style.transform = 'translateX(0%)'
      void exiting
    }
  }
  return style
}

function multipleItemStyle(index: number) {
  if (multipleCount.value <= 1 || animation.value !== 'slide') return undefined
  const raw = props.schema.duration
  const transitionDuration =
    typeof raw === 'number' ? `${raw}ms` : `${durationRaw.value || 500}ms`
  const anim = animationNameForCurrent()
  const exiting = index !== current.value
  let pct = 0
  if (exiting) {
    pct = anim === 'slideRight' ? 100 / multipleCount.value : -100 / multipleCount.value
  }
  return {
    transitionTimingFunction: 'linear',
    transitionDuration,
    transform: `translateX(${pct}%)`,
  }
}

function itemSchemaFor(option: unknown): any {
  const optionSchema = isObject(option) ? (option.itemSchema as SchemaObject | undefined) : undefined
  const chosen = optionSchema || (props.schema.itemSchema as SchemaObject | undefined)
  return chosen || null
}
function optionRest(option: unknown): Record<string, any> {
  if (!isObject(option)) return {}
  const { itemSchema: _ignored, ...rest } = option
  return rest
}
function itemExtraData(option: unknown): Record<string, any> {
  if (isObject(option)) return { ...viewData.value, ...optionRest(option) }
  return { ...viewData.value, item: option, ...(props.schema.name != null ? { [String(props.schema.name)]: option } : {}) }
}
function defaultImageSchema(option: unknown): any {
  if (!isObject(option) || !Object.prototype.hasOwnProperty.call(option, 'image')) return null
  const extra = optionRest(option)
  return {
    type: 'image',
    src: extra.image,
    title: Object.prototype.hasOwnProperty.call(extra, 'title') ? extra.title : '',
    href: Object.prototype.hasOwnProperty.call(extra, 'href') ? extra.href : '',
    blank: Object.prototype.hasOwnProperty.call(extra, 'blank') ? extra.blank : false,
    htmlTarget: Object.prototype.hasOwnProperty.call(extra, 'htmlTarget') ? extra.htmlTarget : '',
    caption: Object.prototype.hasOwnProperty.call(extra, 'description') ? extra.description : '',
    thumbMode: Object.prototype.hasOwnProperty.call(extra, 'thumbMode')
      ? extra.thumbMode
      : props.schema.thumbMode ?? 'contain',
    imageMode: 'original',
    className: 'vamis-carousel__image',
  }
}
function optionKind(option: unknown): 'image' | 'html' | 'item' | 'empty' {
  if (isObject(option)) {
    if (Object.prototype.hasOwnProperty.call(option, 'image')) return 'image'
    if (Object.prototype.hasOwnProperty.call(option, 'html')) return 'html'
    if (Object.prototype.hasOwnProperty.call(option, 'item')) return 'item'
    return 'empty'
  }
  return option != null ? 'item' : 'empty'
}

async function emitChange(fields: Record<string, unknown>): Promise<boolean> {
  const payload = { ...viewData.value, ...fields }
  const event = createVamisEvent('change', payload)
  await runOnEvent(props.schema, 'change', {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    event,
  })
  return event.prevented
}

function beginLeave(index: number) {
  if (leaveTimer) clearTimeout(leaveTimer)
  if (leaving.value != null && leaving.value !== index) leaving.value = null
  leaving.value = index
  leaveTimer = setTimeout(() => {
    leaving.value = null
    leaveTimer = undefined
  }, timeout.value)
}

async function changeSlide(index: number) {
  if (loading.value && multipleCount.value > 1) return
  if (index < 0 || index >= items.value.length) return
  const prev = current.value
  if (index === prev) return
  const prevented = await emitChange({ activeIndex: index, prevIndex: prev })
  if (prevented) return
  leaving.value = prev
  current.value = index
  activeAnimation.value = ''
  beginLeave(prev)
}

const frameId = (pos?: 'prev' | 'next') => {
  const total = items.value.length
  if (!total) return 0
  if (pos === 'prev') return (current.value - 1 + total) % total
  if (pos === 'next') return (current.value + 1) % total
  return current.value
}

async function transitFramesTowards(dir: 'left' | 'right', nextAnimation: string) {
  const prevIndex = current.value
  const loop = props.schema.loop !== false
  if (!loop && ((prevIndex === 0 && dir === 'right') || (prevIndex === items.value.length - 1 && dir === 'left'))) {
    return
  }
  const nextIndex = dir === 'left' ? frameId('next') : frameId('prev')
  if (nextIndex === prevIndex) return
  const prevented = await emitChange({ activeIndex: nextIndex + 1, prevIndex })
  if (prevented) return
  activeAnimation.value = nextAnimation
  leaving.value = prevIndex
  current.value = nextIndex
  beginLeave(prevIndex)
}

function clearAutoTimeout() {
  if (intervalTimer) clearTimeout(intervalTimer)
  if (durationTimer) clearTimeout(durationTimer)
  intervalTimer = undefined
  durationTimer = undefined
}

async function autoSlide(rel?: 'prev' | 'next') {
  clearAutoTimeout()
  let nextAnimation = ''
  let dir: 'left' | 'right' = 'left'
  if (rel === 'prev') {
    if (animation.value === 'slide') nextAnimation = 'slideRight'
    dir = 'right'
  }
  const transition = transitFramesTowards(dir, nextAnimation)
  if (multipleCount.value > 1) {
    loading.value = true
    if (leaveTimer) clearTimeout(leaveTimer)
    leaveTimer = setTimeout(() => {
      loading.value = false
      leaving.value = null
      leaveTimer = undefined
    }, timeout.value)
  }
  durationTimer = setTimeout(() => {
    durationTimer = undefined
    prepareAutoSlide()
  }, timeout.value)
  await transition
}

function prepareAutoSlide() {
  if (disposed) return
  if (items.value.length < 2) return
  clearAutoTimeout()
  if (props.schema.auto !== false) {
    intervalTimer = setTimeout(() => {
      intervalTimer = undefined
      void autoSlide()
    }, intervalMs.value)
  }
}

function next() {
  if (loading.value && multipleCount.value > 1) return
  void autoSlide('next')
}
function prev() {
  if (loading.value && multipleCount.value > 1) return
  void autoSlide('prev')
}

function onContainerEnter() {
  if (multipleCount.value > 1) return
  clearAutoTimeout()
}
function onContainerLeave() {
  if (multipleCount.value > 1) return
  prepareAutoSlide()
}

function eventPoint(event: MouseEvent | TouchEvent): number | undefined {
  const vertical = direction.value === 'vertical'
  if ('screenX' in event && typeof event.screenX === 'number' && !('touches' in event)) {
    return vertical ? event.screenY : event.screenX
  }
  const touchEvent = event as TouchEvent
  const target = touchEvent.touches?.[0] || touchEvent.changedTouches?.[0]
  if (target) return vertical ? target.screenY : target.screenX
  const mouse = event as MouseEvent
  return vertical ? mouse.screenY : mouse.screenX
}
function onMouseDown(event: MouseEvent | TouchEvent) {
  if (!mouseEvent.value) return
  const pos = eventPoint(event)
  if (pos !== undefined) mouseStart = pos
}
function onMouseUp(event: MouseEvent | TouchEvent) {
  if (!mouseEvent.value) return
  const pos = eventPoint(event)
  if (mouseStart !== null && pos !== undefined) {
    if (pos - mouseStart > 20) void autoSlide('prev')
    else if (mouseStart - pos > 20) void autoSlide('next')
    mouseStart = null
  }
}

/* ---- marquee ---- */
function stopMarquee() {
  if (marqueeFrame) cancelAnimationFrame(marqueeFrame)
  marqueeFrame = 0
}
function startMarquee() {
  stopMarquee()
  marqueePos = 0
  marqueeLast = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const animate = (time: number) => {
    if (disposed) return
    const diff = time - marqueeLast
    marqueeLast = time
    if (!marqueePaused && marqueeRef.value && contentRef.value) {
      const wrapWidth = marqueeRef.value.offsetWidth || 0
      const duration = Number(props.schema.duration) || 500
      marqueePos += -wrapWidth * (diff / duration)
      const contentWidth = contentRef.value.scrollWidth / 2
      if (contentWidth > 0 && Math.abs(marqueePos) >= contentWidth) marqueePos = 0
      contentRef.value.style.transform = `translateX(${marqueePos}px)`
    }
    marqueeFrame = requestAnimationFrame(animate)
  }
  if (typeof requestAnimationFrame === 'function') marqueeFrame = requestAnimationFrame(animate)
}
function onMarqueeEnter() {
  marqueePaused = true
}
function onMarqueeLeave() {
  marqueePaused = false
}

watch(
  () => items.value.length,
  (len) => {
    if (!len) {
      current.value = 0
      leaving.value = null
      return
    }
    if (current.value >= len) current.value = 0
    prepareAutoSlide()
  },
)
watch(
  animation,
  (next, prev) => {
    if (next === 'marquee') startMarquee()
    else if (prev === 'marquee') stopMarquee()
  },
)

const api = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id ? String(props.schema.id) : undefined,
  getData: () => ({ current: current.value, activeIndex: current.value + 1 }),
  doAction: (action: Record<string, any>, ctxData?: Record<string, any>) => {
    const type = action?.actionType
    if (type === 'next') autoSlide('next')
    else if (type === 'prev') autoSlide('prev')
    else if (type === 'goto-image') {
      const args = action.args && typeof action.args === 'object' ? action.args : {}
      const raw = args.activeIndex ?? ctxData?.activeIndex
      const index = Number(raw) - 1
      if (Number.isFinite(index)) void changeSlide(index)
    }
  },
}
scoped?.register(api as never)

onMounted(() => {
  prepareAutoSlide()
  if (animation.value === 'marquee') startMarquee()
})
onBeforeUnmount(() => {
  disposed = true
  clearAutoTimeout()
  if (leaveTimer) clearTimeout(leaveTimer)
  stopMarquee()
  scoped?.unregister(api as never)
})
</script>

<template>
  <div
    ref="rootRef"
    :class="rootClass"
    :style="rootStyle"
    @mousedown="onMouseDown"
    @mouseup="onMouseUp"
    @mouseleave="onMouseUp"
    @touchstart="onMouseDown"
    @touchend="onMouseUp"
  >
    <template v-if="items.length">
      <!-- marquee -->
      <div
        v-if="animation === 'marquee'"
        ref="marqueeRef"
        class="vamis-carousel__marquee-container"
        :style="{ width: '100%', height: schema.height != null && schema.height !== '' ? optionalSize(schema.height) : schema.height }"
        @mouseenter="onMarqueeEnter"
        @mouseleave="onMarqueeLeave"
      >
        <div ref="contentRef" class="vamis-carousel__marquee-content">
          <div v-for="(option, key) in marqueeItems" :key="key" class="vamis-carousel__marquee-item">
            <template v-if="multipleCount === 1">
              <SchemaRenderer
                v-if="itemSchemaFor(option)"
                :schema="itemSchemaFor(option)"
                :extra-data="itemExtraData(option)"
              />
              <template v-else-if="optionKind(option) === 'image'">
                <SchemaRenderer :schema="defaultImageSchema(option)" :extra-data="itemExtraData(option)" />
              </template>
              <span v-else-if="optionKind(option) === 'html'" class="vamis-carousel__html" v-html="String((option as any).html)" />
              <span v-else-if="optionKind(option) === 'item'">{{ isObject(option) ? (option as any).item : option }}</span>
              <p v-else></p>
            </template>
            <template v-else>
              <div
                v-for="(sub, si) in marqueeWindows[key] || []"
                :key="si"
                :style="{ width: `${100 / multipleCount}%`, height: '100%', float: 'inline-start' }"
              >
                <SchemaRenderer
                  v-if="itemSchemaFor(sub)"
                  :schema="itemSchemaFor(sub)"
                  :extra-data="itemExtraData(sub)"
                />
                <template v-else-if="optionKind(sub) === 'image'">
                  <SchemaRenderer :schema="defaultImageSchema(sub)" :extra-data="itemExtraData(sub)" />
                </template>
                <span v-else-if="optionKind(sub) === 'html'" class="vamis-carousel__html" v-html="String((sub as any).html)" />
                <span v-else-if="optionKind(sub) === 'item'">{{ isObject(sub) ? (sub as any).item : sub }}</span>
                <p v-else></p>
              </div>
            </template>
          </div>
        </div>
      </div>
      <!-- normal -->
      <div
        v-else
        class="vamis-carousel__container"
        @mouseenter="onContainerEnter"
        @mouseleave="onContainerLeave"
      >
        <div
          v-for="index in renderedIndices"
          :key="index"
          :class="itemClasses(index)"
          :style="multipleItemStyle(index)"
        >
          <template v-if="multipleCount === 1">
            <SchemaRenderer
              v-if="itemSchemaFor(items[index])"
              :schema="itemSchemaFor(items[index])"
              :extra-data="itemExtraData(items[index])"
            />
            <template v-else-if="optionKind(items[index]) === 'image'">
              <SchemaRenderer
                :schema="defaultImageSchema(items[index])"
                :extra-data="itemExtraData(items[index])"
              />
            </template>
            <span
              v-else-if="optionKind(items[index]) === 'html'"
              class="vamis-carousel__html"
              v-html="String((items[index] as any).html)"
            />
            <span v-else-if="optionKind(items[index]) === 'item'">
              {{ isObject(items[index]) ? (items[index] as any).item : items[index] }}
            </span>
            <p v-else></p>
          </template>
          <template v-else>
            <div
              v-for="(sub, si) in windows[index]"
              :key="si"
              :style="{ width: `${100 / multipleCount}%`, height: '100%', float: 'inline-start' }"
            >
              <SchemaRenderer
                v-if="itemSchemaFor(sub)"
                :schema="itemSchemaFor(sub)"
                :extra-data="itemExtraData(sub)"
              />
              <template v-else-if="optionKind(sub) === 'image'">
                <SchemaRenderer :schema="defaultImageSchema(sub)" :extra-data="itemExtraData(sub)" />
              </template>
              <span v-else-if="optionKind(sub) === 'html'" class="vamis-carousel__html" v-html="String((sub as any).html)" />
              <span v-else-if="optionKind(sub) === 'item'">{{ isObject(sub) ? (sub as any).item : sub }}</span>
              <p v-else></p>
            </div>
          </template>
        </div>
      </div>
    </template>
    <template v-else>{{ placeholder }}</template>

    <div
      v-if="showDots"
      class="vamis-carousel__dots-control"
      @mouseenter="onContainerEnter"
      @mouseleave="onContainerLeave"
    >
      <span
        v-for="(_, i) in items"
        :key="i"
        class="vamis-carousel__dot"
        :class="{ 'is-active': current === i }"
        @click="changeSlide(i)"
      />
    </div>
    <div
      v-if="showArrows"
      class="vamis-carousel__left-arrow"
      @click="prev"
    >
      <div v-if="schema.icons && (schema.icons as any).prev" class="vamis-carousel__prev-btn">
        <SchemaRenderer :schema="{ type: 'icon', icon: (schema.icons as any).prev }" :extra-data="viewData" />
      </div>
      <VamisIcon v-else name="left-arrow" class="vamis-carousel__arrow" />
    </div>
    <div
      v-if="showArrows"
      class="vamis-carousel__right-arrow"
      @click="next"
    >
      <div v-if="schema.icons && (schema.icons as any).next" class="vamis-carousel__next-btn">
        <SchemaRenderer :schema="{ type: 'icon', icon: (schema.icons as any).next }" :extra-data="viewData" />
      </div>
      <VamisIcon v-else name="right-arrow" class="vamis-carousel__arrow" />
    </div>
  </div>
</template>
