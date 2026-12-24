import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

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

  it('does not paint expand chrome until a row actually has children', async () => {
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
    expect(host.querySelector('.vamis-input-table-expand-all')).toBeNull()
    expect(host.querySelector('.vamis-input-table-expand')).toBeNull()
    expect(host.querySelector('.vamis-table__expand-space')).toBeNull()
    expect(host.querySelector('.vamis-input-table__tree-cell')).toBeNull()
    host.querySelectorAll<HTMLButtonElement>('.vamis-input-table-sub-add')[0]?.click()
    await vi.waitFor(() => expect(dataRows(host)).toHaveLength(3))
    expect(host.querySelector('.vamis-input-table-expand-all')).toBeTruthy()
    expect(host.querySelector('.vamis-input-table-expand')).toBeTruthy()
    expect(host.querySelector('.vamis-input-table__tree-cell')).toBeTruthy()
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

  it('needConfirm add-child on the last sibling keeps the layer and does not crush the child input', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableTreeForm',
      actions: [],
      data: { table: [{ a: 'a1' }, { a: 'a2' }, { a: 'a3' }] },
      body: {
        type: 'input-table',
        name: 'table',
        addable: true,
        childrenAddable: true,
        editable: true,
        removable: true,
        columns,
      },
    })

    await nextTick()
    const subAdds = host.querySelectorAll<HTMLButtonElement>('.vamis-input-table-sub-add')
    expect(subAdds).toHaveLength(3)
    subAdds[2]?.click()
    await vi.waitFor(() => expect(dataRows(host)).toHaveLength(4))
    const labels = dataRows(host).map((row) => row.textContent?.replace(/\s+/g, ' ').trim() ?? '')
    expect(labels.some((text) => text.includes('a1'))).toBe(true)
    expect(labels.some((text) => text.includes('a2'))).toBe(true)
    expect(labels.some((text) => text.includes('a3'))).toBe(true)
    const pending = host.querySelector('tr.is-pending')
    expect(pending).toBeTruthy()
    expect(pending?.querySelector('.vamis-input-table-confirm')).toBeTruthy()
    const treeInput = pending?.querySelector<HTMLInputElement>(
      '.vamis-input-table__tree-cell input, .vamis-input-table__tree-cell .vamis-text-control__native',
    )
    expect(treeInput).toBeTruthy()
    const treeCell = pending?.querySelector<HTMLElement>('.vamis-input-table__tree-cell')
    expect(treeCell && getComputedStyle(treeCell).display).not.toBe('flex')
    const node = treeCell?.querySelector<HTMLElement>(':scope > .vamis-node')
    expect(node && getComputedStyle(node).minWidth).not.toBe('0px')
    expect(node?.querySelector(':scope > .vamis-form-item--normal')).toBeTruthy()
    const op = pending?.querySelector<HTMLElement>('.vamis-input-table-op')
    expect(op?.classList.contains('is-sticky')).toBe(true)
  })

  it('needConfirm add-child on the first row leaves siblings static', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableTreeForm',
      actions: [],
      data: { table: [{ a: 'a1' }, { a: 'a2' }, { a: 'a3' }] },
      body: {
        type: 'input-table',
        name: 'table',
        addable: true,
        childrenAddable: true,
        editable: true,
        removable: true,
        columns,
      },
    })

    await nextTick()
    host.querySelectorAll<HTMLButtonElement>('.vamis-input-table-sub-add')[0]?.click()
    await vi.waitFor(() => expect(dataRows(host)).toHaveLength(4))
    const rows = dataRows(host)
    const pending = host.querySelectorAll('tr.is-pending')
    expect(pending).toHaveLength(1)
    expect(pending[0]?.querySelector('.vamis-input-table-confirm')).toBeTruthy()
    const labels = rows.map((row) => row.textContent?.replace(/\s+/g, ' ').trim() ?? '')
    expect(labels.some((text) => text.includes('a1'))).toBe(true)
    expect(labels.some((text) => text.includes('a2'))).toBe(true)
    expect(labels.some((text) => text.includes('a3'))).toBe(true)
    const siblings = rows.filter((row) => !row.classList.contains('is-pending'))
    expect(siblings).toHaveLength(3)
    for (const row of siblings) {
      expect(row.querySelector('.vamis-input-table-confirm')).toBeNull()
      expect(
        row.querySelector(
          'input, .vamis-text-control__native, textarea, select',
        ),
      ).toBeNull()
    }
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
