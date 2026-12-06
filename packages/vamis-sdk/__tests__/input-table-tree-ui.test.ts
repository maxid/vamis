import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import 'vamis'

const mounts: Array<ReturnType<typeof embed>> = []
const scopes = new WeakMap<HTMLElement, ReturnType<typeof embed>>()

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema)
  mounts.push(scoped)
  scopes.set(host, scoped)
  return { host, scoped }
}

function formOf(host: HTMLElement, name: string) {
  return scopes.get(host)?.getComponentByName(name) as {
    getData?: () => Record<string, unknown>
  }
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

function dragRow(from: HTMLElement, to: HTMLElement) {
  from.dispatchEvent(new Event('dragstart', { bubbles: true }))
  to.dispatchEvent(new Event('dragenter', { bubbles: true }))
  from.dispatchEvent(new Event('dragend', { bubbles: true }))
}

const columns = [{ name: 'a', label: 'A' }]

describe('InputTable childrenAddable / nested drag', () => {
  it('paints a sub-add button and inserts the first child under that row', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableTreeForm',
      actions: [],
      data: { table: [{ a: 'a1' }, { a: 'a2' }] },
      body: {
        type: 'input-table',
        name: 'table',
        childrenAddable: true,
        needConfirm: false,
        columns,
      },
    })

    await nextTick()
    expect(host.querySelector('.vamis-input-table-add-row')).toBeNull()
    const subAdds = host.querySelectorAll<HTMLButtonElement>('.vamis-input-table-sub-add')
    expect(subAdds).toHaveLength(2)
    expect(subAdds[0]?.getAttribute('data-tooltip')).toBe('新增孩子')
    subAdds[0]?.click()
    await vi.waitFor(() => expect(dataRows(host)).toHaveLength(3))
    expect(firstValues(host)).toEqual(['a1', '', 'a2'])
    expect(formOf(host, 'inputTableTreeForm')?.getData?.()?.table).toEqual([
      { a: 'a1', children: [{}] },
      { a: 'a2' },
    ])
  })

  it('evaluates childrenAddable expressions on the row, including index', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableTreeForm',
      actions: [],
      data: { table: [{ a: 'a1' }, { a: 'a2' }, { a: 'a3' }] },
      body: {
        type: 'input-table',
        name: 'table',
        childrenAddable: "${a === 'a1' || index === 0}",
        needConfirm: false,
        columns,
      },
    })

    await nextTick()
    const subAdds = host.querySelectorAll<HTMLButtonElement>('.vamis-input-table-sub-add')
    expect(subAdds).toHaveLength(1)
    subAdds[0]?.click()
    await vi.waitFor(() => expect(dataRows(host)).toHaveLength(4))
    expect(formOf(host, 'inputTableTreeForm')?.getData?.()?.table).toEqual([
      { a: 'a1', children: [{}] },
      { a: 'a2' },
      { a: 'a3' },
    ])
  })

  it('maps scaffold parent when adding a child', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableTreeForm',
      actions: [],
      data: { table: [{ a: 'a1' }, { a: 'a2' }] },
      body: {
        type: 'input-table',
        name: 'table',
        childrenAddable: true,
        scaffold: { parentA: '${parent.a}' },
        needConfirm: false,
        columns: [
          { name: 'a', label: 'A' },
          { name: 'parentA', label: 'parentA' },
        ],
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-sub-add')?.click()
    await vi.waitFor(() => expect(dataRows(host)).toHaveLength(3))
    expect(formOf(host, 'inputTableTreeForm')?.getData?.()?.table).toEqual([
      { a: 'a1', children: [{ parentA: 'a1' }] },
      { a: 'a2' },
    ])
  })

  it('hides children-add when showTableAddBtn is false', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      data: { table: [{ a: 'a1' }] },
      body: {
        type: 'input-table',
        name: 'table',
        childrenAddable: true,
        showTableAddBtn: false,
        needConfirm: false,
        columns,
      },
    })

    await nextTick()
    expect(host.querySelector('.vamis-input-table-sub-add')).toBeNull()
  })

  it('shows nested drag handles without a toolbar toggler and reorders siblings', async () => {
    const tree = [
      { a: 'a1', children: [{ a: 'a1-1' }, { a: 'a1-2' }] },
      { a: 'a2' },
    ]
    const { host } = mount({
      type: 'form',
      name: 'inputTableTreeForm',
      actions: [],
      data: { table: tree },
      body: {
        type: 'input-table',
        name: 'table',
        draggable: true,
        needConfirm: false,
        columns,
      },
    })

    await nextTick()
    expect(host.querySelector('.vamis-table__drag-toggler')).toBeNull()
    expect(host.querySelector('.vamis-table__drag-cell')).toBeNull()
    host.querySelector<HTMLElement>('.vamis-input-table-expand')?.click()
    await nextTick()
    const handles = host.querySelectorAll('.vamis-table__drag-btn')
    expect(handles.length).toBeGreaterThan(1)
    const rows = dataRows(host)
    expect(firstValues(host)).toEqual(['a1', 'a1-1', 'a1-2', 'a2'])
    dragRow(rows[2], rows[1])
    await nextTick()
    expect(firstValues(host)).toEqual(['a1', 'a1-2', 'a1-1', 'a2'])
    expect(formOf(host, 'inputTableTreeForm')?.getData?.()?.table).toEqual(tree)
    host.querySelector<HTMLButtonElement>('.vamis-input-table-save-order')?.click()
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableTreeForm')?.getData?.()?.table).toEqual([
        { a: 'a1', children: [{ a: 'a1-2' }, { a: 'a1-1' }] },
        { a: 'a2' },
      ]),
    )
  })

  it('does not move a child onto a different parent', async () => {
    const tree = [
      { a: 'a1', children: [{ a: 'a1-1' }] },
      { a: 'a2', children: [{ a: 'a2-1' }] },
    ]
    const { host } = mount({
      type: 'form',
      name: 'inputTableTreeForm',
      actions: [],
      data: { table: tree },
      body: {
        type: 'input-table',
        name: 'table',
        draggable: true,
        needConfirm: false,
        columns,
      },
    })

    await nextTick()
    host.querySelectorAll<HTMLElement>('.vamis-input-table-expand').forEach((btn) => btn.click())
    await nextTick()
    const rows = dataRows(host)
    expect(firstValues(host)).toEqual(['a1', 'a1-1', 'a2', 'a2-1'])
    dragRow(rows[1], rows[2])
    await nextTick()
    expect(firstValues(host)).toEqual(['a1', 'a1-1', 'a2', 'a2-1'])
    expect(host.querySelector('.vamis-input-table-save-order')).toBeNull()
  })
})
