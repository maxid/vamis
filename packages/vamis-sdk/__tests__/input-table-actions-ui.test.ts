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

function clickLabel(host: HTMLElement, label: string) {
  const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (item) => item.textContent?.trim() === label,
  )
  if (!button) throw new Error(`missing button ${label}`)
  button.click()
}

const columns = [
  { name: 'a', label: 'A' },
  { name: 'b', label: 'B' },
]

const fourRows = [
  { a: 'a1', b: 'b1' },
  { a: 'a2', b: 'b2' },
  { a: 'a3', b: 'b3' },
  { a: 'a4', b: 'b4' },
]

describe('InputTable public actions', () => {
  it('adds a scaffold row through actionType add + target without addable', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableAddForm',
      actions: [],
      data: {
        table: [
          { a: 'a1', b: 'b1' },
          { a: 'a2', b: 'b2' },
          { a: 'a3', b: 'b3' },
        ],
      },
      body: [
        {
          type: 'button',
          label: 'Table新增一行',
          target: 'table',
          actionType: 'add',
        },
        {
          type: 'input-table',
          name: 'table',
          needConfirm: false,
          columns,
        },
      ],
    })

    await nextTick()
    clickLabel(host, 'Table新增一行')
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableAddForm').getData?.()?.table).toEqual([
        { a: 'a1', b: 'b1' },
        { a: 'a2', b: 'b2' },
        { a: 'a3', b: 'b3' },
        {},
      ]),
    )
  })

  it('appends a mapped payload through actionType add', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableAddPayloadForm',
      actions: [],
      data: {
        table: [
          { a: 'a1', b: 'b1' },
          { a: 'a2', b: 'b2' },
          { a: 'a3', b: 'b3' },
        ],
      },
      body: [
        {
          type: 'button',
          label: 'Table新增一行',
          target: 'table',
          actionType: 'add',
          payload: { a: 'a4', b: 'b4' },
        },
        {
          type: 'input-table',
          name: 'table',
          needConfirm: false,
          columns,
        },
      ],
    })

    await nextTick()
    clickLabel(host, 'Table新增一行')
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableAddPayloadForm').getData?.()?.table).toEqual([
        { a: 'a1', b: 'b1' },
        { a: 'a2', b: 'b2' },
        { a: 'a3', b: 'b3' },
        { a: 'a4', b: 'b4' },
      ]),
    )
  })

  it('does not add when addable is false', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableAddBlockedForm',
      actions: [],
      data: { table: [{ a: 'a1', b: 'b1' }] },
      body: [
        {
          type: 'button',
          label: 'Table新增一行',
          target: 'table',
          actionType: 'add',
        },
        {
          type: 'input-table',
          name: 'table',
          addable: false,
          needConfirm: false,
          columns,
        },
      ],
    })

    await nextTick()
    clickLabel(host, 'Table新增一行')
    await nextTick()
    expect(formOf(host, 'inputTableAddBlockedForm').getData?.()?.table).toEqual([
      { a: 'a1', b: 'b1' },
    ])
  })

  it('inserts addItem at the end and at a given index', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableAddItemForm',
      actions: [],
      data: { table: fourRows },
      body: [
        {
          type: 'button',
          label: '新增一条数据',
          onEvent: {
            click: {
              actions: [
                {
                  componentId: 'addItem-input-table',
                  actionType: 'addItem',
                  args: { item: [{ a: 'a5', b: 'b5' }] },
                },
              ],
            },
          },
        },
        {
          type: 'button',
          label: '新增一条数据到第三个位置',
          onEvent: {
            click: {
              actions: [
                {
                  componentId: 'addItem-input-table',
                  actionType: 'addItem',
                  args: { item: [{ a: 'a6', b: 'b6' }], index: 3 },
                },
              ],
            },
          },
        },
        {
          type: 'input-table',
          name: 'table',
          id: 'addItem-input-table',
          needConfirm: false,
          columns,
        },
      ],
    })

    await nextTick()
    clickLabel(host, '新增一条数据')
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableAddItemForm').getData?.()?.table).toEqual([
        ...fourRows,
        { a: 'a5', b: 'b5' },
      ]),
    )
    clickLabel(host, '新增一条数据到第三个位置')
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableAddItemForm').getData?.()?.table).toEqual([
        { a: 'a1', b: 'b1' },
        { a: 'a2', b: 'b2' },
        { a: 'a3', b: 'b3' },
        { a: 'a6', b: 'b6' },
        { a: 'a4', b: 'b4' },
        { a: 'a5', b: 'b5' },
      ]),
    )
  })

  it('deletes rows by comma indexes and by condition', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableDeleteItemForm',
      actions: [],
      data: { table: fourRows },
      body: [
        {
          type: 'button',
          label: '删除索引为1,2,3的行',
          onEvent: {
            click: {
              actions: [
                {
                  componentId: 'deleteItem-input-table',
                  actionType: 'deleteItem',
                  args: { index: '1,2,3' },
                },
              ],
            },
          },
        },
        {
          type: 'button',
          label: '删除数据中a是a3或b是b4的行',
          onEvent: {
            click: {
              actions: [
                {
                  componentId: 'deleteItem-input-table',
                  actionType: 'deleteItem',
                  args: { condition: "${a === 'a3' || b === 'b4'}" },
                },
              ],
            },
          },
        },
        {
          type: 'input-table',
          name: 'table',
          id: 'deleteItem-input-table',
          needConfirm: false,
          columns,
        },
      ],
    })

    await nextTick()
    clickLabel(host, '删除数据中a是a3或b是b4的行')
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableDeleteItemForm').getData?.()?.table).toEqual([
        { a: 'a1', b: 'b1' },
        { a: 'a2', b: 'b2' },
      ]),
    )
    clickLabel(host, '删除索引为1,2,3的行')
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableDeleteItemForm').getData?.()?.table).toEqual([
        { a: 'a1', b: 'b1' },
      ]),
    )
  })

  it('hides the footer add button when footerAddBtn.hidden is true', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableHiddenFooterForm',
      actions: [],
      data: { table: [{ a: 'a1', b: 'b1' }] },
      body: [
        {
          type: 'input-table',
          name: 'table',
          addable: true,
          needConfirm: false,
          footerAddBtn: { label: '新增', icon: 'fa fa-plus', hidden: true },
          columns,
        },
      ],
    })

    await nextTick()
    const add = [...host.querySelectorAll('button')].find((item) =>
      item.textContent?.includes('新增'),
    )
    expect(add).toBeUndefined()
  })

  it('clears the table and resets to form pristine', async () => {
    const { host } = mount({
      type: 'form',
      name: 'inputTableResetForm',
      actions: [],
      data: { table: [{ a: 'a1', b: 'b1' }], other: 'keep' },
      body: [
        {
          type: 'button',
          label: '清空',
          onEvent: {
            click: {
              actions: [{ componentId: 'reset-input-table', actionType: 'clear' }],
            },
          },
        },
        {
          type: 'button',
          label: '重置',
          onEvent: {
            click: {
              actions: [{ componentId: 'reset-input-table', actionType: 'reset' }],
            },
          },
        },
        {
          type: 'input-table',
          name: 'table',
          id: 'reset-input-table',
          needConfirm: false,
          columns,
        },
      ],
    })

    await nextTick()
    clickLabel(host, '清空')
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableResetForm').getData?.()?.table).toEqual([]),
    )
    expect(formOf(host, 'inputTableResetForm').getData?.()?.other).toBe('keep')
    clickLabel(host, '重置')
    await vi.waitFor(() =>
      expect(formOf(host, 'inputTableResetForm').getData?.()?.table).toEqual([
        { a: 'a1', b: 'b1' },
      ]),
    )
  })
})
