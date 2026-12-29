// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []

afterEach(async () => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  await nextTick()
  vi.restoreAllMocks()
})

async function flush(rounds = 10) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(schema: Record<string, unknown>, options: { data?: Record<string, unknown>; env?: Record<string, unknown> } = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema as never,
    options.data ? { data: options.data } : undefined,
    options.env as never,
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function formData(scoped: ReturnType<typeof embed>, name: string): Record<string, any> {
  return (
    (scoped.getComponentByName(name) as { getData?: () => Record<string, any> } | undefined)?.getData?.() || {}
  )
}

function setInputValue(input: HTMLInputElement | HTMLTextAreaElement | null | undefined, value: string) {
  if (!input) throw new Error('input missing')
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('JsonSchema remote schema / formula / suggestion input enhancements', () => {
  it('loads remote schema string via env.fetcher and renders fetched members', async () => {
    const fetcher = vi.fn(async () => ({
      status: 0,
      data: {
        type: 'object',
        properties: {
          id: { type: 'number', title: 'ID' },
          name: { type: 'string', title: '名称' },
        },
      },
    }))
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'js-remote-form',
        actions: [],
        body: [
          {
            type: 'json-schema',
            id: 'js-remote',
            name: 'value',
            label: '字段值',
            schema: '/api/mock2/json-schema',
          },
        ],
      },
      { env: { fetcher, locale: 'zh-CN' } },
    )
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled())
    const [api] = fetcher.mock.calls[0] as unknown as [Record<string, unknown>]
    expect(api.url).toBe('/api/mock2/json-schema')
    expect(api.method).toBe('get')
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-json-schema-member')).toHaveLength(2))
    const keyInputs = host.querySelectorAll<HTMLInputElement>('.vamis-json-schema-member__suggest input')
    expect(Array.from(keyInputs).map((i) => i.value)).toEqual(['ID', '名称'])
    const inputs = host.querySelectorAll<HTMLInputElement>('.vamis-json-schema-member__value input')
    expect(inputs).toHaveLength(2)
    setInputValue(inputs[1], 'remote-name')
    await flush(4)
    expect(formData(scoped, 'js-remote-form').value.name).toBe('remote-name')
    expect(host.querySelector('.vamis-json-schema')?.getAttribute('data-loading')).toBeNull()
  })

  it('supports literal JSON schema strings without invoking fetcher', async () => {
    const fetcher = vi.fn()
    const { host } = mount(
      {
        type: 'form',
        id: 'js-json-string-form',
        actions: [],
        body: [
          {
            type: 'json-schema',
            name: 'value',
            schema: JSON.stringify({ type: 'object', properties: { title: { type: 'string', title: '标题' } } }),
          },
        ],
      },
      { env: { fetcher } },
    )
    await flush()
    expect(fetcher).not.toHaveBeenCalled()
    expect(host.querySelectorAll('.vamis-json-schema-member')).toHaveLength(1)
    expect(host.querySelector<HTMLInputElement>('.vamis-json-schema-member__value input')?.getAttribute('placeholder')).toBe('标题')
  })

  it('renders formula input-group for scalar fields, opens FormulaEditor dialog with configured variables and writes values', async () => {
    const { host, scoped } = mount({
      type: 'form',
      id: 'js-formula-form',
      actions: [],
      body: [
        {
          type: 'json-schema',
          name: 'value',
          schema: {
            type: 'object',
            properties: {
              id: { type: 'number', title: 'ID' },
              name: { type: 'string', title: '名称' },
              nested: { type: 'object', title: '嵌套', properties: { child: { type: 'string', title: '子项' } } },
            },
          },
          formula: {
            mode: 'input-group',
            mixedMode: true,
            variables: [{ label: '表单字段', children: [{ label: '文章名', value: 'name', tag: '文本' }] }],
          },
        },
      ],
    })
    await flush()
    const pickers = host.querySelectorAll<HTMLElement>('.vamis-json-schema-formula-field .vamis-formula-picker.is-input-group')
    expect(pickers).toHaveLength(2)
    const inputs = host.querySelectorAll<HTMLInputElement>('.vamis-json-schema-formula-field .vamis-formula-picker__input')
    expect(inputs[0].getAttribute('type')).toBe('number')
    expect(inputs[0].getAttribute('placeholder')).toBe('请输入数字')
    expect(inputs[1].getAttribute('placeholder')).toBe('请输入')
    expect(host.querySelectorAll('.vamis-formula-picker__toggler')).toHaveLength(2)
    // nested object stays a normal JSONSchema object (not formula) and is collapsed by default
    expect(host.querySelectorAll('.vamis-json-schema-member')).toHaveLength(3)

    setInputValue(inputs[0], '42')
    await flush(4)
    expect(formData(scoped, 'js-formula-form').value.id).toBe(42)
    setInputValue(inputs[1], 'plain')
    await flush(4)
    expect(formData(scoped, 'js-formula-form').value.name).toBe('plain')

    document.querySelector<HTMLElement>('.vamis-formula-picker__toggler')!.click()
    await vi.waitFor(() => expect(document.querySelector('.vamis-input-formula-dialog')).toBeTruthy())
    await vi.waitFor(() => expect(document.querySelector('.vamis-input-formula-dialog')?.textContent).toContain('文章名'))
    const textarea = document.querySelector<HTMLTextAreaElement>('.vamis-input-formula-editor__textarea')!
    setInputValue(textarea, '1 + 2')
    const confirm = Array.from(document.querySelectorAll<HTMLButtonElement>('.vamis-input-formula-dialog__footer button')).at(-1)!
    confirm.click()
    await vi.waitFor(() => expect(document.querySelector('.vamis-input-formula-dialog')).toBeNull())
    await flush(4)
    expect(formData(scoped, 'js-formula-form').value.id).toBe('${1 + 2}')
  })

  it('suggestion key input displays title when blurred and key when focused, and keeps additionalProperties:false key selects filtered', async () => {
    const { host, scoped } = mount({
      type: 'form',
      id: 'js-key-form',
      actions: [],
      body: [
        {
          type: 'json-schema',
          name: 'open',
          schema: {
            type: 'object',
            required: ['id'],
            properties: {
              id: { type: 'number', title: 'ID' },
              name: { type: 'string', title: '名称' },
              description: { type: 'string', title: '描述' },
            },
          },
        },
        {
          type: 'json-schema',
          name: 'closed',
          schema: {
            type: 'object',
            additionalProperties: false,
            required: ['id', 'name'],
            properties: {
              id: { type: 'number', title: 'ID' },
              name: { type: 'string', title: '名称' },
              description: { type: 'string', title: '描述' },
              date: { type: 'object', title: '日期', properties: {} },
            },
          },
        },
      ],
    })
    await flush()
    const openMembers = host.querySelectorAll<HTMLElement>('.vamis-json-schema-member')
    expect(openMembers[0].querySelector('.vamis-json-schema-member__required')?.textContent).toContain('ID')
    const openKeyInputs = Array.from(openMembers)
      .slice(1, 3)
      .map((m) => m.querySelector<HTMLInputElement>('.vamis-json-schema-member__suggest input')!)
    expect(openKeyInputs).toHaveLength(2)
    expect(openKeyInputs.map((input) => input.value)).toEqual(['名称', '描述'])
    openKeyInputs[0].dispatchEvent(new FocusEvent('focus'))
    await flush(2)
    expect(openKeyInputs[0].value).toBe('name')
    openKeyInputs[0].dispatchEvent(new FocusEvent('blur'))
    await flush(2)
    expect(openKeyInputs[0].value).toBe('名称')

    const closedObject = host.querySelectorAll<HTMLElement>('.vamis-json-schema-object')[1]
    const closedMembers = Array.from(host.querySelectorAll<HTMLElement>('.vamis-json-schema-object'))[1]?.querySelectorAll<HTMLElement>(':scope > .vamis-json-schema-member') || []
    expect(closedMembers.length).toBe(4)
    // required rows are static labels; non-required rows use native select with only unused options
    expect(closedMembers[0].querySelector('.vamis-json-schema-member__suggest input')).toBeNull()
    expect(closedMembers[0].querySelector('.vamis-json-schema-member__required')?.textContent).toContain('ID')
    const descSelect = closedMembers[2].querySelector<HTMLSelectElement>('select.vamis-native-select')!
    expect(descSelect).toBeTruthy()
    expect(Array.from(descSelect.options).map((o) => o.textContent?.trim())).toEqual(['描述'])
    const dateSelect = closedMembers[3].querySelector<HTMLSelectElement>('select.vamis-native-select')!
    expect(Array.from(dateSelect.options).map((o) => o.textContent?.trim())).toEqual(['日期'])
    expect(closedObject).toBeTruthy()

    // 非法键（新增空白成员）通过组件 validateControl 暴露给 FormItem
    const openComp = scoped.getComponentById('open') as { validateControl?: () => unknown } | undefined
    expect(openComp?.validateControl?.()).toBe(true)
    const add = host.querySelector<HTMLButtonElement>('.vamis-json-schema > .vamis-json-schema-object-wrap > .vamis-json-schema-object > .vamis-json-schema-object__add')!
    add.click()
    await flush(3)
    expect(openComp?.validateControl?.()).toBe('字段名格式错误')
    const openSchema = host.querySelector<HTMLElement>('.vamis-json-schema')!
    const allOpenMembers = openSchema.querySelectorAll<HTMLElement>('.vamis-json-schema-member')
    const newKey = allOpenMembers[allOpenMembers.length - 1].querySelector<HTMLInputElement>('.vamis-json-schema-member__suggest input')
    expect(newKey).toBeTruthy()
    setInputValue(newKey, 'extra')
    await flush(3)
    expect(openComp?.validateControl?.()).toBe(true)
  })
})
