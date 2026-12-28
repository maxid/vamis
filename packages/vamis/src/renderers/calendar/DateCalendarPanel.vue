<script setup lang="ts">
import { computed } from 'vue'
import {
  CALENDAR_PICKER_ITEM_HEIGHT,
  CALENDAR_PICKER_VISIBLE,
  calendarLaneMore,
  calendarMonthShort,
  calendarStyleEntries,
  calendarWeekdays,
  dayjs,
  dayjsQuarter,
  useEnv,
  type CalendarCell,
  type CalendarLane,
  type CalendarPickerOption,
} from '@maxid-open/vamis-core'
import { VamisDateArrow } from '@maxid-open/vamis-ui'
import CalendarWheel from '../display/CalendarWheel.vue'
import PickerFade from './PickerFade.vue'

export type DateCalendarView = 'days' | 'months' | 'quarters' | 'years' | 'picker-year' | 'picker-month'

const props = withDefaults(
  defineProps<{
    cursor: Date
    view: DateCalendarView
    weeks: CalendarCell[][]
    weekLanes?: CalendarLane[][][]
    yearLabel: string
    monthLabel: string
    decade: { from: number; to: number; years: Array<{ year: number; muted: boolean }> }
    large?: boolean
    framed?: boolean
    selectedIso?: string
    rangeStartIso?: string
    rangeEndIso?: string
    hidePrevNav?: boolean
    hideNextNav?: boolean
    disabledIso?: (cell: CalendarCell) => boolean
    disabledMonth?: (year: number, month: number) => boolean
    disabledQuarter?: (year: number, quarter: number) => boolean
    disabledYear?: (year: number) => boolean
    todayActiveStyle?: unknown
    pickerYears?: CalendarPickerOption[]
    pickerMonths?: CalendarPickerOption[]
    tempYear?: number
    tempMonth?: number
  }>(),
  {
    framed: true,
    large: false,
    hidePrevNav: false,
    hideNextNav: false,
    weekLanes: () => [],
    pickerYears: () => [],
    pickerMonths: () => [],
    tempYear: 0,
    tempMonth: 0,
  },
)

const emit = defineEmits<{
  'shift-month': [delta: number]
  'shift-year': [delta: number]
  'pick-year': [year: number]
  'pick-month': [month: number]
  'pick-quarter': [quarter: number]
  'pick-day': [cell: CalendarCell, event?: MouseEvent]
  'open-year': []
  'open-month': []
  'cancel-picker': []
  'confirm-picker': []
  'update:tempYear': [value: number]
  'update:tempMonth': [value: number]
  'open-schedule': [cell: CalendarCell, event: Event]
  'hover-day': [cell: CalendarCell, type: 'mouseenter' | 'mouseleave', event?: MouseEvent]
}>()

const pickerHeight = CALENDAR_PICKER_ITEM_HEIGHT * CALENDAR_PICKER_VISIBLE
const env = useEnv()
const weekdays = computed(() => calendarWeekdays(env.locale, env.translate))
const rootClass = computed(() => ({
  'is-large': props.large,
  'is-framed': props.framed !== false,
  'is-days-view': props.view === 'days',
  'is-month-view': props.view === 'months',
  'is-quarter-view': props.view === 'quarters',
  'is-year-view': props.view === 'years',
}))

function cellDisabled(cell: CalendarCell) {
  return props.disabledIso?.(cell) === true
}

function cellDayClass(cell: CalendarCell) {
  const iso = cell.iso
  const start = props.rangeStartIso || ''
  const end = props.rangeEndIso || ''
  const selected = props.selectedIso || ''
  const inMonth = cell.current
  const isStart = inMonth && !!start && iso === start
  const isEnd = inMonth && !!end && iso === end
  const spanning = inMonth && !!start && !!end && start !== end && iso >= start && iso <= end
  return {
    'is-other': !cell.current,
    'is-today': cell.today,
    'is-active': isStart || isEnd || (inMonth && !end && (iso === start || iso === selected)),
    'is-range': spanning,
    'is-range-start': spanning && isStart,
    'is-range-end': spanning && isEnd,
    'is-disabled': cellDisabled(cell),
  }
}

function monthDisabled(month: number) {
  return props.disabledMonth?.(props.cursor.getFullYear(), month) === true
}

