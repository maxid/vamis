// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Captured {
  tag: string
  type: string
  data: Record<string, any>
  errorText?: string
}

const captured: Captured[] = []

registerAction('bCrudCapture', (action, ctx) => {
  const event = ctx.event
  const data = { ...((event?.data || {}) as Record<string, any>) }
  captured.push({
    tag: String(action.tag || ''),
    type: String(event?.type || ''),
    data,
    ...(data.error !== undefined
      ? { errorText: String((data.error as { message?: string })?.message ?? data.error) }
      : {}),
  })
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

async function waitFor(check: () => boolean, timeout = 5000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
  }
  throw new Error('waitFor timeout')
}

function mount(
  schema: Record<string, unknown>,
  options: { data?: Record<string, unknown>; env?: Record<string, unknown> } = {},
) {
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

function buttonByText(root: ParentNode, text: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll('button')].find((button) =>
    (button.textContent || '').trim().includes(text),
  ) as HTMLButtonElement | undefined
}

function setInput(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

const items = [
  { id: 1, engine: 'Trident', grade: 'A' },
  { id: 2, engine: 'WebKit', grade: 'B' },
]

const baseSchema = {
  type: 'crud',
  id: 'bcrud-rt',
  source: '${items}',
  selectable: true,
  multiple: true,
  columnsTogglable: true,
  columns: [
    { name: 'id', label: 'ID' },
    { name: 'engine', label: 'Engine' },
  ],
  onEvent: {
    selectedChange: { actions: [{ actionType: 'bCrudCapture', tag: 'selectedChange' }] },
    columnToggled: { actions: [{ actionType: 'bCrudCapture', tag: 'columnToggled' }] },
    rowClick: { actions: [{ actionType: 'bCrudCapture', tag: 'rowClick' }] },
    click: { actions: [{ actionType: 'bCrudCapture', tag: 'hostClick' }] },
    mouseenter: { actions: [{ actionType: 'bCrudCapture', tag: 'hostMouseenter' }] },
  },
}

describe('B-CRUD runtime contract (crud events/actions and crud2 regression)', () => {
  it('dispatches selectedChange, rowClick, host click and columnToggled once with contract payload', async () => {
    const { host } = mount(baseSchema, { data: { items } })
    await flush()
    const row = host.querySelector<HTMLElement>('tbody tr')!
    expect(row).toBeTruthy()
    const cell = row.querySelector<HTMLElement>('td:nth-child(2)')!
    cell.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    const rowClicks = rowsOf('rowClick')
    expect(rowClicks).toHaveLength(1)
    expect(rowClicks[0].type).toBe('rowClick')
    expect(rowClicks[0].data.item).toMatchObject({ id: 1, engine: 'Trident' })
    expect(rowClicks[0].data.index).toBe(0)
    expect(rowClicks[0].data.indexPath).toBe('0')
    expect(rowsOf('hostClick')).toHaveLength(1)

    const check = row.querySelector<HTMLElement>('.vamis-crud-check [data-slot="checkbox"]')!
    expect(check).toBeTruthy()
    check.click()
    await flush()
    const selected = rowsOf('selectedChange')
    expect(selected).toHaveLength(1)
    expect(selected[0].type).toBe('selectedChange')
    expect(selected[0].data.selectedItems.map((item: any) => item.id)).toEqual([1])
    expect(selected[0].data.selectedIndexes).toEqual(['0'])
    expect(selected[0].data.unSelectedItems.map((item: any) => item.id)).toEqual([2])
    check.click()
    await flush()
    expect(rowsOf('selectedChange')).toHaveLength(2)
    expect(rowsOf('selectedChange')[1].data.selectedItems).toEqual([])
    expect(rowsOf('selectedChange')[1].data.unSelectedItems.map((item: any) => item.id)).toEqual([1, 2])

    const toggler = host.querySelector<HTMLElement>('.vamis-column-toggler__btn')!
    expect(toggler).toBeTruthy()
    toggler.click()
    await flush()
    const menu = document.querySelector('.vamis-column-toggler__menu')!
    expect(menu).toBeTruthy()
    ;(menu.querySelectorAll('label')[1] as HTMLElement).click()
    await flush()
    const toggled = rowsOf('columnToggled')
    expect(toggled).toHaveLength(1)
    expect(toggled[0].type).toBe('columnToggled')
    expect(toggled[0].data.columns).toHaveLength(1)
    expect(toggled[0].data.columns[0].name).toBe('engine')

    const node = host.querySelector<HTMLElement>('.vamis-node') || host.firstElementChild!
    node.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    await flush()
    expect(rowsOf('hostMouseenter')).toHaveLength(1)
    expect(rowsOf('hostMouseenter')[0].type).toBe('mouseenter')
  })

  it('dispatches quickSaveSucc/quickSaveFail and supports submitQuickEdit/discardQuickEdit/cancelQuickEdit actions', async () => {
    const state = {
      rows: items.map((row) => ({ ...row })),
      gets: 0,
      posts: [] as Array<{ url: string; data: any }>,
      failSave: false,
    }
    const notify = vi.fn()
    const fetcher = vi.fn(async (api: any, data: any) => {
      const url = String(api?.url || '')
      const method = String(api?.method || 'get').toLowerCase()
      if (url.includes('/sample/bulkUpdate')) {
        state.posts.push({ url, data: { ...(data || {}) } })
        if (state.failSave) return { status: 500, msg: '保存失败啦', data: {} }
        state.rows = state.rows.map((row) => {
          const hit = (data?.rows || []).find((item: any) => String(item.id) === String(row.id))
          return hit ? { ...hit } : row
        })
        return { status: 0, msg: '保存成功', data: { saved: 1 } }
      }
      state.gets += 1
      const page = Number(data?.page || 1)
      const perPage = Number(data?.perPage || 10)
      const start = (page - 1) * perPage
      const list = state.rows.slice(start, start + perPage).map((row) => ({ ...row }))
      return { status: 0, msg: '', data: { items: list, rows: list, total: state.rows.length, count: state.rows.length } }
    })
    const { host, scoped } = mount(
      {
        type: 'crud',
        id: 'bcrud-quick',
        name: 'crudBulk',
        syncLocation: false,
        api: '/api/mock2/sample',
        quickSaveApi: 'post:/api/mock2/sample/bulkUpdate',
        onEvent: {
          quickSaveSucc: { actions: [{ actionType: 'bCrudCapture', tag: 'quickSaveSucc' }] },
          quickSaveFail: { actions: [{ actionType: 'bCrudCapture', tag: 'quickSaveFail' }] },
        },
        columns: [
          { name: 'id', label: 'ID' },
          { name: 'engine', label: 'Engine', quickEdit: true },
        ],
      },
      { env: { fetcher, notify } },
    )
    await waitFor(() => host.textContent?.includes('Trident') === true)

    async function edit(value: string) {
      ;(host.querySelector('.vamis-field-quick-edit-btn') as HTMLElement).click()
      const input = await vi.waitFor(() => {
        const el = document.querySelector<HTMLInputElement>('.vamis-quick-edit-popover input')
        expect(el).toBeTruthy()
        return el!
      })
      setInput(input, value)
      await flush()
      const buttons = document.querySelectorAll<HTMLButtonElement>(
        '.vamis-quick-edit-popover__footer [data-slot="button"]',
      )
      buttons[buttons.length - 1].click()
      await flush()
      await waitFor(() => host.querySelector('.vamis-crud__heading') !== null)
    }

    await edit('discarded')
    await scoped.doAction({ actionType: 'discardQuickEdit', componentId: 'bcrud-quick' })
    await flush()
    expect(host.querySelector('.vamis-crud__heading')).toBeNull()
    expect(host.textContent).toContain('Trident')

    await edit('cancelled')
    await scoped.doAction({ actionType: 'cancelQuickEdit', componentId: 'bcrud-quick' })
    await flush()
    expect(host.querySelector('.vamis-crud__heading')).toBeNull()

    await edit('Vamis')
    await scoped.doAction({ actionType: 'submitQuickEdit', componentId: 'bcrud-quick' })
    await waitFor(() => state.posts.length === 1)
    await waitFor(() => rowsOf('quickSaveSucc').length === 1)
    const success = rowsOf('quickSaveSucc')[0]
    expect(success.type).toBe('quickSaveSucc')
    expect(success.data.rows[0].engine).toBe('Vamis')
    expect(success.data.rowsDiff[0]).toMatchObject({ id: 1, engine: 'Vamis' })
    expect(success.data.indexes).toEqual(['0'])
    expect(success.data.rowsOrigin[0].engine).toBe('Trident')
    expect(success.data.result).toEqual({ saved: 1 })
    await waitFor(() => state.gets >= 2)
    await waitFor(() => host.querySelector('.vamis-crud__heading') === null)

    state.failSave = true
    await edit('Broken')
    buttonByText(host.querySelector('.vamis-crud__heading')!, '提交')!.click()
    await waitFor(() => state.posts.length === 2)
    await waitFor(() => rowsOf('quickSaveFail').length === 1)
    const fail = rowsOf('quickSaveFail')[0]
    expect(fail.type).toBe('quickSaveFail')
    expect(fail.errorText).toContain('保存失败啦')
    expect(host.querySelector('.vamis-crud__heading')).toBeTruthy()
  })

  it('dispatches quickSaveItemSucc/quickSaveItemFail from inline saveImmediately edits', async () => {
    const state = {
      rows: items.map((row) => ({ ...row })),
      gets: 0,
      posts: [] as Array<{ url: string; data: any }>,
      failSave: false,
    }
    const notify = vi.fn()
    const fetcher = vi.fn(async (api: any, data: any) => {
      const url = String(api?.url || '')
      const method = String(api?.method || 'get').toLowerCase()
      if (url.includes('/sample/') && method !== 'get') {
        state.posts.push({ url, data: { ...(data || {}) } })
        if (state.failSave) return { status: 500, msg: '单条保存失败', data: {} }
        const id = url.split('/').pop()
        state.rows = state.rows.map((row) =>
          String(row.id) === String(id) ? { ...row, ...(data?.item || {}) } : row,
        )
        return { status: 0, msg: '保存成功', data: { saved: 1 } }
      }
      state.gets += 1
      const list = state.rows.map((row) => ({ ...row }))
      return { status: 0, msg: '', data: { items: list, rows: list, total: state.rows.length, count: state.rows.length } }
    })
    const { host } = mount(
      {
        type: 'crud',
        id: 'bcrud-item',
        name: 'crudItem',
        syncLocation: false,
        api: '/api/mock2/sample',
        quickSaveItemApi: 'post:/api/mock2/sample/$id',
        onEvent: {
          quickSaveItemSucc: { actions: [{ actionType: 'bCrudCapture', tag: 'quickSaveItemSucc' }] },
          quickSaveItemFail: { actions: [{ actionType: 'bCrudCapture', tag: 'quickSaveItemFail' }] },
        },
        columns: [
          { name: 'id', label: 'ID' },
          {
            name: 'grade',
            label: 'Grade',
            quickEdit: { mode: 'inline', type: 'input-text', saveImmediately: true, resetOnFailed: true },
          },
        ],
      },
      { env: { fetcher, notify } },
    )
    await waitFor(() => host.querySelectorAll('tbody tr').length === 2)
    const input = host.querySelector('tbody input.vamis-text-control__native') as HTMLInputElement
    expect(input.value).toBe('A')
    setInput(input, 'B')
    await waitFor(() => state.posts.length === 1)
    await waitFor(() => rowsOf('quickSaveItemSucc').length === 1)
    const success = rowsOf('quickSaveItemSucc')[0]
    expect(success.type).toBe('quickSaveItemSucc')
    expect(success.data.item).toMatchObject({ id: 1, grade: 'B' })
    expect(success.data.modified).toMatchObject({ id: 1, grade: 'B' })
    expect(success.data.origin).toMatchObject({ id: 1, grade: 'A' })
    expect(success.data.result).toEqual({ saved: 1 })
    await waitFor(() => (host.querySelector('tbody input.vamis-text-control__native') as HTMLInputElement)?.value === 'B')

    state.failSave = true
    const current = host.querySelector('tbody input.vamis-text-control__native') as HTMLInputElement
    setInput(current, 'C')
    await waitFor(() => state.posts.length === 2)
    await waitFor(() => rowsOf('quickSaveItemFail').length === 1)
    const fail = rowsOf('quickSaveItemFail')[0]
    expect(fail.type).toBe('quickSaveItemFail')
    expect(fail.errorText).toContain('单条保存失败')
    await waitFor(() => (host.querySelector('tbody input.vamis-text-control__native') as HTMLInputElement)?.value === 'B')
  })

  it('keeps crud2 renderer rendering while its editor events fall back to generic', async () => {
    const { host } = mount(
      {
        type: 'crud2',
        id: 'bcrud2-rt',
        mode: 'table2',
        source: '${items}',
        columns: [{ name: 'id', label: 'ID' }, { name: 'name', label: 'Name' }],
      },
      { data: { items: [{ id: 1, name: 'Alpha' }] } },
    )
    await flush()
    expect(host.textContent).toContain('Alpha')
    expect(host.querySelector('.vamis-node')).toBeTruthy()
  })
})
