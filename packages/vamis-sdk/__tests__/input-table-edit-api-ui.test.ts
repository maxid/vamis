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

function mount(
  schema: unknown,
  env?: Parameters<typeof embed>[3],
) {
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

function typeInto(input: HTMLInputElement | null, value: string) {
  if (!input) throw new Error('missing input')
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('InputTable edit confirm and row APIs', () => {
  it('keeps typeless committed rows static until edit is confirmed', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'inputTableEditForm',
      actions: [],
      debug: true,
      data: {
        table: [{ a: 'a1' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        editable: true,
        columns: [{ name: 'a', label: 'A' }],
      },
    })

    await nextTick()
    const cells = host.querySelectorAll<HTMLTableCellElement>('tbody tr:first-child td')
    expect(cells[0]?.querySelector('input')).toBeNull()
    expect(cells[0]?.textContent).toContain('a1')
    expect(host.querySelector('.vamis-input-table-edit')).not.toBeNull()

    host.querySelector<HTMLButtonElement>('.vamis-input-table-edit')?.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-input-table-confirm')).not.toBeNull())
    typeInto(host.querySelector<HTMLInputElement>('tbody input'), 'a2')
    await nextTick()
    expect(scoped.getComponentByName('inputTableEditForm') && formOf(host, 'inputTableEditForm').getData?.()?.table).toEqual([
      { a: 'a1' },
    ])

    host.querySelector<HTMLButtonElement>('.vamis-input-table-cancel')?.click()
    await nextTick()
    expect(formOf(host, 'inputTableEditForm').getData?.()?.table).toEqual([{ a: 'a1' }])
    expect(host.querySelector('tbody input')).toBeNull()

    host.querySelector<HTMLButtonElement>('.vamis-input-table-edit')?.click()
    await vi.waitFor(() => expect(host.querySelector('tbody input')).not.toBeNull())
    typeInto(host.querySelector<HTMLInputElement>('tbody input'), 'a2')
    host.querySelector<HTMLButtonElement>('.vamis-input-table-confirm')?.click()
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableEditForm').getData?.()?.table).toEqual([{ a: 'a2' }]),
    )
  })

  it('does not persist a confirmed add when addApi fails', async () => {
    const notify = vi.fn()
    const fetcher = vi.fn(async () => ({ status: 422, msg: '新增失败', data: null }))
    const { host } = mount({
      type: 'form',
      name: 'inputTableAddApiForm',
      actions: [],
      data: {
        table: [{ a: 'old' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        addable: true,
        columns: [{ type: 'input-text', name: 'a' }],
        addApi: '/api/mock2/table/addFail',
      },
    }, { fetcher, notify })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-add')?.click()
    await nextTick()
    typeInto([...host.querySelectorAll<HTMLInputElement>('tbody input')].at(-1) || null, 'new')
    host.querySelector<HTMLButtonElement>('.vamis-input-table-confirm')?.click()
    await vi.waitFor(() => expect(notify).toHaveBeenCalledWith('error', '新增失败'))
    expect(formOf(host, 'inputTableAddApiForm').getData?.()?.table).toEqual([{ a: 'old' }])
    expect(host.querySelector('.vamis-input-table-confirm')).not.toBeNull()
  })

  it('persists a confirmed add after addApi succeeds and merges the payload', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, msg: '新增成功', data: { id: 9 } }))
    const { host } = mount({
      type: 'form',
      name: 'inputTableAddOkForm',
      actions: [],
      data: {
        table: [{ a: 'old' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        addable: true,
        columns: [{ type: 'input-text', name: 'a' }],
        addApi: '/api/mock2/table/addSuccess',
      },
    }, { fetcher })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-add')?.click()
    await nextTick()
    typeInto([...host.querySelectorAll<HTMLInputElement>('tbody input')].at(-1) || null, 'new')
    host.querySelector<HTMLButtonElement>('.vamis-input-table-confirm')?.click()
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableAddOkForm').getData?.()?.table).toEqual([
        { a: 'old' },
        { a: 'new', id: 9 },
      ]),
    )
    expect(host.querySelector('.vamis-input-table-confirm')).toBeNull()
  })

  it('calls updateApi on existing-row confirm and restore on cancel', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, msg: '编辑成功', data: { flag: 1 } }))
    const { host } = mount({
      type: 'form',
      name: 'inputTableUpdateForm',
      actions: [],
      data: {
        table: [{ a: 'a1' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        editable: true,
        columns: [{ name: 'a' }],
        updateApi: '/api/mock2/table/editSuccess',
      },
    }, { fetcher })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-edit')?.click()
    await vi.waitFor(() => expect(host.querySelector('tbody input')).not.toBeNull())
    typeInto(host.querySelector<HTMLInputElement>('tbody input'), 'a2')
    host.querySelector<HTMLButtonElement>('.vamis-input-table-confirm')?.click()
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableUpdateForm').getData?.()?.table).toEqual([
        { a: 'a2', flag: 1 },
      ]),
    )
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('deletes a row only after deleteApi succeeds', async () => {
    const confirm = vi.fn(async () => true)
    const fetcher = vi.fn(async (api: { url?: string }) => {
      expect(String(api.url)).toContain('/api/mock2/table/deleteSuccess')
      return { status: 0, msg: '删除成功', data: {} }
    })
    const { host } = mount({
      type: 'form',
      name: 'inputTableDeleteForm',
      actions: [],
      data: {
        table: [{ a: 'a1' }, { a: 'a2' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        removable: true,
        columns: [{ type: 'input-text', name: 'a' }],
        deleteApi: '/api/mock2/table/deleteSuccess',
      },
    }, { confirm, fetcher })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-del')?.click()
    await vi.waitFor(() => {
      expect(confirm).toHaveBeenCalled()
      expect(formOf(host, 'inputTableDeleteForm').getData?.()?.table).toEqual([{ a: 'a2' }])
    })
  })

  it('keeps the row when deleteApi fails or delete is prevented', async () => {
    const notify = vi.fn()
    const confirm = vi.fn(async () => true)
    const fetcher = vi.fn(async () => ({ status: 422, msg: '删除错误', data: null }))
    const { host } = mount({
      type: 'form',
      name: 'inputTableDeleteFailForm',
      actions: [],
      data: {
        table: [{ a: 'a1' }, { a: 'a2' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        removable: true,
        columns: [{ type: 'input-text', name: 'a' }],
        deleteApi: '/api/mock2/table/deleteFail',
        onEvent: {
          delete: {
            actions: [],
          },
        },
      },
    }, { confirm, fetcher, notify })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-del')?.click()
    await vi.waitFor(() => expect(notify).toHaveBeenCalledWith('error', '删除错误'))
    expect(formOf(host, 'inputTableDeleteFailForm').getData?.()?.table).toEqual([
      { a: 'a1' },
      { a: 'a2' },
    ])

    const prevented = mount({
      type: 'form',
      name: 'inputTableDeletePreventForm',
      actions: [],
      data: {
        table: [{ a: 'a1' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        removable: true,
        columns: [{ type: 'input-text', name: 'a' }],
        deleteApi: '/api/mock2/table/deleteSuccess',
        onEvent: {
          delete: {
            actions: [{ actionType: 'preventDefault' }],
          },
        },
      },
    }, { confirm, fetcher })
    await nextTick()
    prevented.host.querySelector<HTMLButtonElement>('.vamis-input-table-del')?.click()
    await nextTick()
    expect(formOf(prevented.host, 'inputTableDeletePreventForm').getData?.()?.table).toEqual([
      { a: 'a1' },
    ])
  })

  it('shows empty placeholder on addable tables and disables footer add while pending', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableEmptyAddForm',
      actions: [],
      body: {
        type: 'input-table',
        name: 'table',
        addable: true,
        editable: true,
        columns: [{ name: 'a', label: 'A' }],
      },
    })
    await nextTick()
    expect(host.querySelector('.vamis-table__placeholder')).not.toBeNull()
    expect(host.querySelector('.vamis-table__empty')?.textContent).toContain('<空>')
    expect(host.querySelector('tbody input')).toBeNull()

    host.querySelector<HTMLButtonElement>('.vamis-input-table-add')?.click()
    await vi.waitFor(() => expect(host.querySelector('.vamis-input-table-confirm')).not.toBeNull())
    expect(host.querySelector('.vamis-table__placeholder')).toBeNull()
    expect(host.querySelector('.vamis-input-table-add')?.getAttribute('aria-disabled')).toBe('true')
  })
})
