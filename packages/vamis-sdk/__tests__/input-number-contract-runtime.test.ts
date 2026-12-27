// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, registerAction, removeLocaleData, unregisterAction, type VamisEvent } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Row {
  type: string
  tag?: string
  data: Record<string, unknown>
  context: Record<string, unknown>
}

let preventChange = false
const rows: Row[] = []
registerAction('bFormB1NumCapture', (action, ctx) => {
  const event = ctx.event as VamisEvent
  rows.push({ type: event.type, tag: action.tag ? String(action.tag) : undefined, data: { ...event.data }, context: { ...event.context } })
  if (preventChange) event.preventDefault()
})

afterAll(() => unregisterAction('bFormB1NumCapture'))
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

function typeNative(el: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('B-FormB1 input-number runtime events, step/precision, units, percent, big and clear policy', () => {
  it('steps by step/min clamp with change-before-write payload and no nativeEvent, blocks on prevented, orders blur after commit change and honors input @click.stop', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(host, {
      type: 'form',
      name: 'numForm',
      actions: [],
      body: [
        {
          type: 'input-number',
          name: 'n1',
          value: 10,
          min: 0,
          max: 100,
          step: 2,
          precision: 0,
          onEvent: {
            change: { actions: [{ actionType: 'bFormB1NumCapture', tag: 'n1-change' }] },
            focus: { actions: [{ actionType: 'bFormB1NumCapture', tag: 'n1-focus' }] },
            blur: { actions: [{ actionType: 'bFormB1NumCapture', tag: 'n1-blur' }] },
            click: { actions: [{ actionType: 'bFormB1NumCapture', tag: 'n1-host-click' }] },
          },
        },
        { type: 'input-number', name: 'n3', value: 1, showAsPercent: true, suffix: '%', step: 1, precision: 0, onEvent: { change: { actions: [{ actionType: 'bFormB1NumCapture', tag: 'n3-change' }] } } },
        { type: 'input-number', name: 'n4', value: 0.12, showAsPercent: true },
      ],
    })
    mounts.push(handle)
    await flush()

    const form = handle.getComponentByName('numForm') as { getData?: () => Record<string, unknown> }
    const inputs = host.querySelectorAll<HTMLInputElement>('input.vamis-number__native')
    const n1Input = inputs[0]

    n1Input.dispatchEvent(new FocusEvent('focus'))
    await flush()
    expect(rows.filter((r) => r.tag === 'n1-focus')).toHaveLength(1)
    expect(rows[0].data.value).toBe(10)
    expect(Object.keys(rows[0].context)).toEqual([])

    n1Input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
    await flush()
    await vi.waitFor(() => expect(form.getData!().n1).toBe(12), { timeout: 2000 })
    const c1 = rows.filter((r) => r.tag === 'n1-change')
    expect(c1).toHaveLength(1)
    expect(c1[0].data.value).toBe(12)
    expect(c1[0].data.n1).toBe(12)
    expect(Object.keys(c1[0].context)).toEqual([])

    form && (await handle.doAction({ actionType: 'setValue', componentName: 'numForm', args: { value: { n1: 1 } } }))
    await flush()
    n1Input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await flush()
    await vi.waitFor(() => expect(form.getData!().n1).toBe(0), { timeout: 2000 })
    const cZero = rows.filter((r) => r.tag === 'n1-change').at(-1)!
    expect(cZero.data.value).toBe(0)

    preventChange = true
    n1Input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
    await flush()
    preventChange = false
    expect(form.getData!().n1).toBe(0)
    expect(n1Input.value).toBe('0')

    rows.length = 0
    n1Input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    const types = rows.map((r) => r.type)
    const blurIdx = types.lastIndexOf('blur')
    expect(blurIdx).toBeGreaterThan(0)
    expect(types[blurIdx - 1]).toBe('change')
    expect(rows[blurIdx].data.value).toBe(0)
    expect(Object.keys(rows[blurIdx].context)).toEqual([])

    const cLookup = getComponentContract('input-number')
    if (cLookup.status === 'found') {
      const changeDs = (cLookup.contract.events?.find((e) => e.eventName === 'change')?.dataSchema?.[0] as any)?.properties || {}
      expect(changeDs.data.properties.value).toBeTruthy()
      expect(changeDs.context).toBeUndefined()
    }

    rows.length = 0
    n1Input.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    expect(rows.filter((r) => r.tag === 'n1-host-click')).toHaveLength(0)
    const numWrap = n1Input.closest('.vamis-number') as HTMLElement
    numWrap.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    expect(rows.filter((r) => r.tag === 'n1-host-click')).toHaveLength(1)

    expect(inputs[1].value).toBe('100%')
    rows.length = 0
    inputs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
    await flush()
    await vi.waitFor(() => expect(form.getData!().n3).toBe(1.01), { timeout: 2000 })
    const n3Rows = rows.filter((r) => r.tag === 'n3-change')
    expect(n3Rows).toHaveLength(1)
    expect(n3Rows[0].data.value).toBe(1.01)
    expect(inputs[2].value).not.toContain('%')
  })

  it('honors decimal precision/step, unit attach/detach via unit menu without top-level schema.unit, big string precision and clearValueOnEmpty/resetValue policies', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(host, {
      type: 'form',
      name: 'num2Form',
      actions: [],
      body: [
        { type: 'input-number', name: 'p1', value: 1.25, precision: 2, step: 0.25 },
        {
          type: 'input-number',
          name: 'u1',
          value: '10px',
          unitOptions: [
            { label: '像素单位px', value: 'px' },
            { label: '业务百分比单位', value: '%' },
          ],
        },
        { type: 'input-number', name: 'u2', value: 10, unit: '%' } as Record<string, unknown>,
        { type: 'input-number', name: 'big1', big: true, value: '' },
        { type: 'input-number', name: 'c1', value: 5, clearValueOnEmpty: true, onEvent: { change: { actions: [{ actionType: 'bFormB1NumCapture', tag: 'c1-clear' }] } } },
        { type: 'input-number', name: 'c2', value: 5, resetValue: 7 },
      ],
    })
    mounts.push(handle)
    await flush()
    const form = handle.getComponentByName('num2Form') as { getData?: () => Record<string, unknown> }
    const inputs = host.querySelectorAll<HTMLInputElement>('input.vamis-number__native')

    const p1 = inputs[0]
    p1.dispatchEvent(new FocusEvent('focus'))
    await flush()
    p1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
    await flush()
    await vi.waitFor(() => expect(form.getData!().p1).toBe(1.5), { timeout: 2000 })
    p1.dispatchEvent(new FocusEvent('blur'))
    await flush()

    const u1Control = inputs[1].closest('.vamis-number-control') as HTMLElement
    const unitBtn = u1Control.querySelector<HTMLElement>('.vamis-number__unit')!
    expect(unitBtn.textContent).toContain('像素单位px')
    const u2Control = inputs[2].closest('.vamis-number-control') as HTMLElement
    expect(u2Control.querySelector('.vamis-number__unit')).toBeNull()

    unitBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush()
    const items = document.querySelectorAll<HTMLElement>('.vamis-number__unit-menu .vamis-select__item')
    expect(items.length).toBe(2)
    items[1].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    items[1].click()
    await flush()
    await vi.waitFor(() => expect(form.getData!().u1).toBe('10%'), { timeout: 2000 })
    expect(form.getData!().u2).toBe(10)

    typeNative(inputs[3], '12345678901234567890')
    await flush()
    await vi.waitFor(() => expect(form.getData!().big1).toBe('12345678901234567890'), { timeout: 2000 })
    expect(typeof form.getData!().big1).toBe('string')

    rows.length = 0
    typeNative(inputs[4], '')
    await flush()
    await vi.waitFor(() => expect(form.getData!().c1).toBeUndefined(), { timeout: 2000 })
    expect(rows.filter((r) => r.tag === 'c1-clear').length).toBeGreaterThanOrEqual(1)
    expect(rows.filter((r) => r.tag === 'c1-clear')[0].data.value).toBeUndefined()

    typeNative(inputs[5], '')
    await flush()
    await vi.waitFor(() => expect(form.getData!().c2).toBe(7), { timeout: 2000 })
    expect(typeof form.getData!().c2).toBe('number')
  })
})

