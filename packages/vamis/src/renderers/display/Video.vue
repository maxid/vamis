<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  createVamisEvent,
  eventEvalData,
  filterTpl,
  resolveClassName,
  resolveInlineStyle,
  resolveValue,
  runOnEvent,
  useEnv,
  useOverlay,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisIcon } from '@maxid-open/vamis-ui'
import { readRaw } from './prop'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { VIDEO_RUNTIME_LOCALES } from './Video.locale'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
registerComponentRuntimeLocales(VIDEO_RUNTIME_LOCALES)
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()
const videoRef = ref<HTMLVideoElement | null>(null)
const frameRef = ref<HTMLElement | null>(null)
const cursorRef = ref<HTMLElement | null>(null)

const playing = ref(false)
const started = ref(false)
const currentTime = ref(0)
const duration = ref(0)
const rate = ref(1)
const mutedLocal = ref(props.schema.muted === true)
const volume = ref(1)
const error = ref('')
const posterInfo = ref<{ width: number; height: number } | null>(null)
const currentFrameIndex = ref(-1)
const manualJump = ref(false)
let hlsInstance: any = null
let mpegtsInstance: any = null
let frameObserver: ResizeObserver | null = null

function str2seconds(str: string): number {
  if (str.indexOf(':')) {
    return str
      .split(':')
      .reverse()
      .reduce((seconds, value, index) => seconds + (parseInt(value, 10) || 0) * Math.pow(60, index), 0)
  }
  return parseInt(str, 10)
}

function cleanTpl(raw: unknown): string {
  let text = raw == null ? '' : String(raw)
  if (text.startsWith('raw:')) text = text.slice(4)
  return filterTpl(text, props.data)
}
const src = computed(() => {
  const raw = cleanTpl(props.schema.src)
  if (raw) return raw
  const fallback = readRaw(props.schema, props.data, ['value'])
  return fallback == null ? '' : String(fallback)
})
const poster = computed(() => cleanTpl(props.schema.poster))
const aspectRatio = computed(() => {
  const raw = String(props.schema.aspectRatio || 'auto')
  if (raw === '4:3') return '75%'
  return '56.25%'
})
const playerStyle = computed(() => ({ paddingTop: aspectRatio.value }))
const isFlv = computed(
  () => props.schema.videoType === 'video/x-flv' || (!!src.value && /\.flv(?:$|\?)/.test(src.value) && props.schema.isLive === true),
)
const isHls = computed(() => props.schema.videoType === 'application/x-mpegURL' || /\.m3u8(?:$|\?)/.test(src.value))
const minVideoDuration = computed(() => Number(props.schema.minVideoDuration) || 0)
const durationTooShort = computed(() => !!(duration.value && minVideoDuration.value && duration.value < minVideoDuration.value))
const jumpFrame = computed(() => props.schema.jumpFrame !== false)
const frames = computed<Record<string, string> | null>(() => {
  let raw: unknown = props.schema.frames
  if (typeof raw === 'string' && raw.startsWith('$')) raw = resolveValue(raw, props.data)
  else if (typeof raw === 'string' && raw.includes('${')) raw = resolveValue(raw, props.data)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  // 编辑器会给普通对象写入 $$id 等内部元数据，帧表只接受真实时间键。
  const entries = Object.entries(raw as Record<string, unknown>).filter(([key]) => !key.startsWith('$$'))
  if (!entries.length) return null
  return Object.fromEntries(entries.map(([key, value]) => [key, value == null ? '' : String(value)]))
})
const frameItems = computed(() => {
  const source = frames.value
  if (!source) return []
  return Object.keys(source).map((time) => ({ time, src: source[time] }))
})
const frameTimes = computed(() => frameItems.value.map((item) => str2seconds(item.time)))
const columnsCount = computed(() => {
  const n = Number(props.schema.columnsCount)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 8
})
const frameRows = computed(() => {
  const list = frameItems.value.map((item, index) => ({ ...item, index }))
  const rows: Array<{ items: typeof list; blanks: number[] }> = []
  for (let i = 0; i < list.length; i += columnsCount.value) {
    const chunk = list.slice(i, i + columnsCount.value)
    rows.push({ items: chunk, blanks: Array.from({ length: columnsCount.value - chunk.length }, (_, k) => k) })
  }
  return rows
})

