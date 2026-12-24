<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  addDateDuration,
  calendarMonthCells,
  calendarMonthShort,
  calendarWeekdays,
  calendarWeekStart,
  calendarYearLabel,
  dayjs,
  dayjsEndOfQuarter,
  dayjsQuarter,
  dayjsStartOfQuarter,
  inputDateTimeOptions,
  inputDateTimeUnits,
  useEnv,
  type CalendarCell,
  type Dayjs,
} from '@maxid-open/vamis-core'
import CalendarWheel from '../display/CalendarWheel.vue'

type MobileViewMode = 'days' | 'months' | 'quarters'
type Duration = { amount: number; unit: any }
type Precision = 'day' | 'month' | 'quarter'

const props = withDefaults(
  defineProps<{
    mode?: 'single' | 'range'
    viewMode?: MobileViewMode
    start?: Dayjs
    end?: Dayjs
    defaultDate?: Dayjs
    minDate?: Dayjs
    maxDate?: Dayjs
    minDuration?: Duration
    maxDuration?: Duration
    timeFormat?: string
    constraints?: unknown
  }>(),
  { mode: 'single', viewMode: 'days' },
)

const emit = defineEmits<{
  'update:start': [value: Dayjs | undefined]
  'update:end': [value: Dayjs | undefined]
  confirm: [payload: { start?: Dayjs; end?: Dayjs }]
}>()

const env = useEnv()
const weekStart = computed(() => calendarWeekStart(env.locale))
const weekdays = computed(() => calendarWeekdays(env.locale, env.translate))
const precision = computed<Precision>(() =>
  props.viewMode === 'months' ? 'month' : props.viewMode === 'quarters' ? 'quarter' : 'day',
)
const showViewMode = computed<'months' | 'years'>(() => (props.viewMode === 'days' ? 'months' : 'years'))

function startOfPeriod(date: Dayjs, unit: Precision): Dayjs {
  if (unit === 'quarter') return dayjsStartOfQuarter(date)
  return date.startOf(unit)
}

function endOfPeriod(date: Dayjs, unit: Precision): Dayjs {
  if (unit === 'quarter') return dayjsEndOfQuarter(date)
  return date.endOf(unit)
}

function periodKey(date: Dayjs, unit: Precision): number {
  const start = startOfPeriod(date, unit)
  if (unit === 'quarter') return start.year() * 4 + dayjsQuarter(start) - 1
  if (unit === 'month') return start.year() * 12 + start.month()
  return start.year() * 372 + start.month() * 31 + start.date()
}

function periodCompare(a: Dayjs, b: Dayjs, unit: Precision): number {
  const ca = periodKey(a, unit)
  const cb = periodKey(b, unit)
  return ca === cb ? 0 : ca < cb ? -1 : 1
}

const bounds = computed(() => {
  const current = props.defaultDate?.isValid()
    ? props.defaultDate
    : props.start?.isValid()
      ? props.start
      : dayjs()
  let min = current.clone().subtract(1, 'year').startOf('month')
  let max = current.clone().add(1, 'year').endOf('month')
  let currentDate = current.clone()
  const minIn = props.minDate?.isValid() ? props.minDate : undefined
  const maxIn = props.maxDate?.isValid() ? props.maxDate : undefined
  if (minIn && maxIn) {
    min = minIn
    max = maxIn
  } else if (minIn) {
    min = minIn
    max = minIn.clone().add(2, 'year')
    currentDate = minIn.clone()
  } else if (maxIn) {
    max = maxIn
    min = maxIn.clone().subtract(2, 'year')
    currentDate = maxIn.clone()
  }
  if (currentDate.isBefore(min, 'day') || currentDate.isAfter(max, 'day')) currentDate = min.clone()
  return { min, max, currentDate }
})

