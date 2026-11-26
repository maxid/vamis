import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import 'vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema)
  mounts.push(scoped)
  return { host, scoped }
}

describe('Radio and InputTable', () => {
  it('lets checked override the visual state without changing the declared value', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'radioCheckedForm',
      actions: [],
      body: {
        type: 'radio',
        name: 'enabled',
        option: '启用',
        value: false,
        checked: true,
      },
    })

    await nextTick()
    const radio = host.querySelector<HTMLInputElement>('input[type="radio"]')
    expect(radio?.checked).toBe(true)
    expect(host.querySelector('.vamis-radio__mark')?.classList.contains('is-checked')).toBe(true)

    const form = scoped.getComponentByName('radioCheckedForm') as {
      getData?: () => Record<string, unknown>
    }
    expect(form?.getData?.()?.enabled).toBe(false)
  })

  it('puts labelClassName on the radio text span in button mode', async () => {
    const { host } = mount({
      type: 'form',
      body: {
        type: 'radio',
        name: 'enabled',
        option: '启用',
        optionType: 'button',
        labelClassName: 'radio-copy',
      },
    })

    await nextTick()
    const button = host.querySelector<HTMLElement>('.vamis-radio--button')
    expect(button?.classList.contains('radio-copy')).toBe(false)
    expect(button?.querySelector('span.radio-copy')?.textContent).toBe('启用')
  })

  it('keeps required errors on FormItem instead of painting text-input borders around the radio', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'radioRequiredForm',
      actions: [],
      body: {
        type: 'radio',
        name: 'enabled',
        label: '启用',
        option: '启用',
        required: true,
      },
    })

    await nextTick()
    const form = scoped.getComponentByName('radioRequiredForm') as {
      validate?: () => boolean
    }
    expect(form?.validate?.()).toBe(false)
    await nextTick()
    const item = host.querySelector('.vamis-form-item')
    expect(item?.classList.contains('is-error')).toBe(true)
    expect(item?.querySelector('.vamis-form__error')?.textContent?.trim()).toBe('这是必填项')
    expect(item?.querySelector('.vamis-radio__mark.is-error')).toBeNull()
  })

  it('keeps the native radio named and keyboard focusable', async () => {
    const { host } = mount({
      type: 'form',
      body: {
        type: 'radio',
        name: 'enabled',
        option: '启用',
        value: false,
      },
    })

    await nextTick()
    const radio = host.querySelector<HTMLInputElement>('input[type="radio"]')
    expect(radio?.name).toBe('enabled')
    expect(radio?.tabIndex).toBe(0)
    radio?.focus()
    expect(document.activeElement).toBe(radio)
  })

  it('keeps one radio selected per column across rows', async () => {
    const { host, scoped } = mount({
      type: 'page',
      body: {
        type: 'form',
        name: 'radioTableForm',
        actions: [],
        body: {
          type: 'input-table',
          name: 'rows',
          value: [
            { answer: true },
            { answer: false },
          ],
          columns: [
            {
              type: 'radio',
              name: 'answer',
              option: '标记',
            },
          ],
        },
      },
    })

    await nextTick()
    const radios = host.querySelectorAll<HTMLElement>('.vamis-radio-option')
    expect(radios).toHaveLength(2)
    radios[1].dispatchEvent(new MouseEvent('click', { bubbles: true }))

    const form = scoped.getComponentByName('radioTableForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() =>
      expect(form?.getData?.()?.rows).toEqual([
        { answer: false },
        { answer: true },
      ]),
    )
  })
})
