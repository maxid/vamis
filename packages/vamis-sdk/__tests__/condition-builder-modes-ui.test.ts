import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(
  schema: unknown,
  data?: Record<string, unknown>,
  env?: Record<string, unknown>,
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema as never, { data }, { notify: () => {}, ...(env || {}) } as never)
  mounts.push(scoped)
  return host
}

async function flush(times = 1) {
  for (let i = 0; i < times; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
  }
}

function parseTpl<T = any>(host: HTMLElement, prefix: string): T {
  const hit = [...host.querySelectorAll('.vamis-html')]
    .map((node) => node.textContent || '')
    .find((text) => text.startsWith(prefix))
  return JSON.parse((hit || prefix).slice(prefix.length)) as T
}

function byText(root: ParentNode, selector: string, text: string): HTMLElement | undefined {
  return [...root.querySelectorAll<HTMLElement>(selector)].find(
    (item) => item.textContent?.trim() === text,
  )
}

function option(value: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(`[data-cb-option="${value}"]`)
  if (!el) throw new Error(`option missing: ${value}`)
  return el
}

describe('condition-builder source / modes / showIf / uniqueFields', () => {
  it('loads fields from remote source API with context interpolation and disables while loading', async () => {
    let resolveFetch: ((value: any) => void) | null = null
    const calls: string[] = []
    const host = mount(
      {
        type: 'form',
        body: [
          {
            type: 'condition-builder',
            name: 'cb',
            fields: [{ label: '静态文本', type: 'text', name: 'text' }],
            source: '/api/fields?tenant=${tenant}',
            value: {
              conjunction: 'and',
              children: [{ left: { type: 'field', field: 'text' }, op: 'equal', right: 'x' }],
            },
          },
          { type: 'tpl', tpl: 'CB=${cb|json}' },
        ],
      },
      { tenant: 't1' },
      {
        fetcher: (api: { url: string }) => {
          calls.push(api.url)
          return new Promise((resolve) => {
            resolveFetch = resolve
          })
        },
      },
    )
    await flush()
    expect(calls[0]).toContain('/api/fields?tenant=t1')
    expect(host.querySelector('.vamis-cb-item__field .vamis-cb-picker__trigger')?.textContent).toContain('静态文本')
    expect(host.querySelector('.vamis-condition-builder')?.classList.contains('is-loading')).toBe(true)
    resolveFetch!({
      status: 0,
      data: {
        fields: [
          { label: '文本', type: 'text', name: 'text' },
          { label: '数字', type: 'number', name: 'number' },
        ],
      },
    })
    await flush(4)
    expect(host.querySelector('.vamis-cb-item__field .vamis-cb-picker__trigger')?.textContent).toContain('文本')
    expect(host.querySelector('.vamis-condition-builder')?.classList.contains('is-loading')).toBe(false)
    ;(host.querySelector('.vamis-cb-item__field .vamis-cb-picker__trigger') as HTMLButtonElement).click()
    await flush(2)
    expect(document.body.querySelector('[data-cb-option="number"]')?.textContent?.trim()).toBe('数字')
    expect(document.body.querySelector('[data-cb-option="static"]')).toBeNull()
  })

  it('uses fields from a pure variable source without calling fetcher', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, data: {} }))
    const host = mount(
      {
        type: 'form',
        body: [
          {
            type: 'condition-builder',
            name: 'cb',
            source: '${fieldsVar}',
            value: {
              conjunction: 'and',
              children: [{ left: { type: 'field', field: 'money' }, op: 'equal', right: 1 }],
            },
          },
        ],
      },
      { fieldsVar: [{ label: '金额', type: 'number', name: 'money' }] },
      { fetcher },
    )
    await flush(3)
    expect(fetcher).not.toHaveBeenCalled()
    expect(host.querySelector('.vamis-cb-item__field .vamis-cb-picker__trigger')?.textContent).toContain('金额')
  })

  it('supports builderMode simple with and without showANDOR', async () => {
    const simple = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          builderMode: 'simple',
          fields: [{ label: '文本', type: 'text', name: 'text' }],
        },
      ],
    })
    await flush()
    expect(simple.querySelector('.vamis-cb-group__toolbar')).toBeNull()
    expect(simple.querySelector('.vamis-cb-group__add-group')).toBeNull()
    expect(simple.querySelector('.vamis-cb-group__placeholder')?.classList.contains('is-simple')).toBe(true)
    expect(simple.querySelector('.vamis-cb-group__add')).toBeTruthy()

    const withAndOr = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          builderMode: 'simple',
          showANDOR: true,
          fields: [{ label: '文本', type: 'text', name: 'text' }],
        },
      ],
    })
    await flush()
    expect(withAndOr.querySelector('.vamis-cb-group__toolbar')).toBeTruthy()
    expect(withAndOr.querySelector('.vamis-cb-group__conjunction')?.textContent?.trim()).toBe('且')
    expect(withAndOr.querySelector('.vamis-cb-group__add-group')).toBeNull()
  })

  it('supports selectMode tree with group toggle, search and leaf pick', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          selectMode: 'tree',
          searchable: true,
          fields: [
            { label: '文本', type: 'text', name: 'text' },
            {
              label: '树形结构',
              children: [
                {
                  label: 'Folder A',
                  children: [
                    { label: 'file A', type: 'number', name: 'file_A' },
                    { label: 'file b1', type: 'number', name: 'file_b1' },
                  ],
                },
              ],
            },
          ],
          value: { conjunction: 'and', children: [{ left: { type: 'field', field: '' }, op: '', right: '' }] },
        },
        { type: 'tpl', tpl: 'CB=${cb|json}' },
      ],
    })
    await flush()
    ;(host.querySelector('.vamis-cb-item__field .vamis-cb-picker__trigger') as HTMLButtonElement).click()
    await flush(2)
    const groups = [...document.querySelectorAll<HTMLElement>('.vamis-cb-tree__group')]
    expect(groups.map((item) => item.textContent?.trim())).toContain('Folder A')
    byText(document.body, '.vamis-cb-tree__group', 'Folder A')!.click()
    await flush()
    expect(document.body.querySelector('[data-cb-option="file_A"]')?.textContent?.trim()).toBe('file A')
    // 搜索过滤
    const search = document.body.querySelector<HTMLInputElement>('.vamis-cb-picker__search-input')!
    search.value = 'b1'
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(document.body.querySelector('[data-cb-option="file_b1"]')).toBeTruthy()
    expect(document.body.querySelector('[data-cb-option="file_A"]')).toBeNull()
    document.body.querySelector<HTMLButtonElement>('[data-cb-option="file_b1"]')!.click()
    await flush(2)
    const value = parseTpl(host, 'CB=')
    expect(value.children[0].left).toEqual({ type: 'field', field: 'file_b1' })
    expect(value.children[0].op).toBe('equal')
    expect(host.querySelector('.vamis-cb-item__field .vamis-cb-picker__trigger')?.textContent).toContain('file b1')
  })

  it('treats selectable tree group nodes (name + type) as field choices while keeping carets for expansion', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          selectMode: 'tree',
          fields: [
            {
              label: '树形结构',
              type: 'tree',
              name: 'tree',
              children: [
                {
                  label: 'Folder A',
                  type: 'number',
                  name: 'Folder_A',
                  children: [{ label: 'file A', type: 'number', name: 'file_A' }],
                },
              ],
            },
          ],
          value: { conjunction: 'and', children: [{ left: { type: 'field', field: '' }, op: '', right: '' }] },
        },
        { type: 'tpl', tpl: 'CB=${cb|json}' },
      ],
    })
    await flush()
    ;(host.querySelector('.vamis-cb-item__field .vamis-cb-picker__trigger') as HTMLButtonElement).click()
    await flush(2)
    expect(document.body.querySelector('.vamis-cb-tree__group-row')).toBeTruthy()
    expect(document.body.querySelector('[data-cb-group="tree"]')).toBeTruthy()
    ;(document.body.querySelector('[data-cb-option="Folder_A"]') as HTMLButtonElement).click()
    await flush(2)
    const value = parseTpl(host, 'CB=')
    expect(value.children[0].left.field).toBe('Folder_A')
    expect(value.children[0].op).toBe('equal')
    expect(host.querySelector('.vamis-cb-item__op')).toBeTruthy()
  })

  it('supports selectMode chained with progressive levels and leaf pick', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          selectMode: 'chained',
          fields: [
            { label: '文本', type: 'text', name: 'text' },
            {
              label: '链式结构',
              name: 'chained',
              children: [
                {
                  label: 'Folder A',
                  name: 'Folder_A',
                  children: [{ label: 'file A', type: 'number', name: 'file_A' }],
                },
              ],
            },
          ],
          value: { conjunction: 'and', children: [{ left: { type: 'field', field: '' }, op: '', right: '' }] },
        },
        { type: 'tpl', tpl: 'CB=${cb|json}' },
      ],
    })
    await flush()
    ;(host.querySelector('.vamis-cb-item__field .vamis-cb-picker__trigger') as HTMLButtonElement).click()
    await flush(2)
    option('chained').click()
    await flush(2)
    let triggers = [...host.querySelectorAll<HTMLElement>('.vamis-cb-chained .vamis-cb-picker__trigger')]
    expect(triggers).toHaveLength(2)
    expect(triggers[0].textContent).toContain('链式结构')
    triggers[1].click()
    await flush(2)
    option('Folder_A').click()
    await flush(2)
    triggers = [...host.querySelectorAll<HTMLElement>('.vamis-cb-chained .vamis-cb-picker__trigger')]
    expect(triggers).toHaveLength(3)
    triggers[2].click()
    await flush(2)
    option('file_A').click()
    await flush(2)
    triggers = [...host.querySelectorAll<HTMLElement>('.vamis-cb-chained .vamis-cb-picker__trigger')]
    expect(triggers.map((item) => item.textContent?.trim())).toEqual(['链式结构', 'Folder A', 'file A'])
    const value = parseTpl(host, 'CB=')
    expect(value.children[0].left.field).toBe('file_A')
    expect(value.children[0].op).toBe('equal')
  })

  it('supports showIf with formulaForIf variables and keeps rule.if in value', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          showIf: true,
          formulaForIf: { variables: [{ label: '价格', value: 'price' }] },
          fields: [{ label: '文本', type: 'text', name: 'text' }],
          value: {
            conjunction: 'and',
            children: [{ left: { type: 'field', field: 'text' }, op: 'equal', right: 'a' }],
          },
        },
        { type: 'tpl', tpl: 'CB=${cb|json}' },
      ],
    })
    await flush()
    const ifButton = host.querySelector<HTMLButtonElement>('.vamis-cb-if')!
    expect(ifButton.getAttribute('title')).toContain('启动条件')
    ifButton.click()
    await flush(2)
    const dialog = document.body.querySelector<HTMLElement>('.vamis-formula-dialog')!
    expect(dialog.textContent).toContain('设置条件')
    expect(dialog.textContent).toContain('价格')
    const textarea = dialog.querySelector<HTMLTextAreaElement>('textarea')!
    textarea.value = 'price > 10'
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    byText(dialog, 'button', '确认')!.click()
    await flush(3)
    expect(host.querySelector('.vamis-cb-if.is-active')).toBeTruthy()
    const value = parseTpl(host, 'CB=')
    expect(value.children[0].if).toBe('price > 10')
    // 其他字段修改后 if 仍保留
    const input = host.querySelector<HTMLInputElement>('.vamis-condition-value input')!
    input.value = 'b'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    expect(parseTpl(host, 'CB=').children[0].if).toBe('price > 10')
  })

  it('marks used fields disabled when uniqueFields is enabled', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          uniqueFields: true,
          fields: [
            { label: '文本', type: 'text', name: 'text' },
            { label: '数字', type: 'number', name: 'number' },
          ],
          value: {
            conjunction: 'and',
            children: [{ left: { type: 'field', field: 'text' }, op: 'equal', right: '' }],
          },
        },
        { type: 'tpl', tpl: 'CB=${cb|json}' },
      ],
    })
    await flush()
    ;(host.querySelector('.vamis-cb-item__field .vamis-cb-picker__trigger') as HTMLButtonElement).click()
    await flush(2)
    expect((document.body.querySelector('[data-cb-option="text"]') as HTMLButtonElement).disabled).toBe(true)
    expect((document.body.querySelector('[data-cb-option="number"]') as HTMLButtonElement).disabled).toBe(false)
    ;(document.body.querySelector('[data-cb-option="number"]') as HTMLButtonElement).click()
    await flush(2)
    expect(parseTpl(host, 'CB=').children[0].left.field).toBe('number')
    ;(host.querySelector('.vamis-cb-item__field .vamis-cb-picker__trigger') as HTMLButtonElement).click()
    await flush(2)
    expect((document.body.querySelector('[data-cb-option="number"]') as HTMLButtonElement).disabled).toBe(true)
    expect((document.body.querySelector('[data-cb-option="text"]') as HTMLButtonElement).disabled).toBe(false)
  })

  it('supports non-embed mode with dialog draft confirm / cancel and clear', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'condition-builder',
          name: 'cb',
          embed: false,
          builderMode: 'simple',
          title: '条件组合设置',
          pickerIcon: { type: 'icon', icon: 'edit' },
          fields: [{ label: '文本', type: 'text', name: 'text' }],
        },
        { type: 'tpl', tpl: 'CB=${cb|json}' },
      ],
    })
    await flush()
    expect(host.querySelector('.vamis-cb-result__placeholder')?.textContent?.trim()).toBe('暂无数据')
    ;(host.querySelector('.vamis-cb-result') as HTMLElement).click()
    await flush(2)
    const dialog = document.body.querySelector<HTMLElement>('.vamis-cb-dialog')!
    expect(dialog).toBeTruthy()
    expect(dialog.textContent).toContain('条件组合设置')
    expect(dialog.querySelector('.vamis-cb-group__add-group')).toBeNull()
    ;(dialog.querySelector('.vamis-cb-group__add') as HTMLButtonElement).click()
    await flush(2)
    ;(dialog.querySelector('.vamis-cb-item__field .vamis-cb-picker__trigger') as HTMLButtonElement).click()
    await flush(2)
    ;(document.body.querySelector('[data-cb-option="text"]') as HTMLButtonElement).click()
    await flush(2)
    const input = dialog.querySelector<HTMLInputElement>('.vamis-condition-value input')!
    input.value = 'abc'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    byText(dialog, 'button', '确认')!.click()
    await flush(3)
    expect(host.querySelector('.vamis-cb-result__configured')).toBeTruthy()
    expect(parseTpl(host, 'CB=').children[0].right).toBe('abc')
    // 取消丢弃草稿
    ;(host.querySelector('.vamis-cb-result') as HTMLElement).click()
    await flush(2)
    const draftInput = document.body.querySelector<HTMLInputElement>('.vamis-cb-dialog .vamis-condition-value input')!
    draftInput.value = 'changed'
    draftInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    byText(document.body.querySelector('.vamis-cb-dialog')!, 'button', '取消')!.click()
    await flush(2)
    expect(parseTpl(host, 'CB=').children[0].right).toBe('abc')
    ;(host.querySelector('.vamis-cb-result__clear') as HTMLButtonElement).click()
    await flush(2)
    expect(host.querySelector('.vamis-cb-result__configured')).toBeNull()
    expect(host.querySelector('.vamis-cb-result__placeholder')?.textContent?.trim()).toBe('暂无数据')
  })

  it('loads remote select options for fields[].source', async () => {
    const calls: string[] = []
    const host = mount(
      {
        type: 'form',
        body: [
          {
            type: 'condition-builder',
            name: 'cb',
            fields: [
              {
                label: '动态选项',
                type: 'select',
                name: 'dyn',
                source: '/api/dyn-options',
              },
            ],
            value: {
              conjunction: 'and',
              children: [
                {
                  left: { type: 'field', field: 'dyn' },
                  op: 'select_equals',
                  right: '',
                },
              ],
            },
          },
          { type: 'tpl', tpl: 'CB=${cb|json}' },
        ],
      },
      {},
      {
        fetcher: async (api: { url: string }) => {
          calls.push(api.url)
          return { status: 0, data: { options: [{ label: '远程A', value: 'ra' }, { label: '远程B', value: 'rb' }] } }
        },
      },
    )
    await flush(4)
    expect(calls.some((url) => url.includes('/api/dyn-options'))).toBe(true)
    ;(host.querySelector('.vamis-condition-value__select .vamis-cb-picker__trigger') as HTMLButtonElement).click()
    await flush(2)
    const labels = [...document.querySelectorAll('.vamis-cb-picker__option')].map((item) => item.textContent?.trim())
    expect(labels).toContain('远程A')
    expect(labels).toContain('远程B')
    ;(document.body.querySelector('[data-cb-option="2"]') as HTMLButtonElement).click()
    await flush(2)
    expect(parseTpl(host, 'CB=').children[0].right).toBe('rb')
  })
})