describe('B-FormB1 input-number doAction and keyboard/readOnly', () => {
  it('doAction clear/reset emit change (preventable) while setValue skips change; focus actionType not handled by doAction; keyboard false and readOnly lock stepping', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(host, {
      type: 'form',
      name: 'numActForm',
      actions: [],
      body: [
        {
          type: 'input-number',
          id: 'numApi1',
          name: 'na1',
          value: 20,
          min: 0,
          max: 100,
          step: 3,
          onEvent: { change: { actions: [{ actionType: 'bFormB1NumCapture', tag: 'na1-change' }] } },
        },
        { type: 'input-number', name: 'noKey', value: 5, keyboard: false },
        { type: 'input-number', name: 'roNum', value: 8, readOnly: true },
      ],
    })
    mounts.push(handle)
    await flush()

    const form = handle.getComponentByName('numActForm') as { getData?: () => Record<string, unknown> }
    const api = handle.getComponentById('numApi1') as unknown as { doAction: (a: Record<string, unknown>) => Promise<void> }
    expect(typeof api?.doAction).toBe('function')
    const inputs = host.querySelectorAll<HTMLInputElement>('input.vamis-number__native')

    rows.length = 0
    await api.doAction({ actionType: 'setValue', args: { value: 33 } })
    await flush()
    expect(form.getData!().na1).toBe(33)
    expect(rows.filter((r) => r.type === 'change' && r.tag === 'na1-change')).toHaveLength(0)

    preventChange = true
    await api.doAction({ actionType: 'clear' })
    await flush()
    preventChange = false
    expect(form.getData!().na1).toBe(33)
    expect(rows.filter((r) => r.tag === 'na1-change').length).toBe(1)

    await api.doAction({ actionType: 'clear' })
    await flush()
    expect(form.getData!().na1).toBe('')
    await api.doAction({ actionType: 'reset' })
    await flush()
    expect(form.getData!().na1).toBe(20)

    await api.doAction({ actionType: 'focus' })
    await flush()
    expect(document.activeElement).not.toBe(inputs[0])

    const noKeyInput = inputs[1]
    noKeyInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
    await flush()
    expect(form.getData!().noKey).toBe(5)

    const roInput = inputs[2]
    expect(roInput.readOnly).toBe(true)
    roInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))
    await flush()
    expect(form.getData!().roNum).toBe(8)
    expect(inputs[2].closest('.vamis-number')?.querySelector('.vamis-number__handlers')).toBeNull()
  })
})

