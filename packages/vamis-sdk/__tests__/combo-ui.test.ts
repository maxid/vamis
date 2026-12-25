import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Sortable from 'sortablejs'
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
  props?: Parameters<typeof embed>[2],
  env?: Parameters<typeof embed>[3],
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, props, env)
  mounts.push(scoped)
  scopes.set(host, scoped)
  return host
}

function scopeOf(host: HTMLElement) {
  return scopes.get(host)
}

function activateTab(trigger: HTMLElement) {
  trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
  trigger.click()
}

function comboTabInputs(host: HTMLElement) {
  return [...host.querySelectorAll<HTMLInputElement>('[data-slot="tabs-content"] input')]
}

describe('Combo chrome', () => {
  it('renders Amis icon delete and default-size add controls', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: {
        rows: [
          { answer: 'A' },
          { answer: 'B' },
        ],
      },
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        addable: true,
        items: [
          { type: 'radio', name: 'selected', columnClassName: 'no-grow' },
          { type: 'input-text', name: 'answer' },
        ],
      },
    })

    await nextTick()

    const remove = host.querySelector<HTMLButtonElement>('.vamis-combo-del')
    expect(remove?.getAttribute('aria-label')).toBe('删除')
    expect(remove?.getAttribute('data-tooltip')).toBe('删除')
    expect(remove?.getAttribute('data-position')).toBe('bottom')
    expect(remove?.hasAttribute('title')).toBe(false)
    expect(remove?.textContent?.trim()).toBe('')
    expect(remove?.querySelector('svg')).not.toBeNull()

    const add = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent?.trim() === '新增',
    )
    expect(add?.querySelector('svg')).not.toBeNull()
    expect(add?.getAttribute('data-size')).toBe('default')
  })

  it('does not render an add control for single Combo', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'user',
        label: '用户',
        items: [
          { type: 'input-text', name: 'name', label: '名字' },
          { type: 'select', name: 'gender', label: '性别', options: ['男', '女'] },
        ],
      },
    })

    await nextTick()
    expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(1)
    expect(host.querySelector('.vamis-combo-add-group')).toBeNull()
    expect(host.querySelector('.vamis-combo-add')).toBeNull()
  })

  it('replaces all Combo rows through componentId setValue', async () => {
    const host = mount({
      type: 'form',
      name: 'comboSetValueForm',
      actions: [],
      data: {
        combo: [
          { select_1: 'A', select_2: 'c' },
          { select_1: 'A', select_2: 'd' },
          { select_1: 'B', select_2: 'd' },
        ],
      },
      body: [
        {
          type: 'button',
          label: '更新所有记录',
          onEvent: {
            click: {
              actions: [
                {
                  componentId: 'combo_setvalue_item',
                  actionType: 'setValue',
                  args: {
                    value: [
                      { select_1: 'B', select_2: 'a' },
                      { select_1: 'D', select_2: 'c' },
                    ],
                  },
                },
              ],
            },
          },
        },
        {
          type: 'combo',
          name: 'combo',
          id: 'combo_setvalue_item',
          multiple: true,
          items: [
            { type: 'input-text', name: 'select_1' },
            { type: 'input-text', name: 'select_2' },
          ],
        },
      ],
    })

    await nextTick()
    const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (item) => item.textContent?.trim() === '更新所有记录',
    )
    button?.click()

    const form = scopeOf(host)?.getComponentByName('comboSetValueForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => {
      expect(form?.getData?.()?.combo).toEqual([
        { select_1: 'B', select_2: 'a' },
        { select_1: 'D', select_2: 'c' },
      ])
    })
  })

  it('updates Combo rows through a context-resolved setValue index', async () => {
    const host = mount({
      type: 'form',
      name: 'comboSetValueIndexForm',
      actions: [],
      data: {
        combo: [
          { text: 'A' },
          { text: 'B' },
          { text: 'C' },
          { text: 'D' },
        ],
      },
      body: [
        {
          type: 'button',
          label: '更新指定行',
          onEvent: {
            click: {
              actions: [
                {
                  componentId: 'combo_setvalue_index',
                  actionType: 'setValue',
                  data: { targetIndex: '1,3' },
                  args: {
                    index: '${targetIndex}',
                    value: { text: 'updated' },
                  },
                },
              ],
            },
          },
        },
        {
          type: 'combo',
          name: 'combo',
          id: 'combo_setvalue_index',
          multiple: true,
          items: [{ type: 'input-text', name: 'text' }],
        },
      ],
    })

    await nextTick()
    const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (item) => item.textContent?.trim() === '更新指定行',
    )
    button?.click()

    const form = scopeOf(host)?.getComponentByName('comboSetValueIndexForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => {
      expect(form?.getData?.()?.combo).toEqual([
        { text: 'A' },
        { text: 'updated' },
        { text: 'C' },
        { text: 'updated' },
      ])
    })
  })

  it('updates Combo rows through a row condition setValue', async () => {
    const host = mount({
      type: 'form',
      name: 'comboSetValueConditionForm',
      actions: [],
      data: {
        combo: [
          { select_1: 'A', text: 'first' },
          { select_1: 'B', text: 'second' },
          { select_1: 'A', text: 'third' },
        ],
      },
      body: [
        {
          type: 'button',
          label: '更新选项 A',
          onEvent: {
            click: {
              actions: [
                {
                  componentId: 'combo_setvalue_condition',
                  actionType: 'setValue',
                  args: {
                    condition: "${select_1 === 'A'}",
                    value: { text: 'updated' },
                  },
                },
              ],
            },
          },
        },
        {
          type: 'combo',
          name: 'combo',
          id: 'combo_setvalue_condition',
          multiple: true,
          items: [{ type: 'input-text', name: 'text' }],
        },
      ],
    })

    await nextTick()
    const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (item) => item.textContent?.trim() === '更新选项 A',
    )
    button?.click()

    const form = scopeOf(host)?.getComponentByName('comboSetValueConditionForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => {
      expect(form?.getData?.()?.combo).toEqual([
        { select_1: 'A', text: 'updated' },
        { select_1: 'B', text: 'second' },
        { select_1: 'A', text: 'updated' },
      ])
    })
  })

  it('resolves componentName inside the changed Combo row', async () => {
    const host = mount({
      type: 'form',
      name: 'comboRowLinkForm',
      actions: [],
      data: {
        combo: [
          { select_1: 'A', select_2: 'c' },
          { select_1: 'A', select_2: 'd' },
        ],
      },
      body: {
        type: 'combo',
        name: 'combo',
        multiple: true,
        items: [
          {
            type: 'select',
            name: 'select_1',
            options: [
              { label: '选项A', value: 'A' },
              { label: '选项B', value: 'B' },
            ],
            onEvent: {
              change: {
                actions: [
                  {
                    componentName: 'select_2',
                    actionType: 'setValue',
                    args: {
                      value: "${IF(event.data.value==='A','c','d')}",
                    },
                  },
                ],
              },
            },
          },
          {
            type: 'select',
            name: 'select_2',
            options: [
              { label: 'C', value: 'c' },
              { label: 'D', value: 'd' },
            ],
          },
        ],
      },
    })

    await nextTick()
    const rows = host.querySelectorAll<HTMLElement>('.vamis-combo-item')
    rows[1]?.querySelector<HTMLElement>('.vamis-select__input')?.click()
    await vi.waitFor(() => {
      expect(
        [...document.querySelectorAll('.vamis-select__item-label')]
          .some((item) => item.textContent?.trim() === '选项B'),
      ).toBe(true)
    })
    const optionB = [...document.querySelectorAll<HTMLElement>('.vamis-select__item')].find(
      (item) => item.querySelector('.vamis-select__item-label')?.textContent?.trim() === '选项B',
    )
    optionB?.click()

    const form = scopeOf(host)?.getComponentByName('comboRowLinkForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => {
      expect(form?.getData?.()?.combo).toEqual([
        { select_1: 'A', select_2: 'c' },
        { select_1: 'B', select_2: 'd' },
      ])
    })
  })

  it('adds a supplied item through the Combo addItem action', async () => {
    const host = mount({
      type: 'form',
      name: 'comboAddItemForm',
      actions: [],
      data: {
        combo: [{ text: 'A' }],
      },
      body: [
        {
          type: 'button',
          label: '添加指定项',
          onEvent: {
            click: {
              actions: [
                {
                  componentId: 'combo_add_item',
                  actionType: 'addItem',
                  args: { item: { text: 'B' } },
                },
              ],
            },
          },
        },
        {
          type: 'combo',
          name: 'combo',
          id: 'combo_add_item',
          multiple: true,
          items: [{ type: 'input-text', name: 'text' }],
        },
      ],
    })

    await nextTick()
    const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (item) => item.textContent?.trim() === '添加指定项',
    )
    button?.click()

    const form = scopeOf(host)?.getComponentByName('comboAddItemForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => {
      expect(form?.getData?.()?.combo).toEqual([
        { text: 'A' },
        { text: 'B' },
      ])
    })
  })

  it('clears only the target Combo through the clear action', async () => {
    const host = mount({
      type: 'form',
      name: 'comboClearForm',
      actions: [],
      data: {
        combo: [{ text: 'A' }],
        other: 'keep',
      },
      body: [
        {
          type: 'button',
          label: '清空 Combo',
          onEvent: {
            click: {
              actions: [{ componentId: 'combo_clear', actionType: 'clear' }],
            },
          },
        },
        {
          type: 'combo',
          name: 'combo',
          id: 'combo_clear',
          multiple: true,
          items: [{ type: 'input-text', name: 'text' }],
        },
        { type: 'input-text', name: 'other' },
      ],
    })

    await nextTick()
    const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (item) => item.textContent?.trim() === '清空 Combo',
    )
    button?.click()

    const form = scopeOf(host)?.getComponentByName('comboClearForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => {
      expect(form?.getData?.()).toMatchObject({
        combo: '',
        other: 'keep',
      })
    })
  })

  it('resets Combo to resetValue through the reset action', async () => {
    const host = mount({
      type: 'form',
      name: 'comboResetForm',
      actions: [],
      data: {},
      body: [
        {
          type: 'button',
          label: '修改 Combo',
          onEvent: {
            click: {
              actions: [
                {
                  componentId: 'combo_reset',
                  actionType: 'setValue',
                  args: { value: [{ text: 'changed' }] },
                },
              ],
            },
          },
        },
        {
          type: 'button',
          label: '重置 Combo',
          onEvent: {
            click: {
              actions: [{ componentId: 'combo_reset', actionType: 'reset' }],
            },
          },
        },
        {
          type: 'combo',
          name: 'combo',
          id: 'combo_reset',
          multiple: true,
          resetValue: [{ text: 'reset' }],
          items: [{ type: 'input-text', name: 'text' }],
        },
      ],
    })

    await nextTick()
    const changeButton = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (item) => item.textContent?.trim() === '修改 Combo',
    )
    changeButton?.click()
    const resetButton = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (item) => item.textContent?.trim() === '重置 Combo',
    )
    await vi.waitFor(() => {
      const form = scopeOf(host)?.getComponentByName('comboResetForm') as {
        getData?: () => Record<string, unknown>
      }
      expect(form?.getData?.()?.combo).toEqual([{ text: 'changed' }])
    })
    resetButton?.click()

    const form = scopeOf(host)?.getComponentByName('comboResetForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => {
      expect(form?.getData?.()?.combo).toEqual([{ text: 'reset' }])
    })
  })

  it('exposes the zero-based row index to Tpl expressions', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: {
        rows: [{}, {}],
      },
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        items: [
          { type: 'tpl', tpl: '${ index + 1 }' },
          { type: 'input-text', name: 'text', label: '第 ${ index + 1 } 项' },
        ],
      },
    })

    await vi.waitFor(() => {
      expect(
        [...host.querySelectorAll('.vamis-combo-item .vamis-html')]
          .map((node) => node.textContent?.trim()),
      ).toEqual(['1', '2'])
      expect(
        [...host.querySelectorAll('.vamis-combo-item .vamis-form-item__label-inner')]
          .map((node) => node.textContent?.trim()),
      ).toEqual(['第 1 项', '第 2 项'])
    })

    host.querySelector<HTMLButtonElement>('.vamis-combo-del')?.click()
    await vi.waitFor(() => {
      expect(host.querySelector('.vamis-combo-item .vamis-html')?.textContent?.trim()).toBe('1')
      expect(
        host.querySelector('.vamis-combo-item .vamis-form-item__label-inner')?.textContent?.trim(),
      ).toBe('第 1 项')
    })
  })

  it('renders string deleteBtn as a button label and removes the row', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: {
        rows: [{ text: 'A' }],
      },
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        deleteBtn: '删除',
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    const button = host.querySelector<HTMLButtonElement>(
      '.vamis-combo-del-controller [data-slot="button"]',
    )
    expect(button?.textContent?.trim()).toBe('删除')
    expect(host.querySelector('.vamis-combo-del')).toBeNull()
    button?.click()
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(0))
  })

  it('renders Button deleteBtn with row-aware disabledOn and custom onClick', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: {
        rows: [{ text: 'A' }, { text: 'B' }],
      },
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        deleteBtn: {
          type: 'button',
          label: 'delete',
          level: 'danger',
          onClick: 'window.__vamisComboDeleteIndex = index',
          disabledOn: '${index % 2 === 1}',
        },
        items: [{ type: 'input-text', name: 'text' }],
      },
    }, undefined, { trusted: true })

    await nextTick()
    const buttons = [
      ...host.querySelectorAll<HTMLButtonElement>(
        '.vamis-combo-del-controller [data-slot="button"]',
      ),
    ]
    expect(buttons.map((button) => button.textContent?.trim())).toEqual(['delete', 'delete'])
    expect(buttons.map((button) => button.disabled)).toEqual([false, true])

    buttons[0].click()
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(1))
    expect(
      (window as Window & { __vamisComboDeleteIndex?: number }).__vamisComboDeleteIndex,
    ).toBe(0)
    expect(
      host.querySelector<HTMLButtonElement>(
        '.vamis-combo-del-controller [data-slot="button"]',
      )?.disabled,
    ).toBe(false)
    delete (window as Window & { __vamisComboDeleteIndex?: number }).__vamisComboDeleteIndex
  })

  it('renders object addBtn with a block modifier and adds a row', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: {
        rows: [],
      },
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        addBtn: {
          type: 'button',
          label: '增加',
          level: 'default',
          block: true,
        },
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    expect(host.querySelector('.vamis-combo-add-group.is-block')).not.toBeNull()
    expect(host.querySelector('.vamis-combo-add-controller.is-block')).not.toBeNull()
    const button = host.querySelector<HTMLButtonElement>(
      '.vamis-combo-add-controller [data-slot="button"]',
    )
    expect(button?.textContent?.trim()).toBe('增加')
    button?.click()
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(1))
  })

  it('keeps the row delete control when only one row remains', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: {
        rows: [
          { answer: 'A' },
          { answer: 'B' },
        ],
      },
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        items: [{ type: 'input-text', name: 'answer' }],
      },
    })

    await nextTick()
    expect(host.querySelectorAll('.vamis-combo-del')).toHaveLength(2)

    host.querySelector<HTMLButtonElement>('.vamis-combo-del')?.click()
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-combo-del')).toHaveLength(1))
    expect(host.querySelector<HTMLInputElement>('input')?.value).toBe('B')

    host.querySelector<HTMLButtonElement>('.vamis-combo-del')?.click()
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(0))
    expect(host.querySelectorAll('.vamis-combo-del')).toHaveLength(0)
    expect(host.querySelector('.vamis-combo-placeholder')?.textContent?.trim()).toBe('<空>')
  })

  it('omits the hover tooltip in mobile UI like Amis', async () => {
    const host = mount(
      {
        type: 'form',
        actions: [],
        data: {
          rows: [{ answer: 'A' }, { answer: 'B' }],
        },
        body: {
          type: 'combo',
          name: 'rows',
          multiple: true,
          items: [{ type: 'input-text', name: 'answer' }],
        },
      },
      undefined,
      { mobileUI: true },
    )

    await nextTick()
    const remove = host.querySelector<HTMLButtonElement>('.vamis-combo-del')
    expect(remove?.hasAttribute('data-tooltip')).toBe(false)
    expect(remove?.hasAttribute('title')).toBe(false)
  })

  it('marks multiLine Combo for the Amis vertical border box and honors noBorder', async () => {
    const bordered = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'bordered',
        multiLine: true,
        items: [{ type: 'input-text', name: 'text' }],
      },
    })
    const unbordered = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'unbordered',
        multiLine: true,
        noBorder: true,
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    expect(bordered.querySelector('.vamis-combo')?.classList.contains('vamis-combo--ver')).toBe(true)
    expect(bordered.querySelector('.vamis-combo')?.classList.contains('vamis-combo--no-border')).toBe(
      false,
    )
    expect(unbordered.querySelector('.vamis-combo')?.classList.contains('vamis-combo--ver')).toBe(
      true,
    )
    expect(
      unbordered.querySelector('.vamis-combo')?.classList.contains('vamis-combo--no-border'),
    ).toBe(true)
  })

  it('enforces variable minLength/maxLength on Combo add and delete controls', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: {
        rows: [{}, {}],
        minLength: 2,
        maxLength: 3,
      },
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        minLength: '${minLength}',
        maxLength: '${maxLength}',
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(2)
    expect(host.querySelectorAll('.vamis-combo-del')).toHaveLength(0)
    expect(host.querySelector('.vamis-combo-add')).not.toBeNull()

    host.querySelector<HTMLButtonElement>('.vamis-combo-add')?.click()
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(3))
    expect(host.querySelectorAll('.vamis-combo-del')).toHaveLength(3)
    expect(host.querySelector('.vamis-combo-add')).toBeNull()

    host.querySelector<HTMLButtonElement>('.vamis-combo-del')?.click()
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(2))
    expect(host.querySelectorAll('.vamis-combo-del')).toHaveLength(0)
    expect(host.querySelector('.vamis-combo-add')).not.toBeNull()
  })

  it('surfaces Combo minLength on the FormItem during form validation', async () => {
    const host = mount({
      type: 'form',
      name: 'comboLimitForm',
      actions: [],
      data: {
        rows: [{}],
      },
      body: {
        type: 'combo',
        name: 'rows',
        label: '最少添加2条',
        multiple: true,
        minLength: 2,
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    const form = scopeOf(host)?.getComponentByName('comboLimitForm') as {
      validate?: () => boolean
    }
    expect(form.validate?.()).toBe(false)
    await nextTick()
    expect(host.querySelector('.vamis-form-item')?.classList.contains('is-error')).toBe(true)
    expect(host.querySelector('.vamis-form__error')?.textContent?.trim()).toBe(
      '组合表单数量不足2个，请添加更多',
    )
  })

  it('writes flat Combo rows as a scalar array instead of named objects', async () => {
    const host = mount({
      type: 'form',
      name: 'flatComboForm',
      actions: [],
      data: {
        rows: ['1', '2'],
      },
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        flat: true,
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    const inputs = [...host.querySelectorAll<HTMLInputElement>('.vamis-combo input')]
    expect(inputs.map((input) => input.value)).toEqual(['1', '2'])
    inputs[0].value = '3'
    inputs[0].dispatchEvent(new Event('input', { bubbles: true }))

    const form = scopeOf(host)?.getComponentByName('flatComboForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => expect(form.getData?.()?.rows).toEqual(['3', '2']))

    host.querySelector<HTMLButtonElement>('.vamis-combo-add')?.click()
    await vi.waitFor(() => expect(form.getData?.()?.rows).toEqual(['3', '2', '']))
  })

  it('joins flat Combo values with the configured delimiter', async () => {
    const host = mount({
      type: 'form',
      name: 'joinedFlatComboForm',
      actions: [],
      data: {
        rows: 'a|b',
      },
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        flat: true,
        joinValues: true,
        delimiter: '|',
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    const inputs = [...host.querySelectorAll<HTMLInputElement>('.vamis-combo input')]
    expect(inputs.map((input) => input.value)).toEqual(['a', 'b'])
    inputs[1].value = 'c'
    inputs[1].dispatchEvent(new Event('input', { bubbles: true }))

    const form = scopeOf(host)?.getComponentByName('joinedFlatComboForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => expect(form.getData?.()?.rows).toBe('a|c'))
  })

  it('paginates Combo rows with perPage', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        perPage: 5,
        value: Array.from({ length: 12 }, (_, index) => ({ text: String(index + 1) })),
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(5)
    expect(host.querySelector<HTMLInputElement>('.vamis-combo-item input')?.value).toBe('1')
    await host.querySelector<HTMLElement>('.vamis-combo-pager [data-pager="next"]')?.click()
    await vi.waitFor(() =>
      expect(host.querySelector<HTMLInputElement>('.vamis-combo-item input')?.value).toBe('6'),
    )
  })

  it('renders condition-specific Combo item schemas', async () => {
    const host = mount({
      type: 'form',
      name: 'comboConditionForm',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        value: [{ type: 'text', label: '标题', name: 'title' }],
        conditions: [
          {
            label: '文本',
            test: 'this.type === "text"',
            scaffold: { type: 'text' },
            items: [
              { type: 'input-text', name: 'label', label: '名称' },
              { type: 'input-text', name: 'name', label: '字段名' },
            ],
          },
          {
            label: '数字',
            test: 'this.type === "number"',
            scaffold: { type: 'number' },
            items: [
              { type: 'input-number', name: 'min', label: '最小值' },
              { type: 'input-number', name: 'max', label: '最大值' },
            ],
          },
        ],
      },
    })

    await nextTick()
    expect(
      [...host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input')].map(
        (input) => input.value,
      ),
    ).toEqual(['标题', 'title'])

    host.querySelector<HTMLButtonElement>('[data-vamis-dropdown-button] button')?.click()
    await nextTick()
    const conditionItem = [...document.querySelectorAll<HTMLElement>('.vamis-dropdown-item')]
      .find((item) => item.textContent?.trim() === '文本')
    conditionItem?.querySelector<HTMLElement>('a, button')?.click()
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(2))
    const form = scopeOf(host)?.getComponentByName('comboConditionForm') as {
      getData?: () => Record<string, unknown>
    }
    expect((form.getData?.()?.rows as Record<string, unknown>[])[1]).toMatchObject({
      type: 'text',
    })
  })

  it('renders Combo rows as switchable tabs', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        tabsMode: true,
        tabsStyle: 'card',
        value: [{ text: 'A' }, { text: 'B' }],
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    const triggers = host.querySelectorAll<HTMLElement>('[data-slot="tabs-trigger"]')
    expect(triggers).toHaveLength(2)
    expect(triggers[0].textContent?.trim()).toContain('1')
    expect(triggers[0].textContent?.trim()).not.toContain('成员')
    expect(host.querySelector('.vamis-combo-tabs-list .vamis-combo-tabs-add')).not.toBeNull()
    expect(
      host.querySelector<HTMLInputElement>(
        '[data-slot="tabs-content"][data-state="active"] input',
      )?.value,
    ).toBe('A')
    activateTab(triggers[1])
    await vi.waitFor(() =>
      expect(
        host.querySelector<HTMLInputElement>(
          '[data-slot="tabs-content"][data-state="active"] input',
        )?.value,
      ).toBe('B'),
    )
  })

  it('fires tabsChange once for a tab switch', async () => {
    const notify = vi.fn()
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        tabsMode: true,
        value: [{ text: 'A' }, { text: 'B' }],
        items: [{ type: 'input-text', name: 'text' }],
        onEvent: {
          tabsChange: {
            actions: [{ actionType: 'toast', args: { msg: 'tab changed' } }],
          },
        },
      },
    }, undefined, { notify })

    await nextTick()
    const triggers = host.querySelectorAll<HTMLElement>('[data-slot="tabs-trigger"]')
    activateTab(triggers[1])
    await vi.waitFor(() => expect(notify).toHaveBeenCalledTimes(1))
    activateTab(triggers[0])
    await vi.waitFor(() => expect(notify).toHaveBeenCalledTimes(2))
  })

  it('keeps visited Combo tab panes mounted after switching away', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        tabsMode: true,
        value: [{ text: 'A' }, { text: 'B' }],
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    expect(comboTabInputs(host).map((input) => input.value)).toEqual(['A'])
    activateTab(host.querySelectorAll<HTMLElement>('[data-slot="tabs-trigger"]')[1])
    await vi.waitFor(() =>
      expect(comboTabInputs(host).map((input) => input.value)).toEqual(['A', 'B']),
    )
    activateTab(host.querySelectorAll<HTMLElement>('[data-slot="tabs-trigger"]')[0])
    await nextTick()
    expect(comboTabInputs(host).map((input) => input.value)).toEqual(['A', 'B'])
  })

  it('mounts every Combo tab pane immediately when a field is unique', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        tabsMode: true,
        value: [{ text: 'A' }, { text: 'B' }],
        items: [{ type: 'input-text', name: 'text', unique: true }],
      },
    })

    await nextTick()
    expect(comboTabInputs(host).map((input) => input.value)).toEqual(['A', 'B'])
  })

  it('hides inactive Combo tab panes without unmounting them', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        tabsMode: true,
        value: [{ text: 'A' }, { text: 'B' }],
        items: [{ type: 'input-text', name: 'text', unique: true }],
      },
    })

    await nextTick()
    const panes = [...host.querySelectorAll<HTMLElement>('[data-slot="tabs-content"]')]
    expect(panes).toHaveLength(2)
    expect(panes[0].getAttribute('data-state')).toBe('active')
    expect(panes[1].getAttribute('data-state')).toBe('inactive')
    expect(comboTabInputs(host).map((input) => input.value)).toEqual(['A', 'B'])
  })

  it('renders drag handles for draggable Combo rows', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        draggable: true,
        value: [{ text: 'A' }, { text: 'B' }],
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(2)
    expect(host.querySelectorAll('.vamis-combo-drag')).toHaveLength(2)
  })

  it('maps page-local drag indexes onto the full Combo array', async () => {
    const host = mount({
      type: 'form',
      name: 'comboPageDragForm',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        draggable: true,
        perPage: 5,
        value: Array.from({ length: 7 }, (_, index) => ({ text: String(index + 1) })),
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    await host.querySelector<HTMLElement>('.vamis-combo-pager [data-pager="next"]')?.click()
    await vi.waitFor(() =>
      expect(host.querySelector<HTMLInputElement>('.vamis-combo-item input')?.value).toBe('6'),
    )
    expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(2)
    expect(host.querySelectorAll('.vamis-combo-drag')).toHaveLength(2)

    const list = host.querySelector('.vamis-combo-items')
    if (!(list instanceof HTMLElement)) throw new Error('combo list missing')
    await vi.waitFor(() => expect(Sortable.get(list)).toBeTruthy())
    const sortable = Sortable.get(list)
    const items = [...host.querySelectorAll('.vamis-combo-item')]
    const moved = items[0] as HTMLElement
    list.insertBefore(moved, items[1].nextSibling)
    sortable?.options.onEnd?.({
      item: moved,
      from: list,
      to: list,
      oldIndex: 0,
      newIndex: 1,
    })

    const form = scopeOf(host)?.getComponentByName('comboPageDragForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() =>
      expect(
        (form.getData?.()?.rows as Record<string, unknown>[])?.map((row) => row.text),
      ).toEqual(['1', '2', '3', '4', '5', '7', '6']),
    )
    await vi.waitFor(() =>
      expect(
        [...host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input')].map(
          (input) => input.value,
        ),
      ).toEqual(['7', '6']),
    )
  })

  it('hides Combo drag handles when the current page has a single row', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        draggable: true,
        perPage: 5,
        value: Array.from({ length: 6 }, (_, index) => ({ text: String(index + 1) })),
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    expect(host.querySelectorAll('.vamis-combo-drag')).toHaveLength(5)
    await host.querySelector<HTMLElement>('.vamis-combo-pager [data-pager="next"]')?.click()
    await vi.waitFor(() =>
      expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(1),
    )
    expect(host.querySelectorAll('.vamis-combo-drag')).toHaveLength(0)
  })

  it('seeds a new Combo row from the top-level scaffold', async () => {
    const host = mount({
      type: 'form',
      name: 'comboScaffoldForm',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        scaffold: { text: 'preset', extra: 2 },
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-combo-add')?.click()
    const form = scopeOf(host)?.getComponentByName('comboScaffoldForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() =>
      expect(form.getData?.()?.rows).toEqual([{ text: 'preset', extra: 2 }]),
    )
    expect(host.querySelector<HTMLInputElement>('.vamis-combo-item input')?.value).toBe('preset')
  })

  it('validates Combo row fields on form validate and paints the nested error', async () => {
    const host = mount({
      type: 'form',
      name: 'comboNestedValidateForm',
      actions: [],
      data: {
        rows: [{ text: '' }],
      },
      body: {
        type: 'combo',
        name: 'rows',
        label: '组合',
        multiple: true,
        items: [{ type: 'input-text', name: 'text', label: '文本', required: true }],
      },
    })

    await nextTick()
    const form = scopeOf(host)?.getComponentByName('comboNestedValidateForm') as {
      validate?: () => boolean
    }
    expect(form.validate?.()).toBe(false)
    await nextTick()
    expect(host.querySelector('.vamis-form-item.is-error')?.textContent).toContain('这是必填项')
    expect(host.querySelector('.vamis-combo-item .vamis-form__error')?.textContent?.trim()).toBe(
      '这是必填项',
    )
  })

  it('rejects duplicate values for unique Combo fields on submit', async () => {
    const host = mount({
      type: 'form',
      name: 'uniqueComboForm',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        value: [
          { text: 'same' },
          { text: 'same' },
        ],
        items: [{ type: 'input-text', name: 'text', unique: true }],
      },
    })

    await nextTick()
    const form = scopeOf(host)?.getComponentByName('uniqueComboForm') as {
      submit?: () => Promise<boolean>
    }
    await expect(form.submit?.()).resolves.toBe(false)
    await nextTick()
    expect(host.querySelector('.vamis-form__error')?.textContent?.trim()).toBe('当前值不唯一')
  })

  it('disables options already selected by other unique Combo select fields', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        value: [{ choice: 'a' }, { choice: 'b' }],
        items: [
          {
            type: 'select',
            name: 'choice',
            unique: true,
            options: ['a', 'b', 'c'],
          },
        ],
      },
    })

    await nextTick()
    host.querySelectorAll<HTMLElement>('.vamis-select__input')[1]?.click()
    await vi.waitFor(() => {
      const disabled = [
        ...document.querySelectorAll<HTMLElement>('.vamis-select__item.is-disabled'),
      ]
      expect(disabled.map((item) => item.textContent?.trim())).toContain('a')
      expect(disabled.map((item) => item.textContent?.trim())).not.toContain('b')
    })
  })

  it('disables unique Combo Select options loaded from source', async () => {
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: '',
      data: {
        options: [
          { label: 'Apple', value: 'a' },
          { label: 'Banana', value: 'b' },
          { label: 'Cherry', value: 'c' },
        ],
      },
    }))
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        value: [{ choice: 'a' }, { choice: 'b' }],
        items: [
          {
            type: 'select',
            name: 'choice',
            unique: true,
            source: '/api/combo-unique-opts',
          },
        ],
      },
    }, undefined, { fetcher })

    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled())
    host.querySelectorAll<HTMLElement>('.vamis-select__input')[1]?.click()
    await vi.waitFor(() => {
      const disabled = [
        ...document.querySelectorAll<HTMLElement>('.vamis-select__item.is-disabled'),
      ].map((item) => item.textContent?.trim())
      expect(disabled).toContain('Apple')
      expect(disabled).not.toContain('Banana')
      expect(disabled).not.toContain('Cherry')
    })
  })

  it('disables unique Combo NestedSelect leaves already used by other rows', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        value: [{ city: 'bj' }, { city: 'tj' }],
        items: [
          {
            type: 'nested-select',
            name: 'city',
            unique: true,
            onlyLeaf: true,
            options: [
              {
                label: '华北',
                value: 'north',
                children: [
                  { label: '北京', value: 'bj' },
                  { label: '天津', value: 'tj' },
                ],
              },
            ],
          },
        ],
      },
    })

    await nextTick()
    host.querySelectorAll<HTMLButtonElement>('.vamis-nested-select__hint')[1]
      ?.closest('button')
      ?.click()
    await vi.waitFor(() => {
      expect(document.querySelector('.vamis-nested-select__menu')).not.toBeNull()
    })
    document.querySelectorAll<HTMLButtonElement>('.vamis-nested-select__option')[0]?.click()
    await vi.waitFor(() => {
      const labels = [
        ...document.querySelectorAll<HTMLButtonElement>('.vamis-nested-select__option'),
      ].map((item) => ({
        text: item.textContent?.trim(),
        disabled: item.classList.contains('is-disabled') || item.disabled,
      }))
      expect(labels).toEqual(expect.arrayContaining([
        expect.objectContaining({ text: expect.stringContaining('北京'), disabled: true }),
        expect.objectContaining({ text: expect.stringContaining('天津'), disabled: false }),
      ]))
    })
  })

  it('hides Combo add when unique Select options are exhausted', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        addable: true,
        value: [{ choice: 'a' }, { choice: 'b' }],
        items: [
          {
            type: 'select',
            name: 'choice',
            unique: true,
            options: ['a', 'b'],
          },
        ],
      },
    })

    await nextTick()
    const add = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent?.trim() === '新增',
    )
    expect(add).toBeUndefined()
  })

  it('does not inherit parent data unless canAccessSuperData is enabled', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: { super_text: '123' },
      body: [
        { type: 'input-text', name: 'super_text' },
        {
          type: 'combo',
          name: 'rows',
          multiple: true,
          items: [{ type: 'input-text', name: 'super_text' }],
        },
      ],
    })

    await nextTick()
    expect(host.querySelector('.vamis-combo-placeholder')?.textContent?.trim()).toBe('<空>')
    host.querySelector<HTMLButtonElement>('.vamis-combo-add')?.click()
    await nextTick()
    const inputs = [...host.querySelectorAll<HTMLInputElement>('input')]
    expect(inputs[0].value).toBe('123')
    expect(inputs[1].value).toBe('')
  })

  it('maps parent values on init but keeps them static in strict mode', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: { super_text: '123' },
      body: [
        { type: 'input-text', name: 'super_text' },
        {
          type: 'combo',
          name: 'rows',
          multiple: true,
          canAccessSuperData: true,
          items: [{ type: 'input-text', name: 'super_text' }],
        },
      ],
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-combo-add')?.click()
    await nextTick()
    const inputs = [...host.querySelectorAll<HTMLInputElement>('input')]
    expect(inputs[1].value).toBe('123')
    inputs[0].value = '456'
    inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    expect(inputs[1].value).toBe('123')
  })

  it('syncs configured parent fields when strictMode is false', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      data: { super_text: '123' },
      body: [
        { type: 'input-text', name: 'super_text' },
        {
          type: 'combo',
          name: 'rows',
          multiple: true,
          canAccessSuperData: true,
          strictMode: false,
          syncFields: ['super_text'],
          items: [{ type: 'input-text', name: 'super_text' }],
        },
      ],
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-combo-add')?.click()
    await nextTick()
    const inputs = [...host.querySelectorAll<HTMLInputElement>('input')]
    expect(inputs[1].value).toBe('123')
    inputs[0].value = '456'
    inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
    await vi.waitFor(() => expect(inputs[1].value).toBe('456'))
  })

  it('deletes a Combo row only after deleteApi succeeds', async () => {
    const confirm = vi.fn(async () => true)
    const fetcher = vi.fn(async (api: { url?: string }) => {
      expect(String(api.url)).toContain('/api/combo-delete')
      expect(String(api.url)).toContain('id=1')
      expect(String(api.url)).toContain('name=keep-me')
      return { status: 0, msg: '', data: {} }
    })
    const host = mount({
      type: 'form',
      name: 'comboDeleteApiForm',
      actions: [],
      data: { name: 'keep-me' },
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        deleteApi: '/api/combo-delete?id=${id}&name=${name}',
        deleteConfirmText: '确认删除 ${name}？',
        value: [{ id: 1, text: 'A' }, { id: 2, text: 'B' }],
        items: [{ type: 'input-text', name: 'text' }],
      },
    }, undefined, { confirm, fetcher })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-combo-del')?.click()
    const form = scopeOf(host)?.getComponentByName('comboDeleteApiForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => {
      expect(confirm).toHaveBeenCalledWith('确认删除 keep-me？')
      expect(fetcher).toHaveBeenCalledTimes(1)
      expect(form.getData?.()?.rows).toEqual([{ id: 2, text: 'B' }])
    })
  })

  it('keeps the Combo row when deleteApi fails or confirm is cancelled', async () => {
    const notify = vi.fn()
    const confirm = vi.fn(async () => true)
    const fetcher = vi.fn(async () => ({ status: 422, msg: '不行', data: {} }))
    const host = mount({
      type: 'form',
      name: 'comboDeleteFailForm',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        deleteApi: '/api/combo-delete',
        value: [{ text: 'A' }, { text: 'B' }],
        items: [{ type: 'input-text', name: 'text' }],
      },
    }, undefined, { confirm, fetcher, notify })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-combo-del')?.click()
    const form = scopeOf(host)?.getComponentByName('comboDeleteFailForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => expect(notify).toHaveBeenCalledWith('error', '删除失败'))
    expect(form.getData?.()?.rows).toEqual([{ text: 'A' }, { text: 'B' }])

    confirm.mockResolvedValueOnce(false)
    fetcher.mockClear()
    host.querySelector<HTMLButtonElement>('.vamis-combo-del')?.click()
    await vi.waitFor(() => expect(confirm).toHaveBeenCalledTimes(2))
    expect(fetcher).not.toHaveBeenCalled()
    expect(form.getData?.()?.rows).toEqual([{ text: 'A' }, { text: 'B' }])
  })

  it('does not delete a Combo row when the delete event is prevented', async () => {
    const confirm = vi.fn(async () => true)
    const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: {} }))
    const host = mount({
      type: 'form',
      name: 'comboDeletePreventForm',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        deleteApi: '/api/combo-delete',
        value: [{ text: 'A' }, { text: 'B' }],
        items: [{ type: 'input-text', name: 'text' }],
        onEvent: {
          delete: {
            actions: [{ actionType: 'preventDefault' }],
          },
        },
      },
    }, undefined, { confirm, fetcher })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-combo-del')?.click()
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(2))
    expect(confirm).not.toHaveBeenCalled()
    expect(fetcher).not.toHaveBeenCalled()
    const form = scopeOf(host)?.getComponentByName('comboDeletePreventForm') as {
      getData?: () => Record<string, unknown>
    }
    expect(form.getData?.()?.rows).toEqual([{ text: 'A' }, { text: 'B' }])
  })

  it('fills Combo row autoFill.api into the row without parent Form fetching', async () => {
    const fetcher = vi.fn(async (api: { url?: string }) => {
      expect(String(api.url)).toContain('/api/combo-fill')
      return { status: 0, msg: '', data: { title: 'Apple' } }
    })
    const host = mount({
      type: 'form',
      name: 'comboAutoFillForm',
      actions: [],
      data: { parentTitle: '', kind: 'parent' },
      body: [
        { type: 'input-text', name: 'parentTitle' },
        {
          type: 'combo',
          name: 'rows',
          multiple: true,
          value: [{ code: 'a', title: '' }],
          items: [
            {
              type: 'input-text',
              name: 'code',
              autoFill: {
                api: '/api/combo-fill?q=${code}',
                fillMapping: { title: '${title}' },
              },
            },
            { type: 'input-text', name: 'title' },
          ],
        },
      ],
    }, undefined, { fetcher })

    await nextTick()
    const inputs = [...host.querySelectorAll<HTMLInputElement>('input')]
    inputs[1].value = 'b'
    inputs[1].dispatchEvent(new Event('input', { bubbles: true }))
    const form = scopeOf(host)?.getComponentByName('comboAutoFillForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() => {
      expect(fetcher).toHaveBeenCalled()
      expect(form.getData?.()).toMatchObject({
        parentTitle: '',
        kind: 'parent',
        rows: [{ code: 'b', title: 'Apple' }],
      })
    })
    expect(host.querySelector('.vamis-form .vamis-spinner__overlay')).toBeNull()
  })

  it('drops Combo row autoFill after the row is removed', async () => {
    let resolveFill: ((payload: { status: number; msg: string; data: Record<string, string> }) => void) | undefined
    const fetcher = vi.fn(async (api: { url?: string }) => {
      if (String(api.url).includes('/api/combo-fill')) {
        return await new Promise<{ status: number; msg: string; data: Record<string, string> }>((resolve) => {
          resolveFill = resolve
        })
      }
      return { status: 0, msg: '', data: {} }
    })
    const host = mount({
      type: 'form',
      name: 'comboAutoFillRaceForm',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        value: [{ code: 'a', title: '' }, { code: 'z', title: 'keep' }],
        items: [
          {
            type: 'input-text',
            name: 'code',
            autoFill: {
              api: '/api/combo-fill',
              fillMapping: { title: '${title}' },
            },
          },
          { type: 'input-text', name: 'title' },
        ],
      },
    }, undefined, { fetcher })

    await nextTick()
    const inputs = [...host.querySelectorAll<HTMLInputElement>('input')]
    inputs[0].value = 'b'
    inputs[0].dispatchEvent(new Event('input', { bubbles: true }))
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled())
    host.querySelector<HTMLButtonElement>('.vamis-combo-del')?.click()
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(1))
    resolveFill?.({ status: 0, msg: '', data: { title: 'late' } })
    await nextTick()
    await nextTick()
    const form = scopeOf(host)?.getComponentByName('comboAutoFillRaceForm') as {
      getData?: () => Record<string, unknown>
    }
    expect(form.getData?.()?.rows).toEqual([{ code: 'z', title: 'keep' }])
  })

  it('loads Combo Select source from row data without parent Form fetching', async () => {
    const fetcher = vi.fn(async (api: { url?: string }) => {
      expect(String(api.url)).toContain('q=fruit')
      expect(String(api.url)).not.toContain('q=parent')
      return {
        status: 0,
        msg: '',
        data: { options: [{ label: 'Apple', value: 'apple' }] },
      }
    })
    const host = mount({
      type: 'form',
      name: 'comboSourceForm',
      actions: [],
      data: { kind: 'parent' },
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        value: [{ kind: 'fruit', opt: '' }],
        items: [
          { type: 'input-text', name: 'kind' },
          { type: 'select', name: 'opt', source: '/api/combo-opts?q=${kind}' },
        ],
      },
    }, undefined, { fetcher })

    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled())
    expect(host.querySelector('.vamis-form .vamis-spinner__overlay')).toBeNull()
    host.querySelector<HTMLElement>('.vamis-select__input')?.click()
    await vi.waitFor(() => {
      expect(
        [...document.querySelectorAll<HTMLElement>('.vamis-select__item')].map(
          (item) => item.textContent?.trim(),
        ),
      ).toContain('Apple')
    })
  })

  it('wraps multiple Combo row fields with LazyComponent when lazyLoad is on', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        lazyLoad: true,
        value: [{ text: 'A' }, { text: 'B' }],
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    const sensors = host.querySelectorAll('.vamis-combo-item .visibility-sensor')
    expect(sensors).toHaveLength(2)
    expect(host.querySelectorAll('.vamis-combo-item .visibility-sensor.in')).toHaveLength(2)
    expect(
      [...host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input')].map(
        (input) => input.value,
      ),
    ).toEqual(['A', 'B'])
    expect(host.querySelector('.visibility-sensor .vamis-combo-del')).toBeNull()
    expect(host.querySelectorAll('.vamis-combo-item .vamis-combo-del')).toHaveLength(2)
  })

  it('does not wrap Combo rows without lazyLoad', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        value: [{ text: 'A' }],
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    expect(host.querySelector('.vamis-combo-item .visibility-sensor')).toBeNull()
    expect(host.querySelector<HTMLInputElement>('.vamis-combo-item input')?.value).toBe('A')
  })

  it('does not wrap single Combo or tabsMode even when lazyLoad is true', async () => {
    const single = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'user',
        lazyLoad: true,
        value: { text: 'solo' },
        items: [{ type: 'input-text', name: 'text' }],
      },
    })
    const tabs = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        tabsMode: true,
        lazyLoad: true,
        value: [{ text: 'A' }, { text: 'B' }],
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    expect(single.querySelector('.vamis-combo-item .visibility-sensor')).toBeNull()
    expect(single.querySelector<HTMLInputElement>('.vamis-combo-item input')?.value).toBe('solo')
    expect(tabs.querySelector('.vamis-combo-tabs-content .visibility-sensor')).toBeNull()
    expect(
      tabs.querySelector<HTMLInputElement>(
        '[data-slot="tabs-content"][data-state="active"] input',
      )?.value,
    ).toBe('A')
  })
})