function quarterDisabled(quarter: number) {
  return props.disabledQuarter?.(props.cursor.getFullYear(), quarter) === true
}

function yearDisabled(year: number | undefined) {
  return year != null && props.disabledYear?.(year) === true
}

const cursorQuarter = computed(() => dayjsQuarter(dayjs(props.cursor)))

function onDayClick(cell: CalendarCell, event?: MouseEvent) {
  if (cellDisabled(cell)) return
  emit('pick-day', cell, event)
}

function onPickMonth(month: number) {
  if (monthDisabled(month)) return
  emit('pick-month', month)
}

function onPickQuarter(quarter: number) {
  if (quarterDisabled(quarter)) return
  emit('pick-quarter', quarter)
}

function onPickYear(year: number | undefined) {
  if (year == null || yearDisabled(year)) return
  emit('pick-year', year)
}

function parseIsoDate(iso?: string): Date | undefined {
  if (!iso) return undefined
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return undefined
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

function periodIndex(date: Date, unit: 'months' | 'quarters' | 'years'): number {
  if (unit === 'years') return date.getFullYear()
  if (unit === 'quarters') return date.getFullYear() * 4 + Math.floor(date.getMonth() / 3)
  return date.getFullYear() * 12 + date.getMonth()
}

function rangeState(date: Date, unit: 'months' | 'quarters' | 'years') {
  const selectedDate = parseIsoDate(props.selectedIso)
  const startDate = parseIsoDate(props.rangeStartIso) || selectedDate
  const endDate = parseIsoDate(props.rangeEndIso)
  const idx = periodIndex(date, unit)
  const startIdx = startDate ? periodIndex(startDate, unit) : undefined
  const endIdx = endDate ? periodIndex(endDate, unit) : undefined
  const selectedIdx = selectedDate ? periodIndex(selectedDate, unit) : undefined
  const isStart = startIdx != null && idx === startIdx
  const isEnd = endIdx != null && idx === endIdx
  const spanning = startIdx != null && endIdx != null && startIdx !== endIdx && idx >= startIdx && idx <= endIdx
  return {
    'is-active': isStart || isEnd || (endIdx == null && selectedIdx != null && idx === selectedIdx),
    'is-range': spanning,
    'is-range-start': spanning && isStart,
    'is-range-end': spanning && isEnd,
  }
}

const monthCells = computed(() => {
  const year = props.cursor.getFullYear()
  return Array.from({ length: 4 }, (_, row) =>
    Array.from({ length: 3 }, (_, col) => {
      const month = row * 3 + col
      const date = new Date(year, month, 1)
      return {
        month,
        label: calendarMonthShort(month, env.locale),
        disabled: props.disabledMonth?.(year, month) === true,
        ...rangeState(date, 'months'),
      }
    }),
  )
})

const quarterCells = computed(() => {
  const year = props.cursor.getFullYear()
  return Array.from({ length: 2 }, (_, row) =>
    Array.from({ length: 2 }, (_, col) => {
      const quarter = row * 2 + col + 1
      const date = new Date(year, (quarter - 1) * 3, 1)
      return {
        quarter,
        disabled: quarterDisabled(quarter),
        ...rangeState(date, 'quarters'),
      }
    }),
  )
})

const yearCells = computed(() => {
  return Array.from({ length: 4 }, (_, row) =>
    Array.from({ length: 3 }, (_, col) => {
      const item = props.decade.years[row * 3 + col]
      const date = item ? new Date(item.year, 0, 1) : undefined
      return {
        year: item?.year,
        muted: item?.muted === true,
        disabled: yearDisabled(item?.year),
        ...(date ? rangeState(date, 'years') : {}),
      }
    }),
  )
})

function openSchedule(cell: CalendarCell, event: Event) {
  event.stopPropagation()
  emit('open-schedule', cell, event)
}

function applyTodayStyle(el: Element | null) {
  if (!el) return
  const style = (el as HTMLElement).style
  for (const { key, value, important } of calendarStyleEntries(props.todayActiveStyle)) {
    style.setProperty(key, value, important ? 'important' : undefined)
  }
}
</script>

<template>
  <div class="vamis-cal" :class="rootClass" @mousedown.prevent>
    <div v-if="view === 'picker-year' || view === 'picker-month'" class="vamis-cal-picker">
      <div class="vamis-cal-picker-bar">
        <a class="vamis-cal-picker-cancel" @click.prevent="emit('cancel-picker')">{{ env.translate('cancel') }}</a>
        <div class="vamis-cal-picker-title">{{ env.translate(view === 'picker-year' ? 'Date.titleYear' : 'Date.titleMonth') }}</div>
        <a class="vamis-cal-picker-ok" @click.prevent="emit('confirm-picker')">{{ env.translate('confirm') }}</a>
      </div>
      <div class="vamis-cal-picker-columns" :style="{ height: `${pickerHeight}px` }">
        <CalendarWheel :model-value="tempYear" :options="pickerYears" @update:model-value="emit('update:tempYear', $event)" />
        <CalendarWheel
          v-if="view === 'picker-month'"
          :model-value="tempMonth"
          :options="pickerMonths"
          @update:model-value="emit('update:tempMonth', $event)"
        />
        <PickerFade class="vamis-cal-picker-mask" />
        <div class="vamis-cal-picker-frame" :style="{ height: `${CALENDAR_PICKER_ITEM_HEIGHT}px` }" />
      </div>
    </div>

    <template v-else-if="view === 'days'">
      <table>
        <thead>
          <tr>
            <th colspan="7">
              <div class="vamis-cal-header">
                <a v-if="!hidePrevNav" class="vamis-cal-nav" :aria-label="env.translate('Calendar.prevYear')" @click.prevent="emit('shift-year', -1)">
                  <VamisDateArrow icon="right-double-arrow" left />
                </a>
                <span v-else class="vamis-cal-nav" aria-hidden="true" />
                <a v-if="!hidePrevNav" class="vamis-cal-nav" :aria-label="env.translate('Calendar.prevMonth')" @click.prevent="emit('shift-month', -1)">
                  <VamisDateArrow left />
                </a>
                <span v-else class="vamis-cal-nav" aria-hidden="true" />
                <div class="vamis-cal-center">
                  <a class="vamis-cal-switch" @click.prevent="emit('open-year')">{{ yearLabel }}</a>
                  <a class="vamis-cal-switch" @click.prevent="emit('open-month')">{{ monthLabel }}</a>
                </div>
                <a v-if="!hideNextNav" class="vamis-cal-nav" :aria-label="env.translate('Calendar.nextMonth')" @click.prevent="emit('shift-month', 1)">
                  <VamisDateArrow />
                </a>
                <span v-else class="vamis-cal-nav" aria-hidden="true" />
                <a v-if="!hideNextNav" class="vamis-cal-nav" :aria-label="env.translate('Calendar.nextYear')" @click.prevent="emit('shift-year', 1)">
                  <VamisDateArrow icon="right-double-arrow" />
                </a>
                <span v-else class="vamis-cal-nav" aria-hidden="true" />
              </div>
              <div class="vamis-cal-line" />
            </th>
          </tr>
          <tr>
            <th v-for="w in weekdays" :key="w" class="vamis-cal-dow">{{ w }}</th>
          </tr>
        </thead>
        <tbody>
        <tr v-for="(week, wi) in weeks" :key="wi">
          <td
            v-for="(cell, di) in week"
            :key="cell.iso"
            :class="cellDayClass(cell)"
            @click="onDayClick(cell, $event)"
            @mouseenter="emit('hover-day', cell, 'mouseenter', $event)"
            @mouseleave="emit('hover-day', cell, 'mouseleave', $event)"
          >
            <div v-if="large" class="vamis-cal-wrap">
              <div class="vamis-cal-head">
                <span :ref="(el) => cell.today && applyTodayStyle(el as Element | null)">{{ cell.day }}</span>
              </div>
              <div
                v-for="(lane, li) in weekLanes[wi]?.[di] || []"
                :key="li"
                class="vamis-cal-chip"
                :class="[lane.className, { 'is-ph': lane.placeholder }]"
                :style="{ width: `${lane.width}00%` }"
                @click="openSchedule(cell, $event)"
              >
                <div class="vamis-cal-chip-text">{{ lane.content }}</div>
              </div>
              <div v-if="calendarLaneMore(cell)" class="vamis-cal-more" @click="openSchedule(cell, $event)">
                {{ calendarLaneMore(cell) }} {{ env.translate('more') }}
              </div>
            </div>
            <template v-else>
              <span
                class="vamis-cal-day"
                :ref="(el) => cell.today && applyTodayStyle(el as Element | null)"
              >
                {{ cell.day }}
                <button
                  v-if="cell.events.length"
                  type="button"
                  class="vamis-cal-dot-hit"
                  :aria-label="env.translate('Calendar.viewSchedule')"
                  @click="openSchedule(cell, $event)"
                >
                  <span class="vamis-cal-dot" :class="cell.events[0].className" />
                </button>
              </span>
            </template>
          </td>
        </tr>
        </tbody>
      </table>
    </template>

    <template v-else>
      <table class="vamis-cal-header-table" :class="`is-${view}`">
        <thead>
          <tr>
            <th class="vamis-cal-prev">
              <a
                v-if="!hidePrevNav"
                class="vamis-cal-nav"
                :aria-label="env.translate(view === 'years' ? 'Calendar.prevDecade' : 'Calendar.prevYear')"
                @click.prevent="emit('shift-year', view === 'years' ? -10 : -1)"
              >&laquo;</a>
              <span v-else class="vamis-cal-nav" aria-hidden="true" />
            </th>
            <th class="vamis-cal-switch-cell">
              <a
                v-if="view === 'months' || view === 'quarters'"
                class="vamis-cal-switch"
                @click.prevent="emit('open-year')"
              >{{ yearLabel }}</a>
              <span v-else class="vamis-cal-switch">{{ env.translate('Calendar.decadeRange', { from: decade.from, to: decade.to }) }}</span>
            </th>
            <th class="vamis-cal-next">
              <a
                v-if="!hideNextNav"
                class="vamis-cal-nav"
                :aria-label="env.translate(view === 'years' ? 'Calendar.nextDecade' : 'Calendar.nextYear')"
                @click.prevent="emit('shift-year', view === 'years' ? 10 : 1)"
              >&raquo;</a>
              <span v-else class="vamis-cal-nav" aria-hidden="true" />
            </th>
          </tr>
        </thead>
      </table>
      <table class="vamis-cal-body-table" :class="`is-${view}`">
        <tbody v-if="view === 'months'">
          <tr v-for="(row, rowIndex) in monthCells" :key="rowIndex">
            <td
              v-for="cell in row"
              :key="cell.month"
              class="vamis-cal-pick"
              :class="{
                'is-active': cell['is-active'] || cell.month === cursor.getMonth() && !selectedIso && !rangeStartIso,
                'is-range': cell['is-range'],
                'is-range-start': cell['is-range-start'],
                'is-range-end': cell['is-range-end'],
                'is-disabled': cell.disabled,
              }"
              @click="onPickMonth(cell.month)"
            >
              <span>{{ cell.label }}</span>
            </td>
          </tr>
        </tbody>
        <tbody v-else-if="view === 'quarters'">
          <tr v-for="(row, rowIndex) in quarterCells" :key="rowIndex">
            <td
              v-for="cell in row"
              :key="cell.quarter"
              class="vamis-cal-pick"
              :class="{
                'is-active': cell['is-active'] || cell.quarter === cursorQuarter && !selectedIso && !rangeStartIso,
                'is-range': cell['is-range'],
                'is-range-start': cell['is-range-start'],
                'is-range-end': cell['is-range-end'],
                'is-disabled': cell.disabled,
              }"
              @click="onPickQuarter(cell.quarter)"
            >
              <span>Q{{ cell.quarter }}</span>
            </td>
          </tr>
        </tbody>
        <tbody v-else>
          <tr v-for="(row, rowIndex) in yearCells" :key="rowIndex">
            <td
              v-for="cell in row"
              :key="`${cell.year}`"
              class="vamis-cal-pick"
              :class="{
                'is-other': cell.muted,
                'is-active': cell['is-active'] || cell.year === cursor.getFullYear() && !selectedIso && !rangeStartIso,
                'is-range': cell['is-range'],
                'is-range-start': cell['is-range-start'],
                'is-range-end': cell['is-range-end'],
                'is-disabled': cell.disabled,
              }"
              @click="onPickYear(cell.year)"
            >
              <span>{{ cell.year }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </template>
  </div>
</template>
