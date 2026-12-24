<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useEnv, type ImageCropOptions } from '@maxid-open/vamis-core'
import { VamisIcon } from '@maxid-open/vamis-ui'

type CropperInstance = {
  rotate(deg: number): void
  getCroppedCanvas(): HTMLCanvasElement | null
  destroy(): void
}

type CropperCtor = new (el: HTMLImageElement, opts?: Record<string, unknown>) => CropperInstance

const props = defineProps<{
  src: string
  options: ImageCropOptions
  format?: string
  quality?: number
  fileName?: string
}>()

const emit = defineEmits<{
  confirm: [file: File]
  cancel: []
}>()

const env = useEnv()
const imgEl = ref<HTMLImageElement | null>(null)
const ready = ref(false)
let cropper: CropperInstance | null = null
let loadSeq = 0
let cropperLoading: Promise<{ default: CropperCtor }> | null = null

function loadCropper() {
  if (!cropperLoading) {
    cropperLoading = Promise.all([
      import('cropperjs'),
      import('cropperjs/dist/cropper.css'),
    ]).then(([mod]) => {
      const m = mod as unknown as { default?: CropperCtor } & CropperCtor
      return { default: (typeof m.default === 'function' ? m.default : m) as CropperCtor }
    })
  }
  return cropperLoading
}

async function initCropper() {
  const img = imgEl.value
  if (!img || !props.src) return
  const seq = ++loadSeq
  const mod = await loadCropper()
  if (seq !== loadSeq || imgEl.value !== img) return
  cropper?.destroy()
  ready.value = false
  cropper = new mod.default(img, props.options)
  ready.value = true
}

function onImgLoad() {
  void initCropper()
}

watch(
  () => props.src,
  async () => {
    await nextTick()
    if (imgEl.value?.complete) void initCropper()
  },
)

onMounted(() => {
  if (imgEl.value?.complete) void initCropper()
})

onBeforeUnmount(() => {
  loadSeq += 1
  cropper?.destroy()
  cropper = null
})

function rotate() {
  if (props.options.rotatable === false) return
  cropper?.rotate(45)
}

function confirm() {
  const canvas = cropper?.getCroppedCanvas()
  if (!canvas || typeof canvas.toBlob !== 'function') return
  const type = props.format || 'image/png'
  const quality = props.quality == null ? 1 : Number(props.quality)
  canvas.toBlob(
    (blob) => {
      if (!blob) {
        emit('cancel')
        return
      }
      emit('confirm', new File([blob], props.fileName || 'cropped.png', { type: blob.type || type }))
    },
    type,
    Number.isFinite(quality) ? quality : 1,
  )
}

defineExpose({ confirm, rotate })
</script>

<template>
  <div class="vamis-image-control__cropper" :class="{ 'is-ready': ready }">
    <img ref="imgEl" :src="src" alt="" @load="onImgLoad">
    <div class="vamis-image-control__crop-toolbar">
      <a
        v-if="options.rotatable !== false"
        href="#"
        class="vamis-image-control__crop-tool"
        data-position="left"
        :data-tooltip="env.translate('rotate')"
        @click.prevent="rotate"
      >
        <VamisIcon name="retry" />
      </a>
      <a
        href="#"
        class="vamis-image-control__crop-tool"
        data-position="left"
        :data-tooltip="env.translate('cancel')"
        @click.prevent="emit('cancel')"
      >
        <VamisIcon name="close" />
      </a>
      <a
        href="#"
        class="vamis-image-control__crop-tool vamis-image-control__crop-confirm"
        data-position="left"
        :data-tooltip="env.translate('confirm')"
        @click.prevent="confirm"
      >
        <VamisIcon name="check" />
      </a>
    </div>
  </div>
</template>
