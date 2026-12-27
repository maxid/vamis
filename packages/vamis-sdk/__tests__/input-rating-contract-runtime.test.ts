// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const rows: Array<{ type: string; value?: unknown; sameName?: unknown; native?: boolean }> = []
let preventChange = false
registerAction('b2RatingCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  rows.push({
    type: event.type,
    value: event.data.value,
    sameName: event.data.score,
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

function rect(left = 10): DOMRect {
  return { left, top: 0, width: 20, height: 20, right: left + 20, bottom: 20, x: left, y: 0, toJSON: () => ({}) } as DOMRect
}

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('B-FormB2 input-rating runtime contract', () => {
  it('emits half-star change before write with value/same-name and no nativeEvent, blocks on prevented, orders clear/reset/setValue and bubbles host click once', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(host, {
      type: 'form',
      name: 'rateForm',
      actions: [],
      body: [
        {
          type: 'input-rating',
          name: 'score',
          label: '业务评分',
          value: 2,
          half: true,
          allowClear: true,
          texts: { '1': '差', '3': '一般' },
          onEvent: {
            change: { actions: [{ actionType: 'b2RatingCapture' }] },
            click: { actions: [{ actionType: 'b2RatingCapture' }] },
          },
        },
      ],
    })
    mounts.push(scoped)
    await flush()

    const form = scoped.getComponentByName('rateForm') as { getData?: () => Record<string, unknown> }
    const score = () => form.getData?.().score
    const stars = host.querySelectorAll<HTMLElement>('.vamis-rating__star')
    expect(stars).toHaveLength(5)
    stars.forEach((s) => { s.getBoundingClientRect = () => rect(10) })

    rows.length = 0
    stars[2].dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 14 }))
    await flush(5)
    const ch1 = rows.filter((r) => r.type === 'change')
    const ck1 = rows.filter((r) => r.type === 'click')
    expect(ch1).toEqual([{ type: 'change', value: 2.5, sameName: 2.5, native: false }])
    expect(ck1).toHaveLength(1)
    expect(ck1[0].native).toBe(true)
    expect(score()).toBe(2.5)

    preventChange = true
    rows.length = 0
    stars[4].dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 25 }))
    await flush(5)
    expect(rows.filter((r) => r.type === 'change')).toHaveLength(1)
    expect(rows.find((r) => r.type === 'change')?.value).toBe(5)
    expect(score()).toBe(2.5)
    preventChange = false

    const api = (scoped.getComponentByName('score') || scoped.getComponentById?.('score')) as { doAction?: (a: unknown) => Promise<void> }
    rows.length = 0
    await api.doAction?.({ actionType: 'clear' })
    await flush(4)
    expect(rows.filter((r) => r.type === 'change').map((r) => r.value)).toEqual([''])
    expect(score()).toBe('')

    await api.doAction?.({ actionType: 'reset' })
    await flush(4)
    expect(score()).toBe(2)

    await api.doAction?.({ actionType: 'setValue', args: { value: 99 } })
    await flush(4)
    expect(score()).toBe(5)
  })
})
