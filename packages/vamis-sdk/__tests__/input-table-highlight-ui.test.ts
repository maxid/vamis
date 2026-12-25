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

function dataRows(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLTableRowElement>('.vamis-input-table tbody tr')].filter(
    (row) => !row.classList.contains('vamis-table__placeholder'),
  )
}

describe('InputTable rowClassNameExpr / extraName', () => {
  it('paints bg-success when rowClassNameExpr matches', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      data: { table: [{ a: 'a' }, { a: 'b' }] },
      body: {
        type: 'input-table',
        name: 'table',
        needConfirm: false,
        rowClassNameExpr: "${ a === 'a' ? 'bg-success' : '' }",
        columns: [{ name: 'a', label: 'A' }],
      },
    })

    await nextTick()
    const rows = dataRows(host)
    expect(rows[0]?.classList.contains('bg-success')).toBe(true)
    expect(rows[1]?.classList.contains('bg-success')).toBe(false)
  })

  it('updates rowClassNameExpr while a pending new row is typed', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      data: { table: [] },
      body: {
        type: 'input-table',
        name: 'table',
        addable: true,
        editable: true,
        rowClassNameExpr: "${ a === 'a' ? 'bg-success' : '' }",
        columns: [{ name: 'a', label: 'A' }],
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-add')?.click()
    await nextTick()
    const input = host.querySelector<HTMLInputElement>('.vamis-input-table tbody input')
    expect(input).toBeTruthy()
    input!.value = 'a'
    input!.dispatchEvent(new Event('input', { bubbles: true }))
    await vi.waitFor(() => expect(dataRows(host)[0]?.classList.contains('bg-success')).toBe(true))
  })

  it('reads and writes extraName as a sibling row field', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'inputTableRangeForm',
      actions: [],
      data: {
        table: [{ a: '1212', begin: '06:00', end: '07:00' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        needConfirm: false,
        columns: [
          { name: 'a', label: 'A' },
          { type: 'input-time-range', name: 'begin', extraName: 'end' },
        ],
      },
    })

    await nextTick()
    const rangeRoot = host.querySelector('.vamis-input-table tbody .vamis-date-range')
    expect(rangeRoot).toBeTruthy()
    const times = rangeRoot!.querySelectorAll<HTMLInputElement>('input.vamis-date-range__input')
    expect([...times].map((node) => node.value)).toEqual(['06:00', '07:00'])

    times[1]!.value = '08:00'
    times[1]!.dispatchEvent(new Event('input', { bubbles: true }))
    await vi.waitFor(() => {
      const table = (
        scoped.getComponentByName('inputTableRangeForm') as {
          getData?: () => { table?: Array<{ begin?: string; end?: string }> }
        }
      ).getData?.()?.table
      expect(table?.[0]).toMatchObject({ a: '1212', begin: '06:00', end: '08:00' })
    })
  })
})
