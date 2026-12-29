<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Button, cn, VamisClear, VamisIcon } from '@maxid-open/vamis-ui'
import {
  calendarDecade,
  calendarMonthLabel,
  calendarSchedules,
  calendarScheduleAction,
  calendarSchedulePayload,
  calendarWeekLanes,
  calendarWeekStart,
  calendarYearLabel,
  clampInputDateTime,
  createVamisEvent,
  dayjs,
  dayjsStartOfQuarter,
  displayInputDateValue,
  eventEvalData,
  filterTpl,
  formatInputDate,
  formItemStatic,
  formItemStaticSchema,
  inputDateClearable,
  inputDateCloseOnSelect,
  inputDateFromPickerValues,
  inputDateIsMobile,
  inputDateMinMax,
  inputDateMonthCells,
  inputDatePlaceholder,
  inputDatePickerColumns,
  inputDateResetValue,
  inputDateSetDataValue,
  inputDateShowsTime,
  inputDateTimeFormat,
  inputDateTimeOptions,
  inputDateViewMode,
  inputDateDisplayFormat,
  isInputDateDisabled,
  isInputDateMonthDisabled,
  isInputDateQuarterDisabled,
  isInputDateYearDisabled,
  normalizeTimeConstraints,
  overlayContainerFrom,
  parseInputDateValue,
  parseTypedInputDate,
  pickInputDateValue,
  resolveClassName,
  resolveInputDateShortcuts,
  runAction,
  runOnEvent,
  statusStaticOf,
  storeInputDateValue,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type ActionSchema,
  type CalendarCell,
  type Dayjs,
  type InputDateTimeUnit,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import DateCalendarPanel, { type DateCalendarView } from '../calendar/DateCalendarPanel.vue'
import DatePickerSheet from '../calendar/DatePickerSheet.vue'
import DatePanelTime from '../calendar/DatePanelTime.vue'
import CalendarMobilePanel from '../calendar/CalendarMobilePanel.vue'
import CalendarMobileSheet from '../calendar/CalendarMobileSheet.vue'
import VamisOverlay from '../../overlay/VamisOverlay.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()

const form = useForm()

const fieldApi = useFieldValue(() => props.schema)
const env = useEnv()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()
const viewData = useData()

const rootEl = ref<HTMLElement | null>(null)
const inputEl = ref<HTMLInputElement | null>(null)
const open = ref(false)
const focused = ref(false)
const draft = ref('')
const editing = ref(false)
const pristine = ref<unknown>(undefined)
const viewportTick = ref(0)

const viewMode = computed(() => inputDateViewMode(props.schema))
const timeOnly = computed(() => viewMode.value === 'time')
const baseView = computed<'days' | 'months' | 'quarters' | 'years'>(() =>
  viewMode.value === 'time' ? 'days' : viewMode.value,
)
const showsTime = computed(() => inputDateShowsTime(props.schema) || timeOnly.value)
const timeFormat = computed(() => {
  if (timeOnly.value) {
    return inputDateTimeFormat(props.schema) || (/s/i.test(inputDateDisplayFormat(props.schema)) ? 'HH:mm:ss' : 'HH:mm')
  }
  return inputDateTimeFormat(props.schema)
})
const panelView = ref<DateCalendarView>(baseView.value)
const cursor = ref(dayjs())
const draftDate = ref<Dayjs | undefined>(undefined)
const mobileStart = ref<Dayjs | undefined>(undefined)
const mobileEnd = ref<Dayjs | undefined>(undefined)
const pickerDraft = ref(dayjs())
const largeMode = computed(() => props.schema.largeMode === true)

let media: MediaQueryList | undefined
let onMedia: (() => void) | undefined

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const data = computed(() => viewData.value || {})
const current = computed(() => (name.value ? fieldApi.getValue(name.value) : props.schema.value))
const parsed = computed(() => parseInputDateValue(current.value, props.schema, data.value))
const displayText = computed(() => displayInputDateValue(current.value, props.schema, data.value, undefined, env.locale))
const isStatic = computed(() =>
  formItemStatic(props.schema, data.value, form?.isStatic?.() === true, statusStaticOf(props.schema, data.value)),
)
const locked = computed(() => props.disabled || isStatic.value || props.schema.readOnly === true)
const embed = computed(() => props.schema.embed === true)
const clearable = computed(() => inputDateClearable(props.schema))
const closeOnSelect = computed(() => inputDateCloseOnSelect(props.schema))
const inputForbid = computed(() => props.schema.inputForbid === true)
const placeholder = computed(() => filterTpl(inputDatePlaceholder(props.schema, env.translate), data.value))
const borderMode = computed(() => {
  const raw = String(props.schema.borderMode || 'full')
  return raw === 'half' || raw === 'none' ? raw : 'full'
})
const shortcuts = computed(() => resolveInputDateShortcuts(props.schema.shortcuts, data.value, new Date(), env.translate))
const weekStart = computed(() => calendarWeekStart(env.locale))
const schedules = computed(() => calendarSchedules(props.schema, data.value))
const effectiveSchedules = computed(() => (embed.value ? schedules.value : []))
const weeks = computed(() =>
  inputDateMonthCells(cursor.value.toDate(), new Date(), weekStart.value, effectiveSchedules.value),
)
const weekLanes = computed(() =>
  embed.value && largeMode.value
    ? weeks.value.map((week) => calendarWeekLanes(week, schedules.value, weekStart.value))
    : [],
)
const yearLabel = computed(() => calendarYearLabel(cursor.value.toDate(), env.translate))
const monthLabel = computed(() => calendarMonthLabel(cursor.value.toDate(), env.translate, env.locale))
const decade = computed(() => calendarDecade(cursor.value.toDate()))
const overlayContainer = computed(() => overlayContainerFrom(props.schema, env))
const isMobile = computed(() => {
  viewportTick.value
  return inputDateIsMobile(props.schema, env)
})
const mobileCalendarMode = computed(() => (props.schema.mobileCalendarMode === 'calendar' ? 'calendar' : 'picker'))
const useMobileCalendar = computed(
  () =>
    isMobile.value &&
    mobileCalendarMode.value === 'calendar' &&
    !embed.value &&
    ['days', 'months', 'quarters'].includes(viewMode.value),
)
const mobileViewMode = computed<'days' | 'months' | 'quarters'>(() =>
  viewMode.value === 'quarters' ? 'quarters' : viewMode.value === 'months' ? 'months' : 'days',
)
const mobileCalendarTitle = computed(() => {
  if (typeof props.schema.label === 'string' && props.schema.label) return props.schema.label
  return env.translate('Calendar.datepicker')
})
const pickerPack = computed(() =>
  inputDatePickerColumns(pickerDraft.value, props.schema, data.value, undefined, env.translate),
)
const panelCursor = computed(() => cursor.value.toDate())
const activeValue = computed(() => (draftDate.value?.isValid() ? draftDate.value : parsed.value))
const selectedIso = computed(() => {
  const date = confirmMode.value ? draftDate.value : parsed.value
  return date && date.isValid() ? date.format('YYYY-MM-DD') : ''
})
const confirmMode = computed(
  () =>
    props.schema.closeOnSelect === false &&
    Boolean(timeFormat.value) &&
    !embed.value &&
    !isMobile.value,
)
const canConfirmDraft = computed(() => {
  if (!draftDate.value?.isValid()) return false
  if (!parsed.value?.isValid()) return true
  return !draftDate.value.isSame(parsed.value, 'second')
})
const minMax = computed(() => inputDateMinMax(props.schema, data.value))
const inputValue = computed(() => {
  if (editing.value) return draft.value
  if (confirmMode.value && open.value && draftDate.value?.isValid()) {
    return formatInputDate(draftDate.value, inputDateDisplayFormat(props.schema), false, env.locale)
  }
  return displayText.value
})
const showClear = computed(() => clearable.value && !locked.value && current.value != null && current.value !== '')
const formItemSchema = computed(() => {
  if (isStatic.value && formItemStaticSchema(props.schema)) return props.schema
  return { ...props.schema, static: false }
})
const inputControlClass = computed(() =>
  cn(
    'vamis-text-control__input',
    `vamis-text-control__input--${borderMode.value}`,
    resolveClassName(props.schema.inputControlClassName, data.value),
  ),
)
const nativeClass = computed(() =>
  cn('vamis-text-control__native', resolveClassName(props.schema.nativeInputClassName, data.value)),
)

function write(next: unknown) {
  if (name.value) fieldApi.setValue(name.value, next)
}

function syncCursor(date?: Dayjs) {
  cursor.value = date?.isValid() ? date.clone() : dayjs()
}

async function emitEvent(type: string, value: unknown, native?: Event) {
  const payload = {
    ...data.value,
    value,
    ...(name.value ? { [name.value]: value } : {}),
  }
  const event = createVamisEvent(type, payload, native)
  await runOnEvent(props.schema, type, {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  return !event.prevented
}

async function commit(next: string, close = false) {
  if (!(await emitEvent('change', next))) return false
  write(next)
  if (close && closeOnSelect.value && !embed.value) open.value = false
  return true
}

function cellDisabled(cell: CalendarCell) {
  return isInputDateDisabled(dayjs(cell.date), props.schema, data.value, env.trusted === true)
}

function monthDisabled(year: number, month: number) {
  return isInputDateMonthDisabled(year, month, props.schema, data.value, env.trusted === true)
}

function quarterDisabled(year: number, quarter: number) {
  return isInputDateQuarterDisabled(year, quarter, props.schema, data.value, env.trusted === true)
}

function yearDisabled(year: number) {
  return isInputDateYearDisabled(year, props.schema, data.value, env.trusted === true)
}

function parseStored(raw: string): Dayjs | undefined {
  return parseInputDateValue(raw, props.schema, data.value)
}

async function commitSelectionDate(date: Dayjs, keep?: Dayjs) {
  const stored = pickInputDateValue(date, props.schema, keep)
  const next = parseStored(stored) || date.clone()
  if (confirmMode.value) {
    draftDate.value = next
    syncCursor(date)
    return true
  }
  const close = closeOnSelect.value && !showsTime.value && !embed.value
  if (!(await commit(stored, close))) return false
  draftDate.value = next
  syncCursor(date)
  return true
}

async function pickDay(cell: CalendarCell) {
  if (locked.value || cellDisabled(cell)) return
  const picked = dayjs(cell.date)
  const keep = showsTime.value ? draftDate.value || activeValue.value : activeValue.value
  await commitSelectionDate(picked, keep)
}

async function pickShortcut(date: Dayjs) {
  if (locked.value) return
  let target = date.clone()
  if (minMax.value.min && target.isBefore(minMax.value.min, 'second')) target = minMax.value.min.clone()
  if (minMax.value.max && target.isAfter(minMax.value.max, 'second')) target = minMax.value.max.clone()
  const picked = pickInputDateValue(target, props.schema, parsed.value)
  const next = parseStored(picked) || target.clone()
  const close = closeOnSelect.value && !showsTime.value && !embed.value
  if (!(await commit(picked, close))) return
  draftDate.value = next
  syncCursor(target)
}

async function pickTime(unit: InputDateTimeUnit, raw: number) {
  if (locked.value) return
  const base = (
    timeOnly.value || confirmMode.value ? draftDate.value : activeValue.value
  ) || draftDate.value || parsed.value || cursor.value
  let next = (base?.isValid() ? base : cursor.value).clone()
  const constraints = normalizeTimeConstraints(props.schema.timeConstraints)
  const value = clampInputDateTime(unit, raw, constraints)
  if (unit === 'hours') next = next.hour(value)
  else if (unit === 'minutes') next = next.minute(value)
  else next = next.second(value)
  if (confirmMode.value || (timeOnly.value && !embed.value)) {
    draftDate.value = next
    return
  }
  const stored = storeInputDateValue(next, props.schema)
  if (await commit(stored, false)) {
    draftDate.value = parseStored(stored) || next
    if (timeOnly.value) syncCursor(next)
  }
}

function nearestTimeValue(unit: InputDateTimeUnit, target: number): number {
  const options = inputDateTimeOptions(unit, props.schema.timeConstraints).map((text) => Number(text))
  if (!options.length) return target
  let best = options[0]
  let min = Math.abs(best - target)
  for (const option of options) {
    const diff = Math.abs(option - target)
    if (diff < min) {
      min = diff
      best = option
    }
  }
  return best
}

async function pickNow() {
  if (locked.value) return
  const now = dayjs()
  const hour = nearestTimeValue('hours', now.hour())
  const minute = nearestTimeValue('minutes', now.minute())
  const second = nearestTimeValue('seconds', now.second())
  const base = timeOnly.value ? now : draftDate.value?.isValid() ? draftDate.value : now
  const next = base.clone().hour(hour).minute(minute).second(second)
  if (confirmMode.value) {
    draftDate.value = next
    return
  }
  const stored = storeInputDateValue(next, props.schema)
  if (timeOnly.value) {
    if (embed.value) {
      if (await commit(stored, false)) draftDate.value = next
      return
    }
    if (await commit(stored, true)) {
      draftDate.value = next
      open.value = false
    }
    return
  }
  if (await commit(stored, false)) draftDate.value = next
}

async function confirmTime() {
  if (locked.value) return
  const next = draftDate.value
  if (!next?.isValid()) return
  const stored = storeInputDateValue(next, props.schema)
  if (await commit(stored, true)) open.value = false
}

async function confirmDraft() {
  if (locked.value || !canConfirmDraft.value) return
  let next = draftDate.value!.clone()
  if (minMax.value.min && next.isBefore(minMax.value.min, 'second')) next = minMax.value.min.clone()
  if (minMax.value.max && next.isAfter(minMax.value.max, 'second')) next = minMax.value.max.clone()
  const stored = storeInputDateValue(next, props.schema)
  if (await commit(stored, true)) open.value = false
}

function cancelDraft() {
  open.value = false
  draftDate.value = parsed.value?.clone() || cursor.value.clone()
  mobileStart.value = parsed.value?.clone()
  mobileEnd.value = undefined
  syncCursor(parsed.value)
}

function shiftMonth(delta: number) {
  cursor.value = cursor.value.clone().add(delta, 'month')
}
function shiftYear(delta: number) {
  cursor.value = cursor.value.clone().add(delta, 'year')
}
function openYearView() {
  panelView.value = 'years'
}
function openMonthView() {
  panelView.value = 'months'
}

async function pickYear(year: number) {
  if (locked.value || yearDisabled(year)) return
  if (baseView.value === 'years') {
    const base =
      (confirmMode.value ? draftDate.value : parsed.value) ||
      (parsed.value ? draftDate.value : cursor.value.startOf('month')) ||
      cursor.value.startOf('month')
    await commitSelectionDate(base.clone().year(year), base)
    return
  }
  cursor.value = cursor.value.clone().year(year)
  panelView.value = baseView.value === 'months' ? 'months' : baseView.value === 'quarters' ? 'quarters' : 'months'
}

async function pickMonth(month: number) {
  if (locked.value || monthDisabled(cursor.value.year(), month)) return
  if (baseView.value === 'months') {
    const base =
      (confirmMode.value ? draftDate.value : parsed.value) ||
      (parsed.value ? draftDate.value : cursor.value.startOf('month')) ||
      cursor.value.startOf('month')
    await commitSelectionDate(base.clone().month(month), base)
    return
  }
  cursor.value = cursor.value.clone().month(month)
  panelView.value = 'days'
}

async function pickQuarter(quarter: number) {
  if (locked.value || baseView.value !== 'quarters') return
  if (quarterDisabled(cursor.value.year(), quarter)) return
  const base =
    (confirmMode.value ? draftDate.value : parsed.value) ||
    (parsed.value ? draftDate.value : cursor.value.startOf('month')) ||
    cursor.value.startOf('month')
  let next = dayjsStartOfQuarter(cursor.value).month((quarter - 1) * 3)
  next = next.date(Math.min(base.date(), next.daysInMonth()))
  if (showsTime.value) next = next.hour(base.hour()).minute(base.minute()).second(base.second())
  await commitSelectionDate(next, base)
}

function seedPicker() {
  pickerDraft.value = parsed.value?.clone() || dayjs()
}

function onPickerValues(next: number[]) {
  const types = pickerPack.value.types
  const date = inputDateFromPickerValues(next, types, pickerDraft.value)
  const pack = inputDatePickerColumns(date, props.schema, data.value, undefined, env.translate)
  pickerDraft.value = inputDateFromPickerValues(pack.values, pack.types, date)
}

async function confirmPicker() {
  if (locked.value) return
  const { values, types } = pickerPack.value
  let date = inputDateFromPickerValues(values, types, pickerDraft.value)
  if (minMax.value.min && date.isBefore(minMax.value.min, 'second')) date = minMax.value.min.clone()
  if (minMax.value.max && date.isAfter(minMax.value.max, 'second')) date = minMax.value.max.clone()
  const stored = showsTime.value
    ? storeInputDateValue(date, props.schema)
    : pickInputDateValue(date, props.schema, parsed.value)
  if (await commit(stored, true)) open.value = false
}

async function confirmMobileCalendar(payload: { start?: Dayjs; end?: Dayjs }) {
  if (locked.value) return
  let next = payload.start || mobileStart.value
  if (!next?.isValid()) return
  if (minMax.value.min && next.isBefore(minMax.value.min, 'second')) next = minMax.value.min.clone()
  if (minMax.value.max && next.isAfter(minMax.value.max, 'second')) next = minMax.value.max.clone()
  const stored = storeInputDateValue(next, props.schema)
  if (await commit(stored, true)) open.value = false
}

async function pickMobileShortcut(date: Dayjs) {
  let target = date.clone()
  if (minMax.value.min && target.isBefore(minMax.value.min, 'second')) target = minMax.value.min.clone()
  if (minMax.value.max && target.isAfter(minMax.value.max, 'second')) target = minMax.value.max.clone()
  mobileStart.value = target
  if (closeOnSelect.value) {
    await confirmMobileCalendar({ start: target })
  }
}

function openPanel() {
  if (locked.value || embed.value) return
  open.value = true
  syncCursor(parsed.value)
  panelView.value = baseView.value
  draftDate.value = parsed.value?.clone() || cursor.value.clone()
  mobileStart.value = parsed.value?.clone()
  mobileEnd.value = undefined
  seedPicker()
}

function toggleOpen() {
  if (locked.value || embed.value) return
  if (open.value) {
    cancelDraft()
    return
  }
  openPanel()
}

async function onFocus(event: FocusEvent) {
  focused.value = true
  if (!embed.value && !locked.value && !open.value) openPanel()
  await emitEvent('focus', current.value, event)
}

async function onBlur(event: FocusEvent) {
  focused.value = false
  if (editing.value) {
    editing.value = false
    const typed = parseTypedInputDate(draft.value, props.schema, data.value)
    if (typed) {
      const next = storeInputDateValue(typed, props.schema)
      await commit(next, false)
      draftDate.value = parsed.value?.clone() || typed
    } else if (!draft.value.trim() && clearable.value) {
      await commit('', false)
    }
    draft.value = ''
  }
  await emitEvent('blur', current.value, event)
}

function onInput(event: Event) {
  if (inputForbid.value || locked.value) return
  editing.value = true
  draft.value = (event.target as HTMLInputElement).value
}

async function clearValue() {
  if (locked.value) return
  if (!(await emitEvent('change', ''))) return
  write('')
  cancelDraft()
}

async function resetValue() {
  const raw = inputDateResetValue(props.schema, pristine.value)
  const date = parseInputDateValue(raw, props.schema, data.value)
  const next = date ? storeInputDateValue(date, props.schema) : raw ?? ''
  if (!(await emitEvent('change', next))) return
  write(next)
  draftDate.value = date?.clone() || cursor.value.clone()
  mobileStart.value = date?.clone()
  syncCursor(date)
}

function focus() {
  inputEl.value?.focus()
}

function setData(values: Record<string, unknown>, _replace?: boolean) {
  const raw = inputDateSetDataValue(values, name.value)
  if (raw === undefined) return
  const date = parseInputDateValue(raw, props.schema, data.value)
  const next = date ? storeInputDateValue(date, props.schema) : raw == null ? '' : raw
  write(next)
  draftDate.value = date?.clone()
  syncCursor(date)
}

async function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  const type = action?.actionType
  if (type === 'clear') {
    write('')
    cancelDraft()
    return
  }
  if (type === 'reset') {
    const raw = inputDateResetValue(props.schema, pristine.value)
    const date = parseInputDateValue(raw, props.schema, data.value)
    write(date ? storeInputDateValue(date, props.schema) : raw ?? '')
    return
  }
  if (type === 'setValue') {
    setData({ value: action.args?.value ?? action.value })
    return
  }
  if (type === 'focus') await nextTick(focus)
}

async function openSchedule(cell: CalendarCell, event?: Event) {
  event?.stopPropagation()
  if (!cell.events.length) return
  const payload = calendarSchedulePayload(cell.events, cell.date)
  const action = calendarScheduleAction(props.schema, env.translate) as ActionSchema
  await runAction(action, {
    env,
    data: { ...data.value, ...payload },
    overlay,
    scoped,
  })
}

function onRootKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    event.stopPropagation()
    cancelDraft()
    return
  }
  if (event.key === ' ' || event.key === 'Enter') {
    const target = event.target as HTMLElement | null
    if (target === inputEl.value) return
    if (target && ['INPUT', 'BUTTON', 'SELECT', 'A', 'TEXTAREA'].includes(target.tagName)) return
    event.preventDefault()
    if (open.value) cancelDraft()
    else toggleOpen()
  }
}

function onDocKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    cancelDraft()
  }
}

function makeApi(apiName: string) {
  return {
    name: apiName,
    setData,
    doAction,
    getValue: () => current.value,
    getData: () => (name.value ? { value: current.value, [name.value]: current.value } : { value: current.value }),
  }
}

const apis = [
  props.schema.id ? makeApi(String(props.schema.id)) : null,
  name.value && name.value !== String(props.schema.id || '') ? makeApi(name.value) : null,
].filter(Boolean) as ReturnType<typeof makeApi>[]
for (const api of apis) scoped?.register(api)

function normalizeInitial() {
  const raw = current.value ?? props.schema.value
  if (raw == null || raw === '') return
  const date = parseInputDateValue(raw, props.schema, data.value)
  if (!date) return
  const stored = storeInputDateValue(date, props.schema)
  if (stored !== '' && String(raw) !== stored) write(stored)
}

onMounted(() => {
  normalizeInitial()
  pristine.value = name.value ? fieldApi.getValue(name.value) : props.schema.value
  syncCursor(parsed.value)
  panelView.value = baseView.value
  draftDate.value = parsed.value?.clone() || cursor.value.clone()
  if (typeof document !== 'undefined') document.addEventListener('keydown', onDocKeydown)
  if (typeof window === 'undefined' || !window.matchMedia) return
  media = window.matchMedia('(max-width: 768px)')
  onMedia = () => {
    viewportTick.value += 1
  }
  media.addEventListener('change', onMedia)
})
onBeforeUnmount(() => {
  for (const api of apis) scoped?.unregister(api)
  if (typeof document !== 'undefined') document.removeEventListener('keydown', onDocKeydown)
  if (media && onMedia) media.removeEventListener('change', onMedia)
})

