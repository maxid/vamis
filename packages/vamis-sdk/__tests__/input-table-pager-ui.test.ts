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
  return host
}

function dataRows(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLTableRowElement>('.vamis-input-table tbody tr')].filter(
    (row) => !row.classList.contains('vamis-table__placeholder'),
  )
}

function firstValues(host: HTMLElement) {
  return dataRows(host).map(
    (row) => row.querySelector<HTMLInputElement>('input')?.value ?? '',
  )
}

const sixRows = [
  { a: 'a1' },
  { a: 'a2' },
  { a: 'a3' },
  { a: 'a4' },
  { a: 'a5' },
  { a: 'a6' },
]

describe('InputTable pagination', () => {
  it('shows the first page and pager when perPage is smaller than length', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: { table: sixRows },
      body: {
        type: 'input-table',
        name: 'table',
        perPage: 5,
        needConfirm: false,
        columns: [{ name: 'a', label: 'A' }],
      },
    })

    await nextTick()
    expect(firstValues(host)).toEqual(['a1', 'a2', 'a3', 'a4', 'a5'])
    expect(host.querySelector('.vamis-input-table-pager')).not.toBeNull()
    host.querySelector<HTMLElement>('.vamis-input-table-pager [data-pager="next"]')?.click()
    await vi.waitFor(() => expect(firstValues(host)).toEqual(['a6']))
  })

  it('jumps to the last page after adding a top-level row', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: { table: sixRows },
      body: {
        type: 'input-table',
        name: 'table',
        addable: true,
        perPage: 5,
        needConfirm: false,
        columns: [{ name: 'a', label: 'A' }],
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-add')?.click()
    await vi.waitFor(() => expect(dataRows(host)).toHaveLength(2))
    expect(firstValues(host)[0]).toBe('a6')
  })

  it('disables the pager while a pending edit is open', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: { table: sixRows },
      body: {
        type: 'input-table',
        name: 'table',
        editable: true,
        perPage: 5,
        columns: [{ name: 'a', label: 'A' }],
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-edit')?.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-input-table-confirm')).not.toBeNull())
    expect(host.querySelector('[data-vamis-pagination]')?.classList.contains('disabled')).toBe(true)
    host.querySelector<HTMLElement>('.vamis-input-table-pager [data-pager="next"]')?.click()
    await nextTick()
    expect(firstValues(host)[0]).toBe('a1')
  })

  it('injects cxd maxButtons 9 so long lists show 1 2 3 4 5 6 7 … N', async () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ a: `a${i + 1}` }))
    const host = mount({
      type: 'form',
      actions: [],
      data: { table: rows },
      body: {
        type: 'input-table',
        name: 'table',
        perPage: 10,
        needConfirm: false,
        columns: [{ name: 'a', label: 'A' }],
      },
    })

    await nextTick()
    const nums = [...host.querySelectorAll<HTMLElement>('.vamis-input-table-pager [data-pager="page"]')].map(
      (el) => el.textContent?.trim(),
    )
    expect(nums).toEqual(['1', '2', '3', '4', '5', '6', '7', '10'])
    expect(host.querySelector('.vamis-input-table-pager [data-pager="ellipsis"]')).not.toBeNull()
  })
})
