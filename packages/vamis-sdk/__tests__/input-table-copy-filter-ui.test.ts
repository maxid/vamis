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

describe('InputTable copy / index / filter / resize', () => {
  it('keeps combo cells in one data row and paints header resizers', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      data: {
        table: [{ a: 'a1', b: 'b1', c: { c1: '123', c2: '222' } }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        columns: [
          { name: 'a', label: 'A' },
          { name: 'b', label: 'B' },
          {
            type: 'combo',
            name: 'c',
            multiLine: true,
            multiple: false,
            items: [
              { type: 'input-text', name: 'c1' },
              { type: 'input-text', name: 'c2' },
            ],
          },
        ],
      },
    })

    await nextTick()
    expect(dataRows(host)).toHaveLength(1)
    expect(
      [...host.querySelectorAll('thead .vamis-table__th-title')].map((el) => el.textContent?.trim()),
    ).toEqual(['A', 'B', ''])
    expect(host.querySelector('.vamis-table-wrap')).not.toBeNull()
    const resizers = host.querySelectorAll('.vamis-table__col-resizer')
    expect(resizers.length).toBeGreaterThan(0)
    const row = dataRows(host)[0]
    expect(row?.textContent).toContain('a1')
    expect(row?.textContent).toContain('b1')
    expect(
      [...(row?.querySelectorAll('input') ?? [])].map((input) => input.value),
    ).toEqual(expect.arrayContaining(['123', '222']))
    const firstCol = host.querySelector<HTMLTableColElement>('colgroup col')
    resizers[0]?.dispatchEvent(new MouseEvent('mousedown', { clientX: 100, bubbles: true }))
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 160, bubbles: true }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    await nextTick()
    expect(firstCol?.style.width).toMatch(/px$/)
    expect(firstCol?.style.minWidth).toBe(firstCol?.style.width)
    expect(host.querySelector('.vamis-table-wrap.is-fixed')).toBeNull()
  })

  it('renders original 1-based index numbers', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      data: { table: [{ a: 'a1' }, { a: 'a2' }, { a: 'a3' }] },
      body: {
        type: 'input-table',
        name: 'table',
        showIndex: true,
        needConfirm: false,
        columns: [{ name: 'a', label: 'A' }],
      },
    })

    await nextTick()
    expect(host.querySelector('thead .vamis-table__index-cell')?.textContent).toContain('序号')
    expect(
      [...host.querySelectorAll('tbody .vamis-table__index-cell')].map((cell) => cell.textContent?.trim()),
    ).toEqual(['1', '2', '3'])
    expect(host.querySelector('thead .vamis-table__index-cell .vamis-table__col-resizer')).not.toBeNull()
    const indexCol = host.querySelector<HTMLTableColElement>('col[data-col="index"]')
    expect(indexCol?.style.width).toBe('var(--table-index-w)')
    expect(indexCol?.style.minWidth).toBe('var(--table-index-w)')
  })

  it('keeps auto table-layout after dragging a data column next to 序号', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      data: { table: [{ a: 'a1', b: 'b1' }, { a: 'a2', b: 'b2' }] },
      body: {
        type: 'input-table',
        name: 'table',
        showIndex: true,
        needConfirm: false,
        columns: [
          { name: 'a', label: 'A' },
          { name: 'b', label: 'B' },
        ],
      },
    })

    await nextTick()
    const resizers = host.querySelectorAll('.vamis-table__col-resizer')
    expect(resizers).toHaveLength(3)
    const aCol = host.querySelectorAll<HTMLTableColElement>('colgroup col')[1]
    resizers[1]?.dispatchEvent(new MouseEvent('mousedown', { clientX: 100, bubbles: true }))
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 180, bubbles: true }))
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
    await nextTick()
    expect(aCol?.style.width).toMatch(/px$/)
    expect(aCol?.style.minWidth).toBe(aCol?.style.width)
    expect((host.querySelector('col[data-col="index"]') as HTMLElement | null)?.style.width).toBe('var(--table-index-w)')
    expect(host.querySelector('.vamis-table-wrap.is-fixed')).toBeNull()
  })

  it('copies the current row after the source', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableCopyForm',
      actions: [],
      data: { table: [{ a: 'a1', id: 1 }, { a: 'a2', id: 2 }] },
      body: {
        type: 'input-table',
        name: 'table',
        copyable: true,
        needConfirm: false,
        columns: [{ name: 'a', label: 'A' }],
      },
    })

    await nextTick()
    expect(host.querySelectorAll('.vamis-input-table-copy')).toHaveLength(2)
    dataRows(host)[0]?.querySelector<HTMLButtonElement>('.vamis-input-table-copy')?.click()
    await vi.waitFor(() => expect(firstValues(host)).toEqual(['a1', 'a1', 'a2']))
    expect(formOf(host, 'inputTableCopyForm')?.getData?.().table).toEqual([
      { a: 'a1', id: 1 },
      { a: 'a1', id: 1 },
      { a: 'a2', id: 2 },
    ])
  })

  it('filters filterable columns and keeps original indexes', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      data: {
        table: [
          { grade: 'A', version: '1' },
          { grade: 'B', version: '2' },
          { grade: 'A', version: '3' },
        ],
      },
      body: {
        type: 'input-table',
        name: 'table',
        showIndex: true,
        needConfirm: false,
        columns: [
          { name: 'grade', label: 'CSS grade', filterable: { options: ['A', 'B'] } },
          { name: 'version', label: 'Version', searchable: true, sortable: true },
        ],
      },
    })

    await nextTick()
    host.querySelector<HTMLElement>('.vamis-table__filter-btn [role="button"]')?.click()
    await nextTick()
    const option = [...document.querySelectorAll('.vamis-table-filter .vamis-dropdown-item')].find(
      (item) => item.textContent?.trim() === 'A',
    ) as HTMLElement | undefined
    option?.click()
    await vi.waitFor(() => {
      expect(
        [...host.querySelectorAll('tbody .vamis-table__index-cell')].map((cell) => cell.textContent?.trim()),
      ).toEqual(['1', '3'])
    })
    host.querySelector<HTMLElement>('.vamis-table__sort-btn')?.click()
    await nextTick()
    expect(firstValues(host)).toEqual(['A', 'A'])
  })

  it('renders add/copy/edit as text when BtnIcon is false', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      data: { table: [{ a: 'a1', b: 'b1' }] },
      body: {
        type: 'input-table',
        name: 'table',
        addable: true,
        addBtnLabel: '添加',
        addBtnIcon: false,
        copyable: true,
        copyBtnLabel: '复制',
        copyBtnIcon: false,
        editable: true,
        editBtnLabel: '编辑',
        editBtnIcon: false,
        columns: [
          { name: 'a', label: 'A' },
          { name: 'b', label: 'B' },
        ],
      },
    })

    await nextTick()
    const actions = host.querySelector('.vamis-input-table-actions')
    expect(
      [...(actions?.querySelectorAll('button') ?? [])].map((btn) => btn.textContent?.trim()),
    ).toEqual(['添加', '复制', '编辑'])
    expect(actions?.querySelector('svg')).toBeNull()
    expect(host.querySelector('.vamis-input-table-add')?.textContent?.trim()).toBe('新增')
  })
})
