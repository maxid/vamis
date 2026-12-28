<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  filterTpl,
  imageEnlargeWithGallary,
  imagesGalleryItems,
  imagesItemOriginalSrc,
  imagesItemSrc,
  imagesList,
  imagesSortItemStyle,
  imagesSortTypeLimit,
  resolveClassName,
  useData,
  useEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import Image from './Image.vue'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import { IMAGES_RUNTIME_LOCALES } from './Images.locale'

const props = defineProps<{ schema: SchemaObject; data?: Record<string, any> }>()
registerComponentRuntimeLocales(IMAGES_RUNTIME_LOCALES)
const env = useEnv()
const viewData = useData()
const data = computed(() => props.data || viewData.value || {})
const allList = computed(() => imagesList(props.schema, data.value))
const sortType = computed(() => (typeof props.schema.sortType === 'string' && props.schema.sortType ? props.schema.sortType : ''))
const list = computed(() => {
  const raw = allList.value
  const limit = imagesSortTypeLimit(sortType.value)
  return Number.isFinite(limit) ? raw.slice(0, limit) : raw
})
const galleryItems = computed(() => imagesGalleryItems(props.schema, allList.value))
const listClass = computed(() => resolveClassName(props.schema.listClassName, data.value))
const placeholder = computed(() => {
  const raw = props.schema.placeholder
  return raw == null || raw === '' ? translateComponentRuntime(env, 'Images.runtime.empty') : String(raw)
})
const displayMode = computed(() => (props.schema.displayMode === 'full' ? 'full' : 'thumb'))
const fullThumbMode = computed(() => (props.schema.fullThumbMode === 'contain' ? 'contain' : 'cover'))
const hoverMode = computed(() =>
  typeof props.schema.hoverMode === 'string' && props.schema.hoverMode
    ? props.schema.hoverMode
    : 'text-style-4',
)
const maskColor = computed(() =>
  typeof props.schema.maskColor === 'string' ? props.schema.maskColor : undefined,
)
const fontStyle = computed(() =>
  props.schema.fontStyle && typeof props.schema.fontStyle === 'object' && !Array.isArray(props.schema.fontStyle)
    ? (props.schema.fontStyle as Record<string, string>)
    : undefined,
)

function itemSchema(item: unknown, extra: Record<string, unknown> = {}): SchemaObject {
  const src = imagesItemSrc(props.schema, item)
  const rec = item && typeof item === 'object' && !Array.isArray(item) ? (item as Record<string, unknown>) : {}
  return {
    type: 'image',
    src,
    originalSrc: imagesItemOriginalSrc(props.schema, item, src),
    title: rec.title,
    imageCaption: rec.description ?? rec.caption,
    thumbMode: props.schema.thumbMode,
    thumbRatio: props.schema.thumbRatio,
    enlargeAble: props.schema.enlargeAble === true,
    enlargeWithGallary: imageEnlargeWithGallary(props.schema),
    showToolbar: props.schema.showToolbar === true,
    toolbarActions: props.schema.toolbarActions,
    imageGallaryClassName: props.schema.imageGallaryClassName,
    hoverMode: hoverMode.value,
    maskColor: maskColor.value,
    fontStyle: fontStyle.value,
    sortType: sortType.value,
    ...extra,
  } as SchemaObject
}

function itemData(item: unknown): Record<string, unknown> {
  return item && typeof item === 'object' && !Array.isArray(item) ? (item as Record<string, unknown>) : {}
}

/* ---------- sortType 瀑布流 / 固定排版（Amis generateTranslate） ---------- */
const sortEl = ref<HTMLElement | null>(null)
const measured = ref({ width: 200, height: 112.5 })
let resizeObserver: ResizeObserver | null = null
const layoutWidth = computed(() => Number(props.schema.width) || measured.value.width)
const layoutHeight = computed(() => Number(props.schema.height) || measured.value.height)
const sortItems = computed(() =>
  list.value.map((item, index) => ({
    item,
    style: imagesSortItemStyle(sortType.value, index, layoutWidth.value, layoutHeight.value),
  })),
)
function itemSizeFromStyle(style: Record<string, string>) {
  return {
    width: parseFloat(style.width) || layoutWidth.value,
    height: parseFloat(style.height) || layoutHeight.value,
  }
}

function measureParent() {
  if (!sortType.value) return
  const rawWidth = props.schema.width
  const rawHeight = props.schema.height
  const needMeasure =
    !rawWidth ||
    !rawHeight ||
    (String(rawWidth).includes('%') && String(rawHeight).includes('%'))
  if (!needMeasure) return
  const parent = sortEl.value?.parentElement
  if (!parent) return
  const rect = parent.getBoundingClientRect()
  measured.value = {
    width: (rect.width * parseFloat(String(rawWidth || '100'))) / 100,
    height: (rect.height * parseFloat(String(rawHeight || '100'))) / 100,
  }
}