const cursorDate = ref<Dayjs>(bounds.value.currentDate.clone())
const dateTime = ref<[number, number, number]>(
  props.end?.isValid()
    ? [props.end.hour(), props.end.minute(), props.end.second()]
    : [0, 0, 0],
)
const timeTouched = ref(false)
const bodyEl = ref<HTMLElement | null>(null)
const headerEl = ref<HTMLElement | null>(null)

watch(
  () => [props.minDate?.valueOf(), props.maxDate?.valueOf(), props.defaultDate?.valueOf()],
  () => {
    cursorDate.value = bounds.value.currentDate.clone()
  },
)

const yearLabel = computed(() => calendarYearLabel(cursorDate.value.toDate(), env.translate))
const headerYear = computed(() => cursorDate.value.format('YYYY'))
const compareUnit = computed(() => (showViewMode.value === 'years' ? 'year' : 'month'))
const canPrev = computed(() => {
  const a = cursorDate.value.clone().startOf(compareUnit.value)
  const b = bounds.value.min.clone().startOf(compareUnit.value)
  return a.isAfter(b)
})
const canNext = computed(() => {
  const a = cursorDate.value.clone().startOf(compareUnit.value)
  const b = bounds.value.max.clone().startOf(compareUnit.value)
  return a.isBefore(b)
})

function scrollYear(delta: number) {
  let next = cursorDate.value.clone().add(delta, 'year')
  if (next.isBefore(bounds.value.min, 'day')) next = bounds.value.min.clone()
  if (next.isAfter(bounds.value.max, 'day')) next = bounds.value.max.clone()
  cursorDate.value = next
}

function scrollToDate(date?: Dayjs) {
  if (props.viewMode !== 'days') return
  const body = bodyEl.value
  if (!body || !date?.isValid()) return
  const target = body.querySelector<HTMLElement>(`[data-month="${date.month()}"]`)
  if (!target) return
  const headerHeight = headerEl.value?.clientHeight || 74
  body.scrollTop = Math.max(0, target.offsetTop - headerHeight)
}

onMounted(() => {
  void nextTick(() => {
    const focusDate = props.start?.isValid() ? props.start : props.defaultDate?.isValid() ? props.defaultDate : dayjs()
    scrollToDate(focusDate)
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => scrollToDate(focusDate))
    }
  })
})

watch(
  () => cursorDate.value.year(),
  () => {
    void nextTick(() => {
      const focusDate = props.defaultDate?.isValid() ? props.defaultDate : props.start
      scrollToDate(focusDate)
    })
  },
)

const toast = ref(false)
let toastTimer: ReturnType<typeof setTimeout> | undefined
function showToast() {
  toast.value = true
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = false
  }, 2000)
}
onBeforeUnmount(() => {
  if (toastTimer) clearTimeout(toastTimer)
})

function isDisabled(date: Dayjs): boolean {
  const unit = precision.value
  const min = bounds.value.min
  const max = bounds.value.max
  if (min?.isValid() && periodCompare(date, min, unit) < 0) return true
  if (max?.isValid() && periodCompare(date, max, unit) > 0) return true
  if (props.mode === 'range' && props.start?.isValid() && !props.end?.isValid()) {
    const start = props.start
    if (props.minDuration) {
      const floor = addDateDuration(start, props.minDuration)
      if (date.isBefore(floor) && date.isSameOrAfter(start)) return true
    }
    if (props.maxDuration) {
      const ceiling = addDateDuration(start, props.maxDuration)
      if (date.isAfter(ceiling)) return true
    }
  }
  return false
}

function stateClass(date: Dayjs, disabled: boolean) {
  const unit = precision.value
  const start = props.start
  const end = props.end
  const sameStart = !!start?.isValid() && periodCompare(date, start, unit) === 0
  const sameEnd = !!end?.isValid() && periodCompare(date, end, unit) === 0
  const sameStartEnd = sameStart && sameEnd
  const key = periodKey(date, unit)
  const startKey = start?.isValid() ? periodKey(start, unit) : undefined
  const endKey = end?.isValid() ? periodKey(end, unit) : undefined
  const between = startKey != null && endKey != null && key > Math.min(startKey, endKey) && key < Math.max(startKey, endKey)
  return {
    'is-disabled': disabled,
    'is-between': between,
    'is-range-start': sameStart,
    'is-range-end': sameEnd && !sameStartEnd,
    'is-range-has-end': sameStart && !sameEnd && end?.isValid() === true,
    'is-range-same': sameStartEnd,
  }
}

