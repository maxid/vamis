<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  audioAutoPlay,
  audioControls,
  audioDurationSeconds,
  audioFormatTime,
  audioInline,
  audioLoop,
  audioProgressInterval,
  audioRateLabel,
  audioRates,
  audioSrc,
  resolveClassName,
  useData,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisIcon } from '@maxid-open/vamis-ui'

const props = defineProps<{
  schema: SchemaObject
  data?: Record<string, unknown>
}>()
const parentData = useData()
const src = computed(() => audioSrc(props.schema, parentData.value))
const inline = computed(() => audioInline(props.schema))
const loop = computed(() => audioLoop(props.schema))
const autoPlay = computed(() => audioAutoPlay(props.schema))
const rates = computed(() => audioRates(props.schema))
const controls = computed(() => audioControls(props.schema))
const progressInterval = computed(() => audioProgressInterval(props.schema))
const rootClass = computed(() => resolveClassName(props.schema.className, parentData.value))

const el = ref<HTMLAudioElement | null>(null)
const playing = ref(false)
const muted = ref(false)
const isReady = ref(false)
const played = ref(0)
const durationSeconds = ref(0)
const volume = ref(0.8)
const prevVolume = ref(0.8)
const rate = ref(1)
const pickRate = ref(false)
const pickVolume = ref(false)
const seeking = ref(false)
let progressTimer: ReturnType<typeof setTimeout> | undefined

/** 对齐 Amis getDuration：iOS / 直播流 duration=Infinity 时取 seekable 末尾。 */
function seekableEnd(audio: HTMLAudioElement | null): number {
  if (!audio) return 0
  try {
    const ranges = audio.seekable
    if (ranges && ranges.length > 0) return ranges.end(ranges.length - 1)
  } catch {
    /* 无媒体环境 */
  }
  return 0
}

function syncDuration() {
  const audio = el.value
  if (!audio) return
  durationSeconds.value = audioDurationSeconds(audio.duration, seekableEnd(audio))
}

/** Amis Audio.progress：按 progressInterval / playbackRate 刷新 played 与 duration。 */
function tick() {
  clearTimeout(progressTimer)
  const audio = el.value
  if (audio && src.value) {
    const duration = audio.duration
    const current = audio.currentTime || 0
    const ratio = duration ? current / duration : 0
    played.value = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0
    if (isReady.value) syncDuration()
    if ((played.value >= 1 || audio.ended) && !loop.value) playing.value = false
    progressTimer = setTimeout(tick, progressInterval.value / rate.value)
  }
}

function onCanPlay() {
  isReady.value = true
  syncDuration()
}

function onEnded() {
  if (!loop.value) {
    playing.value = false
    played.value = 1
  }
}

onMounted(() => {
  if (autoPlay.value && src.value) {
    playing.value = true
    void el.value?.play?.().catch(() => {
      playing.value = false
    })
  }
  tick()
})

onBeforeUnmount(() => {
  clearTimeout(progressTimer)
  progressTimer = undefined
})

// Amis componentDidUpdate + detectPropValueChanged：src 变化时停播、load 并重开进度轮询。
watch(src, (next) => {
  playing.value = false
  played.value = 0
  durationSeconds.value = 0
  isReady.value = false
  pickRate.value = false
  const audio = el.value
  if (audio) {
    try {
      audio.load()
    } catch {
      /* 无媒体环境 */
    }
  }
  clearTimeout(progressTimer)
  if (next) tick()
})

const currentLabel = computed(() => {
  if (!src.value || !isReady.value) return '0:00'
  return audioFormatTime(durationSeconds.value * (played.value || 0))
})
const durationLabel = computed(() => {
  if (!src.value || !isReady.value) return '0:00'
  return audioFormatTime(durationSeconds.value)
})

function togglePlay() {
  const audio = el.value
  if (!audio || !src.value) return
  if (playing.value) audio.pause()
  else void audio.play()?.catch(() => {})
  playing.value = !playing.value
}

function toggleRates() {
  if (!src.value) return
  pickRate.value = !pickRate.value
}

