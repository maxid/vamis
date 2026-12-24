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

function formOf(scoped: ReturnType<typeof embed>, name: string) {
  return scoped.getComponentByName(name) as {
    submit?: () => Promise<boolean>
    getErrors?: () => Record<string, string>
    getData?: () => Record<string, unknown>
    setValue?: (name: string, value: unknown) => void
  }
}

function buttonWithText(root: ParentNode, text: string) {
  return [...root.querySelectorAll('button')].find(
    (button) => (button.textContent || '').trim() === text,
  ) as HTMLButtonElement | undefined
}

describe('FormItem server path errors', () => {
  it('maps table[0].a / table[1].b onto editable InputTable row FormItems', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'tablePathForm',
      actions: [],
      api: '/api/fail-table',
      data: {
        table: [
          { a: 'a1', b: 'b1' },
          { a: 'a2', b: 'b2' },
        ],
      },
      body: {
        type: 'input-table',
        name: 'table',
        needConfirm: false,
        columns: [
          { name: 'a', type: 'input-text', label: 'A' },
          { name: 'b', type: 'input-text', label: 'B' },
        ],
      },
    }, {
      fetcher: async () => ({
        status: 422,
        msg: '',
        data: null,
        errors: {
          table: '表格有问题',
          'table[0].a': '第一项 a 有问题',
          'table[1].b': '第二项 b 有问题',
        },
      }),
    })
    await nextTick()
    const form = formOf(scoped, 'tablePathForm')
    await form.submit?.()
    await nextTick()
    await nextTick()
    const errors = [...host.querySelectorAll('.vamis-input-table .vamis-form__error')].map((el) =>
      el.textContent?.trim(),
    )
    expect(errors).toContain('第一项 a 有问题')
    expect(errors).toContain('第二项 b 有问题')
    expect(host.querySelector('.vamis-input-table .vamis-form-item.is-error')).not.toBeNull()
  })

  it('routes Amis quickEdit inline table errors into Form restError like Amis', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'quickTableForm',
      actions: [],
      api: '/api/fail-quick-table',
      data: {
        table: [
          { a: 'a1', b: 'b1' },
          { a: 'a2', b: 'b2' },
        ],
      },
      body: {
        type: 'input-table',
        name: 'table',
        columns: [
          { name: 'a', type: 'text', label: 'A', quickEdit: { mode: 'inline' } },
          { name: 'b', type: 'text', label: 'B', quickEdit: { mode: 'inline' } },
        ],
      },
    }, {
      fetcher: async () => ({
        status: 422,
        msg: '',
        data: null,
        errors: {
          table: '表格有问题',
          'table[0].a': '第一项 a 有问题',
          'table[1].b': '第二项 b 有问题',
        },
      }),
    })
    await nextTick()
    const form = formOf(scoped, 'quickTableForm')
    await form.submit?.()
    await nextTick()
    await nextTick()
    const rest = [...host.querySelectorAll('.vamis-form-rest-error li')].map((el) =>
      el.textContent?.trim(),
    )
    expect(rest).toEqual(['第一项 a 有问题', '第二项 b 有问题'])
    expect(host.querySelector('.vamis-form-item.is-error')?.textContent).toContain('表格有问题')
  })

  it('maps combo[1].a and single combo field errors onto Combo rows', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'comboPathForm',
      actions: [],
      api: '/api/fail-combo',
      body: [
        {
          type: 'combo',
          name: 'combo1',
          multiple: true,
          value: [
            { a: 'a1', b: 'a' },
            { a: 'a2', b: 'c' },
          ],
          items: [
            { name: 'a', type: 'input-text' },
            { name: 'b', type: 'select', options: ['a', 'b', 'c'] },
          ],
        },
        {
          type: 'combo',
          name: 'combo2',
          value: { a: 'a', b: 'b' },
          items: [
            { name: 'a', type: 'input-text' },
            { name: 'b', type: 'select', options: ['a', 'b', 'c'] },
          ],
        },
      ],
    }, {
      fetcher: async () => ({
        status: 422,
        msg: '',
        data: null,
        errors: {
          combo1: 'combo1 整体有问题',
          'combo1[1].a': 'combo1 第二项 a 有问题',
          combo2: 'combo2 整体有问题',
          'combo2.b': 'combo2 的 b 有问题',
        },
      }),
    })
    await nextTick()
    const form = formOf(scoped, 'comboPathForm')
    await form.submit?.()
    await nextTick()
    await nextTick()
    const texts = [...host.querySelectorAll('.vamis-form__error')].map((el) => el.textContent?.trim())
    expect(texts).toContain('combo1 第二项 a 有问题')
    expect(texts).toContain('combo2 的 b 有问题')
    expect(texts).toContain('combo1 整体有问题')
    expect(texts).toContain('combo2 整体有问题')
  })
})

