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
  const scoped = embed(host, schema, undefined)
  mounts.push(scoped)
  return { host, scoped }
}

function clickLabel(host: ParentNode, label: string) {
  const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (item) => item.textContent?.trim() === label,
  )
  if (!button) throw new Error(`missing button ${label}`)
  button.click()
}

function inputValues(root: ParentNode = document) {
  return [...root.querySelectorAll<HTMLInputElement>('input')].map((input) => input.value)
}

const columns = [
  { name: 'a', label: 'A' },
  { name: 'b', label: 'B' },
]
const rows = [{ a: 'a1', b: 'b1' }]

describe('Action → input-table add across scope layers', () => {
  it('adds a row from a form footer action by target name', async () => {
    const { host } = mount({
      type: 'form',
      name: 'footerAddForm',
      data: { table: rows },
      actions: [
        { type: 'button', label: '加一行', target: 'table', actionType: 'add' },
      ],
      body: [{ type: 'input-table', name: 'table', needConfirm: false, columns }],
    })
    await nextTick()
    expect(inputValues(host)).toEqual(['a1', 'b1'])
    clickLabel(host, '加一行')
    await vi.waitFor(() => expect(inputValues(host)).toEqual(['a1', 'b1', '', '']))
  })

  it('adds a row from a dialog action to the input-table in the parent form', async () => {
    const { host } = mount({
      type: 'form',
      name: 'outerDialogForm',
      data: { table: rows },
      body: [
        { type: 'input-table', name: 'table', needConfirm: false, columns },
        {
          type: 'button',
          label: '打开',
          actionType: 'dialog',
          dialog: {
            title: '增行',
            body: [{ type: 'button', label: '加一行', target: 'table', actionType: 'add' }],
          },
        },
      ],
    })
    await nextTick()
    expect(inputValues(host)).toEqual(['a1', 'b1'])
    clickLabel(host, '打开')
    await vi.waitFor(() =>
      expect(document.querySelectorAll('[data-vamis-overlay="dialog"]')).toHaveLength(1),
    )
    clickLabel(document, '加一行')
    await vi.waitFor(() => expect(inputValues(host)).toEqual(['a1', 'b1', '', '']))
  })

  it('adds a row from a button inside the dialog form to its own input-table', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'button',
        label: '打开',
        actionType: 'dialog',
        dialog: {
          title: '弹框表单',
          body: {
            type: 'form',
            name: 'dialogOwnForm',
            data: { table: rows },
            body: [
              { type: 'button', label: '加一行', target: 'table', actionType: 'add' },
              { type: 'input-table', name: 'table', needConfirm: false, columns },
            ],
          },
        },
      },
    })
    await nextTick()
    clickLabel(host, '打开')
    await vi.waitFor(() =>
      expect(document.querySelectorAll('[data-vamis-overlay="dialog"]')).toHaveLength(1),
    )
    const dialog = document.querySelector('[data-vamis-overlay="dialog"]')!
    expect(inputValues(dialog)).toEqual(['a1', 'b1'])
    clickLabel(dialog, '加一行')
    await vi.waitFor(() =>
      expect(inputValues(document.querySelector('[data-vamis-overlay="dialog"]')!)).toEqual([
        'a1', 'b1', '', '',
      ]),
    )
  })

  it('reaches an input-table in a nested form through componentId', async () => {
    const { host } = mount({
      type: 'form',
      name: 'outerComponentIdForm',
      data: {},
      body: [
        { type: 'button', label: '加一行', componentId: 'tbl-nested', actionType: 'add' },
        {
          type: 'form',
          name: 'nestedTargetForm',
          data: { table: rows },
          body: [
            { type: 'input-table', name: 'table', id: 'tbl-nested', needConfirm: false, columns },
          ],
        },
      ],
    })
    await nextTick()
    expect(inputValues(host)).toEqual(['a1', 'b1'])
    clickLabel(host, '加一行')
    await vi.waitFor(() => expect(inputValues(host)).toEqual(['a1', 'b1', '', '']))
  })

  it('adds a row from a table row action (row scope) to the form-level input-table', async () => {
    const { host } = mount({
      type: 'form',
      name: 'rowScopeAddForm',
      data: { table: rows, list: [{ id: 1 }, { id: 2 }] },
      body: [
        { type: 'input-table', name: 'table', needConfirm: false, columns },
        {
          type: 'table',
          name: 'list',
          source: '${list}',
          columns: [
            { name: 'id', label: 'ID' },
            {
              type: 'operation',
              buttons: [{ type: 'button', label: '加一行', target: 'table', actionType: 'add' }],
            },
          ],
        },
      ],
    })
    await nextTick()
    expect(inputValues(host)).toEqual(['a1', 'b1'])
    clickLabel(host, '加一行')
    await vi.waitFor(() => expect(inputValues(host)).toEqual(['a1', 'b1', '', '']))
  })

  it('adds a row through an onEvent action inside an overlay layer', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'form',
        name: 'eventLayerForm',
        data: { table: rows },
        body: [
          { type: 'input-table', name: 'table', needConfirm: false, columns },
          {
            type: 'button',
            label: '打开',
            actionType: 'dialog',
            dialog: {
              title: '事件层',
              body: [
                {
                  type: 'button',
                  label: '加一行',
                  onEvent: {
                    click: { actions: [{ actionType: 'add', target: 'table' }] },
                  },
                },
              ],
            },
          },
        ],
      },
    })
    await nextTick()
    expect(inputValues(host)).toEqual(['a1', 'b1'])
    clickLabel(host, '打开')
    await vi.waitFor(() =>
      expect(document.querySelectorAll('[data-vamis-overlay="dialog"]')).toHaveLength(1),
    )
    clickLabel(document, '加一行')
    await vi.waitFor(() => expect(inputValues(host)).toEqual(['a1', 'b1', '', '']))
  })
})