function setRate(value: number) {
  rate.value = value
  if (el.value) el.value.playbackRate = value
  pickRate.value = false
}

function onSeekChange(event: Event) {
  if (!src.value) return
  const value = Number((event.target as HTMLInputElement).value)
  if (Number.isFinite(value)) played.value = value
}

function onSeekMouseUp(event: Event) {
  const audio = el.value
  if (!audio || !src.value) return
  const value = Number((event.target as HTMLInputElement).value)
  if (!Number.isFinite(value)) return
  played.value = value
  const duration = audio.duration
  // 直播流 duration = Infinity：用 seekable 末尾换算，避免写 NaN 抛错。
  const base = Number.isFinite(duration) ? duration : seekableEnd(audio)
  if (base > 0) {
    try {
      audio.currentTime = base * value
    } catch {
      /* 无媒体环境 */
    }
  }
  if (value >= 1 && !loop.value) playing.value = false
  seeking.value = false
}

function setVolume(event: Event) {
  if (!src.value) return
  const value = Number((event.target as HTMLInputElement).value)
  if (!Number.isFinite(value)) return
  const next = Math.min(1, Math.max(0, value))
  volume.value = next
  prevVolume.value = next
  if (el.value) el.value.volume = next
}

function openVolume() {
  if (!src.value) return
  pickVolume.value = true
}

function toggleMute() {
  const audio = el.value
  if (!audio || !src.value) return
  const nextMuted = !muted.value
  muted.value = nextMuted
  if (nextMuted) {
    prevVolume.value = volume.value || prevVolume.value
    volume.value = 0
  } else {
    volume.value = prevVolume.value
  }
  audio.muted = nextMuted
}
</script>

<template>
  <div
    data-vamis-audio
    class="vamis-audio"
    :class="[inline ? 'vamis-audio--inline' : '', rootClass]"
  >
    <audio
      ref="el"
      class="vamis-audio__original"
      :src="src || undefined"
      :loop="loop"
      :autoplay="autoPlay"
      :muted="muted"
      controls
      preload="metadata"
      @canplay="onCanPlay"
      @ended="onEnded"
    />
    <div class="vamis-audio__controls">
      <template v-for="control in controls" :key="control">
        <template v-if="control === 'rates'">
          <template v-if="rates.length">
            <div v-if="pickRate" class="vamis-audio__rate-control">
              <div
                v-for="item in rates"
                :key="item"
                class="vamis-audio__rate-item"
                @click.stop="setRate(item)"
              >{{ audioRateLabel(item) }}</div>
            </div>
            <div v-else class="vamis-audio__rates" @click="toggleRates">
              {{ audioRateLabel(rate) }}
            </div>
          </template>
        </template>
        <div v-else-if="control === 'play'" class="vamis-audio__play" @click="togglePlay">
          <VamisIcon :name="playing ? 'pause' : 'play'" class="vamis-audio__icon" />
        </div>
        <div v-else-if="control === 'time'" class="vamis-audio__times">
          {{ currentLabel }} / {{ durationLabel }}
        </div>
        <div v-else-if="control === 'process'" class="vamis-audio__process">
          <input
            type="range"
            min="0"
            max="1"
            step="any"
            :value="played || 0"
            @mousedown="seeking = true"
            @input="onSeekChange"
            @change="onSeekMouseUp"
          />
        </div>
        <template v-else-if="control === 'volume'">
          <div
            v-if="pickVolume"
            class="vamis-audio__volume-control"
            @mouseleave="pickVolume = false"
          >
            <div class="vamis-audio__volume-icon" @click="toggleMute">
              <VamisIcon :name="volume > 0 ? 'volume' : 'mute'" class="vamis-audio__icon" />
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="any"
              :value="volume"
              @input="setVolume"
              @change="setVolume"
            />
          </div>
          <div v-else class="vamis-audio__volume" @mouseenter="openVolume">
            <VamisIcon :name="volume > 0 ? 'volume' : 'mute'" class="vamis-audio__icon" />
          </div>
        </template>
      </template>
    </div>
  </div>
</template>
