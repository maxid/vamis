// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Captured {
  tag: string
  type: string
  data: Record<string, any>
  context: Record<string, any>
  prevented: boolean
}

const captured: Captured[] = []

registerAction('bTableCapture', (action, ctx) => {
  const event = ctx.event as VamisEvent
  captured.push({
    tag: String(action.tag || ''),
    type: event.type,
    data: { ...((event.data || {}) as Record<string, any>) },
    context: { ...(event.context || {}) },
    prevented: event.prevented,
  })
})

registerAction('bTablePrevent', (_action, ctx) => {
  ctx.event?.preventDefault()
})

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []

afterEach(async () => {
  captured.length = 0
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 10) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(schema: Record<string, unknown>, options: { data?: Record<string, unknown>; env?: Record<string, unknown> } = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema as never, options.data ? { data: options.data } : {}, options.env as never)
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function rowsOf(tag: string) {
  return captured.filter((row) => row.tag === tag)
}

const tableSchema = {
  type: 'table',
  id: 'btable-rt',
  source: '${items}',
  selectable: true,
  multiple: true,
  columns: [
    { name: 'id', label: 'ID' },
    { name: 'name', label: 'Name', sortable: true },
  ],
  onEvent: {
    rowClick: { actions: [{ actionType: 'bTableCapture', tag: 'rowClick' }] },
    rowDbClick: { actions: [{ actionType: 'bTableCapture', tag: 'rowDbClick' }] },
    rowMouseEnter: { actions: [{ actionType: 'bTableCapture', tag: 'rowMouseEnter' }] },
    rowMouseLeave: { actions: [{ actionType: 'bTableCapture', tag: 'rowMouseLeave' }] },
    columnSort: { actions: [{ actionType: 'bTableCapture', tag: 'columnSort' }] },
    selectedChange: { actions: [{ actionType: 'bTableCapture', tag: 'selectedChange' }] },
    click: { actions: [{ actionType: 'bTableCapture', tag: 'hostClick' }] },
  },
}

const items = [
  { id: 1, name: 'Beta' },
  { id: 2, name: 'Alpha' },
]

describe('B-TABLE runtime contract (table / table2 / table-view)', () => {
  it('table dispatches row events once with item/index/indexPath and host click once', async () => {
    const { host } = mount(tableSchema, { data: { items } })
    await flush()
    const row = host.querySelector<HTMLElement>('tbody tr[data-index]')!
    expect(row).toBeTruthy()
    row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    const clicks = rowsOf('rowClick')
    expect(clicks).toHaveLength(1)
    expect(clicks[0].type).toBe('rowClick')
    expect(clicks[0].data.item).toMatchObject({ id: 1, name: 'Beta' })
    expect(clicks[0].data.index).toBe(0)
    expect(clicks[0].data.indexPath).toBe('0')
    expect(clicks[0].context.nativeEvent?.type).toBe('click')
    expect(rowsOf('hostClick')).toHaveLength(1)
    expect(rowsOf('hostClick')[0].context.nativeEvent?.type).toBe('click')

    row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    await flush()
    expect(rowsOf('rowDbClick')).toHaveLength(1)
    expect(rowsOf('rowDbClick')[0].data.item.id).toBe(1)
    expect(rowsOf('rowDbClick')[0].context.nativeEvent?.type).toBe('dblclick')

    row.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await flush()
    expect(rowsOf('rowMouseEnter')).toHaveLength(1)
    expect(rowsOf('rowMouseEnter')[0].data.index).toBe(0)
    row.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }))
    await flush()
    expect(rowsOf('rowMouseLeave')).toHaveLength(1)
    expect(rowsOf('rowMouseLeave')[0].data.item.name).toBe('Beta')
  })

  it('table dispatches selectedChange and columnSort with contract payload, and prevents sort writes when prevented', async () => {
    const { host } = mount(tableSchema, { data: { items } })
    await flush()
    const check = host.querySelector<HTMLInputElement>('tbody .vamis-table__check input[type="checkbox"]')!
    expect(check).toBeTruthy()
    check.click()
    await flush()
    const selected = rowsOf('selectedChange')
    expect(selected).toHaveLength(1)
    expect(selected[0].data.selectedItems.map((row: any) => row.id)).toEqual([1])
    expect(selected[0].data.selectedIndexes).toEqual(['0'])
    expect(selected[0].data.unSelectedItems.map((row: any) => row.id)).toEqual([2])

    const sortBtn = host.querySelector<HTMLElement>('.vamis-table__sort-btn')!
    expect(sortBtn).toBeTruthy()
    const before = Array.from(host.querySelectorAll('tbody tr[data-index]')).map((row) => row.textContent || '')
    sortBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    const sort = rowsOf('columnSort')
    expect(sort).toHaveLength(1)
    expect(sort[0].data.orderBy).toBe('name')
    expect(sort[0].data.orderDir).toBe('asc')
    const after = Array.from(host.querySelectorAll('tbody tr[data-index]')).map((row) => row.textContent || '')
    expect(after[0]).toContain('Alpha')
    expect(after[0]).not.toBe(before[0])
  })

  it('table respects prevented columnSort and exposes selectAll/clearAll/toggleExpanded/setValue actions', async () => {
    const preventedSchema = {
      ...tableSchema,
      id: 'btable-prevent',
      onEvent: {
        columnSort: {
          actions: [
            { actionType: 'bTablePrevent' },
            { actionType: 'bTableCapture', tag: 'columnSort' },
          ],
        },
        selectedChange: { actions: [{ actionType: 'bTableCapture', tag: 'selectedChange' }] },
      },
      columns: [
        { name: 'id', label: 'ID' },
        { name: 'name', label: 'Name', sortable: true },
      ],
    }
    const { host, scoped } = mount(preventedSchema, { data: { items } })
    await flush()
    const sortBtn = host.querySelector<HTMLElement>('.vamis-table__sort-btn')!
    sortBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rowsOf('columnSort')).toHaveLength(1)
    expect(rowsOf('columnSort')[0].prevented).toBe(true)
    expect(Array.from(host.querySelectorAll('tbody tr[data-index]')).map((row) => row.textContent || '')[0]).toContain('Beta')

    await scoped.doAction({ actionType: 'selectAll', componentId: 'btable-prevent' })
    await flush()
    expect(rowsOf('selectedChange').at(-1)?.data.selectedItems).toHaveLength(2)
    await scoped.doAction({ actionType: 'clearAll', componentId: 'btable-prevent' })
    await flush()
    expect(rowsOf('selectedChange').at(-1)?.data.selectedItems).toHaveLength(0)

    await scoped.doAction({
      actionType: 'setValue',
      componentId: 'btable-prevent',
      args: { value: { items: [{ id: 9, name: 'Changed' }] } },
    })
    await flush()
    expect(host.querySelector('tbody')?.textContent).toContain('Changed')
  })

  it('table expands nested rows via toggleExpanded and renders row tree', async () => {
    const nested = [
      { id: 1, name: 'Beta', children: [{ id: 11, name: 'Child' }] },
      { id: 2, name: 'Alpha' },
    ]
    const { host, scoped } = mount(
      {
        ...tableSchema,
        id: 'btable-nested',
        onEvent: {},
      },
      { data: { items: nested } },
    )
    await flush()
    expect(host.querySelector('tbody')?.textContent).not.toContain('Child')
    await scoped.doAction({ actionType: 'toggleExpanded', componentId: 'btable-nested', args: { index: 0 } })
    await flush()
    expect(host.querySelector('tbody')?.textContent).toContain('Child')
    await scoped.doAction({ actionType: 'setExpanded', componentId: 'btable-nested', args: { index: 0, value: false } })
    await flush()
    expect(host.querySelector('tbody')?.textContent).not.toContain('Child')
  })

  it('table2 dispatches row events, columnSort and selectedChange with contract payloads', async () => {
    const schema = {
      type: 'table2',
      id: 'btable2-rt',
      source: '${items}',
      selectable: true,
      multiple: true,
      columns: [
        { name: 'id', label: 'ID' },
        { name: 'name', label: 'Name', sortable: true },
      ],
      onEvent: {
        rowClick: { actions: [{ actionType: 'bTableCapture', tag: 'rowClick' }] },
        rowDbClick: { actions: [{ actionType: 'bTableCapture', tag: 'rowDbClick' }] },
        rowMouseEnter: { actions: [{ actionType: 'bTableCapture', tag: 'rowMouseEnter' }] },
        rowMouseLeave: { actions: [{ actionType: 'bTableCapture', tag: 'rowMouseLeave' }] },
        columnSort: { actions: [{ actionType: 'bTableCapture', tag: 'columnSort' }] },
        selectedChange: { actions: [{ actionType: 'bTableCapture', tag: 'selectedChange' }] },
        click: { actions: [{ actionType: 'bTableCapture', tag: 'hostClick' }] },
      },
    }
    const { host, scoped } = mount(schema, { data: { items } })
    await flush()
    const row = host.querySelector<HTMLElement>('tbody tr[data-slot="table-row"]')!
    expect(row).toBeTruthy()
    row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    const clicks = rowsOf('rowClick')
    expect(clicks).toHaveLength(1)
    expect(clicks[0].data.item).toMatchObject({ id: 1, name: 'Beta' })
    expect(clicks[0].data.index).toBe(0)
    expect(clicks[0].context.nativeEvent?.type).toBe('click')
    expect(rowsOf('hostClick')).toHaveLength(1)

    row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    await flush()
    expect(rowsOf('rowDbClick')).toHaveLength(1)
    expect(rowsOf('rowDbClick')[0].context.nativeEvent?.type).toBe('dblclick')
    row.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await flush()
    expect(rowsOf('rowMouseEnter')).toHaveLength(1)
    row.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }))
    await flush()
    expect(rowsOf('rowMouseLeave')).toHaveLength(1)

    const check = host.querySelector<HTMLElement>('tbody .vamis-table2-check-cell [data-slot="checkbox"]')!
    expect(check).toBeTruthy()
    check.click()
    await flush()
    const selected = rowsOf('selectedChange')
    expect(selected).toHaveLength(1)
    expect(selected[0].data.selectedItems.map((item: any) => item.id)).toEqual([1])
    expect(selected[0].data.unSelectedItems.map((item: any) => item.id)).toEqual([2])

    const sortBtn = host.querySelector<HTMLElement>('.vamis-table__sort-btn')!
    sortBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    const sort = rowsOf('columnSort')
    expect(sort).toHaveLength(1)
    expect(sort[0].data.orderBy).toBe('name')
    expect(sort[0].data.orderDir).toBe('asc')
    expect(host.querySelector('tbody')?.textContent).toContain('Alpha')

    await scoped.doAction({ actionType: 'clearAll', componentId: 'btable2-rt' })
    await flush()
    expect(rowsOf('selectedChange').at(-1)?.data.selectedItems).toHaveLength(0)
  })

  it('table2 expand action expands rows and perPage paginates', async () => {
    const schema = {
      type: 'table2',
      id: 'btable2-expand',
      source: '${items}',
      expandable: { position: 'left', type: 'tpl', tpl: 'DETAIL' },
      columns: [{ name: 'id', label: 'ID' }],
      perPage: 2,
    }
    const expandedItems = [{ id: 1 }, { id: 2 }, { id: 3 }]
    const { host, scoped } = mount(schema, { data: { items: expandedItems } })
    await flush()
    expect(host.querySelector('tbody')?.textContent).not.toContain('DETAIL')
    const rows = host.querySelectorAll('tr[data-slot="table-row"]')
    expect(host.querySelectorAll('tbody tr.vamis-table2-row').length).toBeGreaterThanOrEqual(2)
    await scoped.doAction({ actionType: 'expand', componentId: 'btable2-expand', args: { value: 1 } })
    await flush()
    expect(host.querySelector('tbody')?.textContent).toContain('DETAIL')
    expect(rows.length).toBeGreaterThan(0)
  })

  it('table-view renders cols/rows/caption/spans and dispatches host mouse events once', async () => {
    const { host } = mount({
      type: 'table-view',
      id: 'btable-view-rt',
      width: 320,
      padding: '6px',
      border: true,
      borderColor: 'rgb(1, 2, 3)',
      caption: 'VIEW-TITLE',
      captionSide: 'bottom',
      cols: [{ span: 2, style: { width: '50%' } }],
      trs: [
        {
          height: 40,
          tds: [
            { colspan: 2, align: 'center', body: { type: 'tpl', tpl: 'CELL-A' } },
            { rowspan: 2, body: { type: 'tpl', tpl: 'CELL-B' } },
          ],
        },
        { tds: [{ body: { type: 'tpl', tpl: 'CELL-C' } }] },
      ],
      onEvent: {
        click: { actions: [{ actionType: 'bTableCapture', tag: 'viewClick' }] },
        mouseenter: { actions: [{ actionType: 'bTableCapture', tag: 'viewMouseEnter' }] },
        mouseleave: { actions: [{ actionType: 'bTableCapture', tag: 'viewMouseLeave' }] },
      },
    })
    await flush()
    const table = host.querySelector<HTMLTableElement>('table[data-slot="table-view"]')!
    expect(table).toBeTruthy()
    expect(table.getAttribute('style') || '').toContain('width: 320px')
    const caption = table.querySelector('caption')!
    expect(caption.textContent).toBe('VIEW-TITLE')
    expect(caption.getAttribute('style') || '').toContain('bottom')
    expect(table.querySelectorAll('col')).toHaveLength(1)
    const cells = table.querySelectorAll('td')
    expect(cells[0].getAttribute('colspan')).toBe('2')
    expect(cells[1].getAttribute('rowspan')).toBe('2')
    expect(table.textContent).toContain('CELL-A')
    expect(table.textContent).toContain('CELL-B')
    expect(table.textContent).toContain('CELL-C')
    const node = table.closest('.vamis-node')!
    node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rowsOf('viewClick')).toHaveLength(1)
    expect(rowsOf('viewClick')[0].context.nativeEvent?.type).toBe('click')
    node.dispatchEvent(new MouseEvent('mouseenter'))
    await flush()
    expect(rowsOf('viewMouseEnter')).toHaveLength(1)
    node.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()
    expect(rowsOf('viewMouseLeave')).toHaveLength(1)
  })
})
