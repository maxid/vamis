// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Row {
  type: string
  data: Record<string, unknown>
  context: Record<string, unknown>
}

const rows: Row[] = []
registerAction('bFormB1RadioCapture', (action, ctx) => {
  const event = ctx.event as VamisEvent
  rows.push({ type: event.type, data: { ...event.data }, context: { ...event.context } })
  if (action.prevent) event.preventDefault()
})

afterAll(() => unregisterAction('bFormB1RadioCapture'))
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

describe('B-FormB1 radio runtime sentinel, payload/prevented and host events', () => {
  it('writes string/number/boolean-false sentinels with exact payload keys, blocks on prevented and dispatches host click once', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(
      host,
      {
        type: 'form',
        name: 'radioForm',
        actions: [],
        body: [
          {
            type: 'radio',
            name: 'r1',
            label: '业务单选标签',
            option: '业务选项勿译',
            optionType: 'button',
            value: 'NO',
            trueValue: 'YES',
            falseValue: 'NO',
            onEvent: {
              change: { actions: [{ actionType: 'bFormB1RadioCapture' }] },
              click: { actions: [{ actionType: 'bFormB1RadioCapture' }] },
              mouseenter: { actions: [{ actionType: 'bFormB1RadioCapture' }] },
              mouseleave: { actions: [{ actionType: 'bFormB1RadioCapture' }] },
            },
          },
          {
            type: 'radio',
            name: 'r2',
            label: '阻止写值',
            option: '阻止项',
            value: 'NO',
            trueValue: 'YES',
            falseValue: 'NO',
            onEvent: { change: { actions: [{ actionType: 'bFormB1RadioCapture', prevent: true }] } },
          },
          {
            type: 'radio',
            name: 'r3',
            option: '数值哨兵',
            value: 0,
            trueValue: 1,
            falseValue: 0,
            onEvent: { change: { actions: [{ actionType: 'bFormB1RadioCapture' }] } },
          },
          {
            type: 'radio',
            name: 'r4',
            option: '布尔false哨兵',
            value: 'OFF',
            trueValue: false,
            falseValue: 'OFF',
            onEvent: { change: { actions: [{ actionType: 'bFormB1RadioCapture' }] } },
          },
        ],
      },
      { locale: 'en-US' },
    )
    mounts.push(handle)
    await flush()

    const form = handle.getComponentByName('radioForm') as { getData?: () => Record<string, unknown> }
    const buttons = host.querySelectorAll<HTMLElement>('.vamis-radio--button')
    expect(buttons.length).toBe(1)
    expect(buttons[0].textContent).toContain('业务选项勿译')
    expect(host.textContent).toContain('业务单选标签')

    buttons[0].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(form.getData!().r1).toBe('YES')
    const r1Changes = rows.filter((r) => r.data.r1 !== undefined && r.data.value !== undefined)
    expect(r1Changes.length).toBe(1)
    expect(r1Changes[0].type).toBe('change')
    expect(r1Changes[0].data.value).toBe('YES')
    expect(r1Changes[0].data.r1).toBe('YES')
    expect(Object.keys(r1Changes[0].context)).toEqual([])
    const hostClicks = rows.filter((r) => r.type === 'click')
    expect(hostClicks.length).toBe(1)
    expect((hostClicks[0].context.nativeEvent as { type?: string } | undefined)?.type).toBe('click')

    const contractLookup = getComponentContract('radio')
    if (contractLookup.status === 'found') {
      const changeEv = contractLookup.contract.events?.find((e) => e.eventName === 'change')
      const clickEv = contractLookup.contract.events?.find((e) => e.eventName === 'click')
      const changeProps = (changeEv?.dataSchema?.[0] as any)?.properties || {}
      const clickProps = (clickEv?.dataSchema?.[0] as any)?.properties || {}
      expect(changeProps.data.properties.value).toBeTruthy()
      expect(changeProps.context).toBeUndefined()
      expect(clickProps.context.properties.nativeEvent).toBeTruthy()
    }

    rows.length = 0
    const r2Label = host.querySelectorAll<HTMLElement>('.vamis-radio-option')[0]!
    r2Label.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows.filter((r) => r.type === 'change')).toHaveLength(1)
    expect(form.getData!().r2).toBe('NO')
    expect(r2Label.querySelector('input')?.checked).toBe(false)

    rows.length = 0
    const r3Label = host.querySelectorAll<HTMLElement>('.vamis-radio-option')[1]!
    r3Label.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(form.getData!().r3).toBe(1)
    expect(typeof form.getData!().r3).toBe('number')

    const r4Label = host.querySelectorAll<HTMLElement>('.vamis-radio-option')[2]!
    r4Label.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(form.getData!().r4).toBe(false)
    expect(typeof form.getData!().r4).toBe('boolean')
  })
})

import { createApp, defineComponent, h, ref, type App } from 'vue'
import { createPinia } from 'pinia'
import { provideComboRadio } from '../../vamis/src/formContext'
import { VamisRoot } from '@maxid-open/vamis'

