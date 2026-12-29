import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, data?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema as never, data ? { data } : undefined)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 1) {
  for (let i = 0; i < times; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
  }
}

async function settleInput() {
  await new Promise((resolve) => setTimeout(resolve, 320))
  await flush()
}

function inputsOf(host: Element) {
  return [...host.querySelectorAll<HTMLInputElement>('.vamis-verification-code input')]
}

function typeInto(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('InputVerificationCode nameless state, events, separator and actions', () => {
  it('keeps local state and dispatches change/finish events when schema has no name', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'input-verification-code',
          length: 4,
          onEvent: {
            change: { actions: [{ actionType: 'toast', args: { msg: 'C=${event.data.value}' } }] },
            finish: { actions: [{ actionType: 'toast', args: { msg: 'F=${event.data.value}' } }] },
          },
        },
      ],
    })
    await flush()
    expect(inputsOf(host)).toHaveLength(4)
    for (let index = 0; index < 4; index += 1) {
      typeInto(inputsOf(host)[index], String(index + 1))
      await settleInput()
    }
    expect(inputsOf(host).map((input) => input.value)).toEqual(['1', '2', '3', '4'])
    const toasts = [...document.body.querySelectorAll('.vamis-toast')].map((node) => node.textContent?.trim())
    expect(toasts).toContain('C=1')
    expect(toasts).toContain('F=1234')
  })

  it('supports named value, separator expression null skip and component actions', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        body: [
          {
            type: 'input-verification-code',
            id: 'vc-actions',
            name: 'code',
            length: 6,
          },
          {
            type: 'input-verification-code',
            name: 'sepCode',
            length: 9,
            separator: "${((index + 1) % 3 || index > 7) ? null : '-'}",
          },
        ],
      },
      { code: '12' },
    )
    await flush()
    expect(inputsOf(host).slice(0, 6).map((input) => input.value)).toEqual(['1', '2', '', '', '', ''])
    const separators = [...host.querySelectorAll('.vamis-verification-code__separator')]
    expect(separators.map((node) => node.textContent?.trim())).toEqual(['-', '-'])

    const api = scoped.getComponentById('vc-actions') as
      | { doAction?: (action: Record<string, unknown>) => void }
      | undefined
    expect(api?.doAction).toBeTruthy()
    await api!.doAction!({ actionType: 'setValue', args: { value: '654321' } })
    await flush(2)
    expect(inputsOf(host).slice(0, 6).map((input) => input.value)).toEqual(['6', '5', '4', '3', '2', '1'])

    await api!.doAction!({ actionType: 'clear' })
    await flush(2)
    expect(inputsOf(host).slice(0, 6).map((input) => input.value)).toEqual(['', '', '', '', '', ''])

    await api!.doAction!({ actionType: 'reset' })
    await flush(2)
    expect(inputsOf(host).slice(0, 6).map((input) => input.value)).toEqual(['1', '2', '', '', '', ''])
  })

  it('renders disabled and readOnly states without allowing edits', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        { type: 'input-verification-code', name: 'codeDisabled', value: '123456', disabled: true },
        { type: 'input-verification-code', name: 'codeReadOnly', value: '987654', readOnly: true },
        { type: 'tpl', tpl: 'RO=${codeReadOnly}' },
      ],
    })
    await flush()
    const inputs = inputsOf(host)
    expect(inputs).toHaveLength(12)
    expect(inputs.slice(0, 6).every((input) => input.disabled)).toBe(true)
    expect(inputs.slice(0, 6).map((input) => input.value)).toEqual(['1', '2', '3', '4', '5', '6'])
    expect(inputs.slice(6).every((input) => input.readOnly)).toBe(true)
    expect(inputs.slice(6).map((input) => input.value)).toEqual(['9', '8', '7', '6', '5', '4'])
    typeInto(inputs[6], '0')
    await settleInput()
    expect(host.querySelector('.vamis-html')?.textContent).toContain('RO=987654')
  })
})
