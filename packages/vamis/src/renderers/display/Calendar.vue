<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  calendarDecade,
  calendarFormatValue,
  calendarLargeMode,
  calendarMonthCells,
  calendarMonthLabel,
  calendarParseDate,
  calendarPickerMonthOptions,
  calendarPickerYearOptions,
  calendarRawValue,
  calendarScheduleAction,
  calendarSchedulePayload,
  calendarSchedules,
  calendarWeekStart,
  calendarWeekLanes,
  calendarWeeks,
  calendarYearLabel,
  createVamisEvent,
  eventEvalData,
  isoDay,
  runAction,
  runOnEvent,
  useData,
  useEnv,
  useOverlay,
  useScoped,
  type ActionSchema,
  type CalendarCell,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import DateCalendarPanel, { type DateCalendarView } from '../calendar/DateCalendarPanel.vue'

const props = defineProps<{ schema: SchemaObject; data: Record<string, unknown> }>()

const env = useEnv()
const overlay = useOverlay()
const scoped = useScoped()
const pageData = useData()

/** 点击日期或 setValue 后的本地值；未改动时回落 schema.value / data[name]。 */
const override = ref<string | null>(null)
const currentRaw = computed(() =>
  override.value != null ? override.value : calendarRawValue(props.schema, props.data),
)
const cursor = ref(calendarParseDate(currentRaw.value))
const large = computed(() => calendarLargeMode(props.schema))
const schedules = computed(() => calendarSchedules(props.schema, props.data))
const yearLabel = computed(() => calendarYearLabel(cursor.value, env.translate))
const monthLabel = computed(() => calendarMonthLabel(cursor.value, env.translate, env.locale))
const weekStart = computed(() => calendarWeekStart(env.locale))
const weeks = computed(() => calendarWeeks(calendarMonthCells(cursor.value, schedules.value, new Date(), weekStart.value)))
const weekLanes = computed(() => weeks.value.map((week) => calendarWeekLanes(week, schedules.value, weekStart.value)))
const decade = computed(() => calendarDecade(cursor.value))
const selectedIso = computed(() => {
  const raw = currentRaw.value
  if (raw == null || raw === '') return ''
  return isoDay(calendarParseDate(raw))
})

const view = ref<DateCalendarView>('days')
const mobile = ref(false)
const tempYear = ref(cursor.value.getFullYear())
const tempMonth = ref(cursor.value.getMonth())
const pickerYears = computed(() =>
  calendarPickerYearOptions(cursor.value, 100, view.value !== 'picker-year', env.translate),
)
const pickerMonths = computed(() => calendarPickerMonthOptions(env.translate))

let media: MediaQueryList | undefined
let onMedia: (() => void) | undefined

onMounted(() => {
  if (typeof window === 'undefined' || !window.matchMedia) return
  media = window.matchMedia('(max-width: 768px)')
  onMedia = () => {
    mobile.value = media?.matches === true
  }
  onMedia()
  media.addEventListener('change', onMedia)
})

onUnmounted(() => {
  if (media && onMedia) media.removeEventListener('change', onMedia)
})

watch(
  () => calendarRawValue(props.schema, props.data),
  (value) => {
    override.value = null
    cursor.value = calendarParseDate(value)
  },
)

function shiftMonth(delta: number) {
  const next = new Date(cursor.value)
  next.setMonth(next.getMonth() + delta)
  cursor.value = next
}

function shiftYear(delta: number) {
  const next = new Date(cursor.value)
  next.setFullYear(next.getFullYear() + delta)
  cursor.value = next
}

function setYear(year: number) {
  const next = new Date(cursor.value)
  next.setFullYear(year)
  cursor.value = next
}

function setMonth(month: number) {
  const next = new Date(cursor.value)
  next.setMonth(month)
  cursor.value = next
}

function openYear() {
  if (mobile.value) {
    tempYear.value = cursor.value.getFullYear()
    view.value = 'picker-year'
    return
  }
  view.value = 'years'
}

function openMonth() {
  if (mobile.value) {
    tempYear.value = cursor.value.getFullYear()
    tempMonth.value = cursor.value.getMonth()
    view.value = 'picker-month'
    return
  }
  view.value = 'months'
}