describe('B-FormB1 radio doAction, readOnly/partial/option and Combo radio block', () => {
  it('runs clear/reset/setValue doAction without change events, honors readOnly/partial/schema option and blocks early via Combo onChange false', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(host, {
      type: 'form',
      name: 'radioActForm',
      data: { isLocked: true },
      actions: [],
      body: [
        {
          type: 'radio',
          id: 'dr-api',
          name: 'dr',
          option: '可写值',
          value: 'INIT',
          trueValue: 'ON',
          falseValue: 'OFF',
          onEvent: { change: { actions: [{ actionType: 'bFormB1RadioCapture' }] } },
        },
        { type: 'radio', name: 'ro1', option: '只读项', readOnly: true, value: 'A' },
        { type: 'radio', name: 'ro2', option: '条件只读', readOnlyOn: '${isLocked}', value: 'B' },
        { type: 'radio', name: 'part1', option: '半选项', partial: true },
        { type: 'radio', name: 'schOpt', option: { type: 'tpl', tpl: 'Schema选项内容' } },
      ],
    })
    mounts.push(handle)
    await flush()

    const form = handle.getComponentByName('radioActForm') as { getData?: () => Record<string, unknown> }
    const api = handle.getComponentById('dr-api') as unknown as { doAction?: (a: Record<string, unknown>) => Promise<void> } | undefined
      ?? handle.getComponentByName('dr') as unknown as { doAction?: (a: Record<string, unknown>) => Promise<void> } | undefined
    expect(typeof api?.doAction).toBe('function')

    await api!.doAction!({ actionType: 'clear' })
    await flush()
    expect(form.getData!().dr).toBe('')
    await api!.doAction!({ actionType: 'setValue', args: { value: 'SET-V' } })
    await flush()
    expect(form.getData!().dr).toBe('SET-V')
    await api!.doAction!({ actionType: 'reset' })
    await flush()
    expect(form.getData!().dr).toBe('INIT')
    expect(rows.filter((r) => r.type === 'change')).toHaveLength(0)

    const labels = host.querySelectorAll<HTMLElement>('.vamis-radio-option')
    labels[0].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows.filter((r) => r.type === 'change')).toHaveLength(1)
    expect(form.getData!().dr).toBe('ON')

    labels[1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    labels[2].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(form.getData!().ro1).toBe('A')
    expect(form.getData!().ro2).toBe('B')
    expect(labels[1].querySelector('input')?.disabled).toBe(true)
    expect(labels[3].classList.contains('is-partial')).toBe(true)
    expect(labels[3].querySelector('.vamis-radio__mark')?.classList.contains('is-partial')).toBe(true)
    expect(host.textContent).toContain('Schema选项内容')

    const comboHost = document.createElement('div')
    document.body.appendChild(comboHost)
    const comboSpy = vi.fn((_ctx: Record<string, unknown>) => false as false | void)
    const rootRef = ref<{ scoped?: { getComponentByName?: (n: string) => unknown } } | null>(null)
    const app: App = createApp(defineComponent({
      setup() {
        provideComboRadio({ index: 3, onChange: (ctx) => comboSpy(ctx) })
        return () =>
          h(VamisRoot as never, {
            ref: rootRef,
            locale: 'zh-CN',
            schema: {
              type: 'form',
              name: 'comboRadioForm',
              actions: [],
              body: [
                {
                  type: 'radio',
                  name: 'cr',
                  option: '组合内单选',
                  value: 'OFF',
                  trueValue: 'ON',
                  falseValue: 'OFF',
                  onEvent: { change: { actions: [{ actionType: 'bFormB1RadioCapture' }] } },
                },
              ],
            },
          })
      },
    }))
    app.use(createPinia())
    app.mount(comboHost)
    mounts.push({ unmount: () => { app.unmount(); comboHost.remove() } } as unknown as ReturnType<typeof embed>)
    await flush()

    const comboForm = rootRef.value?.scoped?.getComponentByName?.('comboRadioForm') as { getData?: () => Record<string, unknown> } | undefined
    expect(comboForm?.getData?.().cr).toBe('OFF')
    const comboLabel = comboHost.querySelector<HTMLElement>('.vamis-radio-option')!
    const beforeComboRows = rows.filter((r) => r.type === 'change' && r.data.cr !== undefined).length
    comboLabel.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(comboSpy).toHaveBeenCalledTimes(1)
    expect(comboSpy.mock.calls[0][0]).toMatchObject({ index: 3, name: 'cr', trueValue: 'ON', falseValue: 'OFF' })
    expect(rows.filter((r) => r.type === 'change' && r.data.cr !== undefined)).toHaveLength(beforeComboRows)
    expect(comboForm?.getData?.().cr).toBe('OFF')
    expect(comboHost.textContent).toContain('组合内单选')

    comboSpy.mockImplementation(() => undefined)
    comboLabel.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows.filter((r) => r.type === 'change' && r.data.cr !== undefined)).toHaveLength(beforeComboRows + 1)
    expect(comboForm?.getData?.().cr).toBe('ON')
  })
})
