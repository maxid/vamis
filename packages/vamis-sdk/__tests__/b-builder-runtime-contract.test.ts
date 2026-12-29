// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { registerAction, unregisterAction } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Captured {
  tag: string
  type: string
  data: Record<string, any>
  nativeType?: string
  prevented: boolean
}

const captured: Captured[] = []

registerAction('bBuilderCapture', (action, ctx) => {
  const event = ctx.event
  if (action.prevent === true) event?.preventDefault()
  const data = (event?.data || {}) as Record<string, any>
  captured.push({
    tag: String(action.tag || ''),
    type: String(event?.type || ''),
    data,
    ...(event?.context?.nativeEvent?.type ? { nativeType: String(event.context.nativeEvent.type) } : {}),
    prevented: !!event?.prevented,
  })
})

afterAll(() => {
  unregisterAction('bBuilderCapture')
})

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []

afterEach(async () => {
  captured.length = 0
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 12) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  schema: Record<string, unknown>,
  options: { data?: Record<string, unknown>; env?: Record<string, unknown> } = {},
) {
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

function rowsOf(tag: string) {
  return captured.filter((row) => row.tag === tag)
}

function dispatchMouse(node: Element | null | undefined, type: 'click' | 'mouseenter' | 'mouseleave') {
  if (!node) throw new Error(`event target missing: ${type}`)
  node.dispatchEvent(new MouseEvent(type, { bubbles: type === 'click', cancelable: true }))
}

function setInputValue(input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null | undefined, value: string) {
  if (!input) throw new Error('control missing')
  const proto =
    input instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : input instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
}

function stripConditionIds(value: any): any {
  if (!value || typeof value !== 'object') return value
  const next = { ...value }
  delete next.id
  if (Array.isArray(next.children)) next.children = next.children.map(stripConditionIds)
  return next
}

function formData(scoped: ReturnType<typeof embed>, name: string): Record<string, any> {
  return (
    (scoped.getComponentByName(name) as { getData?: () => Record<string, any> } | undefined)?.getData?.() || {}
  )
}

const HOST_EVENTS = {
  click: { actions: [{ actionType: 'bBuilderCapture', tag: 'hostClick' }] },
  mouseenter: { actions: [{ actionType: 'bBuilderCapture', tag: 'hostEnter' }] },
  mouseleave: { actions: [{ actionType: 'bBuilderCapture', tag: 'hostLeave' }] },
}

const CB_FIELDS = [
  { label: '文本', type: 'text', name: 'text' },
  { label: '数字', type: 'number', name: 'number' },
  { label: '选项', type: 'select', name: 'select', options: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }] },
  { label: '布尔', type: 'boolean', name: 'boolean' },
  { label: '日期', type: 'date', name: 'date' },
]

