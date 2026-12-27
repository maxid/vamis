// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Row {
  type: string
  tag?: string
  data: Record<string, unknown>
  context: Record<string, unknown>
}

const rows: Row[] = []
registerAction('bFormB1CbCapture', (action, ctx) => {
  const event = ctx.event as VamisEvent
  rows.push({ type: event.type, tag: action.tag ? String(action.tag) : undefined, data: { ...event.data }, context: { ...event.context } })
  if (action.prevent) event.preventDefault()
})

afterAll(() => unregisterAction('bFormB1CbCapture'))
const mounts: Array<ReturnType<typeof embed>> = []
afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  rows.length = 0
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('B-FormB1 checkbox runtime sentinel and event contracts', () => {
  it('toggles string/boolean-false sentinels with exact payload and prevented guard, partial indeterminate, readOnly locks and single host click', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(host, {
      type: 'form',
      name: 'cbForm',
      data: { agreeWord: '协议', lockIt: true },
      actions: [],
      body: [
        {
          type: 'checkbox',
          name: 'c1',
          label: '协议勾选',
          option: '同意${agreeWord}',
          partial: true,
          value: 'N',
          trueValue: 'Y',
          falseValue: 'N',
          onEvent: {
            change: { actions: [{ actionType: 'bFormB1CbCapture', tag: 'c1-change' }] },
            click: { actions: [{ actionType: 'bFormB1CbCapture', tag: 'c1-host-click' }] },
          },
        },
        {
          type: 'checkbox',
          name: 'c2',
          option: '阻止项',
          value: 'NO',
          trueValue: 'YES',
          falseValue: 'NO',
          onEvent: { change: { actions: [{ actionType: 'bFormB1CbCapture', tag: 'c2-change', prevent: true }] } },
        },
        { type: 'checkbox', name: 'c3', option: '只读项', readOnly: true, value: 'R' },
        { type: 'checkbox', name: 'c4', option: '条件只读', readOnlyOn: '${lockIt}', value: 'L' },
        { type: 'checkbox', name: 'c6', option: '布尔哨兵', value: 'OFF', trueValue: false, falseValue: 'OFF' },
        { type: 'checkbox', name: 'c7', option: '按钮模式', optionType: 'button', value: false },
      ],
    })
    mounts.push(handle)
    await flush()

    const form = handle.getComponentByName('cbForm') as { getData?: () => Record<string, unknown> }
    const labels = host.querySelectorAll<HTMLElement>('.vamis-checkbox-option')
    const c1Input = labels[0].querySelector('input') as HTMLInputElement
    expect(labels[0].textContent).toContain('同意协议')
    expect(labels[0].classList.contains('is-partial')).toBe(true)
    expect(labels[0].querySelector('.vamis-checkbox__mark')?.classList.contains('is-partial')).toBe(true)
    expect(c1Input.indeterminate).toBe(true)

    labels[0].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(form.getData!().c1).toBe('Y')
    const c1Rows = rows.filter((r) => r.tag === 'c1-change')
    expect(c1Rows).toHaveLength(1)
    expect(c1Rows[0].data.value).toBe('Y')
    expect(c1Rows[0].data.c1).toBe('Y')
    expect(Object.keys(c1Rows[0].context)).toEqual([])
    expect(rows.filter((r) => r.tag === 'c1-host-click')).toHaveLength(1)

    labels[1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows.filter((r) => r.tag === 'c2-change')).toHaveLength(1)
    expect(form.getData!().c2).toBe('NO')
    expect((labels[1].querySelector('input') as HTMLInputElement).checked).toBe(false)

    labels[2].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    labels[3].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(form.getData!().c3).toBe('R')
    expect(form.getData!().c4).toBe('L')
    expect((labels[2].querySelector('input') as HTMLInputElement).disabled).toBe(true)

    labels[4].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(form.getData!().c6).toBe(false)
    labels[4].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(form.getData!().c6).toBe('OFF')

    expect(host.querySelectorAll('.vamis-checkbox--button')).toHaveLength(1)
  })

  it('doAction clear writes empty string not falseValue, reset prefers pristine then resetValue and setValue accepts args/top-level value without change events', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(host, {
      type: 'form',
      name: 'cbActForm',
      actions: [],
      body: [
        {
          type: 'checkbox',
          id: 'cbActA',
          name: 'cbA',
          option: '动作A',
          value: 'P0',
          trueValue: 'Y',
          falseValue: 'N',
          resetValue: 'RV',
          onEvent: { change: { actions: [{ actionType: 'bFormB1CbCapture', tag: 'cbAct-change' }] } },
        },
        {
          type: 'checkbox',
          id: 'cbActB',
          name: 'cbB',
          option: '动作B',
          falseValue: 'N',
          resetValue: 'RV2',
          onEvent: { change: { actions: [{ actionType: 'bFormB1CbCapture', tag: 'cbAct-change' }] } },
        },
      ],
    })
    mounts.push(handle)
    await flush()

    const form = handle.getComponentByName('cbActForm') as { getData?: () => Record<string, unknown> }
    const apiA = (handle.getComponentById('cbActA') || handle.getComponentByName('cbA')) as unknown as { doAction: (a: Record<string, unknown>) => Promise<void> }
    const apiB = (handle.getComponentById('cbActB') || handle.getComponentByName('cbB')) as unknown as { doAction: (a: Record<string, unknown>) => Promise<void> }
    expect(typeof apiA?.doAction).toBe('function')

    await apiA.doAction({ actionType: 'clear' })
    await flush()
    expect(form.getData!().cbA).toBe('')
    await apiA.doAction({ actionType: 'setValue', args: { value: 'SET-A' } })
    await flush()
    expect(form.getData!().cbA).toBe('SET-A')
    await apiA.doAction({ actionType: 'reset' })
    await flush()
    expect(form.getData!().cbA).toBe('P0')

    await apiB.doAction({ actionType: 'clear' })
    await flush()
    expect(form.getData!().cbB).toBe('')
    await apiB.doAction({ actionType: 'setValue', value: 'TOP-B' })
    await flush()
    expect(form.getData!().cbB).toBe('TOP-B')
    await apiB.doAction({ actionType: 'reset' })
    await flush()
    expect(form.getData!().cbB).toBe('RV2')

    expect(rows.filter((r) => r.tag === 'cbAct-change')).toHaveLength(0)
  })
})