const rootClass = computed(() => ['vamis-video', resolveClassName(props.schema.className, props.data)])
const rootStyle = computed(() => resolveInlineStyle(props.schema.style, props.data))

function emit(name: string, fields: Record<string, unknown>) {
  const payload = { ...props.data, ...fields }
  const event = createVamisEvent(name, payload)
  return runOnEvent(props.schema, name, {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    event,
  })
}

function onNativePlay() {
  playing.value = true
  started.value = true
  const v = videoRef.value
  void emit('play', { currentTime: v?.currentTime || currentTime.value, duration: v?.duration || duration.value, src: src.value })
}
function onNativePause() {
  playing.value = false
  if (videoRef.value && videoRef.value.ended) return
  const v = videoRef.value
  void emit('pause', { currentTime: v?.currentTime || currentTime.value, duration: v?.duration || duration.value, src: src.value })
}
function onNativeEnded() {
  playing.value = false
  void emit('ended', { duration: videoRef.value?.duration || duration.value })
}
function onLoadedMetadata() {
  const v = videoRef.value
  if (!v) return
  duration.value = Number.isFinite(v.duration) ? v.duration : 0
  currentTime.value = v.currentTime || 0
  v.playbackRate = rate.value
  v.muted = mutedLocal.value
}
function onTimeUpdate() {
  const v = videoRef.value
  if (!v) return
  currentTime.value = v.currentTime || 0
  updateFrameHighlight()
}
function togglePlay() {
  const v = videoRef.value
  if (!v) return
  started.value = true
  if (v.paused) {
    const p = v.play()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } else {
    v.pause()
  }
}
function onBigPlay(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  const v = videoRef.value
  if (!v) return
  started.value = true
  if (!v.paused) {
    v.pause()
    return
  }
  const p = v.play()
  if (p && typeof p.catch === 'function') p.catch(() => {})
}
function onSeek(event: Event) {
  const v = videoRef.value
  if (!v) return
  const target = Number((event.target as HTMLInputElement).value)
  if (Number.isFinite(target)) {
    v.currentTime = target
    currentTime.value = target
    if (duration.value && jumpFrame.value) manualJump.value = true
  }
}
function toggleMute() {
  mutedLocal.value = !mutedLocal.value
}
function onVolume(event: Event) {
  volume.value = Number((event.target as HTMLInputElement).value)
}
function onRateChange() {
  rate.value = Number(rate.value)
}
function requestFullscreen() {
  const el = videoRef.value
  const root = el?.parentElement
  if (!root) return
  try {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void root.requestFullscreen?.()
  } catch {
    /* ignore */
  }
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`
}
const progressPercent = computed(() => {
  if (!duration.value) return 0
  return Math.max(0, Math.min(100, (currentTime.value / duration.value) * 100))
})

function updateFrameHighlight() {
  const times = frameTimes.value
  if (!frameRef.value || !times.length) return
  const t = currentTime.value
  const buffer = Number(props.schema.jumpBufferDuration) || 0
  let index = 0
  for (let i = 0; i < times.length - 1; i++) {
    if (times[i + 1] && t < times[i + 1] - buffer) break
    index = i + 1
  }
  if (index !== currentFrameIndex.value) {
    currentFrameIndex.value = index
    moveCursorToIndex(index)
    if (props.schema.stopOnNextFrame && videoRef.value && !manualJump.value) {
      videoRef.value.pause()
    }
    if (manualJump.value) manualJump.value = false
  }
}
function moveCursorToIndex(index: number) {
  const frameDom = frameRef.value
  const cursor = cursorRef.value
  if (!frameDom || !cursor) return
  const items = frameDom.querySelectorAll('.vamis-video__frame')
  const item = items[index] as HTMLElement | undefined
  if (!item) return
  const frameRect = frameDom.getBoundingClientRect()
  const rect = item.getBoundingClientRect()
  cursor.style.width = `${rect.width - 4}px`
  cursor.style.height = `${rect.height - 4}px`
  cursor.style.left = `${rect.left + 2 - frameRect.left}px`
  cursor.style.top = `${rect.top + 2 - frameRect.top}px`
}
function jumpToIndex(index: number) {
  const times = frameTimes.value
  const v = videoRef.value
  if (!times.length || !jumpFrame.value || !v) return
  const buffer = Number(props.schema.jumpBufferDuration) || 0
  manualJump.value = true
  v.currentTime = Math.max(0, times[index] - buffer)
  const p = v.play()
  if (p && typeof p.catch === 'function') p.catch(() => {})
}

function onPosterLoad(event: Event) {
  const img = event.target as HTMLImageElement
  posterInfo.value = { width: img.naturalWidth || img.width, height: img.naturalHeight || img.height }
}
const posterTooSmall = computed(() => {
  const min = props.schema.minPosterDimension as { width?: number; height?: number } | undefined
  const info = posterInfo.value
  if (!min || !info) return false
  return (!!min.width && min.width > info.width) || (!!min.height && min.height > info.height)
})

function setError(message: string) {
  error.value = message
  videoRef.value?.pause()
}

async function initLiveSource() {
  const v = videoRef.value
  if (!v || !src.value) return
  if (isFlv.value) {
    try {
      const moduleName = 'mpegts.js'
      const mod = await import(/* @vite-ignore */ moduleName)
      const mpegts = (mod as any).default || mod
      if (typeof mpegts?.createPlayer === 'function') {
        mpegtsInstance = mpegts.createPlayer({ type: 'flv', url: src.value, isLive: props.schema.isLive === true }, {})
        mpegtsInstance.attachMediaElement(v)
        mpegtsInstance.load()
        if (props.schema.autoPlay) mpegtsInstance.play()
        else return
      }
    } catch {
      setError('Video.runtime.loadFailed')
    }
  } else if (isHls.value && !v.canPlayType('application/vnd.apple.mpegurl')) {
    try {
      const moduleName = 'hls.js'
      const mod = await import(/* @vite-ignore */ moduleName)
      const Hls = (mod as any).default || mod
      if (Hls?.isSupported?.()) {
        hlsInstance = new Hls({ autoStartLoad: false })
        hlsInstance.attachMedia(v)
        hlsInstance.loadSource(src.value)
        if (props.schema.autoPlay) {
          hlsInstance.startLoad()
          void v.play().catch(() => {})
        }
      }
    } catch {
      setError('Video.runtime.loadFailed')
    }
  }
}

onMounted(() => {
  mutedLocal.value = props.schema.muted === true
  rate.value = 1
  void nextTick(() => {
    if (frameItems.value.length && jumpFrame.value) moveCursorToIndex(0)
    if (frameRef.value && typeof ResizeObserver !== 'undefined') {
      frameObserver = new ResizeObserver(() => {
        if (frameItems.value.length && jumpFrame.value) moveCursorToIndex(Math.max(0, currentFrameIndex.value))
      })
      frameObserver.observe(frameRef.value)
    }
  })
  if (isFlv.value || isHls.value) void initLiveSource()
  if (props.schema.autoPlay === true && videoRef.value && !isFlv.value) {
    const p = videoRef.value.play()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  }
})
watch(
  () => [src.value, props.schema.muted] as const,
  () => {
    if (videoRef.value) videoRef.value.muted = mutedLocal.value
  },
)
watch(
  () => props.schema.poster,
  () => {
    posterInfo.value = null
  },
)
onBeforeUnmount(() => {
  frameObserver?.disconnect()
  frameObserver = null
  try {
    hlsInstance?.destroy?.()
    mpegtsInstance?.destroy?.()
  } catch {
    /* ignore */
  }
  hlsInstance = null
  mpegtsInstance = null
})
</script>

<template>
  <div :class="rootClass" :style="rootStyle" @click="(e) => e.preventDefault()">
    <div v-if="frameItems.length" ref="frameRef" class="vamis-video__frame-list" :class="resolveClassName(schema.framesClassName, data)">
      <div v-for="(row, ri) in frameRows" :key="ri" class="pull-in-xs">
        <div class="vamis-hbox vamis-video__frame-item">
          <div
            v-for="item in row.items"
            :key="item.index"
            class="vamis-hbox__col vamis-wrapper-xs vamis-video__frame"
            @click="jumpToIndex(item.index)"
          >
            <img v-if="item.src" class="w-full" alt="poster" :src="item.src" />
            <div class="vamis-video__frame-label">{{ item.time }}</div>
          </div>
          <div v-for="blank in row.blanks" :key="`blank-${blank}`" class="vamis-hbox__col vamis-wrapper-xs" />
        </div>
      </div>
      <span v-if="jumpFrame" ref="cursorRef" class="vamis-video__cursor" />
    </div>

    <template v-if="schema.splitPoster">
      <div class="pull-in-xs">
        <div class="vamis-hbox">
          <div class="vamis-hbox__col">
            <div class="vamis-wrapper vamis-wrapper-xs">
              <img class="w-full" alt="poster" :src="poster" @load="onPosterLoad" />
              <p class="m-t-xs">
                {{ translateComponentRuntime(env, 'Video.runtime.poster') }}
                <span :class="posterTooSmall ? 'text-danger' : ''">
                  {{ posterInfo ? posterInfo.width : '-' }} x {{ posterInfo ? posterInfo.height : '-' }}
                </span>
                <span v-if="posterTooSmall">
                  {{ translateComponentRuntime(env, 'Video.runtime.posterTooSmall') }}
                  <span class="text-danger">
                    {{ (schema.minPosterDimension as any).width || '-' }} x {{ (schema.minPosterDimension as any).height || '-' }}
                  </span>
                </span>
              </p>
            </div>
          </div>
          <div class="vamis-hbox__col">
            <div class="vamis-wrapper vamis-wrapper-xs">
              <div class="vamis-video__player" :class="[resolveClassName(schema.playerClassName, data), { 'is-started': started }]" :style="playerStyle">
                <video
                  ref="videoRef"
                  class="vamis-video__video"
                  :src="isFlv || isHls ? undefined : src || undefined"
                  :autoplay="schema.autoPlay === true"
                  :muted="mutedLocal"
                  :loop="schema.loop === true"
                  playsinline
                  @click="togglePlay"
                  @play="onNativePlay"
                  @pause="onNativePause"
                  @ended="onNativeEnded"
                  @loadedmetadata="onLoadedMetadata"
                  @timeupdate="onTimeUpdate"
                ></video>
                <div v-if="poster && !started" class="vamis-video__poster" :style="{ backgroundImage: `url(&quot;${poster}&quot;)` }" @click="togglePlay"></div>
                <button v-if="!started" type="button" class="vamis-video__big-play" @click="onBigPlay">
                  <VamisIcon name="play" class="vamis-video__big-play-icon" />
                </button>
                <div class="vamis-video__control-bar">
                  <button type="button" class="vamis-video__control-btn" @click.stop="togglePlay">
                    <VamisIcon :name="playing ? 'pause' : 'play'" />
                  </button>
                  <div class="vamis-video__progress">
                    <input
                      type="range"
                      class="vamis-video__seek"
                      min="0"
                      :max="duration || 0"
                      step="0.1"
                      :value="currentTime"
                      :style="{ '--video-progress': `${progressPercent}%` }"
                      @input="onSeek"
                      @click.stop
                    />
                  </div>
                  <span class="vamis-video__time">{{ formatTime(currentTime) }} / {{ formatTime(duration) }}</span>
                  <select
                    v-if="Array.isArray(schema.rates) && schema.rates.length"
                    v-model.number="rate"
                    class="vamis-video__rate"
                    @change="onRateChange"
                    @click.stop
                  >
                    <option v-for="r in schema.rates" :key="String(r)" :value="Number(r)">{{ r }}x</option>
                  </select>
                  <button type="button" class="vamis-video__control-btn" @click.stop="toggleMute">
                    <VamisIcon :name="mutedLocal || volume === 0 ? 'mute' : 'volume'" />
                  </button>
                  <input
                    type="range"
                    class="vamis-video__volume"
                    min="0"
                    max="1"
                    step="0.05"
                    :value="volume"
                    :style="{ '--video-volume': `${(mutedLocal ? 0 : volume) * 100}%` }"
                    @input="onVolume"
                    @click.stop
                  />
                  <button type="button" class="vamis-video__control-btn" @click.stop="requestFullscreen">
                    <VamisIcon name="fullscreen" />
                  </button>
                </div>
                <div v-if="error" class="vamis-video__error">{{ translateComponentRuntime(env, error) }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
    <template v-else>
      <div class="vamis-video__player" :class="[resolveClassName(schema.playerClassName, data), { 'is-started': started }]" :style="playerStyle">
        <video
          ref="videoRef"
          class="vamis-video__video"
          :src="isFlv || isHls ? undefined : src || undefined"
          :autoplay="schema.autoPlay === true"
          :muted="mutedLocal"
          :loop="schema.loop === true"
          playsinline
          @click="togglePlay"
          @play="onNativePlay"
          @pause="onNativePause"
          @ended="onNativeEnded"
          @loadedmetadata="onLoadedMetadata"
          @timeupdate="onTimeUpdate"
        ></video>
        <div v-if="poster && !started" class="vamis-video__poster" :style="{ backgroundImage: `url(&quot;${poster}&quot;)` }" @click="togglePlay"></div>
        <button v-if="!started" type="button" class="vamis-video__big-play" @click="onBigPlay">
          <VamisIcon name="play" class="vamis-video__big-play-icon" />
        </button>
        <div class="vamis-video__control-bar">
          <button type="button" class="vamis-video__control-btn" @click.stop="togglePlay">
            <VamisIcon :name="playing ? 'pause' : 'play'" />
          </button>
          <div class="vamis-video__progress">
            <input
              type="range"
              class="vamis-video__seek"
              min="0"
              :max="duration || 0"
              step="0.1"
              :value="currentTime"
              :style="{ '--video-progress': `${progressPercent}%` }"
              @input="onSeek"
              @click.stop
            />
          </div>
          <span class="vamis-video__time">{{ formatTime(currentTime) }} / {{ formatTime(duration) }}</span>
          <select
            v-if="Array.isArray(schema.rates) && schema.rates.length"
            v-model.number="rate"
            class="vamis-video__rate"
            @change="onRateChange"
            @click.stop
          >
            <option v-for="r in schema.rates" :key="String(r)" :value="Number(r)">{{ r }}x</option>
          </select>
          <button type="button" class="vamis-video__control-btn" @click.stop="toggleMute">
            <VamisIcon :name="mutedLocal || volume === 0 ? 'mute' : 'volume'" />
          </button>
          <input
            type="range"
            class="vamis-video__volume"
            min="0"
            max="1"
            step="0.05"
            :value="volume"
            :style="{ '--video-volume': `${(mutedLocal ? 0 : volume) * 100}%` }"
            @input="onVolume"
            @click.stop
          />
          <button type="button" class="vamis-video__control-btn" @click.stop="requestFullscreen">
            <VamisIcon name="fullscreen" />
          </button>
        </div>
        <div v-if="error" class="vamis-video__error">{{ translateComponentRuntime(env, error) }}</div>
      </div>
    </template>
    <p v-if="durationTooShort" class="m-t-xs text-danger">
      {{ translateComponentRuntime(env, 'Video.runtime.durationTooShort', { data: { seconds: minVideoDuration } }) }}
    </p>
  </div>
</template>