describe('B-Builder SDK runtime contract behavior', () => {
  it('condition-builder renders nested groups and writes immutable field/operator/value edits plus host events', async () => {
    const initial = {
      conjunction: 'or',
      children: [
        { left: { type: 'field', field: 'text' }, op: 'equal', right: 'old' },
        {
          conjunction: 'and',
          children: [{ left: { type: 'field', field: 'number' }, op: 'greater', right: 3 }],
        },
      ],
    }
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'cb-rt-form',
        actions: [],
        body: [
          {
            type: 'condition-builder',
            id: 'cb-rt',
            name: 'cb',
            label: '条件',
            showNot: true,
            fields: CB_FIELDS,
            onEvent: { ...HOST_EVENTS },
          },
        ],
      },
      { data: { cb: initial } },
    )
    await flush()
    const node = host.querySelector('.vamis-condition-builder')?.closest('.vamis-node')
    for (const type of ['mouseenter', 'click', 'mouseleave'] as const) dispatchMouse(node, type)
    await flush()
    expect(rowsOf('hostClick')).toHaveLength(1)
    expect(rowsOf('hostEnter')).toHaveLength(1)
    expect(rowsOf('hostLeave')).toHaveLength(1)
    expect(rowsOf('hostEnter')[0].nativeType).toBe('mouseenter')
    expect(rowsOf('hostClick')[0].type).toBe('click')
    captured.length = 0

    const groups = () => Array.from(host.querySelectorAll<HTMLElement>('.vamis-cb-group'))
    const items = () => Array.from(host.querySelectorAll<HTMLElement>('.vamis-cb-item'))
    expect(groups()).toHaveLength(2)
    expect(groups()[0].getAttribute('data-depth')).toBe('0')
    expect(groups()[1].getAttribute('data-depth')).toBe('1')
    expect(items()).toHaveLength(2)
    expect(Array.from(host.querySelectorAll<HTMLElement>('.vamis-cb-item__field .vamis-cb-picker__trigger')).map((s) => s.dataset.value))
      .toEqual(['text', 'number'])
    expect(Array.from(host.querySelectorAll<HTMLElement>('.vamis-cb-item__op .vamis-cb-picker__trigger')).map((s) => s.dataset.value))
      .toEqual(['equal', 'greater'])
    expect((host.querySelector('.vamis-cb-item .vamis-condition-value input') as HTMLInputElement | null)?.value).toBe(
      'old',
    )

    // 非按钮与且/或切换
    const notButton = Array.from(host.querySelectorAll<HTMLButtonElement>('.vamis-cb-group__toolbar button')).find(
      (btn) => btn.textContent?.trim() === '非',
    )
    expect(notButton?.textContent?.trim()).toBe('非')
    notButton!.click()
    await flush(4)
    expect(formData(scoped, 'cb-rt-form').cb.not).toBe(true)
    ;(host.querySelector('.vamis-cb-group__conjunction .vamis-cb-picker__trigger') as HTMLButtonElement).click()
    await flush(4)
    ;(document.querySelector('[data-cb-option="and"]') as HTMLButtonElement).click()
    await flush(4)
    expect(formData(scoped, 'cb-rt-form').cb.conjunction).toBe('and')

    // 文本值写回
    const valueInput = host.querySelector<HTMLInputElement>('.vamis-cb-item .vamis-condition-value input')
    setInputValue(valueInput, 'newval')
    await flush(4)
    expect(formData(scoped, 'cb-rt-form').cb.children[0].right).toBe('newval')

    // 切换字段清值并按字段类型渲染
    ;(host.querySelector('.vamis-cb-item__field .vamis-cb-picker__trigger') as HTMLButtonElement).click()
    await flush(4)
    ;(document.querySelector('[data-cb-option="number"]') as HTMLButtonElement).click()
    await flush(4)
    const afterField = formData(scoped, 'cb-rt-form').cb
    expect(afterField.children[0]).toMatchObject({
      left: { type: 'field', field: 'number' },
      op: 'equal',
      right: '',
    })
    expect(host.querySelector('.vamis-cb-item .vamis-condition-value input')?.getAttribute('type')).toBe('number')

    // 以数字字段为例输入数字类型值
    setInputValue(host.querySelector<HTMLInputElement>('.vamis-cb-item .vamis-condition-value input'), '12')
    await flush(4)
    expect(formData(scoped, 'cb-rt-form').cb.children[0].right).toBe(12)

    // 追加条件与条件组（根组动作按钮在 DOM 末尾）
    const addButtons = Array.from(host.querySelectorAll<HTMLButtonElement>('.vamis-cb-group__add'))
    addButtons.at(-1)!.click()
    await flush(4)
    expect(formData(scoped, 'cb-rt-form').cb.children).toHaveLength(3)
    const addGroupButtons = Array.from(host.querySelectorAll<HTMLButtonElement>('.vamis-cb-group__add-group'))
    addGroupButtons.at(-1)!.click()
    await flush(4)
    let value = formData(scoped, 'cb-rt-form').cb
    expect(value.children).toHaveLength(4)
    expect(value.children[3].conjunction).toBe('and')
    expect(value.children[3].children).toHaveLength(1)
    expect(String(value.id || '')).toMatch(/^[0-9a-f]{12}$/)
    expect(String(value.children[3].id || '')).toMatch(/^[0-9a-f]{12}$/)
    expect(String(value.children[3].children[0].id || '')).toMatch(/^[0-9a-f]{12}$/)

    // 删除首条规则（不可变更新 + 保留其余节点）
    ;(host.querySelector<HTMLButtonElement>('.vamis-cb-item__remove') as HTMLButtonElement).click()
    await flush(4)
    value = formData(scoped, 'cb-rt-form').cb
    expect(value.children).toHaveLength(3)
    expect(value.children[0].children[0].left.field).toBe('number')
    expect(Array.from(host.querySelectorAll('.vamis-cb-item'))).toHaveLength(3)
    // 删除全部后与 Amis 一样回到空组
    for (let i = 0; i < 8; i += 1) {
      const removeGroup = host.querySelector<HTMLButtonElement>('.vamis-cb-group__remove-group')
      if (removeGroup) {
        removeGroup.click()
        await flush(2)
        continue
      }
      const remove = host.querySelector<HTMLButtonElement>('.vamis-cb-item__remove')
      if (!remove) break
      remove.click()
      await flush(2)
    }
    value = formData(scoped, 'cb-rt-form').cb
    expect(value.children).toEqual([])
    expect(host.querySelector('.vamis-cb-group__placeholder')?.textContent?.trim()).toBe('空')
  }, 60000)

  it('condition-builder honors formula, add visibility expressions and clear/reset/setValue actions', async () => {
    const initial = {
      conjunction: 'and',
      children: [{ left: { type: 'field', field: 'text' }, op: 'equal', right: 'price * 2' }],
    }
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'cb-formula-form',
        actions: [],
        body: [
          {
            type: 'condition-builder',
            id: 'cb-action',
            name: 'cb',
            fields: CB_FIELDS,
            formula: { mixedMode: true, variables: [{ label: '价格', value: 'price' }] },
            addBtnVisibleOn: 'depth > 5',
            addGroupBtnVisibleOn: 'breadth < 5',
          },
        ],
      },
      { data: { cb: initial } },
    )
    await flush()
    expect(host.querySelectorAll('.vamis-cb-group__add')).toHaveLength(0)
    expect(host.querySelectorAll('.vamis-cb-group__add-group')).toHaveLength(1)
    const formulaInput = host.querySelector<HTMLInputElement>('.vamis-condition-formula-input input')
    expect(formulaInput).toBeTruthy()
    expect(formulaInput!.value).toBe('price * 2')
    ;(host.querySelector('.vamis-condition-formula-input__btn') as HTMLButtonElement).click()
    await flush(4)
    expect(document.body.textContent).toContain('公式编辑器')
    expect(document.body.textContent).toContain('价格')
    const cancel = Array.from(document.body.querySelectorAll<HTMLButtonElement>('.vamis-formula-dialog button')).find(
      (btn) => btn.textContent?.trim() === '取消',
    )
    cancel?.click()
    await flush(4)

    const api = scoped.getComponentById('cb-action') as { doAction?: (action: unknown) => void }
    expect(api?.doAction).toBeTruthy()
    const doAction = api.doAction!
    const next = {
      conjunction: 'or',
      children: [{ left: { type: 'field', field: 'number' }, op: 'greater', right: 5 }],
    }
    await doAction({ actionType: 'setValue', args: { value: next } })
    await flush(6)
    expect(stripConditionIds(formData(scoped, 'cb-formula-form').cb)).toEqual(next)
    expect(host.querySelector<HTMLInputElement>('.vamis-condition-value input')?.value).toBe('5')

    await doAction({ actionType: 'reset' })
    await flush(6)
    expect(stripConditionIds(formData(scoped, 'cb-formula-form').cb)).toEqual(initial)

    await doAction({ actionType: 'clear' })
    await flush(6)
    expect(formData(scoped, 'cb-formula-form').cb).toBe('')
    expect(host.querySelectorAll('.vamis-cb-item')).toHaveLength(0)
    expect(host.querySelector('.vamis-cb-group__placeholder')?.textContent?.trim()).toBe('空')
  }, 60000)

  it('json-schema renders typed/nested schema members and writes object values plus host events', async () => {
    const schema = {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'number', title: 'ID' },
        name: { type: 'string', title: '名称' },
        flag: { type: 'boolean', title: '启用' },
        kind: { type: 'string', enum: ['a', 'b'], title: '类型' },
        nested: { type: 'object', title: '嵌套', properties: { inner: { type: 'string', title: '内部' } } },
        tags: { type: 'array', title: '标签', items: { type: 'string' }, minContains: 0, maxContains: 3 },
      },
    }
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'js-rt-form',
        actions: [],
        body: [
          {
            type: 'json-schema',
            id: 'js-rt',
            name: 'payload',
            label: '字段值',
            schema,
            onEvent: { ...HOST_EVENTS },
          },
        ],
      },
      {
        data: {
          payload: { id: 1, name: 'old', flag: true, kind: 'a', nested: { inner: 'x' }, tags: ['t1'] },
        },
      },
    )
    await flush()
    const node = host.querySelector('.vamis-json-schema')?.closest('.vamis-node')
    for (const type of ['mouseenter', 'click', 'mouseleave'] as const) dispatchMouse(node, type)
    await flush()
    expect(rowsOf('hostClick')).toHaveLength(1)
    expect(rowsOf('hostEnter')).toHaveLength(1)
    expect(rowsOf('hostLeave')).toHaveLength(1)
    expect(rowsOf('hostEnter')[0].nativeType).toBe('mouseenter')
    captured.length = 0

    const rootObject = host.querySelector<HTMLElement>(
      '.vamis-json-schema > .vamis-json-schema-object-wrap > .vamis-json-schema-object',
    )!
    const topMembers = () => Array.from(rootObject.querySelectorAll<HTMLElement>(':scope > .vamis-json-schema-member'))
    expect(topMembers()).toHaveLength(6)

    // number / string / boolean / enum 写回
    setInputValue(topMembers()[0].querySelector<HTMLInputElement>('.vamis-json-schema-member__value input'), '2')
    await flush(4)
    expect(formData(scoped, 'js-rt-form').payload.id).toBe(2)
    setInputValue(topMembers()[1].querySelector<HTMLInputElement>('.vamis-json-schema-member__value input'), 'newName')
    await flush(4)
    expect(formData(scoped, 'js-rt-form').payload.name).toBe('newName')
    ;(topMembers()[2].querySelector<HTMLInputElement>('input.vamis-switch__input') as HTMLInputElement).click()
    await flush(4)
    expect(formData(scoped, 'js-rt-form').payload.flag).toBe(false)
    setInputValue(topMembers()[3].querySelector<HTMLSelectElement>('.vamis-json-schema-field__select'), '1')
    await flush(4)
    expect(formData(scoped, 'js-rt-form').payload.kind).toBe('b')

    // 嵌套对象展开并写回
    ;(topMembers()[4].querySelector<HTMLElement>('.vamis-json-schema-object__caret') as HTMLElement).click()
    await flush(4)
    const nestedMember = topMembers()[4].querySelector<HTMLElement>(
      '.vamis-json-schema-object > .vamis-json-schema-member',
    )!
    expect(nestedMember).toBeTruthy()
    setInputValue(nestedMember.querySelector<HTMLInputElement>('.vamis-json-schema-member__value input'), 'y')
    await flush(4)
    expect(formData(scoped, 'js-rt-form').payload.nested).toEqual({ inner: 'y' })

    // 数组项写回与新增
    const tagsMember = topMembers()[5]
    ;(tagsMember.querySelector<HTMLElement>('.vamis-json-schema-array-wrap > .vamis-json-schema-object__caret') as HTMLElement).click()
    await flush(4)
    setInputValue(
      tagsMember.querySelector<HTMLInputElement>('.vamis-json-schema-array__member input'),
      't2',
    )
    await flush(4)
    expect(formData(scoped, 'js-rt-form').payload.tags[0]).toBe('t2')
    ;(tagsMember.querySelector<HTMLButtonElement>('.vamis-json-schema-array .vamis-json-schema-object__add') as HTMLButtonElement).click()
    await flush(4)
    expect(formData(scoped, 'js-rt-form').payload.tags).toHaveLength(2)
    expect(tagsMember.querySelectorAll('.vamis-json-schema-array__member')).toHaveLength(2)

    // 根对象新增未知属性
    const rootAdd = rootObject.querySelector<HTMLButtonElement>(':scope > .vamis-json-schema-object__add')
    expect(rootAdd?.textContent?.trim()).toBe('添加属性')
    rootAdd!.click()
    await flush(4)
    expect(topMembers()).toHaveLength(7)
    const keyInput = topMembers()[6].querySelector<HTMLInputElement>('.vamis-json-schema-member__key input')
    expect(keyInput?.getAttribute('placeholder')).toBe('字段名')
    setInputValue(keyInput, 'extra')
    await flush(4)
    expect(formData(scoped, 'js-rt-form').payload.extra).toBe('')
    expect(Object.prototype.hasOwnProperty.call(formData(scoped, 'js-rt-form').payload, 'extra')).toBe(true)
  }, 60000)

  it('json-schema supports jsonSchema alias and schema.value seeding', async () => {
    const alias = mount(
      {
        type: 'form',
        id: 'js-alias-form',
        actions: [],
        body: [
          {
            type: 'json-schema',
            id: 'js-alias',
            name: 'aliasValue',
            jsonSchema: { type: 'string', title: '别名' },
          },
        ],
      },
      { data: { aliasValue: 'seed' } },
    )
    await flush()
    const input = alias.host.querySelector<HTMLInputElement>('.vamis-json-schema-field__input')
    expect(input?.value).toBe('seed')
    expect(input?.getAttribute('placeholder')).toBe('别名')
    setInputValue(input, 'changed')
    await flush(4)
    expect(formData(alias.scoped, 'js-alias-form').aliasValue).toBe('changed')

    const seeded = mount({
      type: 'form',
      id: 'js-seed-form',
      actions: [],
      body: [
        {
          type: 'json-schema',
          id: 'js-seed',
          name: 'payload',
          schema: { type: 'object', properties: { id: { type: 'number', title: 'ID' } } },
          value: { id: 5 },
        },
      ],
    })
    await flush()
    expect(seeded.host.querySelector<HTMLInputElement>('.vamis-json-schema-member__value input')?.value).toBe('5')
  }, 60000)

  it('json-schema-editor edits keys/titles/types/required/items and writes structured schema plus host events', async () => {
    const initial = {
      type: 'object',
      required: ['id'],
      properties: {
        id: { type: 'number', title: 'ID' },
        name: { type: 'string', title: '名称' },
        tags: { type: 'array', title: '标签', items: { type: 'string' } },
      },
    }
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'jse-rt-form',
        actions: [],
        body: [
          {
            type: 'json-schema-editor',
            id: 'jse-rt',
            name: 'schema',
            label: 'Schema 编辑器',
            rootTypeMutable: true,
            showRootInfo: true,
            disabledTypes: ['null', 'boolean'],
            definitions: {
              user: {
                type: 'object',
                title: '用户',
                properties: { email: { type: 'string', title: '邮箱' } },
              },
            },
            onEvent: { ...HOST_EVENTS },
          },
        ],
      },
      { data: { schema: initial } },
    )
    await flush()
    const node = host.querySelector('.vamis-schema-editor')?.closest('.vamis-node')
    for (const type of ['mouseenter', 'click', 'mouseleave'] as const) dispatchMouse(node, type)
    await flush()
    expect(rowsOf('hostClick')).toHaveLength(1)
    expect(rowsOf('hostEnter')).toHaveLength(1)
    expect(rowsOf('hostLeave')).toHaveLength(1)
    expect(rowsOf('hostEnter')[0].nativeType).toBe('mouseenter')
    captured.length = 0

    const allTypeSelects = () => Array.from(host.querySelectorAll<HTMLSelectElement>('.vamis-schema-editor__type'))
    expect(allTypeSelects()).toHaveLength(5)
    const rootSelect = allTypeSelects()[0]
    expect(rootSelect.value).toBe('object')
    expect(rootSelect.disabled).toBe(false)
    expect(Array.from(rootSelect.options).map((option) => option.value)).toEqual([
      'string',
      'number',
      'integer',
      'object',
      'array',
      'user',
    ])
    expect(Array.from(rootSelect.options).map((option) => option.textContent?.trim())).toEqual([
      '字符串',
      '数字',
      '整数',
      '对象',
      '数组',
      '用户',
    ])
    const topMembers = () => Array.from(host.querySelectorAll<HTMLElement>('.vamis-schema-editor__member'))
    expect(topMembers()).toHaveLength(3)

    // 数组成员类型编辑
    const tagsMember = topMembers().find(
      (member) => member.querySelector<HTMLInputElement>(':scope .vamis-schema-editor__title')?.value === '标签',
    )!
    expect(tagsMember.textContent).toContain('成员类型')
    const itemsSelect = Array.from(tagsMember.querySelectorAll<HTMLSelectElement>('.vamis-schema-editor__type')).at(-1)!
    setInputValue(itemsSelect, 'number')
    await flush(4)
    expect(formData(scoped, 'jse-rt-form').schema.properties.tags.items.type).toBe('number')

    // 标题、类型、键名、必填
    const idMember = topMembers()[0]
    setInputValue(idMember.querySelector<HTMLInputElement>('.vamis-schema-editor__title'), '编号')
    await flush(4)
    expect(formData(scoped, 'jse-rt-form').schema.properties.id.title).toBe('编号')
    setInputValue(idMember.querySelector<HTMLSelectElement>('.vamis-schema-editor__type'), 'string')
    await flush(4)
    expect(formData(scoped, 'jse-rt-form').schema.properties.id).toMatchObject({ type: 'string', title: '编号' })
    const nameMember = topMembers()[1]
    setInputValue(nameMember.querySelector<HTMLInputElement>('.vamis-schema-editor__key'), 'fullName')
    await flush(4)
    let value = formData(scoped, 'jse-rt-form').schema
    expect(value.properties.fullName).toEqual({ type: 'string', title: '名称' })
    expect(value.properties.name).toBeUndefined()
    ;(topMembers()[1].querySelector<HTMLElement>('.vamis-schema-editor__required .vamis-checkbox') as HTMLElement).click()
    await flush(4)
    value = formData(scoped, 'jse-rt-form').schema
    expect(value.required).toEqual(['id', 'fullName'])

    // 新增属性
    ;(host.querySelector('.vamis-schema-editor__add') as HTMLButtonElement).click()
    await flush(4)
    expect(topMembers()).toHaveLength(4)
    setInputValue(topMembers()[3].querySelector<HTMLInputElement>('.vamis-schema-editor__key'), 'extra')
    await flush(4)
    value = formData(scoped, 'jse-rt-form').schema
    expect(Object.keys(value.properties)).toEqual(['id', 'fullName', 'tags', 'extra'])
    expect(value.properties.extra).toEqual({ type: 'string' })

    // 根类型选择 definition 模板
    setInputValue(rootSelect, 'user')
    await flush(4)
    value = formData(scoped, 'jse-rt-form').schema
    expect(value.$ref).toBe('user')
    expect(value.type).toBe('object')
    expect(value.title).toBe('用户')
    expect(value.properties.email).toEqual({ type: 'string', title: '邮箱' })
  }, 60000)

  it('json-schema-editor keeps root hidden by default, locks root type when not mutable and disables null by default', async () => {
    const hidden = mount(
      {
        type: 'form',
        id: 'jse-hidden-form',
        actions: [],
        body: [
          {
            type: 'json-schema-editor',
            id: 'jse-hidden',
            name: 'schema',
            value: { type: 'object', properties: { id: { type: 'number', title: 'ID' } } },
          },
        ],
      },
    )
    await flush()
    expect(
      hidden.host.querySelector('.vamis-schema-editor > .vamis-schema-editor-field > .vamis-schema-editor__item'),
    ).toBeNull()
    const memberSelect = hidden.host.querySelector<HTMLSelectElement>('.vamis-schema-editor__type')!
    expect(memberSelect.value).toBe('number')
    expect(Array.from(memberSelect.options).map((option) => option.value)).toEqual([
      'string',
      'number',
      'integer',
      'boolean',
      'object',
      'array',
    ])

    const locked = mount({
      type: 'form',
      id: 'jse-locked-form',
      actions: [],
      body: [
        {
          type: 'json-schema-editor',
          id: 'jse-locked',
          name: 'schema',
          showRootInfo: true,
          value: { type: 'object', properties: { id: { type: 'number', title: 'ID' } } },
        },
      ],
    })
    await flush()
    const rootSelect = locked.host.querySelector<HTMLSelectElement>(
      '.vamis-schema-editor > .vamis-schema-editor-field > .vamis-schema-editor__item .vamis-schema-editor__type',
    )!
    expect(rootSelect).toBeTruthy()
    expect(rootSelect.value).toBe('object')
    expect(rootSelect.disabled).toBe(true)
    expect(Array.from(rootSelect.options).map((option) => option.value)).toEqual([
      'string',
      'number',
      'integer',
      'boolean',
      'object',
      'array',
    ])
  }, 60000)

  it('all three builders keep generic className/style, inject no fake theme styles and clean up on unmount', async () => {
    const builders = [
      { type: 'condition-builder', id: 'cb-style', data: { cb: { conjunction: 'and', children: [] } }, name: 'cb' },
      { type: 'json-schema', id: 'js-style', data: { payload: { id: 1 } }, name: 'payload' },
      { type: 'json-schema-editor', id: 'jse-style', data: { schema: { type: 'object', properties: {} } }, name: 'schema' },
    ]
    for (const builder of builders) {
      const { host, scoped } = mount(
        {
          type: 'form',
          id: `${builder.id}-form`,
          actions: [],
          body: [
            {
              type: builder.type,
              id: builder.id,
              name: builder.name,
              schema: builder.type === 'json-schema' ? { type: 'object', properties: { id: { type: 'number', title: 'ID' } } } : undefined,
              fields: builder.type === 'condition-builder' ? CB_FIELDS : undefined,
              className: `builder-rt-${builder.id}`,
              style: { color: 'rgb(18, 52, 86)' },
              themeCss: { baseControlClassName: { background: 'rgb(1, 2, 3)' } },
              wrapperCustomStyle: { '.keep-builder-style': { 'letter-spacing': '9px' } },
            },
          ],
        },
        { data: builder.data },
      )
      await flush()
      const rootClass =
        builder.type === 'condition-builder'
          ? '.vamis-condition-builder'
          : builder.type === 'json-schema'
            ? '.vamis-json-schema'
            : '.vamis-schema-editor'
      const node = host.querySelector(`${rootClass}`)?.closest('.vamis-node') as HTMLElement
      expect(node, builder.type).toBeTruthy()
      expect(node.classList.contains(`builder-rt-${builder.id}`)).toBe(true)
      expect(getComputedStyle(node).color).toBe('rgb(18, 52, 86)')
      expect(host.innerHTML).not.toContain('baseControlClassName')
      expect(
        Array.from(document.querySelectorAll('style')).some((style) =>
          (style.textContent || '').includes('.keep-builder-style'),
        ),
      ).toBe(false)
      scoped.unmount()
      host.remove()
      mounts.pop()
      await flush(2)
      expect(document.querySelectorAll('.vamis-node')).toHaveLength(0)
    }
  }, 60000)
})
