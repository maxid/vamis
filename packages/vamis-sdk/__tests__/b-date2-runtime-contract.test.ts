// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

type Row = { type: string; value?: unknown; sameName?: unknown; native: boolean }
const rows: Row[] = []
let preventChange = false
registerAction('bDate2Capture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  rows.push({
    type: event.type,
    value: (event.data as Record<string, unknown> | undefined)?.value,
    sameName: (event.data as Record<string, unknown> | undefined)?.d,
    native: !!(event.context as Record<string, unknown> | undefined)?.nativeEvent,
  })
  if (event.type === 'change' && preventChange) event.preventDefault()
})

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []
afterEach(async () => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  rows.length = 0
  preventChange = false
  await nextTick()
  document.body.innerHTML = ''
})

function dispose(item: { scoped: ReturnType<typeof embed>; host: HTMLElement }) {
  const index = mounts.indexOf(item)
  if (index >= 0) mounts.splice(index, 1)
  item.scoped.unmount()
  item.host.remove()
}

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function setInputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function click(el: Element | null | undefined) {
  if (!el) throw new Error('expected element to click')
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}

function mountField(field: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, {
    type: 'page',
    body: [
      {
        type: 'form',
        name: 'rangeForm',
        wrapWithPanel: false,
        body: [
          {
            name: 'd',
            ...field,
            onEvent: {
              change: { actions: [{ actionType: 'bDate2Capture' }] },
              focus: { actions: [{ actionType: 'bDate2Capture' }] },
              blur: { actions: [{ actionType: 'bDate2Capture' }] },
              click: { actions: [{ actionType: 'bDate2Capture' }] },
              mouseenter: { actions: [{ actionType: 'bDate2Capture' }] },
              mouseleave: { actions: [{ actionType: 'bDate2Capture' }] },
            },
          },
        ],
      },
    ],
  })
  const item = { scoped, host }
  mounts.push(item)
  const form = () => scoped.getComponentByName('rangeForm') as unknown as { getData?: () => Record<string, unknown>; setValue?: (k: string, v: unknown) => void }
  return { ...item, form, data: () => form().getData?.() || {} }
}

function rangeInputs(host: HTMLElement) {
  return Array.from(host.querySelectorAll<HTMLInputElement>('[data-slot="input-date-range"] input'))
}

async function openPopover(host: HTMLElement) {
  const inputs = rangeInputs(host)
  click(inputs[0])
  await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeTruthy())
  return document.querySelector('.vamis-date-range__popover') as HTMLElement
}

function dayCell(cal: Element, day: string) {
  const cell = Array.from(cal.querySelectorAll('td')).find(
    (td) => !td.classList.contains('is-other') && (td.textContent || '').trim() === day,
  )
  if (!cell) throw new Error(`day cell ${day} not found`)
  return cell
}