function observeSortParent() {
  resizeObserver?.disconnect()
  resizeObserver = null
  if (!sortType.value) return
  measureParent()
  const parent = sortEl.value?.parentElement
  if (parent && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => measureParent())
    resizeObserver.observe(parent)
  }
}
onMounted(observeSortParent)
watch(sortType, () => observeSortParent())
onBeforeUnmount(() => resizeObserver?.disconnect())

/* ---------- displayMode: full 轮播（Amis：拖动 / 触摸滑动 50px 阈值，循环） ---------- */
const currentIndex = ref(0)
const slideDirection = ref<'left' | 'right'>('left')
function goFrame(direction: 'left' | 'right') {
  const total = allList.value.length
  if (!total) return
  slideDirection.value = direction
  currentIndex.value =
    direction === 'left'
      ? (currentIndex.value + 1) % total
      : (currentIndex.value - 1 + total) % total
}
let swipeStartX = 0
let swiping = false
function handleSwipe(deltaX: number) {
  if (Math.abs(deltaX) > 50) goFrame(deltaX > 0 ? 'right' : 'left')
}
function onMouseDown(event: MouseEvent) {
  if (displayMode.value !== 'full') return
  event.preventDefault()
  swiping = true
  swipeStartX = event.clientX
  document.addEventListener('mouseup', onMouseUp)
}
function onMouseUp(event: MouseEvent) {
  if (!swiping) return
  handleSwipe(event.clientX - swipeStartX)
  swiping = false
  document.removeEventListener('mouseup', onMouseUp)
}
function onTouchStart(event: TouchEvent) {
  if (displayMode.value !== 'full') return
  swiping = true
  swipeStartX = event.touches[0].clientX
}
function onTouchEnd(event: TouchEvent) {
  if (!swiping) return
  handleSwipe(event.changedTouches[0].clientX - swipeStartX)
  swiping = false
}
watch(list, () => {
  if (currentIndex.value >= list.value.length) currentIndex.value = 0
})
const fullSrc = (item: unknown) => {
  const src = imagesItemSrc(props.schema, item)
  return src || (item == null ? '' : String(item))
}
const fullTitle = (item: unknown) => {
  const rec = item && typeof item === 'object' && !Array.isArray(item) ? (item as Record<string, unknown>) : {}
  const title = rec.enlargeTitle ?? rec.title
  return title == null || title === false ? '' : filterTpl(String(title), itemData(item))
}
</script>

<template>
  <div
    v-if="sortType"
    ref="sortEl"
    class="vamis-images-field vamis-images__sort"
    :class="sortType"
    :style="{ width: `${layoutWidth}px`, height: `${layoutHeight}px` }"
  >
    <Image
      v-for="({ item, style }, i) in sortItems"
      :key="i"
      :schema="itemSchema(item, itemSizeFromStyle(style))"
      :data="itemData(item)"
      :item-style="style"
      item-class="vamis-images__item"
    />
  </div>
  <div
    v-else
    class="vamis-images-field"
    :class="{ 'is-full': displayMode === 'full' }"
    @mousedown="onMouseDown"
    @touchstart.passive="onTouchStart"
    @touchend="onTouchEnd"
  >
    <div
      v-if="list.length"
      class="vamis-images"
      :class="[listClass, { 'is-full': displayMode === 'full' }]"
    >
      <template v-if="displayMode === 'full'">
        <div class="vamis-images__full-container">
          <Transition :name="`vamis-images-slide-${slideDirection}`">
            <div
              :key="currentIndex"
              class="vamis-images__item vamis-images__full-item"
            >
              <div class="vamis-images__full-inner">
                <img
                  class="vamis-images__full-image"
                  :class="fullThumbMode === 'contain' ? 'is-contain' : 'is-cover'"
                  :src="fullSrc(allList[currentIndex])"
                  :alt="fullTitle(allList[currentIndex])"
                  draggable="false"
                />
                <div class="vamis-images__full-index">
                  {{ currentIndex + 1 }}/{{ allList.length }}
                </div>
              </div>
            </div>
          </Transition>
        </div>
      </template>
      <template v-else>
        <div v-for="(item, i) in list" :key="i" class="vamis-images__item">
          <Image
            :schema="itemSchema(item)"
            :data="itemData(item)"
            :gallery-items="galleryItems"
            :gallery-index="i"
          />
        </div>
      </template>
    </div>
    <div v-else-if="schema.defaultImage" class="vamis-images">
      <Image
        class="vamis-images__item"
        :schema="itemSchema(schema.defaultImage)"
        :data="{}"
      />
    </div>
    <p v-else class="vamis-images__empty">{{ placeholder }}</p>
  </div>
</template>