function confirmPicker() {
  if (view.value === 'picker-year') setYear(tempYear.value)
  if (view.value === 'picker-month') {
    setYear(tempYear.value)
    setMonth(tempMonth.value)
  }
  view.value = 'days'
}

function pickYear(year: number) {
  setYear(year)
  view.value = 'months'
}

function pickMonth(month: number) {
  setMonth(month)
  view.value = 'days'
}

/** Amis DateControl：事件数据是当前数据 + {value}，有 name 时同时把新值落到 name 字段。 */
function eventPayload(value: string): Record<string, unknown> {
  const base = { ...pageData.value, ...props.data }
  const payload: Record<string, unknown> = { ...base, value }
  const name = props.schema.name
  if (name != null && name !== '') payload[String(name)] = value
  return payload
}

async function dispatchDateEvent(
  type: 'change' | 'click' | 'mouseenter' | 'mouseleave',
  value: string,
  nativeEvent?: Event,
) {
  const payload = eventPayload(value)
  const event = createVamisEvent(type, payload, nativeEvent as never)
  await runOnEvent(props.schema, type, {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    event,
  })
}

async function onPickDay(cell: CalendarCell, nativeEvent?: MouseEvent) {
  const date = new Date(cell.date)
  const value = calendarFormatValue(date, props.schema, env.locale)
  override.value = value
  cursor.value = date
  await dispatchDateEvent('change', value)
  await dispatchDateEvent('click', value, nativeEvent)
}

async function onHoverDay(cell: CalendarCell, type: 'mouseenter' | 'mouseleave', nativeEvent?: MouseEvent) {
  const value = calendarFormatValue(new Date(cell.date), props.schema, env.locale)
  await dispatchDateEvent(type, value, nativeEvent)
}

async function openSchedule(cell: CalendarCell, event?: Event) {
  event?.stopPropagation()
  if (!cell.events.length) return
  const payload = calendarSchedulePayload(cell.events, cell.date)
  await runAction(calendarScheduleAction(props.schema, env.translate) as ActionSchema, {
    env,
    data: { ...pageData.value, ...payload },
    overlay,
    scoped,
  })
}

function applyValue(next: unknown) {
  if (next == null || next === '') {
    override.value = ''
    return
  }
  const date = calendarParseDate(next)
  override.value = calendarFormatValue(date, props.schema, env.locale)
  cursor.value = date
}

const calendarApi = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id ? String(props.schema.id) : undefined,
  getData: () => ({ value: currentRaw.value }),
  setData(values: Record<string, unknown>) {
    if (values && 'value' in values) applyValue(values.value)
  },
  async doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
    if (action?.actionType === 'clear') override.value = ''
    else if (action?.actionType === 'reset') {
      override.value = null
      cursor.value = calendarParseDate(calendarRawValue(props.schema, props.data))
    } else if (action?.actionType === 'setValue') {
      applyValue(action.args?.value ?? action.value)
    }
  },
}
scoped?.register(calendarApi as never)
onBeforeUnmount(() => scoped?.unregister(calendarApi as never))
</script>

<template>
  <DateCalendarPanel
    data-slot="calendar"
    :cursor="cursor"
    :view="view"
    :weeks="weeks"
    :week-lanes="weekLanes"
    :year-label="yearLabel"
    :month-label="monthLabel"
    :decade="decade"
    :large="large"
    :selected-iso="selectedIso"
    :today-active-style="schema.todayActiveStyle"
    :picker-years="pickerYears"
    :picker-months="pickerMonths"
    :temp-year="tempYear"
    :temp-month="tempMonth"
    @shift-month="shiftMonth"
    @shift-year="shiftYear"
    @pick-year="pickYear"
    @pick-month="pickMonth"
    @pick-day="onPickDay"
    @hover-day="onHoverDay"
    @open-year="openYear"
    @open-month="openMonth"
    @cancel-picker="view = 'days'"
    @confirm-picker="confirmPicker"
    @update:temp-year="tempYear = $event"
    @update:temp-month="tempMonth = $event"
    @open-schedule="openSchedule"
  />
</template>