function cellRangeText(date: Dayjs): string {
  if (props.mode !== 'range') return ''
  const unit = precision.value
  const start = props.start
  const end = props.end
  const sameStart = !!start?.isValid() && periodCompare(date, start, unit) === 0
  const sameEnd = !!end?.isValid() && periodCompare(date, end, unit) === 0
  if (sameStart && sameEnd) return env.translate('Calendar.beginAndEnd')
  if (sameStart) return env.translate('Calendar.begin')
  if (sameEnd) return env.translate('Calendar.end')
  return ''
}

function pickPeriod(date: Dayjs) {
  if (isDisabled(date)) {
    showToast()
    return
  }
  const unit = precision.value
  const picked = startOfPeriod(date, unit)
  const start = props.start
  const end = props.end
  if (props.mode === 'range' && start?.isValid() && !end?.isValid()) {
    const afterStart = periodCompare(picked, start, unit) >= 0
    const minOk = !props.minDuration || !picked.isBefore(addDateDuration(start, props.minDuration))
    const maxOk = !props.maxDuration || !picked.isAfter(addDateDuration(start, props.maxDuration))
    if (afterStart && minOk && maxOk) {
      emit('update:end', endOfPeriod(picked, unit))
      return
    }
  }
  let next = picked.clone()
  if (props.timeFormat) {
    next = next.hour(dateTime.value[0]).minute(dateTime.value[1]).second(dateTime.value[2] || 0)
  }
  emit('update:start', next)
  emit('update:end', undefined)
}

const dayMonths = computed(() => {
  const out: Array<{ date: Dayjs; weeks: CalendarCell[][]; mark: number; label: string }> = []
  if (props.viewMode !== 'days') return out
  const year = cursorDate.value.year()
  const min = startOfPeriod(bounds.value.min, 'month')
  const max = startOfPeriod(bounds.value.max, 'month')
  let cursor = min.clone()
  const now = new Date()
  let guard = 0
  while (!cursor.isAfter(max, 'day') && guard < 48) {
    guard += 1
    if (cursor.year() === year) {
      const cells = calendarMonthCells(cursor.toDate(), [], now, weekStart.value)
      const weeks: CalendarCell[][] = []
      for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
      out.push({
        date: cursor.clone(),
        weeks,
        mark: cursor.month() + 1,
        label: cursor.format('MMM'),
      })
    }
    cursor = cursor.add(1, 'month')
  }
  return out
})

const monthCells = computed(() => {
  const year = cursorDate.value.year()
  return Array.from({ length: 4 }, (_, row) =>
    Array.from({ length: 3 }, (_, col) => {
      const month = row * 3 + col
      const date = dayjs().year(year).month(month).startOf('month')
      return {
        key: month,
        label: calendarMonthShort(month, env.locale),
        date,
        disabled: isDisabled(date),
        state: stateClass(date, isDisabled(date)),
        text: cellRangeText(date),
      }
    }),
  )
})

const quarterCells = computed(() => {
  const year = cursorDate.value.year()
  return Array.from({ length: 2 }, (_, row) =>
    Array.from({ length: 2 }, (_, col) => {
      const quarter = row * 2 + col + 1
      const date = dayjsStartOfQuarter(dayjs().year(year).month((quarter - 1) * 3).date(1))
      return {
        key: quarter,
        label: `Q${quarter}`,
        date,
        disabled: isDisabled(date),
        state: stateClass(date, isDisabled(date)),
        text: cellRangeText(date),
      }
    }),
  )
})

