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
const threeRows = [{ a: 'a1' }, { a: 'a2' }, { a: 'a3' }]

describe('InputTable drag', () => {
  it('shows the drag toggler and enters drag mode', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableDragForm',
      actions: [],
      data: { table: threeRows },
      body: {
        type: 'input-table',
        name: 'table',
        draggable: true,
        needConfirm: false,
        columns,
      },
    })

    await nextTick()
    const toggler = host.querySelector<HTMLButtonElement>('.vamis-table__drag-toggler')
    expect(toggler).not.toBeNull()
    expect(host.querySelector('.vamis-table__drag-cell')).toBeNull()
    toggler?.click()
    await nextTick()
    expect(toggler?.classList.contains('is-active')).toBe(true)
    expect(host.querySelector('.vamis-table__drag-tip')?.textContent).toContain('请拖动左边的按钮进行排序')
    expect(host.querySelectorAll('.vamis-table__drag-cell').length).toBeGreaterThan(0)
  })

  it('reorders on drop and persists only after submit', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableDragForm',
      actions: [],
      data: { table: threeRows },
      body: {
        type: 'input-table',
        name: 'table',
        draggable: true,
        needConfirm: false,
        columns,
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-table__drag-toggler')?.click()
    await nextTick()
    const rows = dataRows(host)
    dragRow(rows[0], rows[1])
    await nextTick()
    expect(firstValues(host)).toEqual(['a2', 'a1', 'a3'])
    expect(formOf(host, 'inputTableDragForm')?.getData?.()?.table).toEqual(threeRows)
    expect(host.querySelector('.vamis-table__heading')?.textContent).toContain('修改了顺序')
    const moved = dataRows(host)
    expect(moved[0]?.classList.contains('is-moved')).toBe(true)
    expect(moved[1]?.classList.contains('is-moved')).toBe(true)
    expect(moved[2]?.classList.contains('is-moved')).toBe(false)
    host.querySelector<HTMLButtonElement>('.vamis-input-table-save-order')?.click()
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableDragForm')?.getData?.()?.table).toEqual([
        { a: 'a2' },
        { a: 'a1' },
        { a: 'a3' },
      ]),
    )
  })

  it('discards a pending reorder and hides drag while editing', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableDragForm',
      actions: [],
      data: { table: threeRows },
      body: {
        type: 'input-table',
        name: 'table',
        draggable: true,
        editable: true,
        needConfirm: false,
        columns,
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-table__drag-toggler')?.click()
    await nextTick()
    const rows = dataRows(host)
    dragRow(rows[0], rows[1])
    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-discard-order')?.click()
    await nextTick()
    expect(firstValues(host)[0]).toBe('a1')
    expect(formOf(host, 'inputTableDragForm')?.getData?.()?.table).toEqual(threeRows)

    host.querySelector<HTMLButtonElement>('.vamis-input-table-edit')?.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-input-table-confirm')).not.toBeNull())
    expect(host.querySelector('.vamis-table__drag-toggler')).toBeNull()
    expect(host.querySelector('.vamis-table__drag-cell')).toBeNull()
  })

  it('initDrag / cancelDrag toggle drag cells via componentId', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableDragForm',
      actions: [],
      data: { table: threeRows },
      body: [
        {
          type: 'button',
          label: '开始表格排序',
          onEvent: {
            click: {
              actions: [{ componentId: 'drag-input-table', actionType: 'initDrag' }],
            },
          },
        },
        {
          type: 'button',
          label: '放弃表格排序',
          onEvent: {
            click: {
              actions: [{ componentId: 'drag-input-table', actionType: 'cancelDrag' }],
            },
          },
        },
        {
          type: 'input-table',
          id: 'drag-input-table',
          name: 'table',
          needConfirm: false,
          columns,
        },
      ],
    })

    await nextTick()
    const start = [...host.querySelectorAll('button')].find((item) => item.textContent?.trim() === '开始表格排序')
    const stop = [...host.querySelectorAll('button')].find((item) => item.textContent?.trim() === '放弃表格排序')
    start?.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-table__drag-cell')).not.toBeNull())
    stop?.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-table__drag-cell')).toBeNull())
  })

  it('keeps other pages when the current page is reordered', async () => {
    const six = [
      { a: 'a1' },
      { a: 'a2' },
      { a: 'a3' },
      { a: 'a4' },
      { a: 'a5' },
      { a: 'a6' },
    ]
    const { host } = mount({
      type: 'form',
      name: 'inputTableDragForm',
      actions: [],
      data: { table: six },
      body: {
        type: 'input-table',
        name: 'table',
        draggable: true,
        needConfirm: false,
        perPage: 5,
        columns,
      },
    })

    await nextTick()
    host.querySelector<HTMLElement>('.vamis-input-table-pager [data-pager="next"]')?.click()
    await vi.waitFor(() => expect(firstValues(host)).toEqual(['a6']))
    host.querySelector<HTMLElement>('.vamis-input-table-pager [data-pager="prev"]')?.click()
    await vi.waitFor(() => expect(firstValues(host)[0]).toBe('a1'))
    host.querySelector<HTMLButtonElement>('.vamis-table__drag-toggler')?.click()
    await nextTick()
    const rows = dataRows(host)
    dragRow(rows[0], rows[1])
    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-save-order')?.click()
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableDragForm')?.getData?.()?.table).toEqual([
        { a: 'a2' },
        { a: 'a1' },
        { a: 'a3' },
        { a: 'a4' },
        { a: 'a5' },
        { a: 'a6' },
      ]),
    )
  })
})