describe('Combo documented props', () => {
  it('prepends rows with addattop and sends the pre-add value in the add event', async () => {
    const notify = vi.fn()
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        addattop: true,
        value: [{ text: 'old' }],
        items: [{ type: 'input-text', name: 'text' }],
        onEvent: {
          add: {
            actions: [{ actionType: 'toast', args: { msg: '${event.data.value|json}' } }],
          },
        },
      },
    }, undefined, { notify })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-combo-add')?.click()
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(2))
    expect(
      [...host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input')].map(
        (input) => input.value,
      ),
    ).toEqual(['', 'old'])
    expect(notify).toHaveBeenCalled()
    expect(JSON.parse(String(notify.mock.calls[0]?.[1]))).toEqual([{ text: 'old' }])
  })

  it('does not add when the add event is prevented', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        value: [{ text: 'A' }],
        items: [{ type: 'input-text', name: 'text' }],
        onEvent: { add: { actions: [{ actionType: 'preventDefault' }] } },
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-combo-add')?.click()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(1)
  })

  it('applies item / wrapper / form / add button class names', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        value: [{ text: 'A' }],
        itemClassName: 'my-item',
        itemsWrapperClassName: 'my-items',
        formClassName: 'my-form',
        addButtonClassName: 'my-add',
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    expect(host.querySelector('.vamis-combo-item')?.classList.contains('my-item')).toBe(true)
    expect(host.querySelector('.vamis-combo-items')?.classList.contains('my-items')).toBe(true)
    expect(host.querySelector('.vamis-combo-item-inner')?.classList.contains('my-form')).toBe(true)
    expect(host.querySelector('.vamis-combo-add')?.classList.contains('my-add')).toBe(true)
  })

  it('renders the nullable clear link and skips row validation when empty', async () => {
    const host = mount({
      type: 'form',
      name: 'nullableComboForm',
      actions: [],
      body: {
        type: 'combo',
        name: 'user',
        nullable: true,
        value: { name: 'Vamis' },
        items: [{ type: 'input-text', name: 'name', required: true }],
      },
    })

    await nextTick()
    const link = host.querySelector<HTMLAnchorElement>('.vamis-combo-set-null')
    expect(link?.textContent?.trim()).toBe('清空')
    link?.click()
    await vi.waitFor(() => {
      expect(host.querySelector<HTMLInputElement>('.vamis-combo-item input')?.value).toBe('')
    })
    expect(host.querySelector('.vamis-combo-set-null')).toBeNull()
    const form = scopeOf(host)?.getComponentByName('nullableComboForm') as {
      getData?: () => Record<string, unknown>
      validate?: () => boolean
    }
    expect(form.getData?.()?.user).toBeNull()
    expect(form.validate?.()).toBe(true)
  })

  it('uses subFormMode / subFormHorizontal for multiLine and tabsMode rows', async () => {
    const multi = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        multiLine: true,
        subFormMode: 'horizontal',
        subFormHorizontal: { left: 4, right: 8 },
        value: [{ text: 'A' }],
        items: [{ type: 'input-text', name: 'text', label: '文本' }],
      },
    })
    const tabs = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        tabsMode: true,
        value: [{ text: 'A' }],
        items: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    const item = multi.querySelector<HTMLElement>('.vamis-combo-item .vamis-form-item')
    expect(item?.classList.contains('vamis-form-item--horizontal')).toBe(true)
    expect(
      item?.querySelector('.vamis-form-item__label')?.classList.contains('vamis-form-col--4'),
    ).toBe(true)
    expect(item?.querySelector('.vamis-form-item__value')).not.toBeNull()
    expect(
      tabs.querySelector('.vamis-combo-tabs-content .vamis-form-item')?.classList.contains(
        'vamis-form-item--normal',
      ),
    ).toBe(true)
  })

  it('initializes a single Combo to an object default like Amis handleSingleFormInit', async () => {
    const host = mount({
      type: 'form',
      name: 'singleInitForm',
      actions: [],
      body: {
        type: 'combo',
        name: 'user',
        items: [{ type: 'input-text', name: 'name' }],
      },
    })

    await nextTick()
    const form = scopeOf(host)?.getComponentByName('singleInitForm') as {
      getData?: () => Record<string, unknown>
    }
    expect(form.getData?.()?.user).toEqual({})
  })

  it('keeps the active tab when tabsChange is prevented', async () => {
    const host = mount({
      type: 'form',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        tabsMode: true,
        value: [{ text: 'A' }, { text: 'B' }],
        items: [{ type: 'input-text', name: 'text' }],
        onEvent: {
          tabsChange: { actions: [{ actionType: 'preventDefault' }] },
        },
      },
    })

    await nextTick()
    const triggers = host.querySelectorAll<HTMLElement>('[data-slot="tabs-trigger"]')
    activateTab(triggers[1])
    await new Promise((resolve) => setTimeout(resolve, 20))
    await nextTick()
    expect(
      host.querySelector<HTMLInputElement>(
        '[data-slot="tabs-content"][data-state="active"] input',
      )?.value,
    ).toBe('A')
  })

  it('hides a row component through a dynamic componentId visibility action', async () => {
    const host = mount({
      type: 'form',
      name: 'comboVisibilityForm',
      actions: [],
      data: {
        combo: [{ select_1: 'A', select_2: 'c' }],
      },
      body: {
        type: 'combo',
        name: 'combo',
        multiple: true,
        items: [
          {
            type: 'select',
            name: 'select_1',
            options: [
              { label: '选项A', value: 'A' },
              { label: '选项B', value: 'B' },
            ],
            onEvent: {
              change: {
                actions: [
                  {
                    componentId: 'combo_vis_select_2_${index}',
                    actionType: 'visibility',
                    args: { value: "${IF(event.data.value==='A',true,false)}" },
                  },
                ],
              },
            },
          },
          {
            type: 'select',
            name: 'select_2',
            id: 'combo_vis_select_2_${index}',
            options: [
              { label: 'C', value: 'c' },
              { label: 'D', value: 'd' },
            ],
          },
        ],
      },
    })

    await nextTick()
    const row = host.querySelector<HTMLElement>('.vamis-combo-item')
    expect(row?.querySelectorAll('.vamis-select')).toHaveLength(2)
    row?.querySelector<HTMLElement>('.vamis-select__input')?.click()
    await vi.waitFor(() => {
      expect(
        [...document.querySelectorAll('.vamis-select__item-label')]
          .some((item) => item.textContent?.trim() === '选项B'),
      ).toBe(true)
    })
    const optionB = [...document.querySelectorAll<HTMLElement>('.vamis-select__item')].find(
      (item) => item.querySelector('.vamis-select__item-label')?.textContent?.trim() === '选项B',
    )
    optionB?.click()
    await vi.waitFor(() => {
      expect(host.querySelectorAll('.vamis-combo-item .vamis-select')).toHaveLength(1)
    })
  })

  it('shows the validation failed message on the Combo FormItem for duplicate unique rows', async () => {
    const host = mount({
      type: 'form',
      name: 'uniqueComboMessageForm',
      actions: [],
      body: {
        type: 'combo',
        name: 'rows',
        multiple: true,
        value: [{ text: 'same' }, { text: 'same' }],
        items: [{ type: 'input-text', name: 'text', unique: true }],
      },
    })

    await nextTick()
    const form = scopeOf(host)?.getComponentByName('uniqueComboMessageForm') as {
      submit?: () => Promise<boolean>
    }
    await expect(form.submit?.()).resolves.toBe(false)
    await nextTick()
    const messages = [...host.querySelectorAll('.vamis-form__error')].map((node) =>
      node.textContent?.trim(),
    )
    expect(messages).toContain('当前值不唯一')
    expect(messages).toContain('表单验证失败')
  })
})
