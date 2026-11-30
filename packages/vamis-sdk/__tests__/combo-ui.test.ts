import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import 'vamis'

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
    await vi.waitFor(() => expect(host.querySelector<HTMLInputElement>('input')?.value).toBe(''))
    expect(host.querySelectorAll('.vamis-combo-del')).toHaveLength(1)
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

    host.querySelector<HTMLButtonElement>('.vamis-combo-add')?.click()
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
    triggers[1].click()
    await vi.waitFor(() =>
      expect(
        host.querySelector<HTMLInputElement>(
          '[data-slot="tabs-content"][data-state="active"] input',
        )?.value,
      ).toBe('B'),
    )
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
})
