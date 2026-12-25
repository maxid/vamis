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

function mount(schema: unknown, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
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

function toastBodies() {
  return [...document.querySelectorAll('.vamis-toast__body')].map((node) => node.textContent || '')
}

const columns = [
  { name: 'a', label: 'A' },
  { name: 'b', label: 'B' },
]

function tableForm(onEvent: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return {
    type: 'form',
    name: 'inputTableRowForm',
    actions: [],
    data: {
      table: [
        { id: 1, a: 'a1', b: 'b1' },
        { id: 2, a: 'a2', b: 'b2' },
      ],
    },
    body: {
      type: 'input-table',
      name: 'table',
      needConfirm: false,
      columns,
      onEvent,
      ...extra,
    },
  }
}

describe('InputTable rowClick / deferApi', () => {
  it('dispatches rowClick with item / index / indexPath and skips control clicks', async () => {
    const { host } = mount(tableForm({
      rowClick: {
        actions: [{ actionType: 'toast', args: { msgType: 'info', msg: '${event.data | json:0}' } }],
      },
    }, { addable: true }))

    await nextTick()
    const rows = dataRows(host)
    expect(rows).toHaveLength(2)
    rows[0]?.click()
    await vi.waitFor(() => expect(toastBodies().length).toBe(1))
    const body = toastBodies()[0] || ''
    expect(body).toContain('"a":"a1"')
    expect(body).toContain('"index":0')
    expect(body).toContain('"indexPath":"0"')
    expect(body).toContain('"rowItem"')

    host.querySelector('input')?.click()
    await nextTick()
    expect(toastBodies()).toHaveLength(1)

    ;(host.querySelector('.vamis-input-table-add-row') as HTMLElement | null)?.click()
    await nextTick()
    expect(toastBodies()).toHaveLength(1)
  })

  it('dispatches rowDbClick and rowMouseEnter / rowMouseLeave', async () => {
    const { host } = mount(tableForm({
      rowDbClick: {
        actions: [{ actionType: 'toast', args: { msgType: 'info', msg: 'db:${event.data.index}' } }],
      },
      rowMouseEnter: {
        actions: [{ actionType: 'toast', args: { msgType: 'info', msg: 'enter:${event.data.indexPath}' } }],
      },
      rowMouseLeave: {
        actions: [{ actionType: 'toast', args: { msgType: 'info', msg: 'leave:${event.data.indexPath}' } }],
      },
    }))

    await nextTick()
    const row = dataRows(host)[1]
    expect(row).toBeTruthy()
    row?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    await vi.waitFor(() => expect(toastBodies().some((text) => text.includes('enter:1'))).toBe(true))
    row?.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }))
    await vi.waitFor(() => expect(toastBodies().some((text) => text.includes('leave:1'))).toBe(true))
    row?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await vi.waitFor(() => expect(toastBodies().some((text) => text.includes('db:1'))).toBe(true))
  })

  it('expands a defer:true row through deferApi and merges children into the form value', async () => {
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: 'ok',
      data: {
        id: 1,
        a: 'a1',
        children: [{ a: 'a1-1' }, { a: 'a1-2' }],
      },
    }))
    const { host } = mount(
      {
        type: 'form',
        name: 'inputTableDeferForm',
        actions: [],
        data: { table: [{ id: 1, a: 'a1', defer: true }] },
        body: {
          type: 'input-table',
          name: 'table',
          needConfirm: false,
          columns: [{ name: 'a', label: 'A' }],
          deferApi: '/api/mock2/crud/table6?parentId=${id}',
        },
      },
      { fetcher },
    )

    await nextTick()
    expect(dataRows(host)).toHaveLength(1)
    const expand = host.querySelector<HTMLElement>('.vamis-table__expand-btn')
    expect(expand).toBeTruthy()
    expand?.click()
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled())
    await vi.waitFor(() => expect(dataRows(host)).toHaveLength(3))
    expect(formOf(host, 'inputTableDeferForm')?.getData?.()?.table).toEqual([
      { id: 1, a: 'a1', defer: true, children: [{ a: 'a1-1' }, { a: 'a1-2' }] },
    ])
  })

  it('keeps add event value and table as the pre-insert list', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableAddEventForm',
      actions: [],
      data: { table: [{ a: 'a1', b: 'b1' }] },
      body: {
        type: 'input-table',
        name: 'table',
        addable: true,
        needConfirm: false,
        columns,
        onEvent: {
          add: {
            actions: [{ actionType: 'toast', args: { msgType: 'info', msg: 'ADD ${event.data | json:0}' } }],
          },
        },
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-add')?.click()
    await vi.waitFor(() => expect(toastBodies().some((text) => text.startsWith('ADD '))).toBe(true))
    const raw = toastBodies().find((text) => text.startsWith('ADD ')) || ''
    const payload = JSON.parse(raw.slice(4) || '{}') as {
      value?: unknown
      table?: unknown
      index?: number
      item?: unknown
    }
    expect(payload.table).toEqual([{ a: 'a1', b: 'b1' }, {}])
    expect(payload.value).toEqual(payload.table)
    expect(payload.index).toBe(1)
    expect(payload.item).toEqual({})
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableAddEventForm')?.getData?.()?.table).toEqual([
        { a: 'a1', b: 'b1' },
        {},
      ]),
    )
  })

  it('does not persist a row when add is prevented', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableAddPreventForm',
      actions: [],
      data: { table: [{ a: 'a1', b: 'b1' }] },
      body: {
        type: 'input-table',
        name: 'table',
        addable: true,
        needConfirm: false,
        columns,
        onEvent: {
          add: {
            actions: [{ actionType: 'preventDefault' }],
          },
        },
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-add')?.click()
    await nextTick()
    await nextTick()
    expect(formOf(host, 'inputTableAddPreventForm')?.getData?.()?.table).toEqual([
      { a: 'a1', b: 'b1' },
    ])
  })
})
