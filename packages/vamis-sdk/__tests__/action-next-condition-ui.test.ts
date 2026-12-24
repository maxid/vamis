import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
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

function dialogRoot() {
  return document.querySelector<HTMLElement>('[data-vamis-overlay="dialog"]')
}

function dialogKey() {
  return dialogRoot()?.getAttribute('data-vamis-dialog-key') || ''
}

function dialogInputValues() {
  const root = dialogRoot()
  return root ? [...root.querySelectorAll<HTMLInputElement>('input')].map((input) => input.value) : []
}

function hasButton(label: string) {
  return [...document.querySelectorAll<HTMLButtonElement>('button')].some(
    (item) => item.textContent?.trim() === label,
  )
}

const rows = [
  { id: 1, grade: 'A' },
  { id: 2, grade: 'B' },
  { id: 3, grade: 'A' },
  { id: 4, grade: 'B' },
]

function crudSchema(nextCondition?: string, api?: string) {
  return {
    type: 'page',
    data: { items: rows },
    body: {
      type: 'crud',
      source: '${items}',
      columns: [
        { name: 'id', label: 'ID' },
        { name: 'grade', label: 'Grade' },
        {
          type: 'operation',
          label: '操作',
          buttons: [
            {
              type: 'button',
              label: '编辑',
              actionType: 'dialog',
              ...(nextCondition ? { nextCondition } : {}),
              dialog: {
                title: '编辑',
                body: {
                  type: 'form',
                  name: 'editForm',
                  ...(api ? { api } : {}),
                  body: [{ type: 'input-text', name: 'grade', label: 'Grade' }],
                },
                actions: [
                  { type: 'button', label: '上一个', actionType: 'prev', visibleOn: 'this.hasPrev' },
                  { type: 'button', label: '下一个', actionType: 'next', visibleOn: 'this.hasNext' },
                  { type: 'submit', actionType: 'next', visibleOn: 'this.hasNext', label: '保存并下一个' },
                  { type: 'button', label: '关闭', actionType: 'cancel' },
                ],
              },
            },
          ],
        },
      ],
    },
  }
}

function editButtons(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLButtonElement>('button')].filter(
    (button) => button.textContent?.trim() === '编辑',
  )
}

describe('Action nextCondition and next/prev', () => {
  it('nextCondition skips rows that do not match and hides next at the end', async () => {
    const { host } = mount(crudSchema("this.grade == 'B'"))
    await nextTick()
    editButtons(host)[0].click()
    await vi.waitFor(() => expect(dialogRoot()).toBeTruthy())
    expect(dialogInputValues()).toEqual(['A'])
    expect(hasButton('上一个')).toBe(false)

    const firstKey = dialogKey()
    clickLabel(document, '下一个')
    await vi.waitFor(() => expect(dialogKey()).not.toBe(firstKey))
    expect(dialogInputValues()).toEqual(['B'])
    expect(hasButton('上一个')).toBe(true)

    const secondKey = dialogKey()
    clickLabel(document, '下一个')
    await vi.waitFor(() => expect(dialogKey()).not.toBe(secondKey))
    expect(dialogInputValues()).toEqual(['B'])
    expect(hasButton('下一个')).toBe(false)
    expect(hasButton('保存并下一个')).toBe(false)

    clickLabel(document, '上一个')
    await vi.waitFor(() => expect(dialogInputValues()).toEqual(['A']))
  })

  it('defaults nextCondition to true and moves to the adjacent row', async () => {
    const { host } = mount(crudSchema())
    await nextTick()
    editButtons(host)[0].click()
    await vi.waitFor(() => expect(dialogRoot()).toBeTruthy())
    expect(dialogInputValues()).toEqual(['A'])
    const firstKey = dialogKey()
    clickLabel(document, '下一个')
    await vi.waitFor(() => expect(dialogKey()).not.toBe(firstKey))
    expect(dialogInputValues()).toEqual(['B'])
  })

  it('nextCondition false leaves no navigable next row', async () => {
    const { host } = mount(crudSchema('false'))
    await nextTick()
    editButtons(host)[0].click()
    await vi.waitFor(() => expect(dialogRoot()).toBeTruthy())
    expect(hasButton('下一个')).toBe(false)
    expect(hasButton('保存并下一个')).toBe(false)
  })

  it('submit + next validates and submits before navigating', async () => {
    const fetcher = vi.fn(async () => ({ ok: true, status: 0, msg: '', data: { id: 1 } }))
    const notify = vi.fn()
    const { host } = mount(
      crudSchema("this.grade == 'B'", '/api/mock2/form/saveForm'),
      { fetcher, notify } as never,
    )
    await nextTick()
    editButtons(host)[0].click()
    await vi.waitFor(() => expect(dialogRoot()).toBeTruthy())
    const firstKey = dialogKey()
    clickLabel(document, '保存并下一个')
    await vi.waitFor(() => expect(dialogKey()).not.toBe(firstKey))
    expect(fetcher).toHaveBeenCalled()
    expect(dialogInputValues()).toEqual(['B'])
  })

  it('submit + next stays on the current row when validation fails', async () => {
    const fetcher = vi.fn(async () => ({ ok: true, status: 0, msg: '', data: {} }))
    const notify = vi.fn()
    const { host } = mount({
      type: 'page',
      data: { items: rows },
      body: {
        type: 'crud',
        source: '${items}',
        columns: [
          { name: 'grade', label: 'Grade' },
          {
            type: 'operation',
            label: '操作',
            buttons: [
              {
                type: 'button',
                label: '编辑',
                actionType: 'dialog',
                dialog: {
                  title: '编辑',
                  body: {
                    type: 'form',
                    name: 'requiredEditForm',
                    body: [{ type: 'input-text', name: 'grade', label: 'Grade', required: true, value: '' }],
                  },
                  actions: [
                    { type: 'submit', actionType: 'next', label: '保存并下一个' },
                  ],
                },
              },
            ],
          },
        ],
      },
    }, { fetcher, notify } as never)
    await nextTick()
    editButtons(host)[0].click()
    await vi.waitFor(() => expect(dialogRoot()).toBeTruthy())
    const firstKey = dialogKey()
    clickLabel(document, '保存并下一个')
    await nextTick()
    expect(dialogKey()).toBe(firstKey)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('drawer action also carries nextCondition navigation data', async () => {
    const { host } = mount({
      type: 'page',
      data: { items: rows },
      body: {
        type: 'crud',
        source: '${items}',
        columns: [
          { name: 'grade', label: 'Grade' },
          {
            type: 'operation',
            label: '操作',
            buttons: [
              {
                type: 'button',
                label: '抽屉编辑',
                actionType: 'drawer',
                nextCondition: "this.grade == 'B'",
                drawer: {
                  title: '抽屉',
                  body: [{ type: 'tpl', tpl: '当前 ${grade} / 下一个 ${nextIndex}' }],
                },
              },
            ],
          },
        ],
      },
    })
    await nextTick()
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('button')].filter(
      (button) => button.textContent?.trim() === '抽屉编辑',
    )
    buttons[0].click()
    await vi.waitFor(() => expect(document.querySelector('[data-vamis-overlay="drawer"]')).toBeTruthy())
    expect(document.querySelector('[data-vamis-overlay="drawer"]')?.textContent).toContain('当前 A / 下一个 1')
  })
})
