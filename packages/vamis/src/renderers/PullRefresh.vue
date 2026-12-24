<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  PULL_REFRESH_PULL_DISTANCE,
  pullRefreshDisplayText,
  pullRefreshEase,
  pullRefreshStatus,
  pullRefreshTexts,
  pullRefreshTouchDirection,
  useEnv,
  type PullRefreshContentText,
  type PullRefreshStatus,
  type PullRefreshTouchDirection,
} from '@maxid-open/vamis-core'
import { VAMIS_ICONS, VamisIcon, type VamisIconName } from '@maxid-open/vamis-ui'

const props = withDefaults(
  defineProps<{
    disabled?: boolean
    completed?: boolean
    direction?: 'up' | 'down'
    showIcon?: boolean
    showText?: boolean
    iconType?: string
    color?: string
    contentText?: PullRefreshContentText
    normalText?: string
    pullingText?: string
    loosingText?: string
    loadingText?: string
    successText?: string
    completedText?: string
    loading?: boolean
    successDuration?: number
    loadingDuration?: number
  }>(),
  {
    disabled: false,
    completed: false,
    direction: 'down',
    showIcon: true,
    showText: true,
    iconType: 'loading-outline',
    successDuration: 0,
    loadingDuration: 0,
  },
)

const emit = defineEmits<{ refresh: [] }>()
defineOptions({ inheritAttrs: false })

const env = useEnv()
const rootEl = ref<HTMLElement | null>(null)
const status = ref<PullRefreshStatus>('normal')
const offsetY = ref(0)
const needRefresh = ref(false)

const touch = {
  startX: 0,
  startY: 0,
  deltaX: 0,
  deltaY: 0,
  offsetX: 0,
  offsetY: 0,
  direction: '' as PullRefreshTouchDirection,
}

let observer: IntersectionObserver | undefined
let successTimer: ReturnType<typeof setTimeout> | undefined

const refreshText = computed(() => pullRefreshTexts(props.contentText, env.translate))
const statusText = computed(() =>
  pullRefreshDisplayText({
    status: status.value,
    loading: props.loading,
    completed: props.completed,
    texts: refreshText.value,
  }),
)
const colorStyle = computed(() =>
  props.color ? { color: props.color, '--Spinner-color': props.color } : undefined,
)
const transformStyle = computed(() => ({
  transform: `translate3d(0, ${offsetY.value}px, 0)`,
  ...(props.direction === 'down' ? { touchAction: 'none' } : {}),
}))
const iconName = computed<VamisIconName | null>(() => {
  const raw = String(props.iconType || '')
  return raw && raw in VAMIS_ICONS ? (raw as VamisIconName) : null
})

function clearTouch() {
  touch.deltaX = 0
  touch.deltaY = 0
  touch.offsetX = 0
  touch.offsetY = 0
  touch.direction = ''
}

function isTouchable() {
  return (
    !props.completed &&
    needRefresh.value &&
    !props.disabled &&
    status.value !== 'loading' &&
    status.value !== 'success'
  )
}

function setStatus(distance: number, isLoading = false) {
  status.value = pullRefreshStatus(distance, isLoading)
  offsetY.value = distance
}

function clearSuccessTimer() {
  if (successTimer != null) {
    clearTimeout(successTimer)
    successTimer = undefined
  }
}

function loadSuccess() {
  if (!props.successDuration) {
    setStatus(0)
    return
  }
  status.value = 'success'
  clearSuccessTimer()
  successTimer = setTimeout(() => {
    successTimer = undefined
    setStatus(0)
  }, Number(props.successDuration) || 0)
}

function onTouchStart(event: TouchEvent) {
  event.stopPropagation()
  if (isTouchable() && offsetY.value === 0) {
    const point = event.touches?.[0]
    if (!point) return
    clearTouch()
    touch.startX = point.clientX
    touch.startY = point.clientY
  }
}

function onTouchMove(event: TouchEvent) {
  event.stopPropagation()
  if (!isTouchable()) return false
  const point = event.touches?.[0]
  if (!point) return false
  touch.deltaX = point.clientX < 0 ? 0 : point.clientX - touch.startX
  touch.deltaY = point.clientY - touch.startY
  touch.offsetX = Math.abs(touch.deltaX)
  touch.offsetY = Math.abs(touch.deltaY)
  if (!touch.direction) {
    touch.direction = pullRefreshTouchDirection(touch.offsetX, touch.offsetY)
  }
  if (touch.direction === 'vertical') {
    if (props.direction === 'down' && touch.deltaY > 0) {
      setStatus(pullRefreshEase(touch.deltaY))
    } else if (props.direction === 'up' && touch.deltaY < 0) {
      setStatus(-1 * pullRefreshEase(-1 * touch.deltaY))
    }
  }
  return false
}

function onTouchEnd(event: TouchEvent) {
  event.stopPropagation()
  if (isTouchable() && offsetY.value !== 0) {
    if (status.value === 'loosing') {
      if (props.loadingDuration) {
        setStatus(PULL_REFRESH_PULL_DISTANCE, true)
      } else {
        setStatus(0)
      }
      emit('refresh')
    } else {
      setStatus(0)
    }
  }
}

watch(
  () => props.loading,
  (loading) => {
    if (loading === false) loadSuccess()
  },
)

onMounted(() => {
  if (props.loading === false) loadSuccess()
  if (typeof IntersectionObserver === 'undefined') {
    needRefresh.value = true
    return
  }
  // Amis useOnScreen 观察被 translateY(-100%) 移到视口外的 header；Page 在视口顶部时
  // 永远判为不可见，无法触发下拉。这里保留同样的可见性守卫，但观察 PullRefresh 根节点。
  const el = rootEl.value
  if (!el) {
    needRefresh.value = true
    return
  }
  observer = new IntersectionObserver(([entry]) => {
    needRefresh.value = !!entry?.isIntersecting
  })
  observer.observe(el)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = undefined
  clearSuccessTimer()
})
</script>

<template>
  <div
    ref="rootEl"
    class="vamis-pull-refresh"
    @touchstart="onTouchStart"
    @touchmove="onTouchMove"
    @touchend="onTouchEnd"
    @touchcancel="onTouchEnd"
  >
    <div class="vamis-pull-refresh__wrap" :style="transformStyle">
      <div
        v-if="direction === 'down'"
        class="vamis-pull-refresh__header"
        :style="colorStyle"
      >
        <div v-if="showIcon && loading" class="vamis-pull-refresh__spinner">
          <div class="vamis-pull-refresh__spinner-icon">
            <VamisIcon v-if="iconName" :name="iconName" />
            <i v-else-if="iconType" :class="iconType" aria-hidden="true" />
          </div>
        </div>
        <template v-if="showText">{{ statusText }}</template>
      </div>
      <slot />
      <div
        v-if="direction === 'up'"
        class="vamis-pull-refresh__footer"
        :style="colorStyle"
      >
        <div v-if="showIcon && loading" class="vamis-pull-refresh__spinner">
          <div class="vamis-pull-refresh__spinner-icon">
            <VamisIcon v-if="iconName" :name="iconName" />
            <i v-else-if="iconType" :class="iconType" aria-hidden="true" />
          </div>
        </div>
        <template v-if="showText">{{ statusText }}</template>
      </div>
    </div>
  </div>
</template>
