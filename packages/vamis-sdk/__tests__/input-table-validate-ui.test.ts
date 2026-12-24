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

describe('InputTable row validate', () => {
  it('paints nested required errors on form validate', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'inputTableRequiredForm',
      actions: [],
      data: {
        table: [{ text: '' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        label: '表格',
        needConfirm: false,
        columns: [{ type: 'input-text', name: 'text', label: '文本', required: true }],
      },
    })

    await nextTick()
    const form = scoped.getComponentByName('inputTableRequiredForm') as {
      validate?: () => boolean
    }
    expect(form.validate?.()).toBe(false)
    await nextTick()
    expect(host.querySelector('.vamis-input-table .vamis-form-item.is-error')?.textContent).toContain(
      '这是必填项',
    )
    expect(
      host.querySelector('.vamis-input-table .vamis-form__error')?.textContent?.trim(),
    ).toBe('这是必填项')
    expect(host.querySelector('.vamis-form-item.is-error')?.textContent).toContain(
      '依赖的部分字段没有通过验证',
    )
  })

  it('surfaces Combo.minLength on the InputTable FormItem', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'inputTableMinForm',
      actions: [],
      data: {
        table: [{}],
      },
      body: {
        type: 'input-table',
        name: 'table',
        label: '最少添加2条',
        needConfirm: false,
        minLength: 2,
        columns: [{ type: 'input-text', name: 'text' }],
      },
    })

    await nextTick()
    const form = scoped.getComponentByName('inputTableMinForm') as {
      validate?: () => boolean
    }
    expect(form.validate?.()).toBe(false)
    await nextTick()
    expect(host.querySelector('.vamis-form-item')?.classList.contains('is-error')).toBe(true)
    expect(host.querySelector('.vamis-form__error')?.textContent?.trim()).toBe(
      '组合表单数量不足2个，请添加更多',
    )
  })

  it('rejects duplicate unique column values including empty cells', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'inputTableUniqueForm',
      actions: [],
      data: {
        table: [{ a: '' }, { a: '' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        label: '表格',
        needConfirm: false,
        columns: [{ type: 'input-text', name: 'a', label: 'A', unique: true }],
      },
    })

    await nextTick()
    const form = scoped.getComponentByName('inputTableUniqueForm') as {
      validate?: () => boolean
    }
    expect(form.validate?.()).toBe(false)
    await nextTick()
    expect(host.querySelector('.vamis-form__error')?.textContent?.trim()).toBe(
      '列`A`没有通过唯一验证',
    )
  })

  it('blocks form validate while a new row is still pending', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'inputTableEditingForm',
      actions: [],
      data: {
        table: [{ a: 'a1' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        label: '表格',
        addable: true,
        columns: [{ type: 'input-text', name: 'a' }],
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-add')?.click()
    await nextTick()
    expect(host.querySelector('.vamis-input-table-confirm')).not.toBeNull()

    const form = scoped.getComponentByName('inputTableEditingForm') as {
      validate?: () => boolean
    }
    expect(form.validate?.()).toBe(false)
    await nextTick()
    expect(host.querySelector('.vamis-form__error')?.textContent?.trim()).toBe(
      '请先处理表格编辑项',
    )
  })

  it('hides footer add at maxLength and row delete at minLength', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      data: {
        table: [{ a: '1' }, { a: '2' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        addable: true,
        removable: true,
        needConfirm: false,
        minLength: 2,
        maxLength: 2,
        columns: [{ type: 'input-text', name: 'a' }],
      },
    })

    await nextTick()
    expect(host.querySelector('.vamis-input-table-add')).toBeNull()
    expect(host.querySelector('.vamis-input-table-add-row')).toBeNull()
    expect(host.querySelector('.vamis-input-table-del')).toBeNull()
  })

  it('seeds a new InputTable row from scaffold', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'inputTableScaffoldForm',
      actions: [],
      data: {
        table: [{ a: 'old' }],
      },
      body: {
        type: 'input-table',
        name: 'table',
        addable: true,
        needConfirm: false,
        scaffold: { a: 'preset', extra: 2 },
        columns: [{ type: 'input-text', name: 'a' }],
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-input-table-add')?.click()
    const form = scoped.getComponentByName('inputTableScaffoldForm') as {
      getData?: () => Record<string, unknown>
    }
    await vi.waitFor(() =>
      expect(form.getData?.()?.table).toEqual([
        { a: 'old' },
        { a: 'preset', extra: 2 },
      ]),
    )
  })
})