function dayCellClass(cell: CalendarCell, monthDate: Dayjs) {
  const date = dayjs(cell.date)
  const disabled = isDisabled(date)
  return {
    ...stateClass(date, disabled),
    'is-old': !cell.current && date.month() !== monthDate.month() && date.isBefore(monthDate, 'month'),
    'is-new': !cell.current && date.month() !== monthDate.month() && date.isAfter(monthDate, 'month'),
  }
}

function dayDisabled(cell: CalendarCell) {
  return isDisabled(dayjs(cell.date))
}
function pickDay(cell: CalendarCell) {
  pickPeriod(dayjs(cell.date))
}

const timeParts = computed(() =>
  props.timeFormat ? inputDateTimeUnits(props.timeFormat) : [],
)
const wheelTime = computed<[number, number, number]>(() => {
  const source = props.start?.isValid() ? props.start : props.end?.isValid() ? props.end : undefined
  if (!timeTouched.value && source) return [source.hour(), source.minute(), source.second()]
  return dateTime.value
})
const timeValues = computed(() =>
  timeParts.value.map((part) => {
    const index = part.unit === 'hours' ? 0 : part.unit === 'minutes' ? 1 : 2
    return wheelTime.value[index] ?? 0
  }),
)
const timeOptions = computed(() =>
  timeParts.value.map((part) =>
    inputDateTimeOptions(part.unit, props.constraints).map((text) => ({
      value: Number(text),
      text,
    })),
  ),
)

function onTimeColumn(index: number, value: number) {
  const part = timeParts.value[index]
  if (!part) return
  const next: [number, number, number] = [...wheelTime.value] as [number, number, number]
  const slot = part.unit === 'hours' ? 0 : part.unit === 'minutes' ? 1 : 2
  next[slot] = value
  dateTime.value = next
  timeTouched.value = true
  if (props.end?.isValid()) {
    const end = props.end
    emit('update:end', end.hour(next[0]).minute(next[1]).second(next[2] || 0))
  } else if (props.start?.isValid()) {
    const apply = (date: Dayjs) => date.hour(next[0]).minute(next[1]).second(next[2] || 0)
    emit('update:start', apply(props.start))
  }
}

const timeTitle = computed(() => {
  if (props.mode === 'single') return env.translate('Date.titleTime')
  if (props.start?.isValid() && props.end?.isValid()) return env.translate('Calendar.endPick')
  return env.translate('Calendar.startPick')
})

const showTimeSection = computed(() => !!props.timeFormat && !!props.start?.isValid())
const confirmDisabled = computed(() => {
  if (!props.start?.isValid()) return true
  if (props.mode === 'range' && !props.end?.isValid()) return true
  return false
})

function onConfirm() {
  if (confirmDisabled.value) return
  emit('confirm', { start: props.start, end: props.end })
}

</script>

