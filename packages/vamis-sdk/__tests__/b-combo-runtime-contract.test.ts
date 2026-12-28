// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Captured {
  tag: string
  type: string
  data: Record<string, any>
  nativeType?: string
  prevented: boolean
  errorText?: string
}

const captured: Captured[] = []

registerAction('bComboCapture', (action, ctx) => {
  const event = ctx.event
  if (action.prevent === true) event?.preventDefault()
  const data = (event?.data || {}) as Record<string, any>
  captured.push({
    tag: String(action.tag || ''),
    type: String(event?.type || ''),
    data,
    ...(event?.context?.nativeEvent?.type ? { nativeType: String(event.context.nativeEvent.type) } : {}),
    prevented: !!event?.prevented,
    ...(data.error !== undefined
      ? { errorText: String((data.error as { message?: string; msg?: string })?.message ?? (data.error as { msg?: string })?.msg ?? data.error) }
      : {}),
  })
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
  const scoped = embed(host, schema as never, options.data ? { data: options.data } : undefined, options.env as never)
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

function formData(scoped: ReturnType<typeof embed>, name: string): Record<string, any> {
  return (
    (scoped.getComponentByName(name) as { getData?: () => Record<string, any> } | undefined)?.getData?.() || {}
  )
}

const HOST_EVENTS = {
  click: { actions: [{ actionType: 'bComboCapture', tag: 'hostClick' }] },
  mouseenter: { actions: [{ actionType: 'bComboCapture', tag: 'hostEnter' }] },
  mouseleave: { actions: [{ actionType: 'bComboCapture', tag: 'hostLeave' }] },
}

describe('B-Combo runtime contract events and payload', () => {
  it('combo dispatches add/delete/tabsChange and host mouse once with contract payloads; prevented tab switch stays', async () => {
    const { host, scoped } = mount({
      type: 'form',
      id: 'combo-rt-form',
      actions: [],
      body: [
        {
          type: 'combo',
          id: 'combo-rt',
          name: 'rows',
          label: '组合',
          multiple: true,
          addable: true,
          removable: true,
          items: [{ type: 'input-text', name: 'label', label: '名称' }],
          onEvent: {
            add: { actions: [{ actionType: 'bComboCapture', tag: 'add' }] },
            delete: { actions: [{ actionType: 'bComboCapture', tag: 'delete' }] },
            tabsChange: { actions: [{ actionType: 'bComboCapture', tag: 'tabsChange' }] },
            ...HOST_EVENTS,
          },
        },
      ],
    })
    await flush()
    const node = host.querySelector('.vamis-combo')?.closest('.vamis-node')
    for (const type of ['mouseenter', 'click', 'mouseleave'] as const) dispatchMouse(node, type)
    await flush()
    expect(rowsOf('hostClick')).toHaveLength(1)
    expect(rowsOf('hostEnter')).toHaveLength(1)
    expect(rowsOf('hostLeave')).toHaveLength(1)
    expect(rowsOf('hostEnter')[0].nativeType).toBe('mouseenter')

    ;(host.querySelector('.vamis-combo-add') as HTMLElement).click()
    await waitFor(() => rowsOf('add').length === 1)
    await flush(4)
    expect(rowsOf('add')).toHaveLength(1)
    expect(rowsOf('add')[0].data.value).toEqual([])
    expect(rowsOf('add')[0].data.rows).toEqual([])
    expect(host.querySelectorAll('.vamis-combo-item')).toHaveLength(1)
    expect(formData(scoped, 'combo-rt-form').rows).toEqual([{}])

    ;(host.querySelector('.vamis-combo-del') as HTMLElement).click()
    await waitFor(() => rowsOf('delete').length === 1)
    await flush(4)
    expect(rowsOf('delete')).toHaveLength(1)
    expect(rowsOf('delete')[0].data).toMatchObject({ key: 0, index: 0, item: {}, value: [{}] })
    expect(rowsOf('delete')[0].data.rows).toEqual([{}])
    expect(formData(scoped, 'combo-rt-form').rows).toEqual([])

    // tabsChange real switch + preventDefault
    const tabs = mount({
      type: 'form',
      id: 'combo-tabs-form',
      actions: [],
      body: [
        {
          type: 'combo',
          id: 'combo-tabs',
          name: 'rows',
          multiple: true,
          tabsMode: true,
          items: [{ type: 'input-text', name: 'label', label: '名称' }],
          onEvent: {
            tabsChange: { actions: [{ actionType: 'bComboCapture', tag: 'tabsChange' }] },
          },
        },
      ],
    }, { data: { rows: [{ label: 'a' }, { label: 'b' }] } })
    await flush()
    const triggers = Array.from(tabs.host.querySelectorAll<HTMLElement>('.vamis-combo-tab'))
    expect(triggers).toHaveLength(2)
    triggers[1].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }))
    await waitFor(() => rowsOf('tabsChange').length === 1)
    await flush(4)
    expect(rowsOf('tabsChange')).toHaveLength(1)
    expect(rowsOf('tabsChange')[0].data).toMatchObject({
      key: 1,
      index: 1,
      item: { label: 'b' },
      value: [{ label: 'a' }, { label: 'b' }],
    })
    expect(triggers[1].getAttribute('data-state')).toBe('active')

    captured.length = 0
    const prevented = mount({
      type: 'form',
      id: 'combo-tabs-prevent-form',
      actions: [],
      body: [
        {
          type: 'combo',
          id: 'combo-tabs-prevent',
          name: 'rows',
          multiple: true,
          tabsMode: true,
          items: [{ type: 'input-text', name: 'label', label: '名称' }],
          onEvent: {
            tabsChange: { actions: [{ actionType: 'bComboCapture', tag: 'tabsPrevent', prevent: true }] },
          },
        },
      ],
    }, { data: { rows: [{ label: 'a' }, { label: 'b' }] } })
    await flush()
    const pTriggers = Array.from(prevented.host.querySelectorAll<HTMLElement>('.vamis-combo-tab'))
    pTriggers[1].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }))
    await waitFor(() => rowsOf('tabsPrevent').length === 1)
    await flush(4)
    expect(rowsOf('tabsPrevent')[0].prevented).toBe(true)
    expect(pTriggers[0].getAttribute('data-state')).toBe('active')
    expect(pTriggers[1].getAttribute('data-state')).not.toBe('active')

    captured.length = 0
    const preventAdd = mount({
      type: 'form',
      id: 'combo-add-prevent-form',
      actions: [],
      body: [
        {
          type: 'combo',
          id: 'combo-add-prevent',
          name: 'rows',
          multiple: true,
          items: [{ type: 'input-text', name: 'label', label: '名称' }],
          onEvent: {
            add: { actions: [{ actionType: 'bComboCapture', tag: 'addPrevent', prevent: true }] },
          },
        },
      ],
    })
    await flush()
    ;(preventAdd.host.querySelector('.vamis-combo-add') as HTMLElement).click()
    await waitFor(() => rowsOf('addPrevent').length === 1)
    await flush(4)
    expect(rowsOf('addPrevent')).toHaveLength(1)
    expect(rowsOf('addPrevent')[0].prevented).toBe(true)
    expect(preventAdd.host.querySelectorAll('.vamis-combo-item')).toHaveLength(0)
    expect(formData(preventAdd.scoped, 'combo-add-prevent-form').rows).toBeUndefined()
  }, 60000)

  it('input-table dispatches add/edit/delete/change/orderChange/row events and host mouse with contract payloads', async () => {
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'table-rt-form',
        actions: [],
        body: [
          {
            type: 'input-table',
            id: 'table-rt',
            name: 'list',
            label: '表格',
            addable: true,
            editable: true,
            removable: true,
            draggable: true,
            needConfirm: false,
            columns: [{ name: 'name', label: '名称', quickEdit: false }],
            onEvent: {
              add: { actions: [{ actionType: 'bComboCapture', tag: 'add' }] },
              edit: { actions: [{ actionType: 'bComboCapture', tag: 'edit' }] },
              editConfirm: { actions: [{ actionType: 'bComboCapture', tag: 'editConfirm' }] },
              editSuccess: { actions: [{ actionType: 'bComboCapture', tag: 'editSuccess' }] },
              delete: { actions: [{ actionType: 'bComboCapture', tag: 'delete' }] },
              deleteSuccess: { actions: [{ actionType: 'bComboCapture', tag: 'deleteSuccess' }] },
              change: { actions: [{ actionType: 'bComboCapture', tag: 'change' }] },
              orderChange: { actions: [{ actionType: 'bComboCapture', tag: 'orderChange' }] },
              rowClick: { actions: [{ actionType: 'bComboCapture', tag: 'rowClick' }] },
              rowDbClick: { actions: [{ actionType: 'bComboCapture', tag: 'rowDbClick' }] },
              rowMouseEnter: { actions: [{ actionType: 'bComboCapture', tag: 'rowEnter' }] },
              rowMouseLeave: { actions: [{ actionType: 'bComboCapture', tag: 'rowLeave' }] },
              ...HOST_EVENTS,
            },
          },
        ],
      },
      { data: { list: [{ name: 'a' }, { name: 'b' }] } },
    )
    await flush()
    const node = host.querySelector('.vamis-input-table')?.closest('.vamis-node')
    for (const type of ['mouseenter', 'click', 'mouseleave'] as const) dispatchMouse(node, type)
    await flush()
    expect(rowsOf('hostClick')).toHaveLength(1)
    expect(rowsOf('hostEnter')).toHaveLength(1)
    expect(rowsOf('hostLeave')).toHaveLength(1)

    const rowEls = () => Array.from(host.querySelectorAll<HTMLElement>('.vamis-input-table tbody tr'))
    expect(rowEls()).toHaveLength(2)
    const cell = rowEls()[0].querySelector<HTMLElement>('td')
    cell!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await waitFor(() => rowsOf('rowClick').length === 1)
    rowEls()[0].dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))
    await waitFor(() => rowsOf('rowDbClick').length === 1)
    rowEls()[0].dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
    await waitFor(() => rowsOf('rowEnter').length === 1)
    rowEls()[0].dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }))
    await waitFor(() => rowsOf('rowLeave').length === 1)
    expect(rowsOf('rowClick')[0].data).toMatchObject({ rowItem: { name: 'a' }, item: { name: 'a' }, index: 0, indexPath: '0' })
    expect(rowsOf('rowDbClick')[0].data).toMatchObject({ item: { name: 'a' }, index: 0, indexPath: '0' })
    expect(rowsOf('rowEnter')[0].data).toMatchObject({ item: { name: 'a' }, index: 0, indexPath: '0' })
    expect(rowsOf('rowLeave')[0].data).toMatchObject({ item: { name: 'a' }, index: 0, indexPath: '0' })

    // add (needConfirm false → immediate add only)
    ;(host.querySelector('.vamis-input-table-add') as HTMLElement).click()
    await waitFor(() => rowsOf('add').length === 1)
    await flush(4)
    expect(rowsOf('add')).toHaveLength(1)
    expect(rowsOf('add')[0].data.indexPath).toBe('2')
    expect(Array.isArray(rowsOf('add')[0].data.value)).toBe(true)
    expect(rowsOf('add')[0].data.value).toHaveLength(3)

    // edit → editConfirm → change → editSuccess
    ;(rowEls()[0].querySelector('.vamis-input-table-edit') as HTMLElement).click()
    await waitFor(() => rowsOf('edit').length === 1)
    await flush(4)
    expect(rowsOf('edit')[0].data).toMatchObject({ index: 0, indexPath: '0', item: { name: 'a' } })
    ;(host.querySelector('.vamis-input-table-confirm') as HTMLElement).click()
    await waitFor(() => rowsOf('editSuccess').length === 1)
    await flush(4)
    expect(rowsOf('editConfirm')).toHaveLength(1)
    expect(rowsOf('editSuccess')).toHaveLength(1)
    expect(rowsOf('change')).toHaveLength(1)
    expect(rowsOf('change')[0].data).toMatchObject({ index: 0, indexPath: '0' })
    expect(rowsOf('change')[0].data.value[0]).toEqual({ name: 'a' })
    expect(rowsOf('editSuccess')[0].data.value[0]).toEqual({ name: 'a' })

    // orderChange via drag state + save order
    ;(host.querySelector('.vamis-table__drag-toggler') as HTMLElement).click()
    await flush(6)
    const dragRows = rowEls()
    dragRows[0].dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }))
    await flush(2)
    dragRows[1].dispatchEvent(new Event('dragenter', { bubbles: true, cancelable: true }))
    await flush(4)
    const saveBtn = host.querySelector<HTMLElement>('.vamis-input-table-save-order')
    expect(saveBtn).toBeTruthy()
    saveBtn!.click()
    await waitFor(() => rowsOf('orderChange').length === 1)
    await flush(4)
    expect(rowsOf('orderChange')).toHaveLength(1)
    expect(rowsOf('orderChange')[0].data.movedItems).toHaveLength(2)
    expect(rowsOf('orderChange')[0].data.value.map((row: any) => row.name)).toEqual(['b', 'a', undefined])

    // delete → change → deleteSuccess
    captured.length = 0
    ;(rowEls()[0].querySelector('.vamis-input-table-del') as HTMLElement).click()
    await waitFor(() => rowsOf('deleteSuccess').length === 1)
    await flush(4)
    expect(rowsOf('delete')).toHaveLength(1)
    expect(rowsOf('deleteSuccess')).toHaveLength(1)
    expect(rowsOf('change')).toHaveLength(1)
    expect(rowsOf('delete')[0].data).toMatchObject({ index: 0, indexPath: '0' })
    expect(rowsOf('change')[0].data.value.map((row: any) => row.name)).toEqual(['a', undefined])
    expect(formData(scoped, 'table-rt-form').list.map((row: any) => row.name)).toEqual(['a', undefined])
  }, 60000)

  it('input-table needConfirm true dispatches add/addConfirm/change/addSuccess and API failures dispatch addFail/editFail', async () => {
    const fetcher = vi.fn(async (api: unknown) => {
      const url = typeof api === 'string' ? api : String((api as { url?: string })?.url || '')
      if (url.includes('fail')) return { status: 1, msg: `bad:${url}`, data: {} }
      return { status: 0, msg: 'ok', data: {} }
    })
    const ok = mount(
      {
        type: 'form',
        id: 'table-confirm-form',
        actions: [],
        body: [
          {
            type: 'input-table',
            id: 'table-confirm',
            name: 'list',
            addable: true,
            needConfirm: true,
            columns: [{ name: 'name', label: '名称', quickEdit: false }],
            onEvent: {
              add: { actions: [{ actionType: 'bComboCapture', tag: 'add' }] },
              addConfirm: { actions: [{ actionType: 'bComboCapture', tag: 'addConfirm' }] },
              addSuccess: { actions: [{ actionType: 'bComboCapture', tag: 'addSuccess' }] },
              change: { actions: [{ actionType: 'bComboCapture', tag: 'change' }] },
            },
          },
        ],
      },
      { data: { list: [{ name: 'a' }] } },
    )
    await flush()
    ;(ok.host.querySelector('.vamis-input-table-add') as HTMLElement).click()
    await waitFor(() => rowsOf('add').length === 1)
    ;(ok.host.querySelector('.vamis-input-table-confirm') as HTMLElement).click()
    await waitFor(() => rowsOf('addSuccess').length === 1)
    await flush(4)
    expect(rowsOf('addConfirm')).toHaveLength(1)
    expect(rowsOf('change')).toHaveLength(1)
    expect(rowsOf('addSuccess')).toHaveLength(1)
    expect(rowsOf('change')[0].data.value).toHaveLength(2)
    captured.length = 0

    const fail = mount(
      {
        type: 'form',
        id: 'table-fail-form',
        actions: [],
        body: [
          {
            type: 'input-table',
            id: 'table-fail',
            name: 'list',
            addable: true,
            editable: true,
            removable: true,
            needConfirm: true,
            addApi: '/api/table/add-fail',
            updateApi: '/api/table/update-fail',
            deleteApi: '/api/table/delete-fail',
            columns: [{ name: 'name', label: '名称', quickEdit: false }],
            onEvent: {
              addFail: { actions: [{ actionType: 'bComboCapture', tag: 'addFail' }] },
              editFail: { actions: [{ actionType: 'bComboCapture', tag: 'editFail' }] },
              deleteFail: { actions: [{ actionType: 'bComboCapture', tag: 'deleteFail' }] },
              addSuccess: { actions: [{ actionType: 'bComboCapture', tag: 'addSuccess' }] },
              editSuccess: { actions: [{ actionType: 'bComboCapture', tag: 'editSuccess' }] },
            },
          },
        ],
      },
      { data: { list: [{ name: 'a' }] }, env: { fetcher, confirm: async () => true } },
    )
    await flush()
    ;(fail.host.querySelector('.vamis-input-table-add') as HTMLElement).click()
    await waitFor(() => fail.host.querySelector('.vamis-input-table-confirm') !== null)
    ;(fail.host.querySelector('.vamis-input-table-confirm') as HTMLElement).click()
    await waitFor(() => rowsOf('addFail').length === 1)
    await flush(4)
    expect(rowsOf('addFail')).toHaveLength(1)
    expect(rowsOf('addSuccess')).toHaveLength(0)
    expect(String(rowsOf('addFail')[0].data.error.msg)).toContain('/api/table/add-fail')
    expect(fail.host.querySelector('.vamis-input-table-confirm')).toBeTruthy()

    ;(fail.host.querySelector('.vamis-input-table-cancel') as HTMLElement).click()
    await flush(4)
    ;(fail.host.querySelector('.vamis-input-table-edit') as HTMLElement).click()
    await waitFor(() => fail.host.querySelector('.vamis-input-table-confirm') !== null)
    ;(fail.host.querySelector('.vamis-input-table-confirm') as HTMLElement).click()
    await waitFor(() => rowsOf('editFail').length === 1)
    await flush(4)
    expect(rowsOf('editFail')).toHaveLength(1)
    expect(rowsOf('editSuccess')).toHaveLength(0)
    expect(String(rowsOf('editFail')[0].data.error.msg)).toContain('/api/table/update-fail')

    ;(fail.host.querySelector('.vamis-input-table-cancel') as HTMLElement).click()
    await flush(4)
    ;(fail.host.querySelector('.vamis-input-table-del') as HTMLElement).click()
    await waitFor(() => rowsOf('deleteFail').length === 1)
    await flush(4)
    expect(rowsOf('deleteFail')).toHaveLength(1)
    expect(String(rowsOf('deleteFail')[0].data.error.msg)).toContain('/api/table/delete-fail')
    expect(fail.host.querySelectorAll('.vamis-input-table tbody tr')).toHaveLength(1)
  }, 60000)

  it('wizard dispatches init/change/step/finish/submit events with contract payloads and host mouse once', async () => {
    const fetcher = vi.fn(async (api: unknown) => {
      const url = typeof api === 'string' ? api : String((api as { url?: string })?.url || '')
      if (url.includes('fail')) return { status: 1, msg: 'bad', data: {} }
      if (url.includes('/api/wizard/init')) return { status: 0, msg: 'ok', data: { fromInit: true, step: 1 } }
      return { status: 0, msg: 'ok', data: { saved: true } }
    })
    const { host } = mount(
      {
        type: 'wizard',
        id: 'wizard-rt',
        name: 'flow',
        initApi: '/api/wizard/init',
        api: '/api/wizard/finish',
        steps: [
          { title: '第一步', api: '/api/wizard/step1', body: [{ type: 'input-text', name: 'name', label: '姓名' }] },
          { title: '第二步', body: [{ type: 'input-text', name: 'note', label: '备注' }] },
        ],
        onEvent: {
          inited: { actions: [{ actionType: 'bComboCapture', tag: 'inited' }] },
          stepChange: { actions: [{ actionType: 'bComboCapture', tag: 'stepChange' }] },
          change: { actions: [{ actionType: 'bComboCapture', tag: 'change' }] },
          stepSubmitSucc: { actions: [{ actionType: 'bComboCapture', tag: 'stepSubmitSucc' }] },
          stepSubmitFail: { actions: [{ actionType: 'bComboCapture', tag: 'stepSubmitFail' }] },
          finished: { actions: [{ actionType: 'bComboCapture', tag: 'finished' }] },
          submitSucc: { actions: [{ actionType: 'bComboCapture', tag: 'submitSucc' }] },
          submitFail: { actions: [{ actionType: 'bComboCapture', tag: 'submitFail' }] },
          ...HOST_EVENTS,
        },
      },
      { env: { fetcher } },
    )
    await waitFor(() => rowsOf('inited').length === 1)
    await flush(4)
    expect(rowsOf('inited')[0].data).toMatchObject({
      fromInit: true,
      responseStatus: 0,
      responseMsg: 'ok',
    })
    expect(rowsOf('inited')[0].data.responseData).toBeTruthy()

    const node = host.querySelector('.vamis-wizard')?.closest('.vamis-node')
    for (const type of ['mouseenter', 'click', 'mouseleave'] as const) dispatchMouse(node, type)
    await flush()
    expect(rowsOf('hostClick')).toHaveLength(1)
    expect(rowsOf('hostEnter')).toHaveLength(1)
    expect(rowsOf('hostLeave')).toHaveLength(1)

    const input = host.querySelector<HTMLInputElement>('.vamis-wizard__body input')
    typeInto(input, 'Alice')
    await waitFor(() => rowsOf('change').length >= 1)
    await flush(4)
    expect(rowsOf('change')[rowsOf('change').length - 1].data.name).toBe('Alice')

    const footerButtons = () => Array.from(host.querySelectorAll<HTMLElement>('.vamis-wizard__footer button'))
    const nextButton = footerButtons().find((btn) => (btn.textContent || '').includes('下一步'))
    expect(nextButton).toBeTruthy()
    nextButton!.click()
    await waitFor(() => rowsOf('stepChange').length === 1)
    await waitFor(() => rowsOf('stepSubmitSucc').length === 1)
    await flush(6)
    expect(rowsOf('stepChange')[0].data.step).toBe(2)
    expect(rowsOf('stepSubmitSucc')).toHaveLength(1)

    const finishButton = footerButtons().find((btn) => (btn.textContent || '').includes('完成'))
    expect(finishButton).toBeTruthy()
    finishButton!.click()
    await waitFor(() => rowsOf('submitSucc').length === 1)
    await flush(6)
    expect(rowsOf('finished')).toHaveLength(1)
    expect(rowsOf('finished')[0].data.name).toBe('Alice')
    expect(rowsOf('submitSucc')[0].data.result).toEqual({ saved: true })
    expect(rowsOf('submitFail')).toHaveLength(0)
    expect(rowsOf('stepSubmitFail')).toHaveLength(0)

    // stepSubmitFail / submitFail paths
    captured.length = 0
    const stepFail = mount(
      {
        type: 'wizard',
        id: 'wizard-step-fail',
        api: '/api/wizard/finish-fail',
        steps: [
          { title: '第一步', api: '/api/wizard/step-fail', body: [{ type: 'input-text', name: 'name', label: '姓名' }] },
          { title: '第二步', body: [] },
        ],
        onEvent: {
          stepSubmitFail: { actions: [{ actionType: 'bComboCapture', tag: 'stepSubmitFail' }] },
          stepChange: { actions: [{ actionType: 'bComboCapture', tag: 'stepChange' }] },
        },
      },
      { env: { fetcher } },
    )
    await flush()
    const failNext = Array.from(stepFail.host.querySelectorAll<HTMLElement>('.vamis-wizard__footer button'))
      .find((btn) => (btn.textContent || '').includes('下一步'))
    failNext!.click()
    await waitFor(() => rowsOf('stepSubmitFail').length === 1)
    await flush(4)
    expect(rowsOf('stepSubmitFail')[0].data.error.msg).toBe('bad')
    expect(rowsOf('stepChange')).toHaveLength(0)

    captured.length = 0
    const finalFail = mount(
      {
        type: 'wizard',
        id: 'wizard-final-fail',
        api: '/api/wizard/finish-fail',
        steps: [{ title: '第一步', body: [{ type: 'input-text', name: 'name', label: '姓名' }] }],
        onEvent: {
          finished: { actions: [{ actionType: 'bComboCapture', tag: 'finished' }] },
          submitFail: { actions: [{ actionType: 'bComboCapture', tag: 'submitFail' }] },
        },
      },
      { env: { fetcher } },
    )
    await flush()
    const finishFail = Array.from(finalFail.host.querySelectorAll<HTMLElement>('.vamis-wizard__footer button'))
      .find((btn) => (btn.textContent || '').includes('完成'))
    finishFail!.click()
    await waitFor(() => rowsOf('submitFail').length === 1)
    await flush(4)
    expect(rowsOf('finished')).toHaveLength(1)
    expect(rowsOf('submitFail')[0].data.error.msg).toBe('bad')
  }, 60000)
})
