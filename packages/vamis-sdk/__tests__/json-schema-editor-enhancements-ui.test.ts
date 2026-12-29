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

function mount(schema: Record<string, unknown>, options: { data?: Record<string, unknown> } = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema as never, options.data ? { data: options.data } : undefined)
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function formData(scoped: ReturnType<typeof embed>, name: string): Record<string, any> {
  return (
    (scoped.getComponentByName(name) as { getData?: () => Record<string, any> } | undefined)?.getData?.() || {}
  )
}

function setInputValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null | undefined, value: string) {
  if (!el) throw new Error('control missing')
  const proto =
    el instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
}

function dialogEl() {
  return document.querySelector<HTMLElement>('.vamis-schema-editor-dialog')
}

function dialogFields() {
  return dialogEl() ? Array.from(dialogEl()!.querySelectorAll<HTMLElement>('.vamis-schema-editor-dialog__field')) : []
}

function footerConfirm() {
  const buttons = dialogEl()!.querySelectorAll<HTMLButtonElement>('.vamis-schema-editor-dialog__footer button')
  return buttons[buttons.length - 1]
}

describe('JsonSchemaEditor advanced settings / mini / placeholder enhancements', () => {
  it('advanced settings dialog edits title/description/default and renders per-type advancedSettings fields', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'jse-adv-form',
        actions: [],
        body: [
          {
            type: 'json-schema-editor',
            name: 'schema',
            enableAdvancedSetting: true,
            advancedSettings: {
              string: [{ type: 'input-text', name: 'maxLength', label: 'Max Length' }],
              number: [{ type: 'input-number', name: 'max', label: 'Max' }],
            },
          },
        ],
      },
      {
        data: {
          schema: {
            type: 'object',
            properties: {
              name: { type: 'string', title: '名称' },
              count: { type: 'number', title: '数量' },
            },
            required: [],
          },
        },
      },
    )
    await flush()
    const members = host.querySelectorAll<HTMLElement>('.vamis-schema-editor__member')
    expect(members).toHaveLength(2)
    expect(host.querySelectorAll('.vamis-schema-editor__advanced')).toHaveLength(2)

    members[0].querySelector<HTMLButtonElement>('.vamis-schema-editor__advanced')!.click()
    await flush()
    expect(dialogEl()).toBeTruthy()
    expect(dialogEl()!.textContent).toContain('编辑详情')
    const fields = dialogFields()
    expect(fields.map((field) => field.querySelector('label')?.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      '* 字段名',
      '是否必填',
      '名称',
      '描述',
      '默认值',
    ])
    expect(dialogEl()!.querySelector('.vamis-schema-editor-dialog__advanced')?.textContent).toContain('Max Length')
    expect(fields[0].querySelector<HTMLInputElement>('input')!.value).toBe('name')
    expect(fields[2].querySelector<HTMLInputElement>('input')!.value).toBe('名称')
    setInputValue(fields[2].querySelector<HTMLInputElement>('input'), '新名称')
    setInputValue(fields[3].querySelector<HTMLTextAreaElement>('textarea'), '字段说明')
    setInputValue(fields[4].querySelector<HTMLInputElement>('input'), '默认文本')
    const maxLengthInput = dialogEl()!.querySelector<HTMLInputElement>('.vamis-schema-editor-dialog__advanced input')
    expect(maxLengthInput).toBeTruthy()
    setInputValue(maxLengthInput, '20')
    await flush(3)
    footerConfirm().click()
    await flush()
    expect(dialogEl()).toBeNull()
    const updated = formData(scoped, 'jse-adv-form').schema
    expect(updated.properties.name).toMatchObject({
      type: 'string',
      title: '新名称',
      description: '字段说明',
      default: '默认文本',
      maxLength: '20',
    })

    host.querySelectorAll<HTMLButtonElement>('.vamis-schema-editor__advanced')[1].click()
    await flush()
    expect(dialogEl()!.textContent).toContain('Max')
    const maxInput = dialogEl()!.querySelector<HTMLInputElement>('.vamis-schema-editor-dialog__advanced input')!
    expect(maxInput).toBeTruthy()
    setInputValue(maxInput, '100')
    await flush(3)
    footerConfirm().click()
    await flush()
    const afterNumber = formData(scoped, 'jse-adv-form').schema
    expect(Number(afterNumber.properties.count.max)).toBe(100)
    expect(afterNumber.properties.count.title).toBe('数量')
  })

  it('mini mode renders compact info, opens add/edit dialogs with type select and validates duplicate keys', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'jse-mini-form',
        actions: [],
        body: [
          {
            type: 'json-schema-editor',
            name: 'schema',
            mini: true,
            advancedSettings: {
              string: [{ type: 'input-text', name: 'maxLength', label: 'Max Length' }],
            },
          },
        ],
      },
      { data: { schema: { type: 'object', properties: {}, required: [] } } },
    )
    await flush()
    const addBtn = host.querySelector<HTMLButtonElement>('.vamis-schema-editor__add--mini')!
    expect(addBtn).toBeTruthy()
    expect(addBtn.textContent?.trim()).toBe('添加属性')
    addBtn.click()
    await flush()
    expect(dialogEl()).toBeTruthy()
    expect(dialogEl()!.textContent).toContain('添加属性')
    const typeSelect = dialogEl()!.querySelector<HTMLSelectElement>('select.vamis-schema-editor__type')!
    expect(Array.from(typeSelect.options).map((o) => o.textContent?.trim())).toEqual([
      '字符串',
      '数字',
      '整数',
      '布尔',
      '对象',
      '数组',
    ])
    setInputValue(dialogFields()[0].querySelector<HTMLInputElement>('input'), 'fieldB')
    setInputValue(dialogFields()[3].querySelector<HTMLInputElement>('input'), '字段B')
    setInputValue(dialogEl()!.querySelector<HTMLInputElement>('.vamis-schema-editor-dialog__advanced input'), '5')
    await flush(3)
    footerConfirm().click()
    await flush()
    expect(dialogEl()).toBeNull()
    let schema = formData(scoped, 'jse-mini-form').schema
    expect(schema.properties.fieldB).toMatchObject({ type: 'string', title: '字段B', maxLength: '5' })
    const row = () => host.querySelector<HTMLElement>('.vamis-schema-editor__member')!
    expect(row().querySelector('.vamis-schema-editor-info')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('字段B字符串')
    expect(row().querySelector('.vamis-schema-editor__advanced.is-mini')).toBeTruthy()
    expect(row().querySelector('.vamis-schema-editor__remove.is-mini')).toBeTruthy()

    // duplicate key rejected in add dialog
    host.querySelector<HTMLButtonElement>('.vamis-schema-editor__add--mini')!.click()
    await flush()
    setInputValue(dialogFields()[0].querySelector<HTMLInputElement>('input'), 'fieldB')
    await flush(3)
    footerConfirm().click()
    await flush()
    expect(dialogEl()).toBeTruthy()
    expect(dialogEl()!.textContent).toContain('字段名已经存在')
    setInputValue(dialogFields()[0].querySelector<HTMLInputElement>('input'), 'fieldC')
    await flush(3)
    footerConfirm().click()
    await flush()
    expect(formData(scoped, 'jse-mini-form').schema.properties.fieldC).toBeTruthy()

    // mini edit dialog includes type select; change fieldB to number
    row().querySelector<HTMLButtonElement>('.vamis-schema-editor__advanced')!.click()
    await flush()
    expect(dialogEl()!.textContent).toContain('编辑详情')
    const editType = dialogEl()!.querySelector<HTMLSelectElement>('select.vamis-schema-editor__type')!
    setInputValue(editType, 'number')
    await flush(3)
    expect(dialogEl()!.querySelector('.vamis-schema-editor-dialog__advanced')?.textContent || '').not.toContain('Max Length')
    footerConfirm().click()
    await flush()
    schema = formData(scoped, 'jse-mini-form').schema
    expect(schema.properties.fieldB.type).toBe('number')
    expect(row().querySelector('.vamis-schema-editor-info')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('字段B数字')

    row().querySelector<HTMLButtonElement>('.vamis-schema-editor__remove')!.click()
    await flush()
    expect(formData(scoped, 'jse-mini-form').schema.properties.fieldB).toBeUndefined()
  })

  it('custom placeholder map and definitions/disabledTypes type options work, preserving explicit empty default placeholder', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'jse-placeholder-form',
        actions: [],
        body: [
          {
            type: 'json-schema-editor',
            name: 'schema',
            rootTypeMutable: true,
            showRootInfo: true,
            enableAdvancedSetting: true,
            disabledTypes: ['null', 'interger', 'boolean'],
            definitions: {
              user: {
                type: 'object',
                title: '用户',
                properties: { name: { type: 'string', title: '用户名' } },
              },
            },
            placeholder: {
              key: '请输入字段名称',
              title: '请输入名称',
              description: '请输入描述信息',
              default: '',
              empty: '暂无字段',
            },
          },
        ],
      },
      {
        data: {
          schema: {
            type: 'object',
            properties: { a: { type: 'string', title: 'A' } },
            required: [],
          },
        },
      },
    )
    await flush()
    const rootSelect = host.querySelector<HTMLSelectElement>('.vamis-schema-editor > .vamis-schema-editor-field > .vamis-schema-editor__item select.vamis-schema-editor__type')!
    expect(Array.from(rootSelect.options).map((o) => o.textContent?.trim())).toEqual([
      '字符串',
      '数字',
      '整数',
      '对象',
      '数组',
      '用户',
    ])
    expect(rootSelect.value).toBe('object')
    setInputValue(rootSelect, 'user')
    await flush()
    const schema = formData(scoped, 'jse-placeholder-form').schema
    expect(schema.$ref).toBe('user')
    expect(schema.type).toBe('object')
    expect(schema.title).toBe('用户')
    expect(schema.properties.name.title).toBe('用户名')

    const member = host.querySelector<HTMLElement>('.vamis-schema-editor__member')!
    expect(member.querySelector<HTMLInputElement>('.vamis-schema-editor__key')!.getAttribute('placeholder')).toBe('请输入字段名称')
    expect(member.querySelector<HTMLInputElement>('.vamis-schema-editor__title')!.getAttribute('placeholder')).toBe('请输入名称')
    member.querySelector<HTMLButtonElement>('.vamis-schema-editor__advanced')!.click()
    await flush()
    const fields = dialogFields()
    expect(fields[3].querySelector<HTMLTextAreaElement>('textarea')!.getAttribute('placeholder')).toBe('请输入描述信息')
    expect(fields[4].querySelector<HTMLInputElement>('input')!.getAttribute('placeholder')).toBe('')
    dialogEl()!.querySelector<HTMLButtonElement>('.vamis-schema-editor-dialog__footer button')!.click()
    await flush()

    const emptyHost = mount(
      {
        type: 'form',
        id: 'jse-empty-form',
        actions: [],
        body: [
          {
            type: 'json-schema-editor',
            name: 'schema',
            placeholder: { empty: '暂无字段' },
          },
        ],
      },
      { data: { schema: { type: 'object', properties: {}, required: [] } } },
    )
    await flush()
    expect(emptyHost.host.querySelector('.vamis-schema-editor__placeholder')?.textContent?.trim()).toBe('暂无字段')
  })
})