<template>
  <div class="vamis-cal-mobile" :class="[`is-${viewMode}`, { 'is-range': mode === 'range' }]">
    <div class="vamis-cal-mobile__wrap">
      <div ref="headerEl" class="vamis-cal-mobile__header">
        <div class="vamis-cal-mobile__subtitle">
          <span class="vamis-cal-mobile__subtitle-text">
            <a v-if="canPrev" class="vamis-cal-mobile__prev" aria-label="prev-year" @click.prevent="scrollYear(-1)">&lsaquo;</a>
            <span class="vamis-cal-mobile__year">{{ headerYear }}</span>
            <a v-if="canNext" class="vamis-cal-mobile__next" aria-label="next-year" @click.prevent="scrollYear(1)">&rsaquo;</a>
          </span>
        </div>
        <div v-if="showViewMode === 'months'" class="vamis-cal-mobile__weekdays">
          <span v-for="(day, index) in weekdays" :key="`${day}-${index}`" class="vamis-cal-mobile__weekday">{{ day }}</span>
        </div>
      </div>

      <div ref="bodyEl" class="vamis-cal-mobile__body">
        <template v-if="viewMode === 'days'">
          <div
            v-for="month in dayMonths"
            :key="month.date.format('YYYY-MM')"
            class="vamis-cal-mobile__month-wrap"
            :data-month="month.date.month()"
          >
            <div class="vamis-cal-mobile__mark" aria-hidden="true">{{ month.mark }}</div>
            <div class="vamis-cal-mobile__month-header">
              <span>{{ yearLabel }}</span>
              <span>{{ month.label }}</span>
            </div>
            <table class="vamis-cal-mobile__grid is-days">
              <tbody>
                <tr v-for="(week, wi) in month.weeks" :key="wi">
                  <td
                    v-for="cell in week"
                    :key="cell.iso"
                    class="vamis-cal-mobile__day"
                    :class="dayCellClass(cell, month.date)"
                    @click="pickDay(cell)"
                  >
                    <div class="vamis-cal-mobile__cell">
                      {{ cell.day }}
                      <div v-if="mode === 'range' && !dayDisabled(cell) && cellRangeText(dayjs(cell.date))" class="vamis-cal-mobile__range-text">
                        {{ cellRangeText(dayjs(cell.date)) }}
                      </div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
        <template v-else-if="viewMode === 'months'">
          <div class="vamis-cal-mobile__month-wrap is-single-grid">
            <div class="vamis-cal-mobile__month-header">
              <span>{{ yearLabel }}</span>
            </div>
            <table class="vamis-cal-mobile__grid is-months">
              <tbody>
                <tr v-for="(row, ri) in monthCells" :key="ri">
                  <td
                    v-for="cell in row"
                    :key="cell.key"
                    class="vamis-cal-mobile__period"
                    :class="cell.state"
                    @click="pickPeriod(cell.date)"
                  >
                    <div class="vamis-cal-mobile__cell">
                      {{ cell.label }}
                      <div v-if="cell.text" class="vamis-cal-mobile__range-text">{{ cell.text }}</div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
        <template v-else>
          <div class="vamis-cal-mobile__month-wrap is-single-grid">
            <div class="vamis-cal-mobile__month-header">
              <span>{{ yearLabel }}</span>
            </div>
            <table class="vamis-cal-mobile__grid is-quarters">
              <tbody>
                <tr v-for="(row, ri) in quarterCells" :key="ri">
                  <td
                    v-for="cell in row"
                    :key="cell.key"
                    class="vamis-cal-mobile__period"
                    :class="cell.state"
                    @click="pickPeriod(cell.date)"
                  >
                    <div class="vamis-cal-mobile__cell">
                      {{ cell.label }}
                      <div v-if="cell.text" class="vamis-cal-mobile__range-text">{{ cell.text }}</div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </div>

      <div class="vamis-cal-mobile__footer">
        <div v-if="showTimeSection" class="vamis-cal-mobile__time">
          <div class="vamis-cal-mobile__time-title">{{ timeTitle }}</div>
          <div class="vamis-cal-mobile__time-columns">
            <CalendarWheel
              v-for="(part, i) in timeParts"
              :key="part.unit"
              :model-value="timeValues[i] ?? 0"
              :options="timeOptions[i] || []"
              @update:model-value="onTimeColumn(i, $event)"
            />
          </div>
        </div>
        <div class="vamis-cal-mobile__footer-toolbar">
          <div class="vamis-cal-mobile__ranges">
            <slot name="footer-extra" />
          </div>
          <a
            class="vamis-button vamis-button--primary vamis-cal-mobile__confirm"
            :class="{ 'is-disabled': confirmDisabled }"
            role="button"
            @click="onConfirm"
          >{{ env.translate('confirm') }}</a>
        </div>
      </div>
    </div>
    <div v-if="toast" class="vamis-cal-mobile__toast">{{ env.translate('Calendar.toast') }}</div>
  </div>
</template>
