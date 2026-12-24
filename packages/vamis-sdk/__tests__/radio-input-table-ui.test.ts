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
  const scoped = embed(host, schema)
  mounts.push(scoped)
  return { host, scoped }
}

describe('Radio and InputTable', () => {
  it('lets checked override the visual state without changing the declared value', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'radioCheckedForm',
      actions: [],
      body: {
        type: 'radio',
        name: 'enabled',
        option: '启用',
        value: false,
        checked: true,
      },
    })

    await nextTick()
    const radio = host.querySelector<HTMLInputElement>('input[type="radio"]')
    expect(radio?.checked).toBe(true)
    expect(host.querySelector('.vamis-radio__mark')?.classList.contains('is-checked')).toBe(true)

    const form = scoped.getComponentByName('radioCheckedForm') as {
      getData?: () => Record<string, unknown>
    }
    expect(form?.getData?.()?.enabled).toBe(false)
  })

  it('puts labelClassName on the radio text span in button mode', async () => {
    const { host } = mount({
      type: 'form',
      body: {
        type: 'radio',
        name: 'enabled',
        option: '启用',
        optionType: 'button',
        labelClassName: 'radio-copy',
      },
    })

    await nextTick()
    const button = host.querySelector<HTMLElement>('.vamis-radio--button')
    expect(button?.classList.contains('radio-copy')).toBe(false)
    expect(button?.querySelector('span.radio-copy')?.textContent).toBe('启用')
  })

  it('keeps required errors on FormItem instead of painting text-input borders around the radio', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'radioRequiredForm',
      actions: [],
      body: {
        type: 'radio',
        name: 'enabled',
        label: '启用',
        option: '启用',
        required: true,
      },
    })

    await nextTick()
    const form = scoped.getComponentByName('radioRequiredForm') as {
      validate?: () => boolean
    }
    expect(form?.validate?.()).toBe(false)
    await nextTick()
    const item = host.querySelector('.vamis-form-item')
    expect(item?.classList.contains('is-error')).toBe(true)
    expect(item?.querySelector('.vamis-form__error')?.textContent?.trim()).toBe('这是必填项')
    expect(item?.querySelector('.vamis-radio__mark.is-error')).toBeNull()
  })

  it('keeps the native radio named and keyboard focusable', async () => {
    const { host } = mount({
      type: 'form',
      body: {
        type: 'radio',
        name: 'enabled',
        option: '启用',
        value: false,
      },
    })

    await nextTick()
    const radio = host.querySelector<HTMLInputElement>('input[type="radio"]')
    expect(radio?.name).toBe('enabled')
    expect(radio?.tabIndex).toBe(0)
    radio?.focus()
    expect(document.activeElement).toBe(radio)
  })

  it('keeps one radio selected per column across rows', async () => {
    const { host, scoped } = mount({
      type: 'page',
      body: {
        type: 'form',
        name: 'radioTableForm',
        actions: [],
        body: {
          type: 'input-table',
          name: 'rows',
          value: [
            { answer: true },
            { answer: false },
          ],
          columns: [
            {
              type: 'radio',
              name: 'answer',
              option: '标记',
            },
          ],
        },
      },
    })

    await nextTick()
    const radios = host.querySelectorAll<HTMLElement>('.vamis-radio-option')
    expect(radios).toHaveLength(2)
    radios[1].dispatchEvent(new MouseEvent('click', { bubbles: true }))

    const form = scoped.getComponentByName('radioTableForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() =>
      expect(form?.getData?.()?.rows).toEqual([
        { answer: false },
        { answer: true },
      ]),
    )
  })

  it('renders typeless InputTable columns with Amis quickEdit defaults', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'input-table',
        name: 'table',
        needConfirm: false,
        value: [{ name: 'vamis', age: '18' }],
        columns: [
          {
            label: '姓名',
            name: 'name',
            quickEdit: false,
          },
          {
            label: '年龄',
            name: 'age',
          },
        ],
      },
    })

    await nextTick()
    const cells = host.querySelectorAll<HTMLTableCellElement>('tbody tr:first-child td')
    expect(host.querySelector('[data-slot="unknown-renderer"]')).toBeNull()
    expect(cells[0]?.textContent?.trim()).toBe('vamis')
    expect(cells[0]?.querySelector('input')).toBeNull()
    expect(cells[1]?.querySelector<HTMLInputElement>('input')?.value).toBe('18')
  })

  it('merges InputTable row controls into an explicit operation column', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'input-table',
        name: 'rows',
        needConfirm: false,
        addable: true,
        removable: true,
        value: [{ name: 'vamis', age: '18' }],
        columns: [
          {
            label: '姓名',
            name: 'name',
            quickEdit: false,
          },
          {
            type: 'operation',
            label: '操作',
            quickEdit: false,
            buttons: [{ type: 'button', label: '修改' }],
          },
        ],
      },
    })

    await nextTick()
    const headers = [...host.querySelectorAll<HTMLTableCellElement>('th')]
    expect(headers.filter((header) => header.textContent?.trim() === '操作')).toHaveLength(1)

    const cells = host.querySelectorAll<HTMLTableCellElement>('tbody tr:first-child td')
    expect(cells).toHaveLength(2)
    expect(cells[1]?.textContent).toContain('修改')
    expect(cells[1]?.querySelector('.vamis-input-table-add-row')).not.toBeNull()
    expect(cells[1]?.querySelector('.vamis-input-table-del')).not.toBeNull()
    expect(
      [...(cells[1]?.querySelectorAll('button') || [])].map(
        (button) => button.getAttribute('aria-label') || button.textContent?.trim(),
      ),
    ).toEqual(['新增一行', '删除当前行', '修改'])
  })

  it('passes the current InputTable row into an operation dialog', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'nestedInputTableForm',
      actions: [],
      data: {
        table: [{ name: 'vamis', age: '18' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        needConfirm: false,
        columns: [
          {
            label: '姓名',
            name: 'name',
            quickEdit: false,
          },
          {
            label: '年龄',
            name: 'age',
          },
          {
            type: 'operation',
            label: '操作',
            quickEdit: false,
            buttons: [
              {
                type: 'button',
                label: '修改',
                actionType: 'dialog',
                dialog: {
                  title: '行记录',
                  withDefaultData: true,
                  body: {
                    type: 'form',
                    id: 'rowDialogForm',
                    onEvent: {
                      validateSucc: {
                        actions: [
                          { actionType: 'closeDialog' },
                          {
                            actionType: 'setValue',
                            componentName: 'table',
                            args: {
                              index: '${index}',
                              value: {
                                name: '$name',
                                age: '$age',
                              },
                            },
                          },
                        ],
                      },
                    },
                    body: [
                      { type: 'input-text', name: 'name', label: '姓名' },
                      { type: 'input-text', name: 'age', label: '年龄' },
                    ],
                  },
                },
              },
            ],
          },
        ],
      },
    })

    await nextTick()
    const edit = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent?.trim() === '修改',
    )
    edit?.click()
    await vi.waitFor(() => {
      expect(document.querySelector('[data-slot="dialog-content"]')).not.toBeNull()
    })
    const inputs = document.querySelectorAll<HTMLInputElement>(
      '[data-slot="dialog-content"] input',
    )
    expect([...inputs].map((input) => input.value)).toEqual(['vamis', '18'])

    const dialogForm = scoped.getComponentById('rowDialogForm') as {
      setData?: (values: Record<string, unknown>) => void
      getData?: () => Record<string, unknown>
      validate?: () => boolean
    }
    expect(dialogForm?.setData).toBeTypeOf('function')
    expect(dialogForm?.validate).toBeTypeOf('function')
    dialogForm?.setData?.({ name: 'vamis-updated', age: '20' })
    expect(dialogForm?.getData?.()).toMatchObject({ name: 'vamis-updated', age: '20' })
    await nextTick()
    dialogForm?.validate?.()

    const form = scoped.getComponentByName('nestedInputTableForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => {
      expect(form?.getData?.()?.table).toEqual([
        { name: 'vamis-updated', age: '20' },
      ])
    })
  })

  it('renders row add controls for addable InputTable and inserts after the clicked row', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'inputTableAddForm',
      actions: [],
      body: {
        type: 'input-table',
        name: 'rows',
        value: [
          { answer: 'A' },
          { answer: 'B' },
        ],
        addable: true,
        needConfirm: false,
        columns: [{ type: 'input-text', name: 'answer', label: '' }],
      },
    })

    await nextTick()
    const headers = [...host.querySelectorAll<HTMLTableCellElement>('th')]
    expect(headers.at(-1)?.textContent?.trim()).toBe('操作')

    const rowAdds = host.querySelectorAll<HTMLButtonElement>('.vamis-input-table-add-row')
    expect(rowAdds).toHaveLength(2)
    expect(host.querySelector('.vamis-input-table-del')).toBeNull()
    expect(rowAdds[0].getAttribute('aria-label')).toBe('新增一行')
    expect(rowAdds[0].getAttribute('data-tooltip')).toBe('新增一行')
    expect(rowAdds[0].getAttribute('data-position')).toBe('top')

    const add = host.querySelector<HTMLButtonElement>('.vamis-input-table-add')
    expect(add?.getAttribute('data-variant')).toBe('default')
    expect(add?.getAttribute('data-size')).toBe('sm')
    expect(add?.querySelector('svg')).not.toBeNull()

    rowAdds[0].click()
    const form = scoped.getComponentByName('inputTableAddForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() =>
      expect(form?.getData?.()?.rows).toEqual([
        { answer: 'A' },
        {},
        { answer: 'B' },
      ]),
    )
  })

  it('renders row delete controls only when removable is enabled', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'input-table',
        name: 'rows',
        value: [
          { answer: 'A' },
          { answer: 'B' },
        ],
        removable: true,
        columns: [{ type: 'input-text', name: 'answer' }],
      },
    })

    await nextTick()
    expect([...host.querySelectorAll<HTMLTableCellElement>('th')].at(-1)?.textContent?.trim()).toBe(
      '操作',
    )
    expect(host.querySelectorAll('.vamis-input-table-del')).toHaveLength(2)
    expect(host.querySelector('.vamis-input-table-add-row')).toBeNull()
    expect(host.querySelector('.vamis-input-table-add')).toBeNull()

    const remove = host.querySelector<HTMLButtonElement>('.vamis-input-table-del')
    expect(remove?.textContent?.trim()).toBe('')
    expect(remove?.querySelector('svg')).not.toBeNull()
    expect(remove?.getAttribute('aria-label')).toBe('删除当前行')
    expect(remove?.getAttribute('data-tooltip')).toBe('删除当前行')
    expect(remove?.getAttribute('data-position')).toBe('top')
  })

  it('omits the operation column when neither addable nor removable is enabled', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'input-table',
        name: 'rows',
        value: [{ answer: 'A' }],
        columns: [{ type: 'input-text', name: 'answer' }],
      },
    })

    await nextTick()
    const headers = [...host.querySelectorAll<HTMLTableCellElement>('th')]
    expect(headers).toHaveLength(1)
    expect(headers[0]?.querySelector('.vamis-table__col-resizer')).not.toBeNull()
    expect(host.querySelector('.vamis-input-table-add-row')).toBeNull()
    expect(host.querySelector('.vamis-input-table-del')).toBeNull()
    expect(host.querySelector('.vamis-input-table-add')).toBeNull()
  })

  it('expands and collapses nested InputTable children from the first column', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'input-table',
        name: 'rows',
        value: [
          { answer: 'A' },
          {
            answer: 'B',
            children: [
              { answer: 'B-1' },
              { answer: 'B-2' },
            ],
          },
        ],
        addable: true,
        needConfirm: false,
        columns: [{ type: 'input-text', name: 'answer', label: '' }],
      },
    })

    await nextTick()
    expect(host.querySelectorAll('tbody tr')).toHaveLength(2)
    expect(host.querySelector('th')?.textContent?.trim()).toBe('')

    const expand = host.querySelector<HTMLElement>('.vamis-input-table-expand')
    expect(expand?.getAttribute('aria-expanded')).toBe('false')
    expand?.click()
    await nextTick()

    expect(host.querySelectorAll('tbody tr')).toHaveLength(4)
    expect(
      [...host.querySelectorAll<HTMLInputElement>('tbody input')].map((input) => input.value),
    ).toEqual(['A', 'B', 'B-1', 'B-2'])
    expect(expand?.getAttribute('aria-expanded')).toBe('true')

    expand?.click()
    await nextTick()
    expect(host.querySelectorAll('tbody tr')).toHaveLength(2)

    const expandAll = host.querySelector<HTMLElement>('.vamis-input-table-expand-all')
    expect(expandAll?.getAttribute('aria-expanded')).toBe('false')
    expandAll?.click()
    await nextTick()
    expect(host.querySelectorAll('tbody tr')).toHaveLength(4)
    expect(expandAll?.getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps a new row pending with confirm and cancel controls by default', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'inputTablePendingForm',
      actions: [],
      body: {
        type: 'input-table',
        name: 'rows',
        value: [{ answer: 'A' }],
        addable: true,
        columns: [{ type: 'input-text', name: 'answer' }],
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-add')?.click()
    await nextTick()

    const form = scoped.getComponentByName('inputTablePendingForm') as {
      getData?: () => Record<string, unknown>
    }
    expect(form?.getData?.()?.rows).toEqual([{ answer: 'A' }])
    expect(host.querySelectorAll('tbody tr')).toHaveLength(2)
    expect(host.querySelector('.vamis-input-table-add-row')).toBeNull()
    expect(host.querySelector('.vamis-input-table-del')).toBeNull()
    expect(host.querySelector<HTMLButtonElement>('.vamis-input-table-add')?.disabled).toBe(true)
    expect(host.querySelector('.vamis-input-table-confirm')?.getAttribute('aria-label')).toBe('保存')
    expect(host.querySelector('.vamis-input-table-cancel')?.getAttribute('aria-label')).toBe('取消')

    const pendingInput = host.querySelector<HTMLInputElement>('tbody tr.is-pending input')
    expect(pendingInput).not.toBeNull()
    if (pendingInput) {
      pendingInput.value = 'C'
      pendingInput.dispatchEvent(new Event('input', { bubbles: true }))
    }
    host.querySelector<HTMLButtonElement>('.vamis-input-table-confirm')?.click()
    await vi.waitFor(() =>
      expect(form?.getData?.()?.rows).toEqual([
        { answer: 'A' },
        { answer: 'C' },
      ]),
    )
    expect(host.querySelector('.vamis-input-table-confirm')).toBeNull()

    host.querySelector<HTMLButtonElement>('.vamis-input-table-add')?.click()
    await nextTick()
    expect(host.querySelectorAll('tbody tr')).toHaveLength(3)
    host.querySelector<HTMLButtonElement>('.vamis-input-table-cancel')?.click()
    await nextTick()
    expect(host.querySelectorAll('tbody tr')).toHaveLength(2)
    expect(form?.getData?.()?.rows).toEqual([
      { answer: 'A' },
      { answer: 'C' },
    ])
  })
})
