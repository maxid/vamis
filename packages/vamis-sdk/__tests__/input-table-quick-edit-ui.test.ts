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

describe('InputTable idle quickEdit', () => {
  it('keeps a pencil on plain cells and writes the row on confirm', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'tableForm',
      actions: [],
      data: {
        table: [{ a: 'a1', b: 'b1' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        columns: [
          {
            name: 'a',
            label: 'A',
            quickEdit: { type: 'select', options: ['a1', 'a2', 'a3'] },
          },
          { name: 'b', label: 'B', quickEdit: true },
        ],
      },
    })

    await nextTick()
    expect(host.querySelectorAll('[data-vamis-quick-edit]')).toHaveLength(2)
    expect(host.textContent).toContain('a1')
    expect(host.querySelector('.vamis-field-quick-edit-btn')).toBeTruthy()
    host.querySelectorAll<HTMLButtonElement>('.vamis-field-quick-edit-btn')[1]?.click()

    const input = await vi.waitFor(() => {
      const next = document.querySelector<HTMLInputElement>('.vamis-quick-edit-popover input')
      expect(next).toBeTruthy()
      return next!
    })
    input.focus()
    input.value = 'b9'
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
      const form = scoped.getComponentByName('tableForm') as {
        getData?: () => Record<string, unknown>
      }
      const rows = form?.getData?.()?.table as Array<Record<string, unknown>>
      expect(rows?.[0]?.b).toBe('b9')
      expect(rows?.[0]?.a).toBe('a1')
    })
    expect(document.querySelector('.vamis-quick-edit-popover')).toBeNull()
  })

  it('opens a select editor for object quickEdit', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      data: { table: [{ a: 'a1', b: 'b1' }] },
      body: {
        type: 'input-table',
        name: 'table',
        columns: [
          {
            name: 'a',
            label: 'A',
            quickEdit: { type: 'select', options: ['a1', 'a2', 'a3'] },
          },
          { name: 'b', label: 'B', quickEdit: true },
        ],
      },
    })
    await nextTick()
    host.querySelectorAll<HTMLButtonElement>('.vamis-field-quick-edit-btn')[0]?.click()
    await vi.waitFor(() => {
      expect(document.querySelector('.vamis-quick-edit-popover .vamis-select')).toBeTruthy()
    })
  })

  it('does not put pencils on addable confirm-mode cells', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      data: { table: [{ a: 'a1' }] },
      body: {
        type: 'input-table',
        name: 'table',
        addable: true,
        columns: [{ name: 'a', label: 'A' }],
      },
    })
    await nextTick()
    expect(host.querySelector('.vamis-field-quick-edit-btn')).toBeNull()
  })
})