watch(
  () => parsed.value?.format('YYYY-MM-DD'),
  () => {
    if (!open.value) {
      syncCursor(parsed.value)
      draftDate.value = parsed.value?.clone() || cursor.value.clone()
      mobileStart.value = parsed.value?.clone()
    } else if (embed.value) {
      draftDate.value = parsed.value?.clone() || draftDate.value
    }
  },
)
watch(
  () => baseView.value,
  (view) => {
    if (!open.value) panelView.value = view
  },
)
</script>

<template>
  <FormItem :schema="formItemSchema">
    <span v-if="isStatic" class="vamis-form-static">{{ displayText || '-' }}</span>
    <div
      v-else
      ref="rootEl"
      class="vamis-date-picker vamis-text-control"
      :class="{
        'is-focused': focused || open,
        'is-disabled': locked,
        'is-embed': embed,
        'is-mobile': isMobile,
        'is-time': timeOnly,
        'is-datetime': showsTime && !timeOnly,
      }"
      :tabindex="locked ? undefined : 0"
      data-slot="input-date"
      @keydown="onRootKeydown"
    >
      <div
        v-if="!embed"
        :class="inputControlClass"
        @click="openPanel"
      >
        <input
          ref="inputEl"
          :value="inputValue"
          type="text"
          :name="schema.name"
          :placeholder="placeholder"
          :disabled="locked"
          :readonly="isMobile || inputForbid"
          :class="nativeClass"
          autocomplete="off"
          @input="onInput"
          @focus="onFocus"
          @blur="onBlur"
        >
        <button
          v-if="showClear"
          type="button"
          class="vamis-select__clear"
          :aria-label="env.translate('clear')"
          @mousedown.prevent
          @click.stop="clearValue"
        >
          <VamisClear />
        </button>
        <span class="vamis-date-picker__icon" aria-hidden="true" @click.stop="toggleOpen">
          <VamisIcon :name="timeOnly ? 'clock' : 'calendar'" width="14" height="14" />
        </span>
      </div>

      <div
        v-if="embed"
        class="vamis-date-picker__popover is-embed"
        :class="{ 'is-datetime': showsTime && !timeOnly, 'is-time': timeOnly }"
      >
        <div v-if="showsTime && !timeOnly" class="vamis-date-picker__datetime">
          <DateCalendarPanel
            :framed="false"
            :cursor="panelCursor"
            :view="panelView"
            :weeks="weeks"
            :week-lanes="weekLanes"
            :year-label="yearLabel"
            :month-label="monthLabel"
            :decade="decade"
            :selected-iso="selectedIso"
            :disabled-iso="cellDisabled"
            :disabled-month="monthDisabled"
            :disabled-quarter="quarterDisabled"
            :disabled-year="yearDisabled"
            :large="largeMode"
            @shift-month="shiftMonth"
            @shift-year="shiftYear"
            @pick-year="pickYear"
            @pick-month="pickMonth"
            @pick-quarter="pickQuarter"
            @pick-day="pickDay"
            @open-year="openYearView"
            @open-month="openMonthView"
            @open-schedule="openSchedule"
          />
          <DatePanelTime
            :date="activeValue"
            :fallback="cursor"
            :time-format="timeFormat"
            :constraints="schema.timeConstraints"
            :disabled="locked"
            :time-only="false"
            @pick="pickTime"
          />
        </div>
        <DateCalendarPanel
            :framed="false"
          v-else-if="!timeOnly"
          :cursor="panelCursor"
          :view="panelView"
          :weeks="weeks"
          :week-lanes="weekLanes"
          :year-label="yearLabel"
          :month-label="monthLabel"
          :decade="decade"
          :selected-iso="selectedIso"
          :disabled-iso="cellDisabled"
          :disabled-month="monthDisabled"
          :disabled-quarter="quarterDisabled"
          :disabled-year="yearDisabled"
          :large="largeMode"
          @shift-month="shiftMonth"
          @shift-year="shiftYear"
          @pick-year="pickYear"
          @pick-month="pickMonth"
          @pick-quarter="pickQuarter"
          @pick-day="pickDay"
          @open-year="openYearView"
          @open-month="openMonthView"
          @open-schedule="openSchedule"
        />
        <DatePanelTime
          v-else
          :date="activeValue"
          :fallback="cursor"
          :time-format="timeFormat"
          :constraints="schema.timeConstraints"
          :disabled="locked"
          :time-only="true"
          @pick="pickTime"
          @now="pickNow"
        />
      </div>

      <CalendarMobileSheet
        v-else-if="isMobile && useMobileCalendar"
        :show="open"
        :title="mobileCalendarTitle"
        :container="overlayContainer"
        :panel-class="`is-${mobileViewMode}`"
        @close="cancelDraft"
      >
        <CalendarMobilePanel
          mode="single"
          :view-mode="mobileViewMode"
          :start="mobileStart"
          :end="undefined"
          :default-date="parsed"
          :min-date="minMax.min"
          :max-date="minMax.max"
          :time-format="showsTime ? timeFormat : ''"
          :constraints="schema.timeConstraints"
          @update:start="mobileStart = $event"
          @confirm="confirmMobileCalendar"
        >
          <template #footer-extra>
            <ul v-if="shortcuts.length" class="vamis-date-picker__shortcuts vamis-date-mobile__shortcuts">
              <li v-for="item in shortcuts" :key="item.key || item.label" class="vamis-date-picker__shortcut-item">
                <a href="javascript:void(0)" class="vamis-date-picker__shortcut" @click.prevent="pickMobileShortcut(item.date)">{{ item.label }}</a>
              </li>
            </ul>
          </template>
        </CalendarMobilePanel>
      </CalendarMobileSheet>

      <DatePickerSheet
        v-else-if="isMobile"
        :show="open"
        :title="pickerPack.title"
        :columns="pickerPack.columns"
        :values="pickerPack.values"
        :container="overlayContainer"
        @cancel="cancelDraft"
        @confirm="confirmPicker"
        @update:values="onPickerValues"
      />

      <VamisOverlay
        v-else
        :show="open"
        :target="rootEl"
        :container="overlayContainer"
        :gap="4"
        layer-class="vamis-date-picker__layer vamis-overlay--popover"
        @outside="cancelDraft"
      >
        <div
          class="vamis-date-picker__popover"
          :class="{
            'is-datetime': showsTime && !timeOnly,
            'is-time': timeOnly && !embed,
            'is-confirm': confirmMode,
          }"
        >
          <ul v-if="shortcuts.length" class="vamis-date-picker__shortcuts">
            <li v-for="item in shortcuts" :key="item.key || item.label" class="vamis-date-picker__shortcut-item">
              <a href="javascript:void(0)" class="vamis-date-picker__shortcut" @mousedown.prevent @click.prevent="pickShortcut(item.date)">{{ item.label }}</a>
            </li>
          </ul>
          <div v-if="showsTime && !timeOnly" class="vamis-date-picker__datetime">
            <DateCalendarPanel
              :framed="false"
              :cursor="panelCursor"
              :view="panelView"
              :weeks="weeks"
              :year-label="yearLabel"
              :month-label="monthLabel"
              :decade="decade"
              :selected-iso="selectedIso"
              :disabled-iso="cellDisabled"
              :disabled-month="monthDisabled"
              :disabled-quarter="quarterDisabled"
              :disabled-year="yearDisabled"
              @shift-month="shiftMonth"
              @shift-year="shiftYear"
              @pick-year="pickYear"
              @pick-month="pickMonth"
              @pick-quarter="pickQuarter"
              @pick-day="pickDay"
              @open-year="openYearView"
              @open-month="openMonthView"
            />
            <DatePanelTime
              :date="activeValue"
              :fallback="cursor"
              :time-format="timeFormat"
              :constraints="schema.timeConstraints"
              :disabled="locked"
              :time-only="false"
              @pick="pickTime"
            />
          </div>
          <DateCalendarPanel
            v-else-if="!timeOnly"
            :framed="false"
            :cursor="panelCursor"
            :view="panelView"
            :weeks="weeks"
            :year-label="yearLabel"
            :month-label="monthLabel"
            :decade="decade"
            :selected-iso="selectedIso"
            :disabled-iso="cellDisabled"
            :disabled-month="monthDisabled"
            :disabled-quarter="quarterDisabled"
            :disabled-year="yearDisabled"
            @shift-month="shiftMonth"
            @shift-year="shiftYear"
            @pick-year="pickYear"
            @pick-month="pickMonth"
            @pick-quarter="pickQuarter"
            @pick-day="pickDay"
            @open-year="openYearView"
            @open-month="openMonthView"
          />
          <DatePanelTime
            v-else
            :date="activeValue"
            :fallback="cursor"
            :time-format="timeFormat"
            :constraints="schema.timeConstraints"
            :disabled="locked"
            :time-only="true"
            :required-confirm="!confirmMode"
            @pick="pickTime"
            @now="pickNow"
            @confirm="confirmTime"
          />
          <div v-if="confirmMode" class="vamis-date-range__actions vamis-date-picker__actions">
            <Button size="sm" variant="outline" type="button" @click="cancelDraft">{{ env.translate('cancel') }}</Button>
            <Button
              size="sm"
              class="vamis-date-range__confirm"
              type="button"
              :disabled="!canConfirmDraft"
              @click="confirmDraft"
            >{{ env.translate('confirm') }}</Button>
          </div>
        </div>
      </VamisOverlay>
    </div>
  </FormItem>
</template>
