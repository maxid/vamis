// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const rows: Array<{ type: string; value: unknown; named?: unknown }> = []
let preventChange = false
registerAction('b2VcCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  rows.push({ type: event.type, value: event.data.value, named: event.data.code })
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

function paste(input: HTMLInputElement, text: string) {
  const ev = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent
  Object.defineProperty(ev, 'clipboardData', { value: { getData: () => text } })
  input.dispatchEvent(ev)
}

describe('B-FormB2 input-verification-code runtime contract', () => {
  it('emits change then finish only from commitText with prevented blocking write, never emits focus/change on doAction, and supports mask/separator/paste/backspace', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const scoped = embed(host, {
      type: 'form',
      name: 'vcForm',
      actions: [],
      body: [
        {
          type: 'input-verification-code',
          name: 'code',
          label: '验证码',
          length: 4,
          value: '01',
          masked: true,
          separator: '${index === 1 ? "-" : ""}',
          onEvent: {
            change: { actions: [{ actionType: 'b2VcCapture' }] },
            finish: { actions: [{ actionType: 'b2VcCapture' }] },
            focus: { actions: [{ actionType: 'b2VcCapture' }] },
          },
        },
        { type: 'input-verification-code', name: 'roCode', length: 4, value: '88', readOnly: true },
      ],
    }, undefined, { locale: 'zh-CN' } as never)
    mounts.push(scoped)
    await flush()

    const form = scoped.getComponentByName('vcForm') as { getData?: () => Record<string, unknown> }
    const data = () => form.getData?.() || {}
    const inputs = () => Array.from(host.querySelectorAll<HTMLInputElement>('.vamis-verification-code')[0].querySelectorAll('input'))
    expect(inputs()).toHaveLength(4)
    expect(inputs().map((i) => i.value)).toEqual(['0', '1', '', ''])
    expect(inputs()[0].type).toBe('password')
    const seps = host.querySelectorAll('.vamis-verification-code')[0].querySelectorAll('.vamis-verification-code__separator')
    expect(seps).toHaveLength(1)
    expect(seps[0].textContent).toBe('-')

    rows.length = 0
    inputs()[2].focus()
    await flush(3)
    expect(rows.filter((r) => r.type === 'focus')).toHaveLength(0)

    preventChange = true
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(inputs()[2], '7')
    inputs()[2].dispatchEvent(new Event('input', { bubbles: true }))
    await flush(5)
    expect(rows.filter((r) => r.type === 'change')).toHaveLength(1)
    expect(rows.find((r) => r.type === 'change')?.value).toBe('017')
    expect(data().code).toBe('01')
    preventChange = false

    rows.length = 0
    paste(inputs()[0], '1234')
    await flush(6)
    expect(rows.map((r) => r.type)).toEqual(['change', 'finish'])
    expect(rows[0].value).toBe('1234')
    expect(rows[1].value).toBe('1234')
    await vi.waitFor(() => expect(data().code).toBe('1234'), { timeout: 2000 })

    rows.length = 0
    const last = inputs()[3]
    last.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }))
    await flush(5)
    expect(rows.map((r) => r.type)).toEqual(['change'])
    expect(rows[0].value).toBe('123')
    await vi.waitFor(() => expect(data().code).toBe('123'), { timeout: 2000 })

    rows.length = 0
    const api = (scoped.getComponentByName('code') || scoped.getComponentById?.('code')) as { doAction?: (a: unknown) => Promise<void> }
    await api.doAction?.({ actionType: 'setValue', value: '5678' })
    await flush(4)
    expect(data().code).toBe('5678')
    await api.doAction?.({ actionType: 'clear' })
    await flush(4)
    expect(data().code).toBe('')
    await api.doAction?.({ actionType: 'reset' })
    await flush(4)
    expect(data().code).toBe('01')
    expect(rows).toEqual([])

    const roRoot = host.querySelectorAll('.vamis-verification-code')[1] as HTMLElement
    const roInput = roRoot.querySelector('input')!
    paste(roInput, '9999')
    await flush(4)
    expect(data().roCode).toBe('88')
  })
})
