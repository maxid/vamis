import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(
  schema: unknown,
  env?: Parameters<typeof embed>[3],
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounts.push(scoped)
  return { host, scoped }
}

function inputNumberForm(value: unknown = 12) {
  return {
    type: 'page',
    body: {
      type: 'form',
      name: 'numberForm',
      actions: [],
      body: {
        type: 'input-number',
        name: 'number',
        label: '数字',
        value,
        unitOptions: ['px', '%', 'em'],
      },
    },
  }
}

describe('InputNumber UI', () => {
  it('uses an overlay unit menu on desktop', async () => {
    const { host } = mount(inputNumberForm())
    await nextTick()

    const unit = host.querySelector('.vamis-number__unit')
    expect(unit).toBeTruthy()
    unit?.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    await vi.waitFor(() =>
      expect(document.querySelector('.vamis-number__unit-menu')).toBeTruthy(),
    )
    expect(document.querySelector('.vamis-popup')).toBeNull()
  })

  it('ArrowDown opens the unit menu, Enter picks the highlighted unit, Escape closes', async () => {
    const { host, scoped } = mount(inputNumberForm())
    await nextTick()

    const unit = host.querySelector('.vamis-number__unit') as HTMLButtonElement
    expect(unit).toBeTruthy()
    unit.focus()
    unit.dispatchEvent(new FocusEvent('focus', { bubbles: true }))
    await nextTick()

    unit.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(document.querySelector('.vamis-number__unit-menu')).toBeTruthy())
    expect(host.querySelector('.vamis-number-control')?.classList.contains('is-unit-focus')).toBe(true)
    expect(document.querySelector('.vamis-select__item.is-highlight')?.textContent?.trim()).toBe('%')

    unit.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await vi.waitFor(() => {
      const form = scoped.getComponentByName('numberForm') as {
        getData?: () => Record<string, unknown>
      }
      expect(form?.getData?.()?.number).toBe('12%')
    })
    expect(document.querySelector('.vamis-number__unit-menu')).toBeNull()
    expect(document.activeElement).toBe(unit)

    unit.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(document.querySelector('.vamis-number__unit-menu')).toBeTruthy())
    unit.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(document.querySelector('.vamis-number__unit-menu')).toBeNull())
    expect(document.activeElement).toBe(unit)
  })

  it('uses the mobile bottom popup and writes the selected unit', async () => {
    const { host, scoped } = mount(inputNumberForm(), { mobileUI: true })
    await nextTick()

    const unit = host.querySelector('.vamis-number__unit')
    expect(unit).toBeTruthy()
    unit?.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    const popup = await vi.waitFor(() => {
      const next = document.querySelector('.vamis-number__unit-popup')
      expect(next).toBeTruthy()
      return next as HTMLElement
    })
    const percent = [...popup.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === '%',
    )
    expect(percent).toBeTruthy()
    percent?.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    await vi.waitFor(() => {
      const form = scoped.getComponentByName('numberForm') as {
        getData?: () => Record<string, unknown>
      }
      expect(form?.getData?.()?.number).toBe('12%')
    })
  })

  it('applies resetValue as soon as the input is cleared, without waiting for blur', async () => {
    const { host, scoped } = mount({
      type: 'page',
      body: {
        type: 'form',
        name: 'numberForm',
        actions: [],
        body: [
          {
            type: 'input-number',
            name: 'zero',
            label: '数字resetValue为0',
            resetValue: 0,
            value: 1234,
          },
          {
            type: 'input-number',
            name: 'min',
            label: '数字带有min',
            min: 100,
            resetValue: 0,
            value: 1234,
          },
        ],
      },
    })
    await nextTick()

    const inputs = [...host.querySelectorAll('.vamis-number__native')] as HTMLInputElement[]
    expect(inputs).toHaveLength(2)

    const formData = () =>
      (
        scoped.getComponentByName('numberForm') as {
          getData?: () => Record<string, unknown>
        }
      )?.getData?.()

    async function clearWhileFocused(input: HTMLInputElement) {
      input.focus()
      input.dispatchEvent(new FocusEvent('focus', { bubbles: true }))
      await nextTick()
      input.value = ''
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }

    await clearWhileFocused(inputs[0])
    await vi.waitFor(() => expect(formData()?.zero).toBe(0))
    expect(document.activeElement).toBe(inputs[0])
    await vi.waitFor(() => expect(inputs[0].value).toBe('0'))

    await clearWhileFocused(inputs[1])
    await vi.waitFor(() => expect(formData()?.min).toBe(100))
    expect(document.activeElement).toBe(inputs[1])
    await vi.waitFor(() => expect(inputs[1].value).toBe('100'))
  })

  it('keeps prefix, kilobit commas and suffix on focus', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'form',
        name: 'numberForm',
        actions: [],
        body: {
          type: 'input-number',
          name: 'number',
          label: '数字',
          value: 111111,
          prefix: '$',
          suffix: '%',
          kilobitSeparator: true,
        },
      },
    })
    await nextTick()

    const input = host.querySelector('.vamis-number__native') as HTMLInputElement
    expect(input.value).toBe('$111,111%')
    input.focus()
    input.dispatchEvent(new FocusEvent('focus', { bubbles: true }))
    await nextTick()
    expect(input.value).toBe('$111,111%')
  })

  it('debounces form data writes like Amis wrapControl lazyEmitChange', async () => {
    const { host, scoped } = mount({
      type: 'page',
      body: {
        type: 'form',
        name: 'numberForm',
        debug: true,
        actions: [],
        body: {
          type: 'input-number',
          name: 'number',
          label: '数字',
          big: true,
        },
      },
    })
    await nextTick()

    const formData = () =>
      (
        scoped.getComponentByName('numberForm') as {
          getData?: () => Record<string, unknown>
        }
      )?.getData?.()

    const input = host.querySelector('.vamis-number__native') as HTMLInputElement
    input.focus()
    input.dispatchEvent(new FocusEvent('focus', { bubbles: true }))
    await nextTick()

    vi.useFakeTimers()
    try {
      input.value = '12'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await nextTick()
      expect(formData()?.number).toBeUndefined()
      await vi.advanceTimersByTimeAsync(249)
      expect(formData()?.number).toBeUndefined()
      await vi.advanceTimersByTimeAsync(1)
      await nextTick()
      expect(formData()?.number).toBe('12')
    } finally {
      vi.useRealTimers()
    }
  })
})
