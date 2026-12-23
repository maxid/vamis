<script setup lang="ts">
import { computed } from 'vue'
import {
  imageEnlargeWithGallary,
  imagesGalleryItems,
  imagesItemOriginalSrc,
  imagesItemSrc,
  imagesList,
  resolveClassName,
  useData,
  type SchemaObject,
} from '@vamis/core'
import Image from './Image.vue'

const props = defineProps<{ schema: SchemaObject; data?: Record<string, any> }>()
const viewData = useData()
const data = computed(() => props.data || viewData.value || {})
const list = computed(() => imagesList(props.schema, data.value))
const galleryItems = computed(() => imagesGalleryItems(props.schema, list.value))
const listClass = computed(() => resolveClassName(props.schema.listClassName, data.value))
const placeholder = computed(() => {
  const raw = props.schema.placeholder
  return raw == null || raw === '' ? '暂无图片' : String(raw)
})

function itemSchema(item: unknown): SchemaObject {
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
  } as SchemaObject
}

function itemData(item: unknown): Record<string, unknown> {
  return item && typeof item === 'object' && !Array.isArray(item) ? (item as Record<string, unknown>) : {}
}
</script>

<template>
  <div class="vamis-images-field">
    <div v-if="list.length" class="vamis-images" :class="listClass">
      <div v-for="(item, i) in list" :key="i" class="vamis-images__item">
        <Image
          :schema="itemSchema(item)"
          :data="itemData(item)"
          :gallery-items="galleryItems"
          :gallery-index="i"
        />
      </div>
    </div>
    <p v-else class="vamis-images__empty">{{ placeholder }}</p>
  </div>
</template>
