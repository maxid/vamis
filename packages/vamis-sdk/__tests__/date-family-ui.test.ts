import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  document.documentElement.classList.remove('dark')
})

function mount(schema: unknown, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounts.push(scoped)
  return { host, scoped }
}

function click(el: Element | null | undefined) {
  if (!el) throw new Error('expected element to click')
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}

function byText(root: ParentNode, selector: string, text: string) {
  return [...root.querySelectorAll(selector)].find((el) => (el.textContent || '').trim() === text)
}

function formData(scoped: ReturnType<typeof embed>, name = 'dateForm') {
  const form = scoped.getComponentByName(name) as { getData?: () => Record<string, unknown> } | undefined
  return form?.getData?.() || {}
}

function dateForm(field: Record<string, unknown>, extraBody: unknown[] = []) {
  return {
    type: 'page',
    body: [
      {
        type: 'form',
        name: 'dateForm',
        wrapWithPanel: false,
        body: [{ ...field, name: field.name || 'd' }, ...extraBody],
      },
    ],
  }
}

function pickDay(host: ParentNode, text: string) {
  const cells = [...host.querySelectorAll('td:not(.is-other):not(.is-disabled)')].filter((td) =>
    (td.textContent || '').trim() === text,
  )
  click(cells[0])
}

describe('date family UI regressions', () => {
  it('input-date commits a picked day and closes; closeOnSelect:false stays open', async () => {
    const { host, scoped } = mount(
      dateForm({ type: 'input-date', label: '日期', format: 'YYYY-MM-DD', inputFormat: 'YYYY-MM-DD', value: '2021-12-10' }),
    )
    await nextTick()
    click(host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-picker__popover')).toBeTruthy())
    pickDay(document, '15')
    await vi.waitFor(() => expect(formData(scoped).d).toBe('2021-12-15'))
    expect(document.querySelector('.vamis-date-picker__popover')).toBeNull()

    const stay = mount(
      dateForm({
        type: 'input-date',
        label: '日期',
        format: 'YYYY-MM-DD',
        inputFormat: 'YYYY-MM-DD',
        value: '2021-12-10',
        closeOnSelect: false,
      }),
    )
    await nextTick()
    click(stay.host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-picker__popover')).toBeTruthy())
    pickDay(document, '15')
    await vi.waitFor(() => expect(formData(stay.scoped).d).toBe('2021-12-15'))
    expect(document.querySelector('.vamis-date-picker__popover')).toBeTruthy()
    pickDay(document, '16')
    await vi.waitFor(() => expect(formData(stay.scoped).d).toBe('2021-12-16'))
    expect(document.querySelector('.vamis-date-picker__popover')).toBeTruthy()
  })

  it('input-datetime confirm mode stages input text and Cancel reverts / Confirm writes', async () => {
    const { host, scoped } = mount(
      dateForm(
        {
          type: 'input-datetime',
          label: '日期时间',
          format: 'YYYY-MM-DD HH:mm',
          inputFormat: 'YYYY-MM-DD HH:mm',
          value: '2021-12-10 09:30',
          closeOnSelect: false,
        },
        [{ type: 'tpl', tpl: 'OUT:${d}' }],
      ),
    )
    await nextTick()
    const input = host.querySelector('input') as HTMLInputElement
    click(input)
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-picker__actions')).toBeTruthy())
    pickDay(document, '15')
    await nextTick()
    expect(input.value).toBe('2021-12-15 09:30')
    expect(formData(scoped).d).toBe('2021-12-10 09:30')
    expect(document.body.textContent).toContain('OUT:2021-12-10 09:30')

    click([...document.querySelectorAll('.vamis-date-picker__actions button')].find((b) => b.textContent?.includes('取消')))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-picker__actions')).toBeNull())
    expect(input.value).toBe('2021-12-10 09:30')

    click(input)
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-picker__actions')).toBeTruthy())
    pickDay(document, '15')
    await nextTick()
    click(byText(document, '.vamis-date-time__sugs.is-hours .vamis-date-time__item', '10'))
    click(byText(document, '.vamis-date-time__sugs.is-times .vamis-date-time__item', '45'))
    await nextTick()
    expect(input.value).toBe('2021-12-15 10:45')
    click([...document.querySelectorAll('.vamis-date-picker__actions button')].find((b) => b.textContent?.includes('确认')))
    await vi.waitFor(() => expect(formData(scoped).d).toBe('2021-12-15 10:45'))
    expect(document.body.textContent).toContain('OUT:2021-12-15 10:45')
    expect(document.querySelector('.vamis-date-picker__popover')).toBeNull()
  })

  it('input-time lists timeConstraints options and only commits on confirm', async () => {
    const { host, scoped } = mount(
      dateForm({
        type: 'input-time',
        label: '时间',
        format: 'HH:mm',
        inputFormat: 'HH:mm',
        value: '09:30',
        timeConstraints: { hours: { min: 8, max: 12, step: 2 }, minutes: { min: 0, max: 59, step: 15 } },
      }),
    )
    await nextTick()
    const input = host.querySelector('input') as HTMLInputElement
    click(input)
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-time')).toBeTruthy())
    const hours = [...document.querySelectorAll('.vamis-date-time__sugs.is-hours .vamis-date-time__item')].map((el) => el.textContent?.trim())
    const minutes = [...document.querySelectorAll('.vamis-date-time__sugs.is-times .vamis-date-time__item')].map((el) => el.textContent?.trim())
    expect(hours).toEqual(['08', '10', '12'])
    expect(minutes).toEqual(['00', '15', '30', '45'])
    click(byText(document, '.vamis-date-time__sugs.is-hours .vamis-date-time__item', '10'))
    click(byText(document, '.vamis-date-time__sugs.is-times .vamis-date-time__item', '45'))
    await nextTick()
    expect(input.value).toBe('09:30')
    expect(formData(scoped).d).toBe('09:30')
    click(document.querySelector('.vamis-date-time__confirm'))
    await vi.waitFor(() => expect(formData(scoped).d).toBe('10:45'))
    expect(document.querySelector('.vamis-date-picker__popover')).toBeNull()
  })

  it('input-month / input-quarter / input-year use shared calendar views and commit formatted values', async () => {
    const month = mount(
      dateForm({ type: 'input-month', label: '月份', format: 'YYYY-MM', inputFormat: 'YYYY-MM', value: '2021-07' }),
    )
    await nextTick()
    click(month.host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-cal.is-month-view')).toBeTruthy())
    click(byText(document, '.vamis-cal-pick', '3月'))
    await vi.waitFor(() => expect(formData(month.scoped).d).toBe('2021-03'))
    expect(document.querySelector('.vamis-date-picker__popover')).toBeNull()

    // 年标题进入年视图、选年回月视图（不提交），再选季度提交。
    const quarter = mount(
      dateForm({ type: 'input-quarter', label: '季度', format: 'YYYY [Q]Q', inputFormat: 'YYYY [Q]Q', value: '2021 Q3' }),
    )
    await nextTick()
    click(quarter.host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-cal.is-quarter-view')).toBeTruthy())
    click(document.querySelector('.vamis-cal-header-table .vamis-cal-switch'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-cal.is-year-view')).toBeTruthy())
    click(byText(document, '.vamis-cal-pick', '2022'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-cal.is-quarter-view')).toBeTruthy())
    expect(formData(quarter.scoped).d).toBe('2021 Q3')
    click(byText(document, '.vamis-cal-pick', 'Q2'))
    await vi.waitFor(() => expect(formData(quarter.scoped).d).toBe('2022 Q2'))

    const year = mount(
      dateForm({ type: 'input-year', label: '年份', format: 'YYYY', inputFormat: 'YYYY', value: '2021' }),
    )
    await nextTick()
    click(year.host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-cal.is-year-view')).toBeTruthy())
    click(byText(document, '.vamis-cal-pick', '2024'))
    await vi.waitFor(() => expect(formData(year.scoped).d).toBe('2024'))
  })

  it('input-date embed renders schedules and opens the default Amis schedule dialog', async () => {
    const { host } = mount(
      dateForm({
        type: 'input-date',
        label: '日期',
        format: 'YYYY-MM-DD',
        inputFormat: 'YYYY-MM-DD',
        value: '2021-12-11',
        embed: true,
        schedules: [{ startTime: '2021-12-11 05:14:00', endTime: '2021-12-11 06:14:00', content: '日程A' }],
      }),
    )
    await nextTick()
    const dot = host.querySelector('.vamis-cal-dot-hit')
    expect(dot).toBeTruthy()
    click(dot)
    await vi.waitFor(() => expect(document.body.textContent).toContain('日程A'))
    expect(document.body.textContent).toContain('2021-12-11 05:14:00 - 2021-12-11 06:14:00')
    expect(document.body.textContent).toContain('时间')
    expect(document.body.textContent).toContain('内容')
  })

  it('input-date mobile calendar mode selects a day in CalendarMobile and confirms', async () => {
    const { host, scoped } = mount(
      dateForm({
        type: 'input-date',
        label: '日期',
        format: 'YYYY-MM-DD',
        inputFormat: 'YYYY-MM-DD',
        value: '2021-12-11',
        mobileCalendarMode: 'calendar',
      }),
      { mobileUI: true },
    )
    await nextTick()
    click(host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-cal-mobile-pop')).toBeTruthy())
    expect(document.querySelector('.vamis-cal-mobile-pop__title')?.textContent).toContain('日期')
    const month = document.querySelector('.vamis-cal-mobile__month-wrap[data-month="11"]')
    expect(month).toBeTruthy()
    const day15 = [...month!.querySelectorAll('td.vamis-cal-mobile__day')].find(
      (td) => (td.querySelector('.vamis-cal-mobile__cell')?.textContent || '').trim() === '15',
    )
    click(day15)
    await nextTick()
    expect(formData(scoped).d).toBe('2021-12-11')
    click(document.querySelector('.vamis-cal-mobile__confirm'))
    await vi.waitFor(() => expect(formData(scoped).d).toBe('2021-12-15'))
  })

  it('input-quarter mobile wheel picker has raw year values and Q1-Q4 columns', async () => {
    const { host, scoped } = mount(
      dateForm({
        type: 'input-quarter',
        label: '季度',
        format: 'YYYY [Q]Q',
        inputFormat: 'YYYY [Q]Q',
        value: '2021 Q3',
      }),
      { mobileUI: true },
    )
    await nextTick()
    click(host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-sheet')).toBeTruthy())
    expect(document.querySelector('.vamis-date-sheet__title')?.textContent).toContain('选择季度')
    const wheels = [...document.querySelectorAll('.vamis-date-sheet .vamis-cal-wheel')]
    expect(wheels).toHaveLength(2)
    const years = [...wheels[0].querySelectorAll('.vamis-cal-wheel-item')].map((el) => el.textContent?.trim() || '')
    const expectedStartYear = String(new Date().getFullYear() - 100)
    expect(years[0]).toBe(expectedStartYear)
    expect(years.every((y) => !y.endsWith('年'))).toBe(true)
    expect(years).toContain('2021')
    const quarters = [...wheels[1].querySelectorAll('.vamis-cal-wheel-item')].map((el) => el.textContent?.trim())
    expect(quarters).toEqual(['Q1', 'Q2', 'Q3', 'Q4'])
    click(byText(wheels[1], '.vamis-cal-wheel-item', 'Q4'))
    click(document.querySelector('.vamis-date-sheet__ok'))
    await vi.waitFor(() => expect(formData(scoped).d).toBe('2021 Q4'))
  })

  it('input-date-range desktop picks start/end, updates inputs live and confirms via animation cursor path', async () => {
    const { host, scoped } = mount(
      dateForm({ type: 'input-date-range', label: '范围', format: 'YYYY-MM-DD', inputFormat: 'YYYY-MM-DD' }),
    )
    await nextTick()
    click(host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeTruthy())
    expect(document.querySelector('.vamis-date-range__cursor')).toBeTruthy()
    expect(document.querySelector('.vamis-date-range__input.is-active')).toBeNull()
    pickDay(document, '5')
    await nextTick()
    const inputs = [...host.querySelectorAll('input')] as HTMLInputElement[]
    expect(inputs[0].value).not.toBe('')
    expect(inputs[1].value).toBe('')
    pickDay(document, '15')
    await nextTick()
    expect(inputs[1].value).not.toBe('')
    expect(formData(scoped).d).toBeUndefined()
    click(document.querySelector('.vamis-date-range__confirm'))
    await vi.waitFor(() => expect(typeof formData(scoped).d).toBe('string'))
    expect(String(formData(scoped).d)).toMatch(/^\d{4}-\d{2}-\d{2},\d{4}-\d{2}-\d{2}$/)
    expect(document.querySelector('.vamis-date-range__popover')).toBeNull()
  })

  it('input-date-range animation:false uses isActive input and no cursor element', async () => {
    const { host } = mount(
      dateForm({
        type: 'input-date-range',
        label: '范围',
        format: 'YYYY-MM-DD',
        inputFormat: 'YYYY-MM-DD',
        value: '2021-12-01,2021-12-11',
        animation: false,
      }),
    )
    await nextTick()
    click(host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeTruthy())
    expect(document.querySelector('.vamis-date-range__cursor')).toBeNull()
    expect(document.querySelector('.vamis-date-range__input.is-active')).toBeTruthy()
  })

  it('popOverContainerSelector resolves lazy containers rendered after overlay mount', async () => {
    const { host } = mount(
      dateForm({
        type: 'input-date-range',
        label: '范围',
        format: 'YYYY-MM-DD',
        inputFormat: 'YYYY-MM-DD',
        value: '2021-12-01,2021-12-11',
        popOverContainerSelector: '#pop-box',
      }, [{ type: 'tpl', tpl: '<div id="pop-box"></div>' }]),
    )
    await nextTick()
    click(host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeTruthy())
    expect(document.querySelector('.vamis-date-range__popover')?.closest('#pop-box')).toBeTruthy()
  })

  it('input-date-range shortcuts render Amis labels and commit immediately on desktop', async () => {
    const { host, scoped } = mount(
      dateForm({
        type: 'input-date-range',
        label: '范围',
        format: 'YYYY-MM-DD',
        inputFormat: 'YYYY-MM-DD',
        value: '2021-12-01,2021-12-11',
      }),
    )
    await nextTick()
    click(host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__rangers')).toBeTruthy())
    const labels = [...document.querySelectorAll('.vamis-date-range__ranger a')].map((a) => a.textContent?.trim())
    expect(labels).toEqual(['昨天', '最近7天', '上周', '这个月', '上个月', '上个季度'])
    click(byText(document, '.vamis-date-range__ranger a', '昨天'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeNull())
    expect(String(formData(scoped).d)).toMatch(/^\d{4}-\d{2}-\d{2},\d{4}-\d{2}-\d{2}$/)
  })

  it('input-datetime-range switches to the end panel via end input and commits date/time edits', async () => {
    const { host, scoped } = mount(
      dateForm({
        type: 'input-datetime-range',
        label: '范围',
        format: 'YYYY-MM-DD HH:mm',
        inputFormat: 'YYYY-MM-DD HH:mm',
        value: '2021-12-11 09:30,2021-12-12 10:30',
      }),
    )
    await nextTick()
    const inputs = [...host.querySelectorAll('input')] as HTMLInputElement[]
    click(inputs[1])
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeTruthy())
    expect(document.querySelectorAll('.vamis-date-range__cal').length).toBe(1)
    pickDay(document, '15')
    click([...document.querySelectorAll('.vamis-date-range__cal .vamis-date-time__item')].find((el) => el.textContent?.trim() === '11'))
    const minutes = document.querySelectorAll('.vamis-date-range__cal .vamis-date-time__sugs.is-times .vamis-date-time__item')
    click([...minutes].find((el) => el.textContent?.trim() === '45'))
    await nextTick()
    expect(inputs[1].value).toBe('2021-12-15 11:45')
    click(document.querySelector('.vamis-date-range__confirm'))
    await vi.waitFor(() => expect(formData(scoped).d).toBe('2021-12-11 09:30,2021-12-15 11:45'))
  })

  it('input-time-range commits HH:mm and blocks confirm when end is before start', async () => {
    const { host, scoped } = mount(
      dateForm({ type: 'input-time-range', label: '范围', format: 'HH:mm', inputFormat: 'HH:mm', value: '09:30,10:30' }),
    )
    await nextTick()
    click(host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeTruthy())
    expect(document.querySelectorAll('.vamis-date-time__column')).toHaveLength(2)
    click(byText(document, '.vamis-date-time__sugs.is-hours .vamis-date-time__item', '10'))
    click(byText(document, '.vamis-date-time__sugs.is-times .vamis-date-time__item', '15'))
    await nextTick()
    expect((host.querySelectorAll('input')[0] as HTMLInputElement).value).toBe('10:15')
    click(document.querySelector('.vamis-date-range__confirm'))
    await vi.waitFor(() => expect(formData(scoped).d).toBe('10:15,10:30'))

    const invalid = mount(
      dateForm({ type: 'input-time-range', label: '范围', format: 'HH:mm', inputFormat: 'HH:mm', value: '09:30,10:30' }),
    )
    await nextTick()
    click((invalid.host.querySelectorAll('input') as NodeListOf<HTMLInputElement>)[1])
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeTruthy())
    click(byText(document, '.vamis-date-time__sugs.is-hours .vamis-date-time__item', '08'))
    await nextTick()
    expect((document.querySelector('.vamis-date-range__confirm') as HTMLButtonElement).disabled).toBe(true)
  })

  it('month / quarter / year ranges follow Amis headers, shortcuts and stored formats', async () => {
    const month = mount(
      dateForm({ type: 'input-month-range', label: '范围', format: 'YYYY-MM', inputFormat: 'YYYY-MM' }),
    )
    await nextTick()
    click(month.host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeTruthy())
    expect([...document.querySelectorAll('.vamis-date-range__ranger a')].map((a) => a.textContent?.trim())).toEqual([
      '这个月',
      '上个月',
    ])
    click(byText(document, '.vamis-date-range__popover .vamis-cal-pick', '3月'))
    click(byText(document, '.vamis-date-range__popover .vamis-cal-pick', '6月'))
    click(document.querySelector('.vamis-date-range__confirm'))
    await vi.waitFor(() => expect(String(formData(month.scoped).d)).toMatch(/^\d{4}-03,\d{4}-06$/))

    const quarter = mount(
      dateForm({ type: 'input-quarter-range', label: '范围', format: 'YYYY-MM', inputFormat: 'YYYY-MM' }),
    )
    await nextTick()
    click(quarter.host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeTruthy())
    expect([...document.querySelectorAll('.vamis-date-range__ranger a')].map((a) => a.textContent?.trim())).toEqual([
      '这个季度',
      '上个季度',
    ])
    click(byText(document, '.vamis-date-range__popover .vamis-cal-pick', 'Q2'))
    click(byText(document, '.vamis-date-range__popover .vamis-cal-pick', 'Q3'))
    click(document.querySelector('.vamis-date-range__confirm'))
    await vi.waitFor(() => expect(String(formData(quarter.scoped).d)).toMatch(/^\d{4}-04,\d{4}-07$/))

    const year = mount(
      dateForm({ type: 'input-year-range', label: '范围', format: 'YYYY', inputFormat: 'YYYY' }),
    )
    await nextTick()
    click(year.host.querySelector('input'))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeTruthy())
    expect(document.querySelector('.vamis-cal-header-table .vamis-cal-switch')?.textContent).toContain(' 年 - ')
    expect([...document.querySelectorAll('.vamis-date-range__ranger a')].map((a) => a.textContent?.trim())).toEqual([
      '今年',
      '去年',
    ])
    click(byText(document, '.vamis-date-range__popover .vamis-cal-pick', '2022'))
    click(byText(document, '.vamis-date-range__popover .vamis-cal-pick', '2024'))
    click(document.querySelector('.vamis-date-range__confirm'))
    await vi.waitFor(() => expect(String(formData(year.scoped).d)).toMatch(/^\d{4},\d{4}$/))
  })

  it('input-date-range embed auto-commits after both days without actions', async () => {
    const { host, scoped } = mount(
      dateForm({
        type: 'input-date-range',
        label: '范围',
        format: 'YYYY-MM-DD',
        inputFormat: 'YYYY-MM-DD',
        embed: true,
      }),
    )
    await nextTick()
    expect(host.querySelectorAll('.vamis-date-range__cal .vamis-cal')).toHaveLength(2)
    expect(host.querySelector('.vamis-date-range__actions')).toBeNull()
    pickDay(host, '5')
    await nextTick()
    expect(formData(scoped).d).toBeUndefined()
    pickDay(host, '15')
    await vi.waitFor(() => expect(String(formData(scoped).d)).toMatch(/^\d{4}-\d{2}-05,\d{4}-\d{2}-15$/))
  })

  it('mobile date-range uses CalendarMobile range flow and updates inputs on confirm', async () => {
    const { host, scoped } = mount(
      dateForm({
        type: 'input-date-range',
        label: '范围',
        format: 'YYYY-MM-DD',
        inputFormat: 'YYYY-MM-DD',
        value: '2021-12-05,2021-12-10',
      }),
      { mobileUI: true },
    )
    await nextTick()
    const inputs = [...host.querySelectorAll('input')] as HTMLInputElement[]
    click(inputs[0])
    await vi.waitFor(() => expect(document.querySelector('.vamis-cal-mobile-pop')).toBeTruthy())
    expect(document.querySelector('.vamis-cal-mobile-pop__header')).toBeNull()
    expect(document.querySelector('.vamis-cal-mobile-pop.is-range.is-days')).toBeTruthy()
    expect(document.querySelector('.vamis-cal-mobile-pop__panel')).toBeTruthy()
    const month = document.querySelector('.vamis-cal-mobile__month-wrap[data-month="11"]')!
    const cell = (text: string) =>
      [...month.querySelectorAll('td.vamis-cal-mobile__day')].find(
        (td) => (td.querySelector('.vamis-cal-mobile__cell')?.textContent || '').trim().startsWith(text),
      )
    click(cell('15'))
    await nextTick()
    expect(inputs[1].value).toBe('2021-12-10')
    click(cell('18'))
    await nextTick()
    expect(document.querySelector('.vamis-cal-mobile__confirm.is-disabled')).toBeNull()
    click(document.querySelector('.vamis-cal-mobile__confirm'))
    await vi.waitFor(() => expect(formData(scoped).d).toBe('2021-12-15,2021-12-18'))
    expect(inputs[0].value).toBe('2021-12-15')
    expect(inputs[1].value).toBe('2021-12-18')
  })

  it('keyboard: root Space toggles panel and Escape closes', async () => {
    const { host } = mount(
      dateForm({ type: 'input-date', label: '日期', format: 'YYYY-MM-DD', inputFormat: 'YYYY-MM-DD', value: '2021-12-11' }),
    )
    await nextTick()
    const root = host.querySelector('.vamis-date-picker') as HTMLElement
    root.focus()
    root.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-picker__popover')).toBeTruthy())
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-picker__popover')).toBeNull())

    const range = mount(
      dateForm({ type: 'input-date-range', label: '范围', format: 'YYYY-MM-DD', inputFormat: 'YYYY-MM-DD' }),
    )
    await nextTick()
    const rangeRoot = range.host.querySelector('.vamis-date-range') as HTMLElement
    rangeRoot.focus()
    rangeRoot.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeTruthy())
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(document.querySelector('.vamis-date-range__popover')).toBeNull())
  })
})
