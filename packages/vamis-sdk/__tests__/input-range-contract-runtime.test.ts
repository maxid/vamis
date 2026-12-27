// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface CaptureRow { tag?: string; type: string; value: unknown; named?: unknown; end?: unknown; native: boolean }
const rows: CaptureRow[] = []
let preventChange = false
registerAction('b2RangeCapture', (action, ctx) => {
  const event = ctx.event as VamisEvent
  const tag = action.tag ? String(action.tag) : undefined
  rows.push({
    tag,
    type: event.type,
    value: event.data.value,
    named: tag ? event.data[tag] : undefined,
    end: event.data.endVal,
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

function changeInput(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

describe('B-FormB2 input-range runtime contract', () => {
  it('keeps single number and multi object/split-field shapes, change-before-write prevented, showInput focus/blur and localized clear aria-label', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(host, {
      type: 'form',
      name: 'rangeFormB2',
      actions: [],
      data: { beginVal: 20, endVal: 80 },
      body: [
        {
          type: 'input-range',
          name: 'singleR',
          label: '单滑块',
          value: 0,
          min: 0,
          max: 100,
          showInput: true,
          unit: '%',
          showInputUnit: true,
          onEvent: {
            change: { actions: [{ actionType: 'b2RangeCapture', tag: 'singleR' }] },
            focus: { actions: [{ actionType: 'b2RangeCapture', tag: 'singleR' }] },
            blur: { actions: [{ actionType: 'b2RangeCapture', tag: 'singleR' }] },
            click: { actions: [{ actionType: 'b2RangeCapture', tag: 'singleR' }] },
          },
        },
        {
          type: 'input-range',
          name: 'objR',
          label: '对象区间',
          multiple: true,
          joinValues: false,
          value: { min: 10, max: 30 },
          showInput: true,
        },
        {
          type: 'input-range',
          name: 'beginVal',
          extraName: 'endVal',
          label: '拆字段区间',
          multiple: true,
          showInput: true,
          onEvent: { change: { actions: [{ actionType: 'b2RangeCapture', tag: 'beginVal' }] } },
        },
      ],
    }, undefined, { locale: 'zh-CN' } as never)
    mounts.push(scoped)
    await flush()

    const form = scoped.getComponentByName('rangeFormB2') as { getData?: () => Record<string, unknown> }
    const data = () => form.getData?.() || {}
    const roots = () => Array.from(host.querySelectorAll<HTMLElement>('.vamis-range'))
    const input0 = () => roots()[0].querySelectorAll<HTMLInputElement>('.vamis-range__input-el')[0]
    expect(data().singleR).toBe(0)
    expect(roots()[0].querySelector('.vamis-range__input-unit')?.textContent).toBe('%')

    input0().dispatchEvent(new FocusEvent('focus', { bubbles: true }))
    await flush(4)
    const fRows = rows.filter((r) => r.type === 'focus')
    expect(fRows).toHaveLength(1)
    expect(fRows[0].value).toBe(0)
    expect(fRows[0].native).toBe(false)

    rows.length = 0
    preventChange = true
    changeInput(input0(), '40')
    await flush(5)
    expect(rows.filter((r) => r.type === 'change')).toHaveLength(1)
    expect(rows.find((r) => r.type === 'change')?.value).toBe(40)
    expect(data().singleR).toBe(0)
    preventChange = false

    changeInput(input0(), '40')
    await flush(5)
    expect(data().singleR).toBe(40)
    rows.length = 0
    input0().dispatchEvent(new FocusEvent('blur', { bubbles: true }))
    await flush(4)
    expect(rows.filter((r) => r.type === 'blur')).toHaveLength(1)
    expect(rows.find((r) => r.type === 'blur')?.value).toBe(40)

    const clearBtn = roots()[0].querySelector<HTMLElement>('.vamis-range__clear')!
    expect(clearBtn.getAttribute('aria-label')).toBe('清空')
    clearBtn.click()
    await flush(4)
    expect(data().singleR).toBe(0)

    const objInputs = roots()[1].querySelectorAll<HTMLInputElement>('.vamis-range__input-el')
    changeInput(objInputs[1], '60')
    await flush(5)
    expect(data().objR).toEqual({ min: 10, max: 60 })

    rows.length = 0
    const extraInputs = roots()[2].querySelectorAll<HTMLInputElement>('.vamis-range__input-el')
    changeInput(extraInputs[1], '90')
    await flush(5)
    expect(data().beginVal).toBe(20)
    expect(data().endVal).toBe(90)
    const exCh = rows.filter((r) => r.type === 'change')
    expect(exCh).toHaveLength(1)
    expect(exCh[0].value).toEqual([20, 90])
    expect(exCh[0].named).toEqual([20, 90])
    expect(exCh[0].end).toBe(90)

    rows.length = 0
    roots()[0].closest('.vamis-node')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush(3)
    expect(rows.filter((r) => r.type === 'click' && r.native)).toHaveLength(1)

    scoped.updateProps({ locale: 'en-US' })
    await flush(5)
    expect(clearBtn.getAttribute('aria-label')).toBe('Clear')
  })
})