describe('B-Date2 runtime contract events, payload and prevented write', () => {
  it('emits focus/change/blur once with formatted value, blocks write on prevented change, and bubbles host mouse events once', async () => {
    const { host, data } = mountField({
      type: 'input-date-range',
      valueFormat: 'YYYY-MM-DD',
      displayFormat: 'YYYY-MM-DD',
      value: '2021-12-01,2021-12-10',
    })
    await flush()
    const inputs = rangeInputs(host)
    expect(inputs).toHaveLength(2)
    expect(inputs.map((i) => i.value)).toEqual(['2021-12-01', '2021-12-10'])

    rows.length = 0
    inputs[0].dispatchEvent(new FocusEvent('focus'))
    await flush()
    expect(rows).toEqual([
      { type: 'focus', value: '2021-12-01,2021-12-10', sameName: '2021-12-01,2021-12-10', native: true },
    ])

    rows.length = 0
    setInputValue(inputs[0], '2021-12-05')
    await flush()
    expect(rows.filter((r) => r.type === 'change')).toEqual([
      { type: 'change', value: '2021-12-05,2021-12-10', sameName: '2021-12-05,2021-12-10', native: false },
    ])
    expect(data().d).toBe('2021-12-05,2021-12-10')
    rows.length = 0
    inputs[0].dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(rows).toEqual([
      { type: 'blur', value: '2021-12-05,2021-12-10', sameName: '2021-12-05,2021-12-10', native: true },
    ])

    preventChange = true
    rows.length = 0
    setInputValue(inputs[0], '2021-12-06')
    await flush()
    expect(rows.filter((r) => r.type === 'change')).toEqual([
      { type: 'change', value: '2021-12-06,2021-12-10', sameName: '2021-12-06,2021-12-10', native: false },
    ])
    expect(data().d).toBe('2021-12-05,2021-12-10')
    preventChange = false

    rows.length = 0
    const node = inputs[0].closest('.vamis-node') as HTMLElement
    expect(node).toBeTruthy()
    node.dispatchEvent(new MouseEvent('mouseenter'))
    node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    node.dispatchEvent(new MouseEvent('mouseleave'))
    await flush(5)
    expect(rows.map((r) => r.type)).toEqual(['mouseenter', 'click', 'mouseleave'])
    expect(rows.every((r) => r.native)).toBe(true)
  }, 60000)

  it('emits array payloads for joinValues:false, delimiter joined values and extraName two-field writes', async () => {
    const array = mountField({
      type: 'input-date-range',
      valueFormat: 'YYYY-MM-DD',
      displayFormat: 'YYYY-MM-DD',
      joinValues: false,
      value: ['2021-12-01', '2021-12-10'],
    })
    await flush()
    let inputs = rangeInputs(array.host)
    expect(inputs.map((i) => i.value)).toEqual(['2021-12-01', '2021-12-10'])
    rows.length = 0
    inputs[1].dispatchEvent(new FocusEvent('focus'))
    await flush()
    expect(rows).toEqual([
      {
        type: 'focus',
        value: ['2021-12-01', '2021-12-10'],
        sameName: ['2021-12-01', '2021-12-10'],
        native: true,
      },
    ])
    rows.length = 0
    setInputValue(inputs[1], '2021-12-12')
    await flush()
    expect(rows.filter((r) => r.type === 'change')).toEqual([
      {
        type: 'change',
        value: ['2021-12-01', '2021-12-12'],
        sameName: ['2021-12-01', '2021-12-12'],
        native: false,
      },
    ])
    expect(array.data().d).toEqual(['2021-12-01', '2021-12-12'])
    dispose(array)

    const split = mountField({
      type: 'input-date-range',
      valueFormat: 'YYYY-MM-DD',
      displayFormat: 'YYYY-MM-DD',
      delimiter: '~',
      value: '2021-12-01~2021-12-10',
    })
    await flush()
    inputs = rangeInputs(split.host)
    expect(inputs.map((i) => i.value)).toEqual(['2021-12-01', '2021-12-10'])
    rows.length = 0
    setInputValue(inputs[0], '2021-12-03')
    await flush()
    expect(rows.filter((r) => r.type === 'change')).toEqual([
      { type: 'change', value: '2021-12-03~2021-12-10', sameName: '2021-12-03~2021-12-10', native: false },
    ])
    expect(split.data().d).toBe('2021-12-03~2021-12-10')
    dispose(split)

    const extra = mountField({
      type: 'input-date-range',
      valueFormat: 'YYYY-MM-DD',
      displayFormat: 'YYYY-MM-DD',
      delimiter: '~',
      extraName: 'end',
    })
    await flush()
    extra.form().setValue?.('d', '2021-12-01')
    extra.form().setValue?.('end', '2021-12-10')
    await flush()
    inputs = rangeInputs(extra.host)
    expect(inputs.map((i) => i.value)).toEqual(['2021-12-01', '2021-12-10'])
    rows.length = 0
    setInputValue(inputs[0], '2021-12-03')
    await flush()
    expect(rows.filter((r) => r.type === 'change')).toEqual([
      { type: 'change', value: '2021-12-03~2021-12-10', sameName: '2021-12-03~2021-12-10', native: false },
    ])
    expect(extra.data().d).toBe('2021-12-03')
    expect(extra.data().end).toBe('2021-12-10')
    dispose(extra)
  }, 60000)

  it('emits one formatted change per type for all six range types and keeps clear change payload in sync with the store', async () => {
    const cases = [
      {
        type: 'input-date-range',
        valueFormat: 'YYYY-MM-DD',
        displayFormat: 'YYYY-MM-DD',
        value: '2021-12-01,2021-12-10',
        typed: '2021-12-15',
        expected: '2021-12-15,2021-12-10',
      },
      {
        type: 'input-datetime-range',
        valueFormat: 'YYYY-MM-DD HH:mm',
        displayFormat: 'YYYY-MM-DD HH:mm',
        value: '2021-12-11 09:30,2021-12-12 10:30',
        typed: '2021-12-15 11:45',
        expected: '2021-12-15 11:45,2021-12-12 10:30',
      },
      {
        type: 'input-month-range',
        valueFormat: 'YYYY-MM',
        displayFormat: 'YYYY-MM',
        value: '2021-03,2021-06',
        typed: '2021-04',
        expected: '2021-04,2021-06',
      },
      {
        type: 'input-quarter-range',
        valueFormat: 'YYYY-MM',
        displayFormat: 'YYYY-MM',
        value: '2021-03,2021-06',
        typed: '2021-04',
        expected: '2021-04,2021-06',
      },
      {
        type: 'input-time-range',
        valueFormat: 'HH:mm',
        displayFormat: 'HH:mm',
        value: '09:30,10:30',
        typed: '10:45',
        expected: '10:45,10:30',
      },
      {
        type: 'input-year-range',
        valueFormat: 'YYYY',
        displayFormat: 'YYYY',
        value: '2021,2022',
        typed: '2024',
        expected: '2024,2022',
      },
    ]
    for (const item of cases) {
      rows.length = 0
      const mounted = mountField({
        type: item.type,
        valueFormat: item.valueFormat,
        displayFormat: item.displayFormat,
        value: item.value,
      })
      await flush()
      const inputs = rangeInputs(mounted.host)
      expect(inputs, item.type).toHaveLength(2)
      setInputValue(inputs[0], item.typed)
      await flush()
      expect(mounted.data().d, item.type).toBe(item.expected)
      expect(rows.filter((r) => r.type === 'change'), item.type).toEqual([
        { type: 'change', value: item.expected, sameName: item.expected, native: false },
      ])
      if (item.type === 'input-date-range') {
        rows.length = 0
        click(mounted.host.querySelector('.vamis-select__clear'))
        await flush()
        const changes = rows.filter((r) => r.type === 'change')
        expect(changes).toHaveLength(1)
        expect(changes[0].value).toBe(mounted.data().d)
        expect(changes.every((r) => !r.native)).toBe(true)
      }
      dispose(mounted)
    }
  }, 60000)

  it('enforces minDate/maxDate and minDuration/maxDuration windows on the start and end calendars', async () => {
    const bounded = mountField({
      type: 'input-date-range',
      valueFormat: 'YYYY-MM-DD',
      displayFormat: 'YYYY-MM-DD',
      value: '2021-12-10,2021-12-15',
      minDate: '2021-12-05',
      maxDate: '2021-12-20',
    })
    await flush()
    let popover = await openPopover(bounded.host)
    let startCal = popover.querySelector('.vamis-date-range__cal.is-start')!
    let endCal = popover.querySelector('.vamis-date-range__cal.is-end')!
    expect(startCal, 'start calendar').toBeTruthy()
    expect(endCal, 'end calendar').toBeTruthy()
    expect(dayCell(startCal, '4').classList.contains('is-disabled')).toBe(true)
    expect(dayCell(startCal, '5').classList.contains('is-disabled')).toBe(false)
    expect(dayCell(startCal, '20').classList.contains('is-disabled')).toBe(false)
    expect(dayCell(startCal, '21').classList.contains('is-disabled')).toBe(true)
    expect(dayCell(endCal, '4').classList.contains('is-disabled')).toBe(true)
    expect(dayCell(endCal, '5').classList.contains('is-disabled')).toBe(false)
    expect(dayCell(endCal, '20').classList.contains('is-disabled')).toBe(false)
    expect(dayCell(endCal, '21').classList.contains('is-disabled')).toBe(true)
    dispose(bounded)

    const duration = mountField({
      type: 'input-date-range',
      valueFormat: 'YYYY-MM-DD',
      displayFormat: 'YYYY-MM-DD',
      value: '2021-12-10,2021-12-15',
      minDuration: '3days',
      maxDuration: '10days',
    })
    await flush()
    popover = await openPopover(duration.host)
    startCal = popover.querySelector('.vamis-date-range__cal.is-start')!
    endCal = popover.querySelector('.vamis-date-range__cal.is-end')!
    expect(dayCell(startCal, '4').classList.contains('is-disabled')).toBe(true)
    expect(dayCell(startCal, '5').classList.contains('is-disabled')).toBe(false)
    expect(dayCell(startCal, '12').classList.contains('is-disabled')).toBe(false)
    expect(dayCell(startCal, '13').classList.contains('is-disabled')).toBe(true)
    expect(dayCell(endCal, '12').classList.contains('is-disabled')).toBe(true)
    expect(dayCell(endCal, '13').classList.contains('is-disabled')).toBe(false)
    expect(dayCell(endCal, '20').classList.contains('is-disabled')).toBe(false)
    expect(dayCell(endCal, '21').classList.contains('is-disabled')).toBe(true)
    dispose(duration)
  }, 60000)

  it('applies disabledDate and transform functions, embed auto-commit and ranges-over-shortcuts precedence', async () => {
    const disabled = mountField({
      type: 'input-date-range',
      valueFormat: 'YYYY-MM-DD',
      displayFormat: 'YYYY-MM-DD',
      value: '2021-12-10,2021-12-15',
      disabledDate: (date: { date?: () => number }) => date.date?.() === 18,
    })
    await flush()
    let popover = await openPopover(disabled.host)
    expect(dayCell(popover.querySelector('.vamis-date-range__cal.is-start')!, '18').classList.contains('is-disabled')).toBe(true)
    expect(dayCell(popover.querySelector('.vamis-date-range__cal.is-end')!, '18').classList.contains('is-disabled')).toBe(true)
    expect(dayCell(popover.querySelector('.vamis-date-range__cal.is-end')!, '17').classList.contains('is-disabled')).toBe(false)
    dispose(disabled)

    const transformed = mountField({
      type: 'input-date-range',
      valueFormat: 'YYYY-MM-DD',
      displayFormat: 'YYYY-MM-DD',
      value: '2021-12-10,2021-12-15',
      transform: (value: { add?: (n: number, unit: string) => unknown }) => value.add?.(1, 'day'),
    })
    await flush()
    popover = await openPopover(transformed.host)
    click(dayCell(popover.querySelector('.vamis-date-range__cal.is-start')!, '11'))
    await flush()
    click(dayCell(popover.querySelector('.vamis-date-range__cal.is-end')!, '20'))
    await flush()
    click(popover.querySelector('.vamis-date-range__confirm'))
    await flush()
    expect(transformed.data().d).toBe('2021-12-12,2021-12-21')
    dispose(transformed)

    const embedded = mountField({
      type: 'input-date-range',
      valueFormat: 'YYYY-MM-DD',
      displayFormat: 'YYYY-MM-DD',
      embed: true,
    })
    await flush()
    const embedCals = embedded.host.querySelectorAll('.vamis-date-range__cal')
    expect(embedCals.length).toBeGreaterThanOrEqual(2)
    rows.length = 0
    click(dayCell(embedCals[0], '5'))
    await flush()
    expect(rows.filter((r) => r.type === 'change')).toEqual([])
    click(dayCell(embedCals[1], '15'))
    await flush()
    const embedChanges = rows.filter((r) => r.type === 'change')
    expect(embedChanges).toHaveLength(1)
    expect(String(embedChanges[0].value)).toMatch(/^\d{4}-\d{2}-05,\d{4}-\d{2}-15$/)
    expect(embedded.data().d).toBe(embedChanges[0].value)
    dispose(embedded)

    const preset = mountField({
      type: 'input-date-range',
      valueFormat: 'YYYY-MM-DD',
      displayFormat: 'YYYY-MM-DD',
      value: '2021-12-01,2021-12-10',
      ranges: [{ label: '范围优先', startDate: '2021-12-02', endDate: '2021-12-04' }],
      shortcuts: [{ label: '快捷备选', startDate: '2021-12-01', endDate: '2021-12-03' }],
    })
    await flush()
    popover = await openPopover(preset.host)
    const labels = [...popover.querySelectorAll('.vamis-date-range__ranger a')].map((a) => a.textContent?.trim())
    expect(labels).toEqual(['范围优先'])
    rows.length = 0
    click(popover.querySelector('.vamis-date-range__ranger a'))
    await flush()
    expect(rows.filter((r) => r.type === 'change')).toEqual([
      { type: 'change', value: '2021-12-02,2021-12-04', sameName: '2021-12-02,2021-12-04', native: false },
    ])
    expect(preset.data().d).toBe('2021-12-02,2021-12-04')
    expect(document.querySelector('.vamis-date-range__popover')).toBeNull()
    dispose(preset)
  }, 60000)

  it('falls back to format/inputFormat and accepts array/object initial values', async () => {
    const fallback = mountField({
      type: 'input-date-range',
      format: 'YYYY-MM-DD',
      inputFormat: 'YYYY/MM/DD',
      value: '2021-12-01,2021-12-10',
    })
    await flush()
    let inputs = rangeInputs(fallback.host)
    expect(inputs.map((i) => i.value)).toEqual(['2021/12/01', '2021/12/10'])
    rows.length = 0
    setInputValue(inputs[0], '2021/12/05')
    await flush()
    expect(rows.filter((r) => r.type === 'change')).toEqual([
      { type: 'change', value: '2021-12-05,2021-12-10', sameName: '2021-12-05,2021-12-10', native: false },
    ])
    dispose(fallback)

    const array = mountField({
      type: 'input-date-range',
      valueFormat: 'YYYY-MM-DD',
      displayFormat: 'YYYY-MM-DD',
      value: ['2021-12-01', '2021-12-10'],
    })
    await flush()
    inputs = rangeInputs(array.host)
    expect(inputs.map((i) => i.value)).toEqual(['2021-12-01', '2021-12-10'])
    rows.length = 0
    setInputValue(inputs[0], '2021-12-05')
    await flush()
    expect(rows.filter((r) => r.type === 'change')).toEqual([
      { type: 'change', value: '2021-12-05,2021-12-10', sameName: '2021-12-05,2021-12-10', native: false },
    ])
    dispose(array)

    const object = mountField({
      type: 'input-date-range',
      valueFormat: 'YYYY-MM-DD',
      displayFormat: 'YYYY-MM-DD',
      value: { start: '2021-12-01', end: '2021-12-10' },
    })
    await flush()
    inputs = rangeInputs(object.host)
    expect(inputs.map((i) => i.value)).toEqual(['2021-12-01', '2021-12-10'])
    dispose(object)
  }, 60000)
})