describe('B-FormB1 input-number runtime fixed label i18n', () => {
  it('reuses core InputNumber.increase/decrease labels bilingually with extendLocale priority while unitOptions labels stay verbatim', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const handle = embed(
      host,
      {
        type: 'form',
        actions: [],
        body: [
          {
            type: 'input-number',
            name: 'n',
            value: 5,
            unitOptions: [
              { label: '业务单位元勿译', value: 'u1' },
              { label: '业务单位件勿译', value: 'u2' },
            ],
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    mounts.push(handle)
    await flush()

    const upLabel = () => host.querySelector('.vamis-number__handler--up')?.getAttribute('aria-label')
    const downLabel = () => host.querySelector('.vamis-number__handler--down')?.getAttribute('aria-label')
    const unitText = () => host.querySelector('.vamis-number__unit')?.textContent
    expect(upLabel()).toBe('增加')
    expect(downLabel()).toBe('减少')
    expect(unitText()).toContain('业务单位元勿译')

    handle.updateProps({ locale: 'en-US' })
    await flush()
    expect(upLabel()).toBe('Increase')
    expect(downLabel()).toBe('Decrease')
    expect(unitText()).toContain('业务单位元勿译')

    extendLocale('en-US', { 'InputNumber.increase': 'HOST_INC_LABEL' })
    handle.updateProps({ locale: 'zh-CN' })
    await flush()
    handle.updateProps({ locale: 'en-US' })
    await flush()
    expect(upLabel()).toBe('HOST_INC_LABEL')

    const hostB = document.createElement('div')
    document.body.appendChild(hostB)
    const mB = embed(hostB, { type: 'form', actions: [], body: [{ type: 'input-number', name: 'nb', value: 1 }] }, { locale: 'en-US' })
    mounts.push(mB)
    await flush()
    expect(hostB.querySelector('.vamis-number__handler--up')?.getAttribute('aria-label')).toBe('HOST_INC_LABEL')

    removeLocaleData('en-US', 'InputNumber.increase')
    extendLocale('en-US', { 'InputNumber.increase': 'Increase' })
  })
})
