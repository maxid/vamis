<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Button, VamisClear, VamisIcon } from '@maxid-open/vamis-ui'
import {
  addDateDuration,
  applyDateRangePart,
  calendarDecade,
  calendarMonthLabel,
  calendarWeekStart,
  calendarYearLabel,
  clampInputDateTime,
  createVamisEvent,
  dayjs,
  dayjsAddQuarters,
  dayjsEndOfQuarter,
  dayjsQuarter,
  dayjsStartOfQuarter,
  eventEvalData,
  filterDate,
  formatInputDate,
  formItemStatic,
  formItemStaticSchema,
  inputDateIsMobile,
  inputDateMinMax,
  inputDateMonthCells,
  isInputDateDisabled,
  isInputDateMonthDisabled,
  isInputDateQuarterDisabled,
  isInputDateYearDisabled,
  normalizeTimeConstraints,
  overlayContainerFrom,
  parseDateDuration,
  resolveClassName,
  runOnEvent,
  statusStaticOf,
  subtractDateDuration,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type CalendarCell,
  type Dayjs,
  type InputDateTimeUnit,
  type SchemaObject,
  type TranslateFn,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import DateCalendarPanel, { type DateCalendarView } from '../calendar/DateCalendarPanel.vue'
import DatePanelTime from '../calendar/DatePanelTime.vue'
import CalendarMobilePanel from '../calendar/CalendarMobilePanel.vue'
import CalendarMobileSheet from '../calendar/CalendarMobileSheet.vue'
import VamisOverlay from '../../overlay/VamisOverlay.vue'

type RangeViewMode = 'days' | 'months' | 'quarters' | 'years' | 'time'
type RangeType =
  | 'input-date-range'
  | 'input-datetime-range'
  | 'input-time-range'
  | 'input-month-range'
  | 'input-quarter-range'
  | 'input-year-range'
type Duration = { amount: number; unit: any }

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()

const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const env = useEnv()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()
const data = useData()

const rootEl = ref<HTMLElement | null>(null)
const open = ref(false)
const focused = ref(false)
const editState = ref<'start' | 'end'>('start')
const endOpenedFirst = ref(false)
const startText = ref('')
const endText = ref('')
const cursorStart = ref(dayjs())
const cursorEnd = ref(dayjs())
const startView = ref<DateCalendarView>('days')
const endView = ref<DateCalendarView>('days')
const pristine = ref<unknown>(undefined)
const draftStart = ref<Dayjs | undefined>(undefined)
const draftEnd = ref<Dayjs | undefined>(undefined)
const viewportTick = ref(0)
const startInputEl = ref<HTMLInputElement | null>(null)
const endInputEl = ref<HTMLInputElement | null>(null)
const separatorEl = ref<HTMLElement | null>(null)
const cursorPosition = ref({ left: 0, width: 0 })

let media: MediaQueryList | undefined
let onMedia: (() => void) | undefined

const rawType = computed(() => String(props.schema.type || 'input-date-range') as RangeType)
const viewMode = computed<RangeViewMode>(() => {
  const raw = String(props.schema.viewMode || '')
  if (raw === 'days' || raw === 'months' || raw === 'quarters' || raw === 'years' || raw === 'time') return raw
  if (rawType.value === 'input-time-range') return 'time'
  if (rawType.value === 'input-month-range') return 'months'
  if (rawType.value === 'input-quarter-range') return 'quarters'
  if (rawType.value === 'input-year-range') return 'years'
  return 'days'
})
const baseView = computed<DateCalendarView>(() =>
  viewMode.value === 'time' ? 'days' : (viewMode.value as DateCalendarView),
)

function defaultDisplayFormat(type: string): string {
  if (type === 'input-datetime-range') return 'YYYY-MM-DD HH:mm'
  if (type === 'input-time-range') return 'HH:mm'
  if (type === 'input-month-range') return 'YYYY-MM'
  if (type === 'input-quarter-range') return 'YYYY-[Q]Q'
  if (type === 'input-year-range') return 'YYYY'
  return 'YYYY-MM-DD'
}

function deriveRangeFormats(display: string): { dateFormat: string; timeFormat: string } {
  let dateFormat = ''
  for (const [key, value] of [
    ['Y', 'YYYY'],
    ['Q', 'YYYY [Q]Q'],
    ['M', 'YYYY-MM'],
    ['D', 'YYYY-MM-DD'],
  ] as const) {
    if (display.includes(key)) dateFormat = value
  }
  const timeParts: string[] = []
  for (const [key, value] of [
    ['h', 'HH'],
    ['H', 'HH'],
    ['m', 'mm'],
    ['s', 'ss'],
    ['S', 'ss'],
  ] as const) {
    if (display.includes(key) && !timeParts.includes(value)) timeParts.push(value)
  }
  return { dateFormat, timeFormat: timeParts.join(':') }
}

const displayFormat = computed(() =>
  String(props.schema.displayFormat || props.schema.inputFormat || defaultDisplayFormat(rawType.value)),
)
const valueFormat = computed(() =>
  String(
    props.schema.valueFormat ||
      props.schema.format ||
      (rawType.value === 'input-time-range' ? 'HH:mm' : 'X'),
  ),
)
const derivedFormats = computed(() => deriveRangeFormats(displayFormat.value))
const dateFormat = computed(() => String(props.schema.dateFormat || derivedFormats.value.dateFormat || ''))
const timeFormat = computed(() => String(props.schema.timeFormat || derivedFormats.value.timeFormat || ''))
const timeOnly = computed(() => viewMode.value === 'time')
const isTimeRange = computed(() => rawType.value === 'input-datetime-range' || viewMode.value === 'time')
const isDateTimeRange = computed(() => rawType.value === 'input-datetime-range')
const hasTimePart = computed(() => viewMode.value === 'days' && Boolean(timeFormat.value))
const showsTimeColumns = computed(() => viewMode.value === 'days' && Boolean(timeFormat.value))

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const extraName = computed(() => (props.schema.extraName ? String(props.schema.extraName) : ''))
const isStatic = computed(() =>
  formItemStatic(props.schema, data.value, form?.isStatic?.() === true, statusStaticOf(props.schema, data.value)),
)
const locked = computed(() => props.disabled || isStatic.value || props.schema.readOnly === true)
const embed = computed(() => props.schema.embed === true)
const clearable = computed(() => props.schema.clearable !== false)
const closeOnSelect = computed(() => props.schema.closeOnSelect !== false)
const trusted = computed(() => env.trusted === true)
const joinValues = computed(() => props.schema.joinValues !== false)
const delimiter = computed(() => String(props.schema.delimiter ?? ','))
const utc = computed(() => props.schema.utc === true)
const minDuration = computed<Duration | undefined>(() => parseDateDuration(props.schema.minDuration))
const maxDuration = computed<Duration | undefined>(() => parseDateDuration(props.schema.maxDuration))
const minMax = computed(() => inputDateMinMax(props.schema, data.value))
const isMobile = computed(() => {
  viewportTick.value
  return inputDateIsMobile(props.schema, env)
})
const useAnimation = computed(() => props.schema.animation !== false)
const useMobileCalendar = computed(
  () => isMobile.value && !embed.value && ['days', 'months', 'quarters'].includes(viewMode.value),
)
const useMobileFallback = computed(() => isMobile.value && !embed.value && !useMobileCalendar.value)

const startPlaceholder = computed(() => String(props.schema.startPlaceholder || env.translate('Calendar.startPick')))
const endPlaceholder = computed(() => String(props.schema.endPlaceholder || env.translate('Calendar.endPick')))
const mobileTitle = computed(() => {
  if (typeof props.schema.label === 'string' && props.schema.label) return props.schema.label
  return env.translate('Calendar.datepicker')
})

const rawValue = computed(() => {
  if (name.value) return fieldApi.getValue(name.value)
  return props.schema.value
})

function parsePart(raw: unknown): Dayjs | undefined {
  if (raw == null || raw === '') return undefined
  const parsed = filterDate(raw, data.value, valueFormat.value, utc.value)
  return parsed && parsed.isValid() ? parsed : undefined
}

const range = computed<{ start?: Dayjs; end?: Dayjs }>(() => {
  let start: unknown
  let end: unknown
  const raw = rawValue.value
  if (Array.isArray(raw)) [start, end] = raw
  else if (raw && typeof raw === 'object') {
    const object = raw as Record<string, unknown>
    start = object.start ?? object.from
    end = object.end ?? object.to
  } else if (typeof raw === 'string' && raw) {
    if (joinValues.value) {
      const parts = raw.split(delimiter.value)
      start = parts[0]
      end = parts[1]
    } else {
      start = raw
    }
  }
  if (extraName.value) {
    start = fieldApi.getValue(name.value)
    end = fieldApi.getValue(extraName.value)
  }
  return { start: parsePart(start), end: parsePart(end) }
})

const displayStart = computed(() =>
  range.value.start ? formatInputDate(range.value.start, displayFormat.value, utc.value, env.locale) : '',
)
const displayEnd = computed(() =>
  range.value.end ? formatInputDate(range.value.end, displayFormat.value, utc.value, env.locale) : '',
)
const showClear = computed(() => clearable.value && !locked.value && (!!displayStart.value || !!displayEnd.value))
const startIso = computed(() => (draftStart.value?.isValid() ? draftStart.value.format('YYYY-MM-DD') : ''))
const endIso = computed(() => (draftEnd.value?.isValid() ? draftEnd.value.format('YYYY-MM-DD') : ''))
const confirmDisabled = computed(() => {
  const start = draftStart.value
  const end = draftEnd.value
  if (rawType.value === 'input-date-range') {
    return !(start?.isValid() && end?.isValid())
  }
  if (isTimeRange.value && editState.value === 'start' && !start?.isValid()) return true
  if (isTimeRange.value && editState.value === 'end' && !end?.isValid()) return true
  if (start?.isValid() && end?.isValid() && end.isBefore(start)) return true
  return false
})
const canConfirm = computed(() => !confirmDisabled.value)

/* shortcuts */
const DEFAULT_SHORTCUTS: Record<RangeType, unknown> = {
  'input-date-range': ['yesterday', '7daysago', 'prevweek', 'thismonth', 'prevmonth', 'prevquarter'],
  'input-datetime-range': ['yesterday', '7daysago', 'prevweek', 'thismonth', 'prevmonth', 'prevquarter'],
  'input-time-range': '',
  'input-month-range': ['thismonth', 'prevmonth'],
  'input-quarter-range': ['thisquarter', 'prevquarter'],
  'input-year-range': ['thisyear', 'prevyear'],
}

function shortcutRaw(): unknown {
  const ranges = props.schema.ranges
  if (typeof ranges === 'string' && ranges) return ranges
  if (Array.isArray(ranges) && ranges.length) return ranges
  if (props.schema.shortcuts !== undefined) return props.schema.shortcuts
  return DEFAULT_SHORTCUTS[rawType.value] ?? ''
}

type Shortcut = { key?: string; label: string; start: Dayjs; end: Dayjs }

function startOfWeek(date: Dayjs): Dayjs {
  const ws = calendarWeekStart(env.locale)
  const shift = (date.day() - ws + 7) % 7
  return date.subtract(shift, 'day').startOf('day')
}

function presetRange(key: string): { start: Dayjs; end: Dayjs } | undefined {
  const now = dayjs()
  const weekStart = startOfWeek(now)
  const presets: Record<string, () => { start: Dayjs; end: Dayjs }> = {
    today: () => ({ start: now.startOf('day'), end: now }),
    yesterday: () => ({ start: now.subtract(1, 'day').startOf('day'), end: now.subtract(1, 'day').endOf('day') }),
    tomorrow: () => ({ start: now.add(1, 'day').startOf('day'), end: now.add(1, 'day').endOf('day') }),
    '1dayago': () => ({ start: now.subtract(1, 'day'), end: now }),
    '1daysago': () => ({ start: now.subtract(1, 'day'), end: now }),
    '7daysago': () => ({ start: now.subtract(7, 'day').startOf('day'), end: now.subtract(1, 'day').endOf('day') }),
    '30daysago': () => ({ start: now.subtract(30, 'day').startOf('day'), end: now.subtract(1, 'day').endOf('day') }),
    '90daysago': () => ({ start: now.subtract(90, 'day').startOf('day'), end: now.subtract(1, 'day').endOf('day') }),
    prevweek: () => ({ start: weekStart.subtract(1, 'week'), end: weekStart.subtract(1, 'day').endOf('day') }),
    thisweek: () => ({ start: weekStart, end: weekStart.add(6, 'day').endOf('day') }),
    thismonth: () => ({ start: now.startOf('month'), end: now.endOf('month') }),
    prevmonth: () => ({ start: now.startOf('month').subtract(1, 'month'), end: now.startOf('month').subtract(1, 'day').endOf('day') }),
    thisquarter: () => ({ start: dayjsStartOfQuarter(now), end: dayjsEndOfQuarter(now) }),
    prevquarter: () => ({
      start: dayjsAddQuarters(dayjsStartOfQuarter(now), -1),
      end: dayjsStartOfQuarter(now).subtract(1, 'day').endOf('day'),
    }),
    thisyear: () => ({ start: now.startOf('year'), end: now.endOf('year') }),
    prevyear: () => ({
      start: now.startOf('year').subtract(1, 'year'),
      end: now.endOf('year').subtract(1, 'year').endOf('day'),
    }),
    lastYear: () => ({
      start: now.startOf('year').subtract(1, 'year'),
      end: now.endOf('year').subtract(1, 'year').endOf('day'),
    }),
  }
  const preset = presets[key]
  if (preset) return preset()
  const hours = key.match(/^(\d+)hours(ago|later)$/i)
  if (hours) {
    const n = Number(hours[1])
    if (hours[2].toLowerCase() === 'ago') {
      return { start: now.subtract(n, 'hour').startOf('hour'), end: now.subtract(1, 'hour').endOf('hour') }
    }
    return { start: now.startOf('hour'), end: now.add(n, 'hour').endOf('hour') }
  }
  const match = key.match(/^(\d+)(days|weeks|months|quarters|years)(ago|later)$/i)
  if (match) {
    const n = Number(match[1])
    const unitRaw = match[2].toLowerCase()
    const ago = match[3].toLowerCase() === 'ago'
    if (unitRaw === 'days') {
      return ago
        ? { start: now.subtract(n, 'day').startOf('day'), end: now.subtract(1, 'day').endOf('day') }
        : { start: now.startOf('day'), end: now.add(n, 'day').endOf('day') }
    }
    if (unitRaw === 'weeks') {
      return ago
        ? { start: weekStart.subtract(n, 'week'), end: weekStart.subtract(1, 'day').endOf('day') }
        : { start: weekStart, end: weekStart.add(n, 'week').endOf('day') }
    }
    if (unitRaw === 'months') {
      return ago
        ? { start: now.startOf('month').subtract(n, 'month'), end: now.startOf('month').subtract(1, 'day').endOf('day') }
        : { start: now.startOf('month'), end: now.startOf('month').add(n, 'month').endOf('day') }
    }
    if (unitRaw === 'quarters') {
      const start = dayjsStartOfQuarter(now)
      return ago
        ? { start: dayjsAddQuarters(start, -n), end: start.subtract(1, 'day').endOf('day') }
        : { start, end: dayjsAddQuarters(start, n).endOf('day') }
    }
    const start = now.startOf('year')
    return ago
      ? { start: start.subtract(n, 'year'), end: start.subtract(1, 'day').endOf('day') }
      : { start, end: start.add(n, 'year').endOf('day') }
  }
  return undefined
}

const shortcutLabelKeys: Record<string, string> = {
  today: 'Date.today',
  yesterday: 'Date.yesterday',
  tomorrow: 'Date.tomorrow',
  prevweek: 'DateRange.lastWeek',
  thisweek: 'DateRange.thisWeek',
  thismonth: 'DateRange.thisMonth',
  prevmonth: 'DateRange.lastMonth',
  thisquarter: 'DateRange.thisQuarter',
  prevquarter: 'DateRange.lastQuarter',
  thisyear: 'DateRange.thisYear',
  prevyear: 'DateRange.lastYear',
  lastYear: 'DateRange.lastYear',
  '1dayago': 'DateRange.1daysago',
  '1daysago': 'DateRange.1daysago',
  '7daysago': 'DateRange.7daysago',
  '30daysago': 'DateRange.30daysago',
  '90daysago': 'DateRange.90daysago',
}

function shortcutLabel(key: string, translate: TranslateFn): string {
  if (shortcutLabelKeys[key]) return translate(shortcutLabelKeys[key])
  const hours = key.match(/^(\d+)hours(ago|later)$/i)
  if (hours) return translate(hours[2].toLowerCase() === 'ago' ? 'DateRange.hoursago' : 'DateRange.hourslater', { hours: hours[1] })
  const match = key.match(/^(\d+)(days|weeks|months|quarters|years)(ago|later)$/i)
  if (!match) return key
  const n = match[1]
  const unit = match[2].toLowerCase()
  return translate(`DateRange.${unit}${match[3].toLowerCase()}`, { [unit]: n })
}

const shortcuts = computed<Shortcut[]>(() => {
  const raw = shortcutRaw()
  const list: unknown[] =
    raw == null || raw === false || raw === ''
      ? []
      : typeof raw === 'string'
        ? raw.split(',')
        : Array.isArray(raw)
          ? raw
          : [raw]
  const out: Shortcut[] = []
  for (const item of list) {
    if (item == null || item === false || item === '') continue
    if (typeof item === 'string') {
      const key = item.trim()
      const preset = presetRange(key)
      if (preset) out.push({ key, label: shortcutLabel(key, env.translate), ...preset })
      continue
    }
    if (typeof item !== 'object' || Array.isArray(item)) continue
    const conf = item as Record<string, unknown>
    const label = conf.label != null ? String(conf.label) : ''
    const start = filterDate(conf.startDate, data.value, valueFormat.value, utc.value)
    const end = filterDate(conf.endDate, data.value, valueFormat.value, utc.value)
    if (start?.isValid() && end?.isValid()) {
      const fallbackLabel = `${formatInputDate(start, displayFormat.value, utc.value, env.locale)} ~ ${formatInputDate(end, displayFormat.value, utc.value, env.locale)}`
      out.push({ label: label || fallbackLabel, start, end })
    }
  }
  return out
})

function storedValue(date: Dayjs | undefined, _isEnd: boolean): string {
  if (!date || !date.isValid()) return ''
  return formatInputDate(date, valueFormat.value, utc.value)
}

function eventPayload(value: unknown) {
  return { ...data.value, value, ...(name.value ? { [name.value]: value } : {}) }
}

async function emitEvent(eventName: string, value: unknown, native?: Event) {
  const event = createVamisEvent(eventName, eventPayload(value), native)
  await runOnEvent(props.schema, eventName, {
    env,
    data: eventEvalData(eventPayload(value), event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  return !event.prevented
}

function payloadOf(start?: Dayjs, end?: Dayjs): unknown {
  const startRaw = storedValue(start, false)
  const endRaw = storedValue(end, true)
  if (!joinValues.value) return [startRaw, endRaw]
  return `${startRaw}${delimiter.value}${endRaw}`
}

async function commit(start?: Dayjs, end?: Dayjs) {
  const value = payloadOf(start, end)
  if (!(await emitEvent('change', value))) return false
  if (!name.value) return true
  if (extraName.value) {
    fieldApi.setValue(name.value, storedValue(start, false))
    fieldApi.setValue(extraName.value, storedValue(end, true))
  } else {
    fieldApi.setValue(name.value, value)
  }
  return true
}

/* text inputs */
function onTextInput(side: 'start' | 'end', event: Event) {
  const text = (event.target as HTMLInputElement).value
  if (side === 'start') startText.value = text
  else endText.value = text
  commitTyped()
}

function commitTyped() {
  const parseText = (text: string) => (text.trim() ? dayjs(text.trim(), displayFormat.value) : undefined)
  const start = parseText(startText.value)
  const end = parseText(endText.value)
  if (start && !start.isValid()) return
  if (end && !end.isValid()) return
  void commit(start, end)
}

function syncText() {
  startText.value = displayStart.value
  endText.value = displayEnd.value
}

function syncDraftText() {
  startText.value = draftStart.value
    ? formatInputDate(draftStart.value, displayFormat.value, utc.value, env.locale)
    : ''
  endText.value = draftEnd.value
    ? formatInputDate(draftEnd.value, displayFormat.value, utc.value, env.locale)
    : ''
}

/* cursors */
function periodStartForCursor(date: Dayjs, mode: RangeViewMode): Dayjs {
  if (mode === 'months') return date.startOf('year')
  if (mode === 'quarters') return dayjsStartOfQuarter(date)
  if (mode === 'years') return date.startOf('year')
  return date.startOf('month')
}

function setCursors(start?: Dayjs, end?: Dayjs) {
  const baseDate = (start?.isValid() ? start : dayjs()).clone()
  if (viewMode.value === 'months' || viewMode.value === 'quarters' || viewMode.value === 'years') {
    cursorStart.value = periodStartForCursor(baseDate, viewMode.value)
    if (end?.isValid()) {
      cursorEnd.value = periodStartForCursor(end, viewMode.value)
    } else if (viewMode.value === 'months') {
      cursorEnd.value = cursorStart.value.add(1, 'year')
    } else if (viewMode.value === 'quarters') {
      cursorEnd.value = dayjsAddQuarters(cursorStart.value, 1)
    } else {
      cursorEnd.value = cursorStart.value.add(1, 'year')
    }
  } else {
    const base = baseDate.startOf('month')
    cursorStart.value = base
    if (end?.isValid()) {
      cursorEnd.value = end.clone().startOf('month')
    } else {
      cursorEnd.value = base.add(1, 'month')
    }
    if (viewMode.value !== 'time' && cursorEnd.value.isBefore(cursorStart.value, 'month')) {
      cursorEnd.value = cursorStart.value.clone()
    }
  }
  startView.value = baseView.value
  endView.value = baseView.value
}

function shiftCursor(side: 'start' | 'end', unit: 'month' | 'year', delta: number) {
  if (side === 'start') {
    cursorStart.value = unit === 'year' ? cursorStart.value.add(delta, 'year') : cursorStart.value.add(delta, 'month')
  } else {
    cursorEnd.value = unit === 'year' ? cursorEnd.value.add(delta, 'year') : cursorEnd.value.add(delta, 'month')
  }
  clampApart(side)
}

function clampApart(preferred: 'start' | 'end' = 'end') {
  if (viewMode.value === 'time') return
  if (viewMode.value === 'days') {
    const start = cursorStart.value.startOf('month')
    const end = cursorEnd.value.startOf('month')
    if (start.isBefore(end, 'month')) {
      cursorStart.value = start
      cursorEnd.value = end
      return
    }
    if (preferred === 'start') {
      cursorStart.value = start
      cursorEnd.value = start.add(1, 'month')
      return
    }
    cursorEnd.value = end
    cursorStart.value = end.subtract(1, 'month')
    return
  }
  const unit = viewMode.value === 'quarters' ? 'quarter' : 'year'
  const key = (d: Dayjs) =>
    viewMode.value === 'quarters'
      ? d.year() * 4 + Math.floor(d.month() / 3)
      : d.year()
  const startKey = key(cursorStart.value)
  const endKey = key(cursorEnd.value)
  if (startKey <= endKey) return
  if (preferred === 'start') {
    cursorEnd.value = viewMode.value === 'quarters' ? dayjsAddQuarters(cursorStart.value, 1) : cursorStart.value.add(1, 'year')
  } else {
    cursorStart.value = viewMode.value === 'quarters' ? dayjsAddQuarters(cursorEnd.value, -1) : cursorEnd.value.subtract(1, 'year')
  }
  void unit
}

/* open / close */
function openPanel(side: 'start' | 'end' = 'start') {
  if (locked.value) return
  if (open.value) {
    editState.value = side
    endOpenedFirst.value = side === 'end'
    return
  }
  draftStart.value = range.value.start?.clone()
  draftEnd.value = range.value.end?.clone()
  editState.value = side
  endOpenedFirst.value = side === 'end'
  setCursors(draftStart.value, draftEnd.value)
  syncDraftText()
  open.value = true
}

function closePanel() {
  open.value = false
  draftStart.value = range.value.start?.clone()
  draftEnd.value = range.value.end?.clone()
  syncText()
}

function cancelPanel() {
  closePanel()
}

function toggleOpen(event: Event) {
  event.stopPropagation()
  if (open.value) cancelPanel()
  else openPanel()
}

function clampDraftStart(value: Dayjs): Dayjs {
  let next = value
  if (minMax.value.min && next.isBefore(minMax.value.min, 'second')) next = minMax.value.min.clone()
  if (minMax.value.max && next.isAfter(minMax.value.max, 'second')) next = minMax.value.max.clone()
  return next
}

function clampDraftEnd(value: Dayjs, start?: Dayjs): Dayjs {
  let next = value
  if (!start?.isValid()) return next
  if (minDuration.value && next.isBefore(addDateDuration(start, minDuration.value), 'second')) {
    next = addDateDuration(start, minDuration.value)
  }
  if (maxDuration.value && next.isAfter(addDateDuration(start, maxDuration.value), 'second')) {
    next = addDateDuration(start, maxDuration.value)
  }
  if (minMax.value.max && next.isAfter(minMax.value.max, 'second')) next = minMax.value.max.clone()
  return next
}

async function selectRangeDate(picked: Dayjs) {
  if (locked.value) return
  if (editState.value === 'start') {
    const origin = draftStart.value
    let next = applyDateRangePart(picked, 'start', props.schema, data.value, origin, trusted.value)
    if (hasTimePart.value && !origin) {
      const now = dayjs()
      next = next
        .hour(next.hour() || now.hour())
        .minute(next.minute() || now.minute())
        .second(next.second() || now.second())
    }
    draftStart.value = clampDraftStart(next)
    if (
      !endOpenedFirst.value &&
      rawType.value !== 'input-datetime-range' &&
      rawType.value !== 'input-time-range'
    ) {
      editState.value = 'end'
    }
    syncDraftText()
    if (embed.value) await maybeAutoConfirm()
    return
  }
  const start = draftStart.value
  if (viewMode.value === 'time' && start?.isValid()) {
    picked = picked.hour(start.hour()).minute(start.minute()).second(start.second())
  }
  const origin = draftEnd.value
  let next = applyDateRangePart(picked, 'end', props.schema, data.value, origin, trusted.value)
  if (hasTimePart.value && !origin) {
    const now = dayjs()
    next = next
      .hour(next.hour() || now.hour())
      .minute(next.minute() || now.minute())
      .second(next.second() || now.second())
  }
  const clamped = clampDraftEnd(next, start)
  draftEnd.value = clamped
  syncDraftText()
  if (rawType.value !== 'input-datetime-range' && rawType.value !== 'input-time-range') {
    editState.value = endOpenedFirst.value ? 'start' : 'end'
  }
  if (embed.value) await maybeAutoConfirm()
}

async function maybeAutoConfirm() {
  if (draftStart.value?.isValid() && draftEnd.value?.isValid() && !draftEnd.value.isBefore(draftStart.value)) {
    await commit(draftStart.value, draftEnd.value)
  }
}

async function pickDay(cell: CalendarCell) {
  await selectRangeDate(dayjs(cell.date))
}

async function pickTime(side: 'start' | 'end', unit: InputDateTimeUnit, raw: number) {
  if (locked.value) return
  const constraints = normalizeTimeConstraints(props.schema.timeConstraints)
  const value = clampInputDateTime(unit, raw, constraints)
  if (side === 'start') {
    const base = draftStart.value?.isValid() ? draftStart.value.clone() : dayjs()
    if (!draftStart.value?.isValid() && draftEnd.value?.isValid()) {
      base.year(draftEnd.value.year()).month(draftEnd.value.month()).date(draftEnd.value.date())
    }
    const next = unit === 'hours' ? base.hour(value) : unit === 'minutes' ? base.minute(value) : base.second(value)
    draftStart.value = clampDraftStart(next)
  } else {
    let base = draftEnd.value?.isValid() ? draftEnd.value.clone() : draftStart.value?.isValid() ? draftStart.value.clone() : dayjs()
    if (viewMode.value === 'time' && draftStart.value?.isValid()) {
      base = base.year(draftStart.value.year()).month(draftStart.value.month()).date(draftStart.value.date())
    }
    let next = unit === 'hours' ? base.hour(value) : unit === 'minutes' ? base.minute(value) : base.second(value)
  if (viewMode.value === 'time' && draftStart.value?.isValid()) {
    next = clampDraftEnd(next, draftStart.value)
  }
  draftEnd.value = next
  }
  syncDraftText()
  if (embed.value) await maybeAutoConfirm()
}

async function pickYear(side: 'start' | 'end', year: number) {
  if (locked.value) return
  if (baseView.value === 'years') {
    const picked = dayjs().year(year)
    await selectRangeDate(picked)
    return
  }
  if (side === 'start') cursorStart.value = cursorStart.value.year(year)
  else cursorEnd.value = cursorEnd.value.year(year)
  clampApart(side)
  if (side === 'start') startView.value = baseView.value
  else endView.value = baseView.value
}

async function pickMonth(side: 'start' | 'end', month: number) {
  if (locked.value) return
  if (baseView.value === 'months') {
    const cursor = side === 'start' ? cursorStart : cursorEnd
    const picked = dayjs().year(cursor.value.year()).month(month).startOf('month')
    await selectRangeDate(picked)
    return
  }
  if (side === 'start') {
    cursorStart.value = cursorStart.value.month(month)
    startView.value = 'days'
  } else {
    cursorEnd.value = cursorEnd.value.month(month)
    endView.value = 'days'
  }
  clampApart(side)
}

async function pickQuarter(side: 'start' | 'end', quarter: number) {
  if (locked.value || baseView.value !== 'quarters') return
  const cursor = side === 'start' ? cursorStart : cursorEnd
  const picked = dayjsStartOfQuarter(dayjs().year(cursor.value.year()).month((quarter - 1) * 3))
  await selectRangeDate(picked)
}

function pickStartYear(year: number) {
  void pickYear('start', year)
}
function pickEndYear(year: number) {
  void pickYear('end', year)
}
function pickStartMonth(month: number) {
  void pickMonth('start', month)
}
function pickEndMonth(month: number) {
  void pickMonth('end', month)
}
function pickStartQuarter(quarter: number) {
  void pickQuarter('start', quarter)
}
function pickEndQuarter(quarter: number) {
  void pickQuarter('end', quarter)
}

const startWeeks = computed(() =>
  inputDateMonthCells(cursorStart.value.toDate(), new Date(), calendarWeekStart(env.locale)),
)
const endWeeks = computed(() =>
  inputDateMonthCells(cursorEnd.value.toDate(), new Date(), calendarWeekStart(env.locale)),
)
const startYearLabel = computed(() => calendarYearLabel(cursorStart.value.toDate(), env.translate))
const startMonthLabel = computed(() => calendarMonthLabel(cursorStart.value.toDate(), env.translate, env.locale))
const startDecade = computed(() => calendarDecade(cursorStart.value.toDate()))
const endYearLabel = computed(() => calendarYearLabel(cursorEnd.value.toDate(), env.translate))
const endMonthLabel = computed(() => calendarMonthLabel(cursorEnd.value.toDate(), env.translate, env.locale))
const endDecade = computed(() => calendarDecade(cursorEnd.value.toDate()))

function disabledDateBase(cell: CalendarCell) {
  return isInputDateDisabled(dayjs(cell.date), props.schema, data.value, trusted.value)
}

function checkStart(date: Dayjs): boolean {
  const { min, max } = minMax.value
  const end = draftEnd.value
  const cmp = cmpPeriod(date, end, 'day')
  const cap = max && end && max.isBefore(end, 'day') ? max : max || end
  if (min && date.isBefore(min, 'day')) return false
  if (cap && date.isAfter(cap, 'day')) return false
  if (end && minDuration.value && date.isAfter(subtractDateDuration(end, minDuration.value), 'second')) return false
  if (end && maxDuration.value && date.isBefore(subtractDateDuration(end, maxDuration.value), 'second')) return false
  void cmp
  return true
}

function checkEnd(date: Dayjs): boolean {
  const { min, max } = minMax.value
  const start = draftStart.value
  const floor = min && start && min.isAfter(start) ? min : min || start
  if (floor && date.startOf('day').isBefore(floor.clone().startOf('day'), 'day')) return false
  if (max && date.isAfter(max, 'day')) return false
  if (start && minDuration.value && date.isBefore(addDateDuration(start, minDuration.value), 'second')) return false
  if (start && maxDuration.value && date.isAfter(addDateDuration(start, maxDuration.value), 'second')) return false
  return true
}

function disabledStart(cell: CalendarCell) {
  return disabledDateBase(cell) || !checkStart(dayjs(cell.date))
}

function disabledEnd(cell: CalendarCell) {
  return disabledDateBase(cell) || !checkEnd(dayjs(cell.date))
}

function cmpPeriod(a: Dayjs, b: Dayjs | undefined, unit: 'month' | 'quarter' | 'year' | 'day'): number {
  if (!b?.isValid()) return 0
  if (unit === 'year') return a.year() - b.year()
  if (unit === 'quarter') return (a.year() * 4 + dayjsQuarter(a)) - (b.year() * 4 + dayjsQuarter(b))
  if (unit === 'month') return (a.year() * 12 + a.month()) - (b.year() * 12 + b.month())
  return a.clone().startOf('day').valueOf() - b.clone().startOf('day').valueOf()
}

function checkPeriodStart(date: Dayjs): boolean {
  const unit = viewMode.value === 'quarters' ? 'quarter' : viewMode.value === 'years' ? 'year' : 'month'
  const { min, max } = minMax.value
  const end = draftEnd.value
  if (min && cmpPeriod(date, min, unit) < 0) return false
  if (max && cmpPeriod(date, max, unit) > 0) return false
  if (end?.isValid()) {
    if (cmpPeriod(date, end, unit) > 0) return false
    if (minDuration.value && cmpPeriod(date, subtractDateDuration(end, minDuration.value), unit) > 0) return false
    if (maxDuration.value && cmpPeriod(date, subtractDateDuration(end, maxDuration.value), unit) < 0) return false
  }
  return true
}

function checkPeriodEnd(date: Dayjs): boolean {
  const unit = viewMode.value === 'quarters' ? 'quarter' : viewMode.value === 'years' ? 'year' : 'month'
  const { min, max } = minMax.value
  const start = draftStart.value
  if (min && cmpPeriod(date, min, unit) < 0) return false
  if (max && cmpPeriod(date, max, unit) > 0) return false
  if (start?.isValid()) {
    if (cmpPeriod(date, start, unit) < 0) return false
    if (minDuration.value && cmpPeriod(date, addDateDuration(start, minDuration.value), unit) < 0) return false
    if (maxDuration.value && cmpPeriod(date, addDateDuration(start, maxDuration.value), unit) > 0) return false
  }
  return true
}

function unitBaseOk(side: 'start' | 'end', date: Dayjs) {
  const schema = props.schema
  const check = side === 'start' ? checkPeriodStart : checkPeriodEnd
  if (!check(date)) return true
  if (viewMode.value === 'months') {
    return isInputDateMonthDisabled(date.year(), date.month(), schema, data.value, trusted.value)
  }
  if (viewMode.value === 'quarters') {
    return isInputDateQuarterDisabled(date.year(), dayjsQuarter(date), schema, data.value, trusted.value)
  }
  if (viewMode.value === 'years') {
    return isInputDateYearDisabled(date.year(), schema, data.value, trusted.value)
  }
  return false
}

function disabledMonth(year: number, month: number) {
  return unitBaseOk('start', dayjs().year(year).month(month).date(1))
}
function disabledEndMonth(year: number, month: number) {
  return unitBaseOk('end', dayjs().year(year).month(month).date(1))
}
function disabledQuarter(side: 'start' | 'end', year: number, quarter: number) {
  return unitBaseOk(side, dayjs().year(year).month((quarter - 1) * 3).date(1))
}
function disabledYear(side: 'start' | 'end', year: number) {
  return unitBaseOk(side, dayjs().year(year).date(1))
}

function pickStartDisabledMonth(year: number, month: number) {
  return disabledMonth(year, month)
}
function pickEndDisabledMonth(year: number, month: number) {
  return disabledEndMonth(year, month)
}

/* shortcuts actions */
async function pickShortcut(shortcut: Shortcut) {
  if (locked.value) return
  let start = shortcut.start
  let end = shortcut.end
  if (minMax.value.min && start.isBefore(minMax.value.min)) start = minMax.value.min.clone()
  if (minMax.value.max && end.isAfter(minMax.value.max)) end = minMax.value.max.clone()
  draftStart.value = start
  draftEnd.value = end
  setCursors(start, end)
  if (embed.value || (closeOnSelect.value && !isMobile.value)) {
    await confirmPanel()
  }
}

async function confirmPanel() {
  if (locked.value) return
  const start = draftStart.value
  const end = draftEnd.value
  if (!start?.isValid() && !end?.isValid()) return
  if (start?.isValid() && end?.isValid() && start.isAfter(end)) return
  const ok = await commit(start, end)
  if (!ok) return
  if (start?.isValid() && !end?.isValid()) {
    editState.value = 'end'
    endOpenedFirst.value = false
    return
  }
  if (embed.value) return
  open.value = false
  syncText()
}

async function confirmMobileRange(payload: { start?: Dayjs; end?: Dayjs }) {
  if (locked.value) return
  draftStart.value = payload.start || draftStart.value
  draftEnd.value = payload.end || draftEnd.value
  await confirmPanel()
}

function onMobileDraftStart(value: Dayjs | undefined) {
  draftStart.value = value
}

function onMobileDraftEnd(value: Dayjs | undefined) {
  draftEnd.value = value
}

function moveEditState(side: 'start' | 'end') {
  if (locked.value) return
  editState.value = side
  if (side === 'start' && cursorStart.value.isAfter(cursorEnd.value, 'month') && viewMode.value === 'days') {
    cursorStart.value = cursorEnd.value.clone()
  }
}

async function clearValue() {
  if (locked.value) return
  startText.value = ''
  endText.value = ''
  draftStart.value = undefined
  draftEnd.value = undefined
  await commit(undefined, undefined)
}

async function resetValue() {
  const raw = pristine.value ?? props.schema.resetValue
  await commitFromRaw(raw)
}

function focus() {
  const input = rootEl.value?.querySelector('input')
  input?.focus()
}

async function onFocus(native: Event, side: 'start' | 'end') {
  focused.value = true
  editState.value = side
  await emitEvent('focus', payloadOf(range.value.start, range.value.end), native)
}

async function onBlur(native: Event) {
  focused.value = false
  await emitEvent('blur', payloadOf(range.value.start, range.value.end), native)
}

function normalizeRangeRaw(raw: unknown): { start?: Dayjs; end?: Dayjs } {
  if (raw == null || raw === '') return {}
  if (Array.isArray(raw)) return { start: parsePart(raw[0]), end: parsePart(raw[1]) }
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>
    return { start: parsePart(obj.start ?? obj.from ?? obj.value), end: parsePart(obj.end ?? obj.to) }
  }
  if (typeof raw === 'string' && joinValues.value && raw.includes(delimiter.value)) {
    const parts = raw.split(delimiter.value)
    return { start: parsePart(parts[0]), end: parsePart(parts[1]) }
  }
  return { start: parsePart(raw) }
}

async function commitFromRaw(raw: unknown) {
  const { start, end } = normalizeRangeRaw(raw)
  await commit(start, end)
  draftStart.value = start?.clone()
  draftEnd.value = end?.clone()
  syncText()
}

const rangeApi = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id ? String(props.schema.id) : undefined,
  getValue: () => rawValue.value,
  getData: () => (name.value ? { value: rawValue.value, [name.value]: rawValue.value } : { value: rawValue.value }),
  setData(values: Record<string, unknown>) {
    if (!values || typeof values !== 'object') return
    if ('value' in values) void commitFromRaw(values.value)
    else if (name.value && name.value in values) void commitFromRaw(values[name.value])
  },
  async doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
    const type = action?.actionType
    if (type === 'clear') await clearValue()
    else if (type === 'reset') await resetValue()
    else if (type === 'focus') await nextTick(focus)
    else if (type === 'setValue') await commitFromRaw(action.args?.value ?? action.value)
  },
}
scoped?.register(rangeApi as never)

function onRootKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    event.stopPropagation()
    cancelPanel()
  } else if (event.key === ' ' || event.key === 'Enter') {
    const target = event.target as HTMLElement | null
    if (target && ['INPUT', 'BUTTON', 'SELECT', 'A', 'TEXTAREA'].includes(target.tagName)) return
    event.preventDefault()
    if (open.value) cancelPanel()
    else openPanel()
  }
}

function onDocKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) cancelPanel()
}

watch(displayStart, () => {
  if (!open.value) syncText()
}, { immediate: true })
watch(displayEnd, () => {
  if (!open.value) syncText()
})
watch(open, (visible) => {
  if (!visible) syncText()
})
watch(range, () => {
  pristine.value ??= rawValue.value
})
pristine.value = rawValue.value

watch(
  () => [openedTrigger(), range.value.start?.valueOf(), range.value.end?.valueOf()],
  () => {
    if (!open.value) {
      draftStart.value = range.value.start?.clone()
      draftEnd.value = range.value.end?.clone()
      setCursors(draftStart.value, draftEnd.value)
    }
  },
)

function openedTrigger() {
  return open.value
}

const isStaticOutside = computed(() => formItemStaticSchema(props.schema))
const formItemSchema = computed(() => (isStaticOutside.value ? props.schema : { ...props.schema, static: false }))
const overlayContainer = computed(() => overlayContainerFrom(props.schema, env))

const cursorStyle = computed(() => ({
  position: 'absolute' as const,
  left: `${cursorPosition.value.left}px`,
  width: `${cursorPosition.value.width}px`,
}))

function updateCursorPosition() {
  const root = rootEl.value
  const startInput = startInputEl.value
  const endInput = endInputEl.value
  if (!root || !startInput || !endInput) return
  const rootRect = root.getBoundingClientRect()
  const target = editState.value === 'start' ? startInput : endInput
  const rect = target.getBoundingClientRect()
  cursorPosition.value = {
    left: Math.round((rect.left - rootRect.left - root.clientLeft) * 100) / 100,
    width: Math.round(rect.width * 100) / 100,
  }
}

