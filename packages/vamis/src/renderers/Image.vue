<script setup lang="ts">
import { VamisIcon } from '@maxid-open/vamis-ui'
import { computed, inject, onBeforeUnmount, ref } from 'vue'
import {
  createVamisEvent,
  eventEvalData,
  filterTpl,
  imageAlt,
  imageBoxSize,
  imageCaption,
  imageDefaultSrc,
  imageEnlargeAble,
  imageEnlargeWithGallary,
  imageFillsParent,
  imageHref,
  imageMode,
  imageOriginalSrc,
  imagePlaceholderText,
  imageScaleNumber,
  imageShowToolbar,
  imageSrc,
  imageThumbMode,
  imageThumbRatio,
  imageTitle,
  imageToolbarActions,
  imageZoomNext,
  resolveClassName,
  runAction,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type ActionSchema,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import ImageGallery, { type ImageGalleryItem } from '../overlay/ImageGallery.vue'
import { ImageGalleryHostKey } from './imageGalleryContext'

const props = defineProps<{
  schema: SchemaObject
  data?: Record<string, any>
  /** SchemaRenderer 统一透传的禁用标记；声明为 prop 避免 fragment 根节点触发 fallthrough 警告（图片展示本身不据此改变行为）。 */
  disabled?: boolean
  galleryItems?: ImageGalleryItem[]
  galleryIndex?: number
  /** Images sortType：Amis 把 position/width/height/transform 直接写在 Image 根。 */
  itemStyle?: Record<string, string>
  itemClass?: string
}>()

const env = useEnv()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()
const viewData = useData()
const galleryHost = inject(ImageGalleryHostKey, null)
const data = computed(() => props.data || viewData.value || {})

const src = computed(() => imageSrc(props.schema, data.value))
const placeholder = computed(() => imagePlaceholderText(props.schema, data.value))
const showPlaceholder = computed(() => !src.value && !!placeholder.value)
const displaySrc = computed(() => src.value || imageDefaultSrc(props.schema, data.value))
const isPlaceholder = computed(() => !src.value)
const originalSrc = computed(() => imageOriginalSrc(props.schema, data.value, displaySrc.value))
const href = computed(() => imageHref(props.schema, data.value))
const title = computed(() => imageTitle(props.schema, data.value))
const caption = computed(() => imageCaption(props.schema, data.value))
const alt = computed(() => imageAlt(props.schema, data.value))
const width = computed(() => imageBoxSize(props.schema.width, data.value))
const height = computed(() => imageBoxSize(props.schema.height, data.value))
const thumbMode = computed(() => imageThumbMode(props.schema, data.value))
const thumbRatio = computed(() => imageThumbRatio(props.schema, data.value))
const mode = computed(() => imageMode(props.schema))
const fillParent = computed(() => imageFillsParent(thumbMode.value) || mode.value === 'original')
const enlargeAble = computed(() => imageEnlargeAble(props.schema) && !isPlaceholder.value && !href.value)
const showToolbar = computed(() => imageShowToolbar(props.schema))
const toolbarActions = computed(() => imageToolbarActions(props.schema, env.translate))
const enlargeTitle = computed(() => {
  const raw = props.schema.enlargeTitle
  return raw != null && raw !== '' ? filterTpl(String(raw), data.value) : title.value
})
const enlargeCaption = computed(() => {
  const raw = props.schema.enlargeCaption
  return raw != null && raw !== '' ? filterTpl(String(raw), data.value) : caption.value
})
const innerClass = computed(() => resolveClassName(props.schema.innerClassName, data.value))
const imageClass = computed(() => resolveClassName(props.schema.imageClassName, data.value))
const thumbClass = computed(() => resolveClassName(props.schema.thumbClassName, data.value))
const imageControlClass = computed(() => resolveClassName(props.schema.imageControlClassName, data.value))
const imageContentClass = computed(() => resolveClassName(props.schema.imageContentClassName, data.value))
const titleControlClass = computed(() => resolveClassName(props.schema.titleControlClassName, data.value))
const desControlClass = computed(() => resolveClassName(props.schema.desControlClassName, data.value))
const iconControlClass = computed(() => resolveClassName(props.schema.iconControlClassName, data.value))
const galleryClass = computed(() => resolveClassName(props.schema.imageGallaryClassName, data.value))
const htmlTarget = computed(() => {
  if (typeof props.schema.htmlTarget === 'string' && props.schema.htmlTarget) return props.schema.htmlTarget
  return props.schema.blank === false ? '_self' : '_blank'
})
const boxStyle = computed(() => {
  const style: Record<string, string> = {}
  if (width.value) style.width = width.value
  else if (fillParent.value) style.width = '100%'
  if (height.value) style.height = height.value
  return Object.keys(style).length ? style : undefined
})
const ratioClass = computed(() => `is-ratio-${thumbRatio.value.replace(':', '-')}`)
const scale = ref(1)
const galleryOpen = ref(false)
const zoomStyle = computed(() => (scale.value !== 1 ? { transform: `scale(${scale.value})` } : undefined))
const enlargeWithGallary = computed(() => imageEnlargeWithGallary(props.schema))
/** Amis Image：hoverMode 既是 CSS 文字效果类也给 `.Img-container`；有值时标题/说明改由蒙层展示。 */
const hoverMode = computed(() => (typeof props.schema.hoverMode === 'string' ? props.schema.hoverMode : ''))
const sortType = computed(() => (typeof props.schema.sortType === 'string' ? props.schema.sortType : ''))
const maskColor = computed(() => (typeof props.schema.maskColor === 'string' ? props.schema.maskColor : ''))
const fontStyle = computed(() =>
  props.schema.fontStyle && typeof props.schema.fontStyle === 'object' && !Array.isArray(props.schema.fontStyle)
    ? (props.schema.fontStyle as Record<string, string>)
    : undefined,
)
const galleryItems = computed<ImageGalleryItem[]>(() => {
  if (props.galleryItems?.length) return props.galleryItems
  return [
    {
      src: displaySrc.value,
      originalSrc: originalSrc.value || displaySrc.value,
      title: enlargeTitle.value,
      caption: enlargeCaption.value,
    },
  ]
})
const galleryIndex = computed(() => (props.galleryItems?.length ? props.galleryIndex ?? 0 : 0))

function openGallery() {
  if (!displaySrc.value || isPlaceholder.value) return
  if (!props.galleryItems?.length && galleryHost) {
    const info: ImageGalleryItem = {
      src: displaySrc.value,
      originalSrc: originalSrc.value || displaySrc.value,
      title: enlargeTitle.value,
      caption: enlargeCaption.value,
    }
    if (
      galleryHost.enlarge(
        {
          ...info,
          showToolbar: showToolbar.value,
          toolbarActions: toolbarActions.value,
          enlargeWithGallary: enlargeWithGallary.value,
          imageGallaryClassName: galleryClass.value,
          thumbMode: thumbMode.value,
          thumbRatio: thumbRatio.value,
        },
        props.schema,
        data.value,
      )
    ) {
      return
    }
  }
  galleryOpen.value = true
}

async function onClick(event: MouseEvent) {
  const vamiss = createVamisEvent('click', data.value, event)
  await runOnEvent(props.schema, 'click', {
    env,
    data: eventEvalData(data.value, vamiss),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event: vamiss,
  })
  if (vamiss.prevented) {
    event.preventDefault()
    return
  }
  const action = props.schema.clickAction
  if (action && typeof action === 'object') {
    await runAction(action as ActionSchema, {
      env,
      data: data.value,
      scoped,
      overlay,
      form: formApi,
      scope: scope.value,
      event: vamiss,
    })
  }
}

async function doAction(action: { actionType?: string; args?: { scale?: unknown } }) {
  if (action?.actionType === 'preview') {
    openGallery()
    return
  }
  if (action?.actionType === 'zoom') {
    const min = imageScaleNumber(props.schema.minScale, data.value, 50)
    const max = imageScaleNumber(props.schema.maxScale, data.value, 200)
    const delta = imageScaleNumber(action.args?.scale, data.value, 50)
    scale.value = imageZoomNext(scale.value, delta, min, max)
  }
}

const api = props.schema.id ? { name: String(props.schema.id), doAction } : null
if (api) scoped?.register(api)
onBeforeUnmount(() => {
  if (api) scoped?.unregister(api)
})
</script>

<template>
  <div
    v-if="showPlaceholder"
    class="vamis-image-field"
    :class="itemClass"
    :style="[zoomStyle, itemStyle]"
    @click="onClick"
  >
    <span class="vamis-image-empty">{{ placeholder }}</span>
  </div>
  <div
    v-else
    class="vamis-image-field"
    :class="[{ 'is-original': mode === 'original', 'is-fill': fillParent }, itemClass]"
    :style="[zoomStyle, itemStyle]"
    @click="onClick"
  >
    <component
      :is="href ? 'a' : 'div'"
      :href="href || undefined"
      :target="href ? htmlTarget : undefined"
      :class="href ? 'vamis-image-link' : undefined"
    >
      <span
        class="vamis-image"
        :class="[innerClass, imageControlClass, mode === 'original' ? 'is-original' : 'is-thumb', { 'is-fill': fillParent }]"
      >
        <span class="vamis-image-thumbWrap">
          <span
            class="vamis-image-thumb"
            :class="['is-' + thumbMode, ratioClass, thumbClass, imageContentClass, hoverMode]"
            :style="boxStyle"
          >
            <div class="mask" :style="maskColor ? { background: maskColor } : undefined">
              <span :style="fontStyle">{{ title }}</span>
            </div>
            <img :src="displaySrc" :alt="alt" :class="imageClass" />
          </span>
          <span v-if="enlargeAble" class="vamis-image-overlay">
            <a
              class="vamis-image-overlay__view"
              :class="iconControlClass"
              :data-tooltip="env.translate('Image.zoomIn')"
              data-position="bottom"
              :aria-label="env.translate('Image.zoomIn')"
              @click.stop.prevent="openGallery"
            >
              <VamisIcon name="view" class="vamis-image-view" />
            </a>
          </span>
        </span>
        <span v-if="(title || caption) && !hoverMode && !sortType" class="vamis-image-info">
          <span v-if="title" class="vamis-image-title" :class="titleControlClass">{{ title }}</span>
          <span v-if="caption" class="vamis-image-caption" :class="desControlClass">{{ caption }}</span>
        </span>
      </span>
    </component>
  </div>
  <ImageGallery
    v-if="galleryOpen"
    :items="galleryItems"
    :index="galleryIndex"
    :show-toolbar="showToolbar"
    :enlarge-with-gallary="enlargeWithGallary"
    :toolbar-actions="toolbarActions"
    :gallery-class="galleryClass"
    @close="galleryOpen = false"
  />
</template>
