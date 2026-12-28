// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import { VamisRoot } from '@maxid-open/vamis'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<{ unmount: () => void }> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(n = 10) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

const ZH_PAIR = ['开始时间', '结束时间']
const EN_PAIR = ['Select start time', 'Select end time']

const FIELDS = [
  {
    type: 'input-date-range',
    name: 'r_date',
    valueFormat: 'YYYY-MM-DD',
    displayFormat: 'YYYY-MM-DD',
    value: '2021-12-01,2021-12-10',
  },
  {
    type: 'input-datetime-range',
    name: 'r_datetime',
    valueFormat: 'YYYY-MM-DD HH:mm',
    displayFormat: 'YYYY-MM-DD HH:mm',
    value: '2021-12-01 09:30,2021-12-10 10:30',
  },
  {
    type: 'input-month-range',
    name: 'r_month',
    valueFormat: 'YYYY-MM',
    displayFormat: 'YYYY-MM',
    value: '2021-03,2021-06',
  },
  {
    type: 'input-quarter-range',
    name: 'r_quarter',
    valueFormat: 'YYYY-MM',
    displayFormat: 'YYYY-MM',
    value: '2021-03,2021-06',
  },
  {
    type: 'input-time-range',
    name: 'r_time',
    valueFormat: 'HH:mm',
    displayFormat: 'HH:mm',
    value: '09:30,10:30',
  },
  {
    type: 'input-year-range',
    name: 'r_year',
    valueFormat: 'YYYY',
    displayFormat: 'YYYY',
    value: '2021,2022',
  },
  {
    type: 'input-date-range',
    name: 'r_business',
    valueFormat: 'YYYY-MM-DD',
    displayFormat: 'YYYY-MM-DD',
    value: '2021-12-01,2021-12-10',
    startPlaceholder: '业务固定开始',
    endPlaceholder: '业务固定结束',
  },
]

const ZH = [...Array.from({ length: 6 }, () => ZH_PAIR).flat(), '业务固定开始', '业务固定结束']
const EN = [...Array.from({ length: 6 }, () => EN_PAIR).flat(), '业务固定开始', '业务固定结束']

function placeholders(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLInputElement>('[data-slot="input-date-range"] input')).map((input) =>
    input.getAttribute('placeholder'),
  )
}

function clearLabels(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>('[data-slot="input-date-range"] button.vamis-select__clear')).map(
    (button) => button.getAttribute('aria-label'),
  )
}

function shortcutLabels() {
  return Array.from(document.querySelectorAll('.vamis-date-range__popover .vamis-date-range__ranger a')).map((a) =>
    (a.textContent || '').trim(),
  )
}

describe('B-Date2 runtime i18n (core range keys, live locale switch, business text stable)', () => {
  it('switches placeholders, clear aria and range shortcut labels on the same mounted instance while business text stays untouched', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      { type: 'page', body: [{ type: 'form', name: 'rangeI18nForm', wrapWithPanel: false, body: FIELDS }] },
      { locale: 'zh-CN' },
    )
    mounts.push(scoped)
    await flush()

    expect(placeholders(host)).toEqual(ZH)
    expect(clearLabels(host)).toHaveLength(7)
    expect(clearLabels(host).every((label) => label === '清空')).toBe(true)
    const valuesBefore = Array.from(host.querySelectorAll<HTMLInputElement>('[data-slot="input-date-range"] input')).map(
      (input) => input.value,
    )

    const firstInput = host.querySelector<HTMLInputElement>('[data-slot="input-date-range"] input')!
    firstInput.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(shortcutLabels()).toEqual(['昨天', '最近7天', '上周', '这个月', '上个月', '上个季度'])

    scoped.updateProps({ locale: 'en-US' })
    await flush(12)
    expect(placeholders(host)).toEqual(EN)
    expect(clearLabels(host).every((label) => label === 'Clear')).toBe(true)
    if (!document.querySelector('.vamis-date-range__popover')) {
      firstInput.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      await flush()
    }
    expect(shortcutLabels()).toEqual(['Yesterday', '7 days ago', 'Last week', 'This month', 'Last month', 'Last quarter'])
    expect(
      Array.from(host.querySelectorAll<HTMLInputElement>('[data-slot="input-date-range"] input')).map((input) => input.value),
    ).toEqual(valuesBefore)

    scoped.updateProps({ locale: 'zh-CN' })
    await flush(12)
    expect(placeholders(host)).toEqual(ZH)
    expect(clearLabels(host).every((label) => label === '清空')).toBe(true)
    if (!document.querySelector('.vamis-date-range__popover')) {
      firstInput.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      await flush()
    }
    expect(shortcutLabels()).toEqual(['昨天', '最近7天', '上周', '这个月', '上个月', '上个季度'])
  }, 60000)

  it('lets host VamisRoot translate prop override range placeholders and keeps missing-key fallback', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const base = makeTranslator('zh-CN')
    const customTranslate = (key: string, data?: Record<string, unknown>) => {
      if (key === 'Calendar.startPick') return 'HOST_START_RANGE'
      if (key === 'Calendar.endPick') return 'HOST_END_RANGE'
      return base(key, data)
    }
    const app = createApp(
      defineComponent({
        setup() {
          return () =>
            h(VamisRoot as never, {
              schema: {
                type: 'form',
                actions: [],
                body: [
                  {
                    type: 'input-date-range',
                    name: 'd_host',
                    valueFormat: 'YYYY-MM-DD',
                    displayFormat: 'YYYY-MM-DD',
                    value: '2021-12-01,2021-12-10',
                  },
                ],
              },
              locale: 'zh-CN',
              translate: customTranslate,
            })
        },
      }),
    )
    const { createPinia } = await import('pinia')
    app.use(createPinia())
    app.mount(host)
    mounts.push({
      unmount: () => {
        app.unmount()
        host.remove()
      },
    })
    await flush()
    expect(placeholders(host)).toEqual(['HOST_START_RANGE', 'HOST_END_RANGE'])
    expect(host.querySelector<HTMLElement>('button.vamis-select__clear')?.getAttribute('aria-label')).toBe('清空')
  })
})