function onWindowResize() {
  updateCursorPosition()
}

function onMobileShortcut(shortcut: Shortcut) {
  void pickShortcut(shortcut)
}

onMounted(() => {
  if (typeof document !== 'undefined') document.addEventListener('keydown', onDocKeydown)
  if (typeof window !== 'undefined') window.addEventListener('resize', onWindowResize)
  if (typeof window === 'undefined' || !window.matchMedia) return
  media = window.matchMedia('(max-width: 768px)')
  onMedia = () => {
    viewportTick.value += 1
  }
  media.addEventListener('change', onMedia)
})
onBeforeUnmount(() => {
  scoped?.unregister(rangeApi as never)
  if (typeof document !== 'undefined') document.removeEventListener('keydown', onDocKeydown)
  if (typeof window !== 'undefined') window.removeEventListener('resize', onWindowResize)
  if (media && onMedia) media.removeEventListener('change', onMedia)
})

watch(
  () => [open.value, editState.value, startText.value, endText.value, useAnimation.value, isMobile.value],
  () => {
    void nextTick(updateCursorPosition)
  },
  { immediate: true },
)
</script>

<template>
  <FormItem :schema="formItemSchema">
    <span v-if="isStatic" class="vamis-form-static">{{ [displayStart, displayEnd].filter(Boolean).join(' ~ ') || '-' }}</span>
    <div v-else-if="embed" class="vamis-date-picker is-embed" :class="{ 'is-range-embed': true, 'is-disabled': locked }">
      <div class="vamis-date-picker__popover is-embed">
        <ul v-if="shortcuts.length" class="vamis-date-range__rangers">
          <li v-for="item in shortcuts" :key="item.key || item.label" class="vamis-date-range__ranger">
            <a href="javascript:void(0)" @mousedown.prevent @click.prevent="pickShortcut(item)">{{ item.label }}</a>
          </li>
        </ul>
        <div class="vamis-date-range__wrap">
          <div class="vamis-date-range__calendars" :class="{ 'is-vertical': true }">
            <template v-if="viewMode === 'time'">
              <div class="vamis-date-range__cal is-start">
                <DatePanelTime
                  time-only
                  :header="env.translate('Calendar.startPick')"
                  :date="draftStart"
                  :fallback="cursorStart"
                  :time-format="timeFormat"
                  :constraints="schema.timeConstraints"
                  :disabled="locked"
                  @pick="(unit, value) => pickTime('start', unit, value)"
                />
              </div>
              <div class="vamis-date-range__cal is-end">
                <DatePanelTime
                  time-only
                  :header="env.translate('Calendar.endPick')"
                  :date="draftEnd"
                  :fallback="cursorEnd"
                  :time-format="timeFormat"
                  :constraints="schema.timeConstraints"
                  :disabled="locked"
                  @pick="(unit, value) => pickTime('end', unit, value)"
                />
              </div>
            </template>
            <template v-else>
              <div class="vamis-date-range__cal is-start">
                <div v-if="viewMode === 'days'" class="vamis-date-range__day-panel" :class="{ 'is-datetime': showsTimeColumns }">
                  <DateCalendarPanel
                    :framed="false"
                    :cursor="cursorStart.toDate()"
                    :view="startView"
                    :weeks="startWeeks"
                    :year-label="startYearLabel"
                    :month-label="startMonthLabel"
                    :decade="startDecade"
                    :selected-iso="startIso"
                    :range-start-iso="startIso"
                    :range-end-iso="endIso"
                    :disabled-iso="disabledStart"
                    :disabled-month="pickStartDisabledMonth"
                    :disabled-quarter="(y, q) => disabledQuarter('start', y, q)"
                    :disabled-year="(y) => disabledYear('start', y)"
                    @shift-month="shiftCursor('start', 'month', $event)"
                    @shift-year="shiftCursor('start', 'year', $event)"
                    @pick-year="pickStartYear"
                    @pick-month="pickStartMonth"
                    @pick-quarter="pickStartQuarter"
                    @pick-day="pickDay"
                    @open-year="startView = 'years'"
                    @open-month="startView = 'months'"
                  />
                  <DatePanelTime
                    v-if="showsTimeColumns"
                    :date="draftStart"
                    :fallback="cursorStart"
                    :time-format="timeFormat"
                    :constraints="schema.timeConstraints"
                    :disabled="locked"
                    :time-only="false"
                    @pick="(unit, value) => pickTime('start', unit, value)"
                  />
                </div>
                <DateCalendarPanel
                  v-else
                  :framed="false"
                  :cursor="cursorStart.toDate()"
                  :view="startView"
                  :weeks="startWeeks"
                  :year-label="startYearLabel"
                  :month-label="startMonthLabel"
                  :decade="startDecade"
                  :selected-iso="startIso"
                  :range-start-iso="startIso"
                  :range-end-iso="endIso"
                  :disabled-iso="disabledStart"
                  :disabled-month="pickStartDisabledMonth"
                  :disabled-quarter="(y, q) => disabledQuarter('start', y, q)"
                  :disabled-year="(y) => disabledYear('start', y)"
                  @shift-month="shiftCursor('start', 'month', $event)"
                  @shift-year="shiftCursor('start', 'year', $event)"
                  @pick-year="pickStartYear"
                  @pick-month="pickStartMonth"
                  @pick-quarter="pickStartQuarter"
                  @pick-day="pickDay"
                  @open-year="startView = 'years'"
                  @open-month="startView = 'months'"
                />
              </div>
              <div class="vamis-date-range__cal is-end">
                <div v-if="viewMode === 'days'" class="vamis-date-range__day-panel" :class="{ 'is-datetime': showsTimeColumns }">
                  <DateCalendarPanel
                    :framed="false"
                    :cursor="cursorEnd.toDate()"
                    :view="endView"
                    :weeks="endWeeks"
                    :year-label="endYearLabel"
                    :month-label="endMonthLabel"
                    :decade="endDecade"
                    :selected-iso="startIso"
                    :range-start-iso="startIso"
                    :range-end-iso="endIso"
                    :disabled-iso="disabledEnd"
                    :disabled-month="pickEndDisabledMonth"
                    :disabled-quarter="(y, q) => disabledQuarter('end', y, q)"
                    :disabled-year="(y) => disabledYear('end', y)"
                    @shift-month="shiftCursor('end', 'month', $event)"
                    @shift-year="shiftCursor('end', 'year', $event)"
                    @pick-year="pickEndYear"
                    @pick-month="pickEndMonth"
                    @pick-quarter="pickEndQuarter"
                    @pick-day="pickDay"
                    @open-year="endView = 'years'"
                    @open-month="endView = 'months'"
                  />
                  <DatePanelTime
                    v-if="showsTimeColumns"
                    :date="draftEnd"
                    :fallback="cursorEnd"
                    :time-format="timeFormat"
                    :constraints="schema.timeConstraints"
                    :disabled="locked"
                    :time-only="false"
                    @pick="(unit, value) => pickTime('end', unit, value)"
                  />
                </div>
                <DateCalendarPanel
                  v-else
                  :framed="false"
                  :cursor="cursorEnd.toDate()"
                  :view="endView"
                  :weeks="endWeeks"
                  :year-label="endYearLabel"
                  :month-label="endMonthLabel"
                  :decade="endDecade"
                  :selected-iso="startIso"
                  :range-start-iso="startIso"
                  :range-end-iso="endIso"
                  :disabled-iso="disabledEnd"
                  :disabled-month="pickEndDisabledMonth"
                  :disabled-quarter="(y, q) => disabledQuarter('end', y, q)"
                  :disabled-year="(y) => disabledYear('end', y)"
                  @shift-month="shiftCursor('end', 'month', $event)"
                  @shift-year="shiftCursor('end', 'year', $event)"
                  @pick-year="pickEndYear"
                  @pick-month="pickEndMonth"
                  @pick-quarter="pickEndQuarter"
                  @pick-day="pickDay"
                  @open-year="endView = 'years'"
                  @open-month="endView = 'months'"
                />
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>
    <div
      v-else
      ref="rootEl"
      class="vamis-date-range"
      :class="{
        'is-focused': open || focused,
        'is-disabled': locked,
        'is-mobile': isMobile,
        [String(resolveClassName(schema.className, data) || '')]: !!schema.className,
      }"
      :tabindex="locked ? undefined : 0"
      data-slot="input-date-range"
      @click="!open && openPanel()"
      @keydown="onRootKeydown"
    >
      <input
        ref="startInputEl"
        :value="startText"
        type="text"
        class="vamis-date-range__input"
        :class="{ 'is-active': (!useAnimation || isMobile) && open && editState === 'start' }"
        :placeholder="startPlaceholder"
        :disabled="locked"
        :readonly="isMobile || schema.inputForbid === true"
        autocomplete="off"
        @click.stop="openPanel('start')"
        @input="onTextInput('start', $event)"
        @focus="onFocus($event, 'start')"
        @blur="onBlur($event)"
      >
      <span ref="separatorEl" class="vamis-date-range__separator" aria-hidden="true"><span class="vamis-date-range__separator-line" /></span>
      <input
        ref="endInputEl"
        :value="endText"
        type="text"
        class="vamis-date-range__input"
        :class="{ 'is-active': (!useAnimation || isMobile) && open && editState === 'end' }"
        :placeholder="endPlaceholder"
        :disabled="locked"
        :readonly="isMobile || schema.inputForbid === true"
        autocomplete="off"
        @click.stop="openPanel('end')"
        @input="onTextInput('end', $event)"
        @focus="onFocus($event, 'end')"
        @blur="onBlur($event)"
      >
      <div
        v-if="useAnimation && !isMobile"
        class="vamis-date-range__cursor"
        :class="{ 'is-focused': focused }"
        :style="cursorStyle"
        aria-hidden="true"
      />
      <button v-if="showClear" type="button" class="vamis-select__clear" :aria-label="env.translate('clear')" @mousedown.prevent @click.stop="clearValue">
        <VamisClear />
      </button>
      <span class="vamis-date-picker__icon" aria-hidden="true" @click.stop="toggleOpen">
        <VamisIcon :name="viewMode === 'time' ? 'clock' : 'calendar'" width="14" height="14" />
      </span>

      <CalendarMobileSheet
        v-if="useMobileCalendar"
        :show="open"
        :title="mobileTitle"
        :container="overlayContainer"
        :close-with-header="false"
        :panel-class="`is-range is-${viewMode}`"
        @close="cancelPanel"
      >
        <CalendarMobilePanel
          mode="range"
          :view-mode="viewMode === 'months' ? 'months' : viewMode === 'quarters' ? 'quarters' : 'days'"
          :start="draftStart"
          :end="draftEnd"
          :default-date="draftStart || draftEnd"
          :min-date="minMax.min"
          :max-date="minMax.max"
          :min-duration="minDuration"
          :max-duration="maxDuration"
          :time-format="timeFormat"
          :constraints="schema.timeConstraints"
          @update:start="onMobileDraftStart"
          @update:end="onMobileDraftEnd"
          @confirm="confirmMobileRange"
        >
          <template #footer-extra>
            <ul v-if="shortcuts.length" class="vamis-date-range__rangers vamis-date-range__rangers--mobile">
              <li v-for="item in shortcuts" :key="item.key || item.label" class="vamis-date-range__ranger">
                <a href="javascript:void(0)" @click.prevent="onMobileShortcut(item)">{{ item.label }}</a>
              </li>
            </ul>
          </template>
        </CalendarMobilePanel>
      </CalendarMobileSheet>

      <CalendarMobileSheet
        v-else-if="useMobileFallback"
        :show="open"
        :title="mobileTitle"
        :container="overlayContainer"
        :close-with-header="false"
        :panel-class="`is-range-fallback is-${viewMode}`"
        @close="cancelPanel"
      >
        <div class="vamis-date-range__mobile-fallback">
          <div class="vamis-date-sheet__bar vamis-date-range__mobile-header">
            <button type="button" class="vamis-date-sheet__cancel" @click="cancelPanel">{{ env.translate('cancel') }}</button>
            <div class="vamis-date-sheet__title">{{ mobileTitle }}</div>
            <button type="button" class="vamis-date-sheet__ok" :disabled="confirmDisabled" @click="confirmPanel">{{ env.translate('confirm') }}</button>
          </div>
          <ul v-if="shortcuts.length" class="vamis-date-range__rangers">
            <li v-for="item in shortcuts" :key="item.key || item.label" class="vamis-date-range__ranger">
              <a href="javascript:void(0)" @click.prevent="onMobileShortcut(item)">{{ item.label }}</a>
            </li>
          </ul>
          <div class="vamis-date-range__wrap">
            <div class="vamis-date-range__calendars">
              <template v-if="viewMode === 'time'">
                <div class="vamis-date-range__cal is-start">
                  <DatePanelTime
                    time-only
                    :header="env.translate('Calendar.startPick')"
                    :date="draftStart"
                    :fallback="cursorStart"
                    :time-format="timeFormat"
                    :constraints="schema.timeConstraints"
                    :disabled="locked"
                    @pick="(unit, value) => pickTime('start', unit, value)"
                  />
                </div>
                <div class="vamis-date-range__cal is-end">
                  <DatePanelTime
                    time-only
                    :header="env.translate('Calendar.endPick')"
                    :date="draftEnd"
                    :fallback="cursorEnd"
                    :time-format="timeFormat"
                    :constraints="schema.timeConstraints"
                    :disabled="locked"
                    @pick="(unit, value) => pickTime('end', unit, value)"
                  />
                </div>
              </template>
              <template v-else>
                <div class="vamis-date-range__cal is-start">
                  <DateCalendarPanel
                    :framed="false"
                    :cursor="cursorStart.toDate()"
                    :view="startView"
                    :weeks="startWeeks"
                    :year-label="startYearLabel"
                    :month-label="startMonthLabel"
                    :decade="startDecade"
                    :selected-iso="startIso"
                    :range-start-iso="startIso"
                    :range-end-iso="endIso"
                    :disabled-iso="disabledStart"
                    :disabled-month="pickStartDisabledMonth"
                    :disabled-quarter="(y, q) => disabledQuarter('start', y, q)"
                    :disabled-year="(y) => disabledYear('start', y)"
                    @shift-month="shiftCursor('start', 'month', $event)"
                    @shift-year="shiftCursor('start', 'year', $event)"
                    @pick-year="pickStartYear"
                    @pick-month="pickStartMonth"
                    @pick-quarter="pickStartQuarter"
                    @pick-day="pickDay"
                    @open-year="startView = 'years'"
                    @open-month="startView = 'months'"
                  />
                </div>
                <div class="vamis-date-range__cal is-end">
                  <DateCalendarPanel
                    :framed="false"
                    :cursor="cursorEnd.toDate()"
                    :view="endView"
                    :weeks="endWeeks"
                    :year-label="endYearLabel"
                    :month-label="endMonthLabel"
                    :decade="endDecade"
                    :selected-iso="startIso"
                    :range-start-iso="startIso"
                    :range-end-iso="endIso"
                    :disabled-iso="disabledEnd"
                    :disabled-month="pickEndDisabledMonth"
                    :disabled-quarter="(y, q) => disabledQuarter('end', y, q)"
                    :disabled-year="(y) => disabledYear('end', y)"
                    @shift-month="shiftCursor('end', 'month', $event)"
                    @shift-year="shiftCursor('end', 'year', $event)"
                    @pick-year="pickEndYear"
                    @pick-month="pickEndMonth"
                    @pick-quarter="pickEndQuarter"
                    @pick-day="pickDay"
                    @open-year="endView = 'years'"
                    @open-month="endView = 'months'"
                  />
                </div>
              </template>
            </div>
          </div>
        </div>
      </CalendarMobileSheet>

      <VamisOverlay
        v-else
        :show="open"
        :target="rootEl"
        :container="overlayContainer"
        :gap="4"
        layer-class="vamis-date-range__layer vamis-overlay--popover"
        @outside="cancelPanel"
      >
        <div class="vamis-date-picker__popover vamis-date-range__popover" :class="{ 'is-time': viewMode === 'time', 'is-datetime': isDateTimeRange }">
          <ul v-if="shortcuts.length" class="vamis-date-range__rangers">
            <li v-for="item in shortcuts" :key="item.key || item.label" class="vamis-date-range__ranger">
              <a href="javascript:void(0)" @mousedown.prevent @click.prevent="pickShortcut(item)">{{ item.label }}</a>
            </li>
          </ul>
          <div class="vamis-date-range__wrap">
            <div class="vamis-date-range__calendars">
              <template v-if="viewMode === 'time'">
                <div v-if="editState === 'start' || embed" class="vamis-date-range__cal is-start">
                  <DatePanelTime
                    time-only
                    :header="env.translate('Calendar.startPick')"
                    :date="draftStart"
                    :fallback="cursorStart"
                    :time-format="timeFormat"
                    :constraints="schema.timeConstraints"
                    :disabled="locked"
                    @pick="(unit, value) => pickTime('start', unit, value)"
                  />
                </div>
                <div v-if="editState === 'end' || embed" class="vamis-date-range__cal is-end">
                  <DatePanelTime
                    time-only
                    :header="env.translate('Calendar.endPick')"
                    :date="draftEnd"
                    :fallback="cursorEnd"
                    :time-format="timeFormat"
                    :constraints="schema.timeConstraints"
                    :disabled="locked"
                    @pick="(unit, value) => pickTime('end', unit, value)"
                  />
                </div>
              </template>
              <template v-else>
                <div
                  v-if="!isTimeRange || editState === 'start'"
                  class="vamis-date-range__cal is-start"
                >
                  <div v-if="viewMode === 'days'" class="vamis-date-range__day-panel" :class="{ 'is-datetime': showsTimeColumns }">
                    <DateCalendarPanel
                      :framed="false"
                      :cursor="cursorStart.toDate()"
                      :view="startView"
                      :weeks="startWeeks"
                      :year-label="startYearLabel"
                      :month-label="startMonthLabel"
                      :decade="startDecade"
                      :selected-iso="startIso"
                      :range-start-iso="startIso"
                      :range-end-iso="endIso"
                      :disabled-iso="disabledStart"
                      :disabled-month="pickStartDisabledMonth"
                      :disabled-quarter="(y, q) => disabledQuarter('start', y, q)"
                      :disabled-year="(y) => disabledYear('start', y)"
                      @shift-month="shiftCursor('start', 'month', $event)"
                      @shift-year="shiftCursor('start', 'year', $event)"
                      @pick-year="pickStartYear"
                      @pick-month="pickStartMonth"
                      @pick-quarter="pickStartQuarter"
                      @pick-day="pickDay"
                      @open-year="startView = 'years'"
                      @open-month="startView = 'months'"
                    />
                    <DatePanelTime
                      v-if="showsTimeColumns"
                      :date="draftStart"
                      :fallback="cursorStart"
                      :time-format="timeFormat"
                      :constraints="schema.timeConstraints"
                      :disabled="locked"
                      :time-only="false"
                      @pick="(unit, value) => pickTime('start', unit, value)"
                    />
                  </div>
                  <DateCalendarPanel
                    v-else
                    :framed="false"
                    :cursor="cursorStart.toDate()"
                    :view="startView"
                    :weeks="startWeeks"
                    :year-label="startYearLabel"
                    :month-label="startMonthLabel"
                    :decade="startDecade"
                    :selected-iso="startIso"
                    :range-start-iso="startIso"
                    :range-end-iso="endIso"
                    :disabled-iso="disabledStart"
                    :disabled-month="pickStartDisabledMonth"
                    :disabled-quarter="(y, q) => disabledQuarter('start', y, q)"
                    :disabled-year="(y) => disabledYear('start', y)"
                    @shift-month="shiftCursor('start', 'month', $event)"
                    @shift-year="shiftCursor('start', 'year', $event)"
                    @pick-year="pickStartYear"
                    @pick-month="pickStartMonth"
                    @pick-quarter="pickStartQuarter"
                    @pick-day="pickDay"
                    @open-year="startView = 'years'"
                    @open-month="startView = 'months'"
                  />
                </div>
                <div
                  v-if="!isTimeRange || editState === 'end'"
                  class="vamis-date-range__cal is-end"
                >
                  <div v-if="viewMode === 'days'" class="vamis-date-range__day-panel" :class="{ 'is-datetime': showsTimeColumns }">
                    <DateCalendarPanel
                      :framed="false"
                      :cursor="cursorEnd.toDate()"
                      :view="endView"
                      :weeks="endWeeks"
                      :year-label="endYearLabel"
                      :month-label="endMonthLabel"
                      :decade="endDecade"
                      :selected-iso="startIso"
                      :range-start-iso="startIso"
                      :range-end-iso="endIso"
                      :disabled-iso="disabledEnd"
                      :disabled-month="pickEndDisabledMonth"
                      :disabled-quarter="(y, q) => disabledQuarter('end', y, q)"
                      :disabled-year="(y) => disabledYear('end', y)"
                      @shift-month="shiftCursor('end', 'month', $event)"
                      @shift-year="shiftCursor('end', 'year', $event)"
                      @pick-year="pickEndYear"
                      @pick-month="pickEndMonth"
                      @pick-quarter="pickEndQuarter"
                      @pick-day="pickDay"
                      @open-year="endView = 'years'"
                      @open-month="endView = 'months'"
                    />
                    <DatePanelTime
                      v-if="showsTimeColumns"
                      :date="draftEnd"
                      :fallback="cursorEnd"
                      :time-format="timeFormat"
                      :constraints="schema.timeConstraints"
                      :disabled="locked"
                      :time-only="false"
                      @pick="(unit, value) => pickTime('end', unit, value)"
                    />
                  </div>
                  <DateCalendarPanel
                    v-else
                    :framed="false"
                    :cursor="cursorEnd.toDate()"
                    :view="endView"
                    :weeks="endWeeks"
                    :year-label="endYearLabel"
                    :month-label="endMonthLabel"
                    :decade="endDecade"
                    :selected-iso="startIso"
                    :range-start-iso="startIso"
                    :range-end-iso="endIso"
                    :disabled-iso="disabledEnd"
                    :disabled-month="pickEndDisabledMonth"
                    :disabled-quarter="(y, q) => disabledQuarter('end', y, q)"
                    :disabled-year="(y) => disabledYear('end', y)"
                    @shift-month="shiftCursor('end', 'month', $event)"
                    @shift-year="shiftCursor('end', 'year', $event)"
                    @pick-year="pickEndYear"
                    @pick-month="pickEndMonth"
                    @pick-quarter="pickEndQuarter"
                    @pick-day="pickDay"
                    @open-year="endView = 'years'"
                    @open-month="endView = 'months'"
                  />
                </div>
              </template>
            </div>
          </div>
          <div class="vamis-date-range__actions">
            <Button size="sm" variant="outline" type="button" @click="cancelPanel">{{ env.translate('cancel') }}</Button>
            <Button size="sm" class="vamis-date-range__confirm" type="button" :disabled="confirmDisabled" @click="confirmPanel">{{ env.translate('confirm') }}</Button>
          </div>
        </div>
      </VamisOverlay>
    </div>
  </FormItem>
</template>
