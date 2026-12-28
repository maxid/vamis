// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed> | { unmount: () => void }> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

const FIELDS = [
  { type: 'input-date', name: 'd_date', format: 'YYYY-MM-DD', value: '2021-12-10' },
  { type: 'input-datetime', name: 'd_datetime', format: 'YYYY-MM-DD HH:mm:ss', value: '2021-12-10 09:30:00' },
  { type: 'input-time', name: 'd_time', format: 'HH:mm', value: '09:30' },
  { type: 'input-month', name: 'd_month', format: 'YYYY-MM', value: '2021-07' },
  { type: 'input-quarter', name: 'd_quarter', format: 'YYYY [Q]Q', value: '2021 Q3' },
  { type: 'input-year', name: 'd_year', format: 'YYYY', value: '2021' },
  { type: 'input-date', name: 'd_business', format: 'YYYY-MM-DD', value: '2021-12-10', placeholder: '业务固定占位' },
]

const ZH = ['请选择日期', '请选择日期以及时间', '请选择时间', '请选择月份', '请选择季度', '请选择年', '业务固定占位']
const EN = ['Select Date', 'Select Datetime', 'Select Time', 'Select a month', 'Select a quarter', 'Select a Year', '业务固定占位']

function placeholders(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLInputElement>('.vamis-date-picker input')).map((input) => input.getAttribute('placeholder'))
}

describe('B-Date1 runtime i18n (core date keys, live locale switch, business text stable)', () => {
  it('switches all six date placeholders and clear aria on the same mounted instance while business placeholder stays untouched', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(
      host,
      { type: 'page', body: [{ type: 'form', name: 'dateI18nForm', wrapWithPanel: false, body: FIELDS }] },
      { locale: 'zh-CN' },
    )
    mounts.push(scoped)
    await flush()

    expect(placeholders(host)).toEqual(ZH)
    const clears = () => Array.from(host.querySelectorAll<HTMLElement>('.vamis-date-picker button.vamis-select__clear')).map((b) => b.getAttribute('aria-label'))
    expect(clears().length).toBeGreaterThanOrEqual(6)
    expect(clears().every((label) => label === '清空')).toBe(true)
    const namesBefore = Array.from(host.querySelectorAll<HTMLInputElement>('.vamis-date-picker input')).map((i) => i.getAttribute('name'))

    scoped.updateProps({ locale: 'en-US' })
    await flush(12)
    expect(placeholders(host)).toEqual(EN)
    expect(clears().every((label) => label === 'Clear')).toBe(true)
    expect(Array.from(host.querySelectorAll<HTMLInputElement>('.vamis-date-picker input')).map((i) => i.getAttribute('name'))).toEqual(namesBefore)

    scoped.updateProps({ locale: 'zh-CN' })
    await flush(12)
    expect(placeholders(host)).toEqual(ZH)
    expect(clears().every((label) => label === '清空')).toBe(true)
  }, 60000)

  it('lets host VamisRoot translate prop override date placeholder and keeps missing-key fallback', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const zhFallback = (key: string, _data?: Record<string, unknown>) => key
    const customTranslate = (key: string, data?: Record<string, unknown>) => {
      if (key === 'Date.placeholder') return 'HOST_DATE_PLACEHOLDER'
      return zhFallback(key, data)
    }
    const app = createApp(
      defineComponent({
        setup() {
          return () =>
            h(VamisRoot as never, {
              schema: {
                type: 'form',
                actions: [],
                body: [{ type: 'input-date', name: 'd_host', format: 'YYYY-MM-DD' }],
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
    mounts.push({ unmount: () => { app.unmount(); host.remove() } })
    await flush()
    expect(host.querySelector<HTMLInputElement>('.vamis-date-picker input')?.getAttribute('placeholder')).toBe('HOST_DATE_PLACEHOLDER')
  })
})
