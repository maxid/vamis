// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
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

registerAction('bKvCapture', (action, ctx) => {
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
  unregisterAction('bKvCapture')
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

async function waitFor(check: () => boolean, timeout = 6000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
  }
  throw new Error('waitFor timeout')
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

function typeInto(input: HTMLInputElement | null | undefined, value: string) {
  if (!input) throw new Error('input missing')
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

async function settleInput() {
  await new Promise((resolve) => setTimeout(resolve, 340))
  await flush()
}

function formData(scoped: ReturnType<typeof embed>, name: string): Record<string, any> {
  return (
    (scoped.getComponentByName(name) as { getData?: () => Record<string, any> } | undefined)?.getData?.() || {}
  )
}

function formApi(scoped: ReturnType<typeof embed>, name: string) {
  return scoped.getComponentByName(name) as unknown as {
    setData: (values: Record<string, unknown>) => void
    getData: () => Record<string, any>
    getErrors: () => Record<string, string>
    validate: () => boolean
  }
}

const HOST_EVENTS = {
  click: { actions: [{ actionType: 'bKvCapture', tag: 'hostClick' }] },
  mouseenter: { actions: [{ actionType: 'bKvCapture', tag: 'hostEnter' }] },
  mouseleave: { actions: [{ actionType: 'bKvCapture', tag: 'hostLeave' }] },
}

function valueInputOf(row: Element): HTMLInputElement {
  const item = row.querySelector<HTMLElement>('.vamis-form-item[data-name="value"]')
  const input = item?.querySelector<HTMLInputElement>('input.vamis-number__native')
    || item?.querySelector<HTMLInputElement>('input')
  if (!input) throw new Error('value input missing')
  return input
}

describe('B-KV runtime contract events, values and actions', () => {
  it('input-kv dispatches add/delete and host mouse once with contract payloads; edits write the object value', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'kv-rt-form',
        actions: [],
        body: [
          {
            type: 'input-kv',
            id: 'kv-rt',
            name: 'kv',
            label: '键值',
            onEvent: {
              add: { actions: [{ actionType: 'bKvCapture', tag: 'add' }] },
              delete: { actions: [{ actionType: 'bKvCapture', tag: 'delete' }] },
              ...HOST_EVENTS,
            },
          },
        ],
      },
      { data: { kv: { color: 'red', size: 2 } } },
    )
    await flush()
    const combo = host.querySelector('.vamis-combo')
    const node = combo?.closest('.vamis-node')
    for (const type of ['mouseenter', 'click', 'mouseleave'] as const) dispatchMouse(node, type)
    await flush()
    expect(rowsOf('hostClick')).toHaveLength(1)
    expect(rowsOf('hostEnter')).toHaveLength(1)
    expect(rowsOf('hostLeave')).toHaveLength(1)
    expect(rowsOf('hostEnter')[0].nativeType).toBe('mouseenter')
    expect(rowsOf('hostClick')[0].type).toBe('click')

    const itemRows = () => Array.from(host.querySelectorAll<HTMLElement>('.vamis-combo-item'))
    expect(itemRows()).toHaveLength(2)
    expect(Array.from(host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input')).map((i) => i.value))
      .toEqual(['color', 'red', 'size', '2'])

    typeInto(valueInputOf(itemRows()[0]), 'blue')
    await settleInput()
    expect(formData(scoped, 'kv-rt-form').kv).toEqual({ color: 'blue', size: 2 })

    ;(host.querySelector('.vamis-combo-add') as HTMLElement).click()
    await waitFor(() => rowsOf('add').length === 1)
    await flush(4)
    expect(rowsOf('add')).toHaveLength(1)
    expect(rowsOf('add')[0].type).toBe('add')
    expect(rowsOf('add')[0].data.value).toEqual([{ key: 'color', value: 'blue' }, { key: 'size', value: 2 }])
    expect(rowsOf('add')[0].data.kv).toEqual(rowsOf('add')[0].data.value)
    expect(itemRows()).toHaveLength(3)

    ;(host.querySelector('.vamis-combo-del') as HTMLElement).click()
    await waitFor(() => rowsOf('delete').length === 1)
    await flush(4)
    expect(rowsOf('delete')).toHaveLength(1)
    expect(rowsOf('delete')[0].type).toBe('delete')
    expect(rowsOf('delete')[0].data).toMatchObject({
      key: 0,
      index: 0,
      item: { key: 'color', value: 'blue' },
    })
    expect(rowsOf('delete')[0].data.value[0]).toEqual({ key: 'color', value: 'blue' })
    expect(formData(scoped, 'kv-rt-form').kv.color).toBeUndefined()
    expect(formData(scoped, 'kv-rt-form').kv.size).toBe(2)

    formApi(scoped, 'kv-rt-form').setData({ kv: { ext: 'yes' } })
    await flush(8)
    expect(Array.from(host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input')).map((i) => i.value))
      .toEqual(['ext', 'yes'])
  }, 60000)

  it('input-kv honors preventDefault on add/delete', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'kv-prevent-form',
        actions: [],
        body: [
          {
            type: 'input-kv',
            id: 'kv-prevent',
            name: 'kv',
            onEvent: {
              add: { actions: [{ actionType: 'bKvCapture', tag: 'addPrevent', prevent: true }] },
              delete: { actions: [{ actionType: 'bKvCapture', tag: 'deletePrevent', prevent: true }] },
            },
          },
        ],
      },
      { data: { kv: { a: '1' } } },
    )
    await flush()
    ;(host.querySelector('.vamis-combo-add') as HTMLElement).click()
    await waitFor(() => rowsOf('addPrevent').length === 1)
    await flush(4)
    expect(rowsOf('addPrevent')[0].prevented).toBe(true)
    expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(1)
    ;(host.querySelector('.vamis-combo-del') as HTMLElement).click()
    await waitFor(() => rowsOf('deletePrevent').length === 1)
    await flush(4)
    expect(rowsOf('deletePrevent')[0].prevented).toBe(true)
    expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(1)
    expect(formData(scoped, 'kv-prevent-form').kv).toEqual({ a: '1' })
  }, 60000)

  it('input-kv value pipeline covers defaultValue, autoParseJSON, valueType, keySchema/valueSchema and value seeding', async () => {
    // defaultValue fallback + autoParseJSON true
    const first = mount(
      {
        type: 'form',
        id: 'kv-serial-form',
        actions: [],
        body: [
          {
            type: 'input-kv',
            id: 'kv-serial',
            name: 'map',
            defaultValue: '1.0',
            autoParseJSON: true,
            onEvent: { add: { actions: [{ actionType: 'bKvCapture', tag: 'serialAdd' }] } },
          },
        ],
      },
      { data: { map: {} } },
    )
    await flush()
    ;(first.host.querySelector('.vamis-combo-add') as HTMLElement).click()
    await waitFor(() => rowsOf('serialAdd').length === 1)
    await flush(4)
    expect(formData(first.scoped, 'kv-serial-form').map).toEqual({ '': '1.0' })
    const addedRow = first.host.querySelectorAll<HTMLElement>('.vamis-combo-item')[0]
    typeInto(valueInputOf(addedRow), '{"x":1}')
    await settleInput()
    expect(formData(first.scoped, 'kv-serial-form').map).toEqual({ '': { x: 1 } })

    // autoParseJSON false keeps string
    const second = mount(
      {
        type: 'form',
        id: 'kv-noparse-form',
        actions: [],
        body: [
          {
            type: 'input-kv',
            id: 'kv-noparse',
            name: 'map',
            autoParseJSON: false,
            keyPlaceholder: '键',
            valuePlaceholder: '值',
          },
        ],
      },
      { data: { map: { a: '{"y":2}' } } },
    )
    await flush()
    const secondRow = second.host.querySelector<HTMLElement>('.vamis-combo-item')!
    typeInto(valueInputOf(secondRow), '{"y":3}')
    await settleInput()
    expect(formData(second.scoped, 'kv-noparse-form').map.a).toBe('{"y":3}')
    ;(second.host.querySelector('.vamis-combo-add') as HTMLElement).click()
    await flush(6)
    const addedEmptyRow = Array.from(second.host.querySelectorAll<HTMLElement>('.vamis-combo-item')).at(-1)!
    expect(
      Array.from(addedEmptyRow.querySelectorAll<HTMLInputElement>('input')).map((input) =>
        input.getAttribute('placeholder'),
      ),
    ).toEqual(['键', '值'])

    // valueType input-number renders and writes numbers
    const third = mount(
      {
        type: 'form',
        id: 'kv-number-form',
        actions: [],
        body: [
          { type: 'input-kv', id: 'kv-number', name: 'nums', valueType: 'input-number' },
        ],
      },
      { data: { nums: { a: 2 } } },
    )
    await flush()
    const numberRow = third.host.querySelector<HTMLElement>('.vamis-combo-item')!
    const numberInput = numberRow.querySelector<HTMLInputElement>('input.vamis-number__native')
    expect(numberInput).toBeTruthy()
    expect(numberInput!.value).toBe('2')
    typeInto(numberInput, '3')
    await settleInput()
    expect(formData(third.scoped, 'kv-number-form').nums.a).toBe(3)

    // keySchema/valueSchema override both cells
    const fourth = mount(
      {
        type: 'form',
        id: 'kv-schema-form',
        actions: [],
        body: [
          {
            type: 'input-kv',
            id: 'kv-schema',
            name: 'pick',
            keySchema: { type: 'select', options: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }] },
            valueSchema: { type: 'select', options: [{ label: 'One', value: '1' }, { label: 'Two', value: '2' }] },
          },
        ],
      },
      { data: { pick: { a: '1' } } },
    )
    await flush()
    expect(fourth.host.querySelectorAll('.vamis-combo-item .vamis-select')).toHaveLength(2)
    expect(fourth.host.querySelector<HTMLElement>('.vamis-combo-item')?.textContent).toContain('A')
    expect(fourth.host.querySelector<HTMLElement>('.vamis-combo-item')?.textContent).toContain('One')

    // schema value seeds form data and rows
    const fifth = mount({
      type: 'form',
      id: 'kv-seed-form',
      actions: [],
      body: [{ type: 'input-kv', id: 'kv-seed', name: 'kv', value: { seed: '7' } }],
    })
    await flush()
    expect(Array.from(fifth.host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input')).map((i) => i.value))
      .toEqual(['seed', '7'])
  }, 60000)

  it('input-kvs reads/writes structured values, supports keyItem/valueItems, flat values and valueIsArray', async () => {
    const structured = mount(
      {
        type: 'form',
        id: 'kvs-rt-form',
        actions: [],
        body: [
          {
            type: 'input-kvs',
            id: 'kvs-rt',
            name: 'dataModel',
            keyItem: { label: '字段名' },
            valueItems: [
              { type: 'switch', name: 'primary', label: '是否是主键' },
              { type: 'input-text', name: 'type', label: '字段类型' },
            ],
            onEvent: {
              add: { actions: [{ actionType: 'bKvCapture', tag: 'kvsAdd' }] },
              delete: { actions: [{ actionType: 'bKvCapture', tag: 'kvsDelete' }] },
              ...HOST_EVENTS,
            },
          },
        ],
      },
      { data: { dataModel: { id: { primary: true, type: 'int' }, name: { primary: false, type: 'text' } } } },
    )
    await flush()
    const combo = structured.host.querySelector('.vamis-combo')
    expect(combo?.classList.contains('vamis-combo--ver')).toBe(true)
    const node = combo?.closest('.vamis-node')
    for (const type of ['mouseenter', 'click', 'mouseleave'] as const) dispatchMouse(node, type)
    await flush()
    expect(rowsOf('hostClick')).toHaveLength(1)
    expect(rowsOf('hostEnter')).toHaveLength(1)
    expect(rowsOf('hostLeave')).toHaveLength(1)
    expect(rowsOf('hostEnter')[0].nativeType).toBe('mouseenter')

    const itemRows = () => Array.from(structured.host.querySelectorAll<HTMLElement>('.vamis-combo-item'))
    expect(itemRows()).toHaveLength(2)
    expect(
      Array.from(structured.host.querySelectorAll<HTMLElement>('.vamis-combo-item .vamis-form-item'))
        .map((item) => item.getAttribute('data-name')),
    ).toEqual(['_key', 'primary', 'type', '_key', 'primary', 'type'])

    const firstSwitch = itemRows()[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
    firstSwitch.click()
    await settleInput()
    expect(formData(structured.scoped, 'kvs-rt-form').dataModel).toEqual({
      id: { primary: false, type: 'int' },
      name: { primary: false, type: 'text' },
    })
    const typeInput = itemRows()[0].querySelector<HTMLInputElement>('.vamis-form-item[data-name="type"] input')!
    typeInto(typeInput, 'bigint')
    await settleInput()
    expect(formData(structured.scoped, 'kvs-rt-form').dataModel.id.type).toBe('bigint')

    ;(structured.host.querySelector('.vamis-combo-add') as HTMLElement).click()
    await waitFor(() => rowsOf('kvsAdd').length === 1)
    await flush(4)
    expect(rowsOf('kvsAdd')).toHaveLength(1)
    expect(rowsOf('kvsAdd')[0].type).toBe('add')
    expect(rowsOf('kvsAdd')[0].data.value).toHaveLength(2)
    expect(rowsOf('kvsAdd')[0].data.dataModel).toEqual(rowsOf('kvsAdd')[0].data.value)
    expect(itemRows()).toHaveLength(3)

    ;(structured.host.querySelector('.vamis-combo-del') as HTMLElement).click()
    await waitFor(() => rowsOf('kvsDelete').length === 1)
    await flush(4)
    expect(rowsOf('kvsDelete')).toHaveLength(1)
    expect(rowsOf('kvsDelete')[0].data).toMatchObject({ key: 0, index: 0 })
    expect(rowsOf('kvsDelete')[0].data.item._key).toBe('id')
    expect(formData(structured.scoped, 'kvs-rt-form').dataModel.id).toBeUndefined()

    // keyItem select renders a select for the key column; multiLine false uses horizontal layout
    const keySelect = mount(
      {
        type: 'form',
        id: 'kvs-key-form',
        actions: [],
        body: [
          {
            type: 'input-kvs',
            id: 'kvs-key',
            name: 'field',
            multiLine: false,
            keyItem: { label: '字段名', type: 'select', options: ['id', 'title'] },
            valueItems: [{ type: 'switch', name: 'primary', label: '主键' }],
          },
        ],
      },
      { data: { field: { id: { primary: true } } } },
    )
    await flush()
    expect(keySelect.host.querySelector('.vamis-combo')?.classList.contains('vamis-combo--hor')).toBe(true)
    expect(keySelect.host.querySelectorAll('.vamis-combo-item .vamis-select')).toHaveLength(1)

    // flat value mode (_value name)
    const flat = mount(
      {
        type: 'form',
        id: 'kvs-flat-form',
        actions: [],
        body: [
          {
            type: 'input-kvs',
            id: 'kvs-flat',
            name: 'perms',
            valueItems: [{ type: 'input-text', name: '_value' }],
          },
        ],
      },
      { data: { perms: { read: 'yes' } } },
    )
    await flush()
    const flatRow = flat.host.querySelector<HTMLElement>('.vamis-combo-item')!
    const flatValueInput = flatRow.querySelector<HTMLInputElement>('.vamis-form-item[data-name="_value"] input')!
    expect(flatValueInput.value).toBe('yes')
    typeInto(flatValueInput, 'no')
    await settleInput()
    expect(formData(flat.scoped, 'kvs-flat-form').perms).toEqual({ read: 'no' })

    // flat valueIsArray with checkboxes
    const arrayFlat = mount(
      {
        type: 'form',
        id: 'kvs-array-form',
        actions: [],
        body: [
          {
            type: 'input-kvs',
            id: 'kvs-array',
            name: 'perms',
            valueIsArray: true,
            valueItems: [{
              type: 'checkboxes',
              name: '_value',
              joinValues: false,
              extractValue: true,
              options: [
                { label: '查询', value: 'select' },
                { label: '写入', value: 'insert' },
              ],
            }],
          },
        ],
      },
      { data: { perms: { read: ['select', 'insert'] } } },
    )
    await flush()
    const checkboxes = Array.from(
      arrayFlat.host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input[type="checkbox"]'),
    )
    expect(checkboxes.map((input) => input.checked)).toEqual([true, true])
    checkboxes[1].click()
    await settleInput()
    expect(formData(arrayFlat.scoped, 'kvs-array-form').perms).toEqual({ read: ['select'] })
  }, 60000)

  it('input-kvs honors preventDefault on add/delete', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'kvs-prevent-form',
        actions: [],
        body: [
          {
            type: 'input-kvs',
            id: 'kvs-prevent',
            name: 'kv',
            valueItems: [{ type: 'switch', name: 'primary' }],
            onEvent: {
              add: { actions: [{ actionType: 'bKvCapture', tag: 'kvsAddPrevent', prevent: true }] },
              delete: { actions: [{ actionType: 'bKvCapture', tag: 'kvsDeletePrevent', prevent: true }] },
            },
          },
        ],
      },
      { data: { kv: { a: { primary: true } } } },
    )
    await flush()
    ;(host.querySelector('.vamis-combo-add') as HTMLElement).click()
    await waitFor(() => rowsOf('kvsAddPrevent').length === 1)
    await flush(4)
    expect(rowsOf('kvsAddPrevent')[0].prevented).toBe(true)
    expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(1)
    ;(host.querySelector('.vamis-combo-del') as HTMLElement).click()
    await waitFor(() => rowsOf('kvsDeletePrevent').length === 1)
    await flush(4)
    expect(rowsOf('kvsDeletePrevent')[0].prevented).toBe(true)
    expect(formData(scoped, 'kvs-prevent-form').kv).toEqual({ a: { primary: true } })
  }, 60000)

  it('contract actions clear/reset/setValue operate on KV form objects for both types', async () => {
    const kv = mount(
      {
        type: 'form',
        id: 'kv-action-form',
        actions: [],
        body: [{ type: 'input-kv', id: 'kv-action', name: 'kv' }],
      },
      { data: { kv: { a: '1' } } },
    )
    await flush()
    const kvApi = kv.scoped.getComponentById('kv-action') as { doAction?: (action: unknown) => Promise<void> }
    expect(kvApi?.doAction).toBeTruthy()
    await kvApi!.doAction!({ actionType: 'setValue', args: { value: { b: '2' } } })
    await flush(6)
    expect(formData(kv.scoped, 'kv-action-form').kv).toEqual({ b: '2' })
    expect(Array.from(kv.host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input')).map((i) => i.value))
      .toEqual(['b', '2'])
    await kvApi!.doAction!({ actionType: 'reset' })
    await flush(6)
    expect(formData(kv.scoped, 'kv-action-form').kv).toEqual({ a: '1' })
    expect(Array.from(kv.host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input')).map((i) => i.value))
      .toEqual(['a', '1'])
    await kvApi!.doAction!({ actionType: 'clear' })
    await flush(6)
    expect(formData(kv.scoped, 'kv-action-form').kv).toEqual({})
    expect(kv.host.querySelectorAll('.vamis-combo-item')).toHaveLength(0)

    const kvs = mount(
      {
        type: 'form',
        id: 'kvs-action-form',
        actions: [],
        body: [
          {
            type: 'input-kvs',
            id: 'kvs-action',
            name: 'cfg',
            valueItems: [{ type: 'switch', name: 'primary' }],
          },
        ],
      },
      { data: { cfg: { k1: { primary: true } } } },
    )
    await flush()
    const kvsApi = kvs.scoped.getComponentById('kvs-action') as { doAction?: (action: unknown) => Promise<void> }
    await kvsApi!.doAction!({ actionType: 'setValue', args: { value: { k2: { primary: false } } } })
    await flush(6)
    expect(formData(kvs.scoped, 'kvs-action-form').cfg).toEqual({ k2: { primary: false } })
    expect(Array.from(kvs.host.querySelectorAll<HTMLInputElement>('.vamis-combo-item input[type="text"]')).map((i) => i.value))
      .toEqual(['k2'])
    await kvsApi!.doAction!({ actionType: 'reset' })
    await flush(6)
    expect(formData(kvs.scoped, 'kvs-action-form').cfg).toEqual({ k1: { primary: true } })
    await kvsApi!.doAction!({ actionType: 'clear' })
    await flush(6)
    expect(formData(kvs.scoped, 'kvs-action-form').cfg).toEqual({})
    expect(kvs.host.querySelectorAll('.vamis-combo-item')).toHaveLength(0)
  }, 60000)

  it('validates empty and duplicate keys for input-kv and input-kvs', async () => {
    const kv = mount(
      {
        type: 'form',
        id: 'kv-valid-form',
        actions: [],
        body: [{ type: 'input-kv', id: 'kv-valid', name: 'kv' }],
      },
      { data: { kv: { a: '1' } } },
    )
    await flush()
    ;(kv.host.querySelector('.vamis-combo-add') as HTMLElement).click()
    await flush(8)
    expect(formApi(kv.scoped, 'kv-valid-form').validate()).toBe(false)
    expect(formApi(kv.scoped, 'kv-valid-form').getErrors().kv).toBeTruthy()

    const dup = mount(
      {
        type: 'form',
        id: 'kv-dup-form',
        actions: [],
        body: [{ type: 'input-kv', id: 'kv-dup', name: 'kv' }],
      },
      { data: { kv: { a: '1', b: '2' } } },
    )
    await flush()
    const dupRows = Array.from(dup.host.querySelectorAll<HTMLElement>('.vamis-combo-item'))
    const secondKey = dupRows[1].querySelector<HTMLInputElement>('.vamis-form-item[data-name="key"] input')!
    typeInto(secondKey, 'a')
    await settleInput()
    expect(formApi(dup.scoped, 'kv-dup-form').validate()).toBe(false)
    expect(dup.host.textContent).toContain('当前值不唯一')

    const kvs = mount(
      {
        type: 'form',
        id: 'kvs-dup-form',
        actions: [],
        body: [
          {
            type: 'input-kvs',
            id: 'kvs-dup',
            name: 'kv',
            valueItems: [{ type: 'switch', name: 'primary' }],
          },
        ],
      },
      { data: { kv: { a: { primary: true }, b: { primary: false } } } },
    )
    await flush()
    const kvsRows = Array.from(kvs.host.querySelectorAll<HTMLElement>('.vamis-combo-item'))
    const kvsSecondKey = kvsRows[1].querySelector<HTMLInputElement>('.vamis-form-item[data-name="_key"] input')!
    typeInto(kvsSecondKey, 'a')
    await settleInput()
    expect(formApi(kvs.scoped, 'kvs-dup-form').validate()).toBe(false)
    expect(kvs.host.textContent).toContain('当前值不唯一')
  }, 60000)
})
