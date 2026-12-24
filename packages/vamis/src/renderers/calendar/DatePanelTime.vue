<script setup lang="ts">
import { computed, nextTick, onMounted, onUpdated, ref, watch } from 'vue'
import {
  dayjs,
  inputDateTimeOptions,
  inputDateTimeUnits,
  useEnv,
  type Dayjs,
  type InputDateTimeUnit,
} from '@maxid-open/vamis-core'
import { Button } from '@maxid-open/vamis-ui'

const props = withDefaults(
  defineProps<{
    date?: Dayjs
    fallback?: Dayjs
    timeFormat?: string
    constraints?: unknown
    disabled?: boolean
    header?: string
    requiredConfirm?: boolean
    timeOnly?: boolean
  }>(),
  { timeFormat: 'HH:mm:ss', requiredConfirm: false, timeOnly: false },
)

const emit = defineEmits<{
  pick: [unit: InputDateTimeUnit, value: number]
  now: []
  confirm: []
}>()

const env = useEnv()
const parts = computed(() => inputDateTimeUnits(props.timeFormat))
const effective = computed(() => {
  if (props.date?.isValid()) return props.date
  return props.fallback?.isValid() ? props.fallback : dayjs()
})
const columnEls = ref<Record<string, HTMLElement | null>>({})

function setColumn(unit: string, el: unknown) {
  columnEls.value[unit] = (el as HTMLElement | null) || null
}

function options(unit: InputDateTimeUnit) {
  return inputDateTimeOptions(unit, props.constraints)
}

function selected(unit: InputDateTimeUnit, token: string) {
  return effective.value.format(token)
}

function itemIndex(unit: InputDateTimeUnit, token: string) {
  const index = options(unit).indexOf(selected(unit, token))
  return index < 0 ? 0 : index
}

function scrollToSelected() {
  for (const part of parts.value) {
    const el = columnEls.value[part.unit]
    if (el) el.scrollTop = itemIndex(part.unit, part.token) * 28
  }
}

function scheduleScroll() {
  void nextTick(() => {
    scrollToSelected()
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => scrollToSelected())
    } else {
      setTimeout(scrollToSelected, 0)
    }
  })
}

onMounted(() => {
  scheduleScroll()
})
onUpdated(scheduleScroll)
watch(
  () => [
    props.date?.valueOf(),
    props.fallback?.valueOf(),
    effective.value.hour(),
    effective.value.minute(),
    effective.value.second(),
    props.timeFormat,
    JSON.stringify(props.constraints ?? null),
    props.timeOnly,
  ],
  () => {
    scheduleScroll()
  },
)

function pick(unit: InputDateTimeUnit, value: number) {
  if (props.disabled) return
  emit('pick', unit, value)
}
</script>

<template>
  <div
    class="vamis-date-time"
    :class="{ 'is-time-only': timeOnly, 'is-days-part': !timeOnly }"
    :style="timeOnly ? { width: `${parts.length * 64}px` } : undefined"
    @mousedown.prevent
  >
    <div v-if="header" class="vamis-date-time__header">{{ header }}</div>
    <div v-if="!timeOnly" class="vamis-date-time__show">{{ effective.format(timeFormat) }}</div>
    <div class="vamis-date-time__content">
      <div
        v-for="part in parts"
        :key="part.unit"
        :ref="(el) => setColumn(part.unit, el)"
        class="vamis-date-time__column"
      >
        <div
          class="vamis-date-time__sugs"
          :class="part.unit === 'hours' ? 'is-hours' : 'is-times'"
        >
          <div
            v-for="option in options(part.unit)"
            :key="option"
            class="vamis-date-time__item"
            :class="{
              'is-highlight': option === selected(part.unit, part.token),
              'is-disabled': disabled,
            }"
            @click="pick(part.unit, Number(option))"
          >
            {{ option }}
          </div>
        </div>
      </div>
    </div>
    <div v-if="requiredConfirm" class="vamis-date-time__footer">
      <a class="vamis-date-time__now" @click="!disabled && emit('now')">{{ env.translate('TimeNow') }}</a>
      <Button size="sm" level="primary" class="vamis-date-time__confirm" :disabled="disabled" @click="emit('confirm')">
        {{ env.translate('confirm') }}
      </Button>
    </div>
  </div>
</template>
