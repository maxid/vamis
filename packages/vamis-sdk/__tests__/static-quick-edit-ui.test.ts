import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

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

describe('Static quickEdit UI', () => {
  it('opens a number editor and writes the form on confirm', async () => {
    const { host, scoped } = mount({
      type: 'page',
      body: {
        type: 'form',
        name: 'staticForm',
        actions: [],
        body: {
          type: 'static',
          name: 'static',
          label: '静态展示',
          value: 'aaa',
          quickEdit: { type: 'number' },
        },
      },
    })

    await nextTick()
    expect(host.querySelector('.vamis-field-quick-edit-btn')).toBeTruthy()
    host.querySelector<HTMLButtonElement>('.vamis-field-quick-edit-btn')?.click()

    const input = await vi.waitFor(() => {
      const next = document.querySelector<HTMLInputElement>('.vamis-quick-edit-popover input')
      expect(next).toBeTruthy()
      return next!
    })
    expect(input.closest('.vamis-quick-edit-popover')).toBeTruthy()

    input.focus()
    input.value = '12'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    input.dispatchEvent(new FocusEvent('blur', { bubbles: true }))
    await nextTick()
    await Promise.resolve()
    await Promise.resolve()

    const buttons = document.querySelectorAll<HTMLButtonElement>('.vamis-quick-edit-popover__footer [data-slot="button"]')
    expect(buttons.length).toBeGreaterThanOrEqual(2)
    buttons[buttons.length - 1]?.click()

    await vi.waitFor(() => {
      const form = scoped.getComponentByName('staticForm') as {
        getData?: () => Record<string, unknown>
      }
      expect(form?.getData?.()?.static).toBe(12)
    })
    expect(document.querySelector('.vamis-quick-edit-popover')).toBeNull()
  })

  it('maps quickEdit true to a text editor', async () => {
    const { host } = mount({
      type: 'form',
      body: {
        type: 'static',
        name: 'text',
        label: '可快速编辑',
        value: '文本',
        quickEdit: true,
      },
    })
    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-field-quick-edit-btn')?.click()
    await vi.waitFor(() => {
      expect(document.querySelector('.vamis-quick-edit-popover .vamis-text-control')).toBeTruthy()
    })
  })
})
