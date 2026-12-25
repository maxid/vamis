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
  env: Record<string, unknown> = {},
  data?: Record<string, unknown>,
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, data ? { data } : undefined, {
    notify: () => {},
    ...env,
  } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 6) {
  for (let i = 0; i < times; i++) {
    await nextTick()
    await Promise.resolve()
  }
}

async function waitFor(check: () => boolean, timeout = 5000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 15))
    await nextTick()
  }
  throw new Error('waitFor timeout')
}

function messages(notify: ReturnType<typeof vi.fn>) {
  return notify.mock.calls.map((call) => [call[0], String(call[1])] as const)
}

describe('shared action host propagation', () => {
  it('runs Table itemAction with row/event data and skips hidden actions', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'table',
        source: '$items',
        columns: [{ name: 'name', label: 'Name' }],
        itemAction: {
          actionType: 'toast',
          msg: 'row:${name}:${index}:${event.type}',
        },
      },
      { notify },
      { items: [{ id: 1, name: 'Ada' }] },
    )
    await flush()
    host.querySelector('tbody tr')!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await waitFor(() => messages(notify).some(([, msg]) => msg === 'row:Ada:0:click'))

    const hidden = mount(
      {
        type: 'table',
        source: '$items',
        columns: [{ name: 'name', label: 'Name' }],
        itemAction: {
          actionType: 'toast',
          msg: 'hidden',
          visibleOn: '${false}',
        },
      },
      { notify },
      { items: [{ id: 1, name: 'Ada' }] },
    )
    await flush()
    ;(hidden.host.querySelector('tbody tr') as HTMLElement).click()
    await flush()
    expect(messages(notify).some(([, msg]) => msg === 'hidden')).toBe(false)
  })

  it('lets Table rowClick preventDefault block itemAction', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'table',
        source: '$items',
        columns: [{ name: 'name', label: 'Name' }],
        itemAction: { actionType: 'toast', msg: 'item-action' },
        onEvent: {
          rowClick: {
            actions: [
              { actionType: 'toast', msg: 'row-click:${item.name}' },
              { actionType: 'toast', msg: 'stop', preventDefault: true },
            ],
          },
        },
      },
      { notify },
      { items: [{ id: 1, name: 'Ada' }] },
    )
    await flush()
    ;(host.querySelector('tbody tr') as HTMLElement).click()
    await waitFor(() => messages(notify).some(([, msg]) => msg === 'row-click:Ada'))
    await flush()
    expect(messages(notify).some(([, msg]) => msg === 'item-action')).toBe(false)
  })

  it('runs List itemAction but lets itemClick override it', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'list',
        listItem: { title: '${name}' },
        itemAction: { actionType: 'toast', msg: 'list:${name}' },
      },
      { notify },
      { items: [{ id: 1, name: 'Ada' }] },
    )
    await flush()
    host.querySelector<HTMLElement>('.vamis-list__item')!.click()
    await waitFor(() => messages(notify).some(([, msg]) => msg === 'list:Ada'))

    const withEvent = mount(
      {
        type: 'list',
        listItem: { title: '${name}' },
        itemAction: { actionType: 'toast', msg: 'item-action' },
        onEvent: { itemClick: { actions: [{ actionType: 'toast', msg: 'item-click:${item.data.name}' }] } },
      },
      { notify },
      { items: [{ id: 1, name: 'Ada' }] },
    )
    await flush()
    withEvent.host.querySelector<HTMLElement>('.vamis-list__item')!.click()
    await waitFor(() => messages(notify).some(([, msg]) => msg === 'item-click:Ada'))
    await flush()
    expect(messages(notify).some(([, msg]) => msg === 'item-action')).toBe(false)
  })

  it('makes Card itemAction win over checkOnItemClick and rowClick', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'cards',
        selectable: true,
        checkOnItemClick: true,
        source: '$items',
        card: {
          header: { title: '${name}' },
          itemAction: { actionType: 'toast', msg: 'card:${name}:${event.type}' },
        },
        onEvent: { rowClick: { actions: [{ actionType: 'toast', msg: 'row-click' }] } },
      },
      { notify },
      { items: [{ id: 1, name: 'Ada' }] },
    )
    await flush()
    host.querySelector<HTMLElement>('.vamis-card')!.click()
    await waitFor(() => messages(notify).some(([, msg]) => msg === 'card:Ada:click'))
    await flush()
    expect(messages(notify).some(([, msg]) => msg === 'row-click')).toBe(false)
    expect(
      host.querySelector('.vamis-card-toolbar [data-slot="checkbox"]')?.getAttribute('aria-checked'),
    ).toBe('false')
  })

  it('fires Cards rowClick and selection when Card has no itemAction', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'cards',
        selectable: true,
        checkOnItemClick: true,
        source: '$items',
        card: { header: { title: '${name}' } },
        onEvent: { rowClick: { actions: [{ actionType: 'toast', msg: 'row-click:${item.id}' }] } },
      },
      { notify },
      { items: [{ id: 1, name: 'Ada' }] },
    )
    await flush()
    host.querySelector<HTMLElement>('.vamis-card')!.click()
    await waitFor(() => messages(notify).some(([, msg]) => msg === 'row-click:1'))
    expect(
      host.querySelector('.vamis-card-toolbar [data-slot="checkbox"]')?.getAttribute('aria-checked'),
    ).toBe('true')
  })

  it('propagates CRUD itemAction / rowClick for hand-written table rows', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'crud',
        syncLocation: false,
        columns: [{ name: 'name', label: 'Name' }],
        itemAction: { actionType: 'toast', msg: 'crud:${name}:${index}:${event.type}' },
      },
      { notify },
      { items: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Bob' }] },
    )
    await flush()
    host.querySelectorAll<HTMLElement>('tbody tr')[1]!.click()
    await waitFor(() => messages(notify).some(([, msg]) => msg === 'crud:Bob:1:click'))

    const prevented = mount(
      {
        type: 'crud',
        syncLocation: false,
        columns: [{ name: 'name', label: 'Name' }],
        itemAction: { actionType: 'toast', msg: 'item-action' },
        onEvent: {
          rowClick: {
            actions: [
              { actionType: 'toast', msg: 'row-click:${item.name}' },
              { actionType: 'toast', msg: 'stop', preventDefault: true },
            ],
          },
        },
      },
      { notify },
      { items: [{ id: 1, name: 'Ada' }] },
    )
    await flush()
    ;(prevented.host.querySelector('tbody tr') as HTMLElement).click()
    await waitFor(() => messages(notify).some(([, msg]) => msg === 'row-click:Ada'))
    await flush()
    expect(messages(notify).some(([, msg]) => msg === 'item-action')).toBe(false)
  })

  it('propagates CRUD list mode itemAction without breaking synchronous picker selection', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'crud',
        mode: 'list',
        syncLocation: false,
        columns: [{ name: 'name', label: 'Name' }],
        itemAction: { actionType: 'toast', msg: 'crud-list:${name}' },
      },
      { notify },
      { items: [{ id: 1, name: 'Ada' }] },
    )
    await flush()
    host.querySelector<HTMLElement>('.vamis-crud-list-item')!.click()
    await waitFor(() => messages(notify).some(([, msg]) => msg === 'crud-list:Ada'))
  })

  it('propagates CRUD rowClick to cards mode', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'crud',
        mode: 'cards',
        syncLocation: false,
        columns: [{ name: 'name', label: 'Name' }],
        card: { header: { title: '${name}' } },
        onEvent: {
          rowClick: { actions: [{ actionType: 'toast', msg: 'cards-row:${item.name}' }] },
        },
      },
      { notify },
      { items: [{ id: 1, name: 'Ada' }] },
    )
    await flush()
    host.querySelector<HTMLElement>('.vamis-card')!.click()
    await waitFor(() => messages(notify).some(([, msg]) => msg === 'cards-row:Ada'))
  })

  it('keeps operation visibleOn / disabledOn on the shared SchemaRenderer host', async () => {
    const notify = vi.fn()
    const fetcher = vi.fn(async () => ({ status: 0, msg: 'ok', data: {} }))
    const { host } = mount(
      {
        type: 'crud',
        syncLocation: false,
        columns: [
          { name: 'name', label: 'Name' },
          {
            type: 'operation',
            label: '操作',
            buttons: [
              {
                type: 'button',
                label: '隐藏',
                visibleOn: '${false}',
                actionType: 'ajax',
                api: '/api/hidden',
              },
              {
                type: 'button',
                label: '禁用',
                disabledOn: '${true}',
                actionType: 'ajax',
                api: '/api/disabled',
              },
              {
                type: 'button',
                label: '执行',
                actionType: 'ajax',
                api: { url: '/api/op', messages: { success: 'api-ok' } },
                messages: { success: 'action-ok' },
              },
            ],
          },
        ],
      },
      { notify, fetcher },
      { items: [{ id: 1, name: 'Ada' }] },
    )
    await flush()
    const labels = [...host.querySelectorAll('tbody button')].map((b) => (b.textContent || '').trim())
    expect(labels).not.toContain('隐藏')
    const disabled = [...host.querySelectorAll<HTMLButtonElement>('tbody button')].find(
      (b) => (b.textContent || '').trim() === '禁用',
    )!
    expect(disabled.disabled).toBe(true)
    disabled.click()
    await flush()
    expect(fetcher).not.toHaveBeenCalled()
    const run = [...host.querySelectorAll<HTMLButtonElement>('tbody button')].find(
      (b) => (b.textContent || '').trim() === '执行',
    )!
    run.click()
    await waitFor(() => messages(notify).some(([, msg]) => msg === 'api-ok'))
    expect(messages(notify).some(([, msg]) => msg === 'action-ok')).toBe(false)
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('opens action feedback after ajax success', async () => {
    const notify = vi.fn()
    const fetcher = vi.fn(async () => ({ status: 0, msg: 'saved', data: {} }))
    const { host } = mount(
      {
        type: 'table',
        source: '$items',
        columns: [{ name: 'name', label: 'Name' }],
        itemAction: {
          actionType: 'ajax',
          api: '/api/save',
          feedback: { title: '完成', body: '已保存 ${name}' },
        },
      },
      { notify, fetcher },
      { items: [{ id: 1, name: 'Ada' }] },
    )
    await flush()
    ;(host.querySelector('tbody tr') as HTMLElement).click()
    await waitFor(() =>
      [...document.querySelectorAll('[role="dialog"]')].some((el) =>
        (el.textContent || '').includes('已保存 Ada'),
      ),
    )
    expect(messages(notify).some(([level, msg]) => level === 'success' && msg === 'saved')).toBe(
      true,
    )
  })
})