describe('FormItem autoFill silent', () => {
  function schema(silent?: boolean) {
    return {
      type: 'form',
      name: 'autoFillSilentForm',
      actions: [],
      body: [
        {
          type: 'input-text',
          name: 'browser',
          label: '浏览器',
          autoFill: {
            ...(silent === undefined ? {} : { silent }),
            api: '/api/fill',
            fillMapping: { version: '${version}' },
          },
        },
        { type: 'input-text', name: 'version', label: '版本' },
      ],
    }
  }

  it('does not notify on a multi-row autoFill response when silent is true', async () => {
    const notify = vi.fn()
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: '',
      data: { rows: [{ version: '1' }, { version: '2' }] },
    }))
    const { scoped } = mount(schema(true), { notify, fetcher })
    await nextTick()
    formOf(scoped, 'autoFillSilentForm').setValue?.('browser', 'chrome')
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(fetcher).toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
  })

  it('notifies FormItem.autoFillLoadFailed by default and allows autoFill.silent=false', async () => {
    const notify = vi.fn()
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: '',
      data: { rows: [{ version: '1' }, { version: '2' }] },
    }))
    const { scoped } = mount(schema(false), { notify, fetcher })
    await nextTick()
    formOf(scoped, 'autoFillSilentForm').setValue?.('browser', 'chrome')
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(notify).toHaveBeenCalledWith('info', '接口返回错误，请仔细检查')
  })

  it('suppresses the format notice when autoFill.api.silent is true', async () => {
    const notify = vi.fn()
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: '',
      data: { rows: [{ version: '1' }, { version: '2' }] },
    }))
    const { scoped } = mount({
      ...schema(),
      body: [
        {
          type: 'input-text',
          name: 'browser',
          autoFill: {
            api: { url: '/api/fill', silent: true },
            fillMapping: { version: '${version}' },
          },
        },
      ],
    }, { notify, fetcher })
    await nextTick()
    formOf(scoped, 'autoFillSilentForm').setValue?.('browser', 'chrome')
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(notify).not.toHaveBeenCalled()
  })
})

