// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const rows: Array<{ type: string; value?: unknown; sameName?: unknown; native: boolean }> = []
let preventChange = false
registerAction('bDate1Capture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  rows.push({
    type: event.type,
    value: event.data.value,
    sameName: event.data.d,
    native: !!event.context?.nativeEvent,
  })
  if (event.type === 'change' && preventChange) event.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  rows.length = 0
  preventChange = false
  await nextTick()
  document.body.innerHTML = ''
})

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

function mountField(field: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, {
    type: 'page',
    body: [
      {
        type: 'form',
        name: 'dateForm',
        wrapWithPanel: false,
        body: [
          {
            ...field,
            name: 'd',
            onEvent: {
              change: { actions: [{ actionType: 'bDate1Capture' }] },
              focus: { actions: [{ actionType: 'bDate1Capture' }] },
              blur: { actions: [{ actionType: 'bDate1Capture' }] },
              click: { actions: [{ actionType: 'bDate1Capture' }] },
              mouseenter: { actions: [{ actionType: 'bDate1Capture' }] },
              mouseleave: { actions: [{ actionType: 'bDate1Capture' }] },
            },
          },
        ],
      },
    ],
  })
  mounts.push(scoped)
  return { host, scoped }
}

describe('B-Date1 runtime contract events, payload and prevented write', () => {
  it('emits change/focus/blur with value and same-name payload, blocks write on prevented change, and bubbles host mouse events once', async () => {
    const { host, scoped } = mountField({
      type: 'input-date',
      label: '业务日期',
      format: 'YYYY-MM-DD',
      inputFormat: 'YYYY-MM-DD',
      value: '2021-12-10',
    })
    await flush()
    const input = host.querySelector('input') as HTMLInputElement
    const form = scoped.getComponentByName('dateForm') as { getData?: () => Record<string, unknown> }
    const data = () => form.getData?.().d

    rows.length = 0
    input.dispatchEvent(new FocusEvent('focus'))
    await flush()
    expect(rows.filter((r) => r.type === 'focus')).toEqual([
      { type: 'focus', value: '2021-12-10', sameName: '2021-12-10', native: true },
    ])

    rows.length = 0
    setInputValue(input, '2021-12-15')
    input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    const change = rows.filter((r) => r.type === 'change')
    const blur = rows.filter((r) => r.type === 'blur')
    expect(change).toEqual([{ type: 'change', value: '2021-12-15', sameName: '2021-12-15', native: false }])
    expect(blur).toEqual([{ type: 'blur', value: '2021-12-15', sameName: '2021-12-15', native: true }])
    expect(rows.map((r) => r.type)).toEqual(['change', 'blur'])
    expect(data()).toBe('2021-12-15')

    preventChange = true
    rows.length = 0
    input.dispatchEvent(new FocusEvent('focus'))
    setInputValue(input, '2021-12-16')
    input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(rows.filter((r) => r.type === 'change')).toEqual([
      { type: 'change', value: '2021-12-16', sameName: '2021-12-16', native: false },
    ])
    expect(data()).toBe('2021-12-15')
    preventChange = false

    rows.length = 0
    const node = input.closest('.vamis-node') as HTMLElement
    expect(node).toBeTruthy()
    node.dispatchEvent(new MouseEvent('mouseenter'))
    node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    node.dispatchEvent(new MouseEvent('mouseleave'))
    await flush(5)
    expect(rows.map((r) => r.type)).toEqual(['mouseenter', 'click', 'mouseleave'])
    expect(rows.every((r) => r.native)).toBe(true)
  }, 60000)

  it('emits one formatted change per type for input-date/datetime/time/month/quarter/year typed commit', async () => {
    const cases = [
      { type: 'input-date', format: 'YYYY-MM-DD', value: '2021-12-10', typed: '2021-12-15', expected: '2021-12-15' },
      {
        type: 'input-datetime',
        format: 'YYYY-MM-DD HH:mm:ss',
        value: '2021-12-10 09:30:00',
        typed: '2021-12-15 10:45:00',
        expected: '2021-12-15 10:45:00',
      },
      { type: 'input-time', format: 'HH:mm', value: '09:30', typed: '10:45', expected: '10:45' },
      { type: 'input-month', format: 'YYYY-MM', value: '2021-07', typed: '2021-03', expected: '2021-03' },
      { type: 'input-quarter', format: 'YYYY [Q]Q', value: '2021 Q3', typed: '2021 Q4', expected: '2021 Q4' },
      { type: 'input-year', format: 'YYYY', value: '2021', typed: '2024', expected: '2024' },
    ]
    for (const item of cases) {
      rows.length = 0
      const { host, scoped } = mountField({
        type: item.type,
        label: `业务${item.type}`,
        format: item.format,
        inputFormat: item.format,
        value: item.value,
      })
      await flush()
      const input = host.querySelector('input') as HTMLInputElement
      const form = scoped.getComponentByName('dateForm') as { getData?: () => Record<string, unknown> }
      setInputValue(input, item.typed)
      input.dispatchEvent(new FocusEvent('blur'))
      await vi.waitFor(() => expect(form.getData?.().d, item.type).toBe(item.expected), { timeout: 3000 })
      await flush(4)
      expect(rows.filter((r) => r.type === 'change'), item.type).toEqual([
        { type: 'change', value: item.expected, sameName: item.expected, native: false },
      ])
      expect(typeof form.getData?.().d, item.type).toBe('string')
    }
  }, 60000)
})