describe('FormItem autoFill.showSuggestion', () => {
  it('opens a dialog on focus, lists API rows, and applies fillMapping on confirm', async () => {
    const notify = vi.fn()
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: '',
      data: [
        { platform: 'linux 1', version: '1' },
        { platform: 'windows xp', version: '2' },
      ],
    }))
    const { host, scoped } = mount({
      type: 'form',
      name: 'suggestionForm',
      actions: [],
      onEvent: {
        change: {
          actions: [{ actionType: 'toast', args: { msgType: 'info', msg: 'mapped-change' } }],
        },
      },
      body: [
        {
          type: 'input-text',
          name: 'browser',
          label: '浏览器',
          autoFill: {
            showSuggestion: true,
            api: '/api/rows',
            trigger: 'focus',
            mode: 'dialog',
            multiple: true,
            labelField: 'platform',
            valueField: 'platform',
            fillMapping: { version: '${items[0].version}' },
          },
        },
        { type: 'input-text', name: 'version', label: '版本' },
      ],
    }, { fetcher, notify })
    await nextTick()
    const input = host.querySelector('input') as HTMLInputElement
    input.focus()
    input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    await vi.waitFor(() => {
      expect(document.querySelector('.auto-fill-dialog')).not.toBeNull()
    })
    await vi.waitFor(() => {
      expect(document.querySelectorAll('.auto-fill-dialog tbody tr').length).toBe(2)
    })
    ;(document.querySelector('.auto-fill-dialog tbody tr') as HTMLElement).click()
    await vi.waitFor(() => {
      expect(document.querySelector('.auto-fill-dialog')?.textContent).toContain('已选1条')
    })
    buttonWithText(document.querySelector('.auto-fill-dialog')!, '确认')?.click()
    await vi.waitFor(() => {
      expect(formOf(scoped, 'suggestionForm').getData?.().version).toBe('1')
    })
    await vi.waitFor(() => {
      expect(notify).toHaveBeenCalledWith('info', 'mapped-change', expect.anything())
    })
  })

  it('loads defaultSelection and opens a popOver on change trigger', async () => {
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: '',
      data: [
        { platform: 'linux 1', version: '1' },
        { platform: 'windows xp', version: '2' },
      ],
    }))
    const { scoped } = mount({
      type: 'form',
      name: 'suggestionPopForm',
      actions: [],
      data: { combo: [{ platform: 'linux 1', version: '1' }] },
      body: [
        {
          type: 'input-text',
          name: 'browser',
          label: '浏览器',
          autoFill: {
            showSuggestion: true,
            api: '/api/rows',
            trigger: 'change',
            mode: 'popOver',
            multiple: true,
            defaultSelection: '${combo}',
            labelField: 'platform',
            valueField: 'platform',
            fillMapping: { version: '${items[0].version}' },
          },
        },
        { type: 'input-text', name: 'version', label: '版本' },
        { type: 'combo', name: 'combo', multiple: true, items: [{ name: 'platform' }, { name: 'version' }] },
      ],
    }, { fetcher, notify: () => {} })
    await nextTick()
    formOf(scoped, 'suggestionPopForm').setValue?.('browser', 'chrome')
    await vi.waitFor(() => {
      expect(document.querySelector('.vamis-auto-fill-panel')).not.toBeNull()
    }, { timeout: 1500 })
    await vi.waitFor(() => {
      expect(document.querySelector('.vamis-auto-fill-panel')?.textContent).toContain('linux 1')
    }, { timeout: 1500 })
  })
})

describe('FormItem staticClassName', () => {
  it('swaps staticClassName / staticLabelClassName / staticInputClassName when static', async () => {
    const { host } = mount({
      type: 'form',
      actions: [],
      mode: 'horizontal',
      body: [
        {
          type: 'input-text',
          name: 'a',
          label: '静态',
          value: 'x',
          static: true,
          className: 'normal-class',
          staticClassName: 'static-class',
          staticLabelClassName: 'static-label-class',
          staticInputClassName: 'static-input-class',
        },
        {
          type: 'input-text',
          name: 'b',
          label: '输入态',
          value: 'y',
          className: 'normal-class',
        },
      ],
    })
    await nextTick()
    const items = host.querySelectorAll('.vamis-form-item')
    expect(items[0]?.classList.contains('static-class')).toBe(true)
    expect(items[0]?.classList.contains('normal-class')).toBe(false)
    expect(items[0]?.querySelector('.vamis-form-item__label')?.classList.contains('static-label-class')).toBe(
      true,
    )
    expect(items[0]?.querySelector('.vamis-form-static')?.classList.contains('static-input-class')).toBe(
      true,
    )
    expect(items[1]?.classList.contains('normal-class')).toBe(false)
    expect(host.querySelector('.vamis-node.normal-class')?.textContent).toContain('输入态')
  })

  it('uses staticClassName when the parent form is static', async () => {
    const { host } = mount({
      type: 'form',
      static: true,
      actions: [],
      body: [
        {
          type: 'input-text',
          name: 'a',
          label: '表静态',
          value: 'x',
          staticClassName: 'form-static-class',
        },
      ],
    })
    await nextTick()
    expect(host.querySelector('.vamis-form-item')?.classList.contains('form-static-class')).toBe(true)
  })
})
