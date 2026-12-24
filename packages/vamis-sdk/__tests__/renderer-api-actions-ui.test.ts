import { defineComponent, h, nextTick, onBeforeUnmount } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  registerRenderer,
  unRegisterRenderer,
  useData,
  useRendererApi,
  useScoped,
  type RendererApi,
  type ScopedComponent,
} from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []
const registeredTypes: string[] = []
let probe: {
  api?: RendererApi
  reload?: ReturnType<typeof vi.fn>
  component?: ScopedComponent
} = {}

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  for (const type of registeredTypes.splice(0)) unRegisterRenderer(type)
  document.body.innerHTML = ''
  probe = {}
})

function mount(schema: unknown, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, env)
  mounts.push(scoped)
  return { host, scoped }
}

function clickLabel(host: HTMLElement, label: string) {
  const button = [...host.querySelectorAll<HTMLButtonElement>('button')].find(
    (item) => item.textContent?.trim() === label,
  )
  if (!button) throw new Error(`missing button ${label}`)
  button.click()
}

function toastMessages(notify: ReturnType<typeof vi.fn>, prefix: string) {
  return notify.mock.calls
    .filter(([, msg]) => typeof msg === 'string' && msg.startsWith(prefix))
    .map(([, msg]) => msg)
}

function registerProbe(type: string) {
  const Probe = defineComponent({
    props: { schema: { type: Object, required: true } },
    setup(props) {
      const api = useRendererApi()
      const scoped = useScoped()
      const data = useData()
      probe.api = api
      probe.reload = vi.fn()
      const schema = props.schema as { id?: string; name?: string }
      const id = schema.id || schema.name || ''
      probe.component = { id: id || undefined, name: id, reload: probe.reload }
      scoped?.register(probe.component)
      onBeforeUnmount(() => scoped?.unregister(probe.component as ScopedComponent))
      return () => h('div', { class: 'd7-probe' }, JSON.stringify(data.value))
    },
  })
  registerRenderer({ type, component: Probe })
  registeredTypes.push(type)
}

describe('RendererApi injection', () => {
  it('provides dispatch / reload / setData / doAction / component to renderers', async () => {
    registerProbe('d7-probe-a')
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'page',
        id: 'page-d7',
        body: [
          {
            type: 'd7-probe-a',
            id: 'probe-1',
            onEvent: {
              change: {
                actions: [{ actionType: 'toast', msg: 'probe:${event.data.value}' }],
              },
            },
          },
        ],
      },
      { notify },
    )
    await nextTick()
    expect(probe.api).toBeTruthy()

    const event = await probe.api!.dispatch('change', { value: 'hello' })
    expect(event.type).toBe('change')
    expect(event.prevented).toBe(false)
    expect(notify).toHaveBeenCalledWith('info', 'probe:hello', expect.any(Object))

    await probe.api!.reload({ q: 1 })
    expect(probe.reload).toHaveBeenCalledWith({ q: 1 })

    await probe.api!.doAction({ actionType: 'toast', msg: 'via-doAction' })
    expect(notify).toHaveBeenCalledWith('info', 'via-doAction', expect.any(Object))

    probe.api!.setData({ added: 7 })
    await nextTick()
    expect(host.querySelector('.d7-probe')?.textContent).toContain('"added":7')

    expect(probe.api!.component('probe-1')).toBe(probe.component)
  })

  it('routes host DOM events through the same dispatch without double firing', async () => {
    registerProbe('d7-probe-b')
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'd7-probe-b',
            id: 'probe-2',
            onEvent: {
              click: { actions: [{ actionType: 'toast', msg: 'host-click' }] },
            },
          },
        ],
      },
      { notify },
    )
    await nextTick()
    host.querySelector<HTMLElement>('.d7-probe')!.click()
    await vi.waitFor(() => expect(toastMessages(notify, 'host-click')).toEqual(['host-click']))
  })

  it('dispatch respects preventDefault from onEvent actions', async () => {
    registerProbe('d7-probe-c')
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'd7-probe-c',
          id: 'probe-3',
          onEvent: {
            change: { actions: [{ actionType: 'toast', msg: 'blocked', preventDefault: true }] },
          },
        },
      ],
    })
    await nextTick()
    const event = await probe.api!.dispatch('change', { value: 'x' })
    expect(event.prevented).toBe(true)
    expect(host.querySelector('.d7-probe')).toBeTruthy()
  })
})

describe('Collapse component actions', () => {
  const panelEvents = (id: string) => ({
    change: { actions: [{ actionType: 'toast', msg: `${id}-change:\${event.data.collapsed}` }] },
    collapse: { actions: [{ actionType: 'toast', msg: `${id}-collapse` }] },
    expand: { actions: [{ actionType: 'toast', msg: `${id}-expand` }] },
  })

  it('toggles through click and expand/collapse actions with single events', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'button',
            label: '展开2',
            onEvent: { click: { actions: [{ actionType: 'expand', componentId: 'panel-2' }] } },
          },
          {
            type: 'button',
            label: '收起1',
            onEvent: { click: { actions: [{ actionType: 'collapse', componentId: 'panel-1' }] } },
          },
          {
            type: 'button',
            label: '展开3',
            onEvent: { click: { actions: [{ actionType: 'expand', componentId: 'panel-3' }] } },
          },
          {
            type: 'collapse-group',
            id: 'group-1',
            activeKey: ['1'],
            body: [
              { type: 'collapse', id: 'panel-1', key: '1', header: '标题1', body: '内容1', onEvent: panelEvents('p1') },
              { type: 'collapse', id: 'panel-2', key: '2', header: '标题2', body: '内容2', onEvent: panelEvents('p2') },
              {
                type: 'collapse',
                id: 'panel-3',
                key: '3',
                header: '标题3',
                body: '内容3',
                disabled: true,
                onEvent: panelEvents('p3'),
              },
            ],
            onEvent: {
              change: {
                actions: [{ actionType: 'toast', msg: 'group-change:${event.data.collapseId}:${event.data.collapsed}' }],
              },
            },
          },
        ],
      },
      { notify },
    )
    await nextTick()
    const headers = [...host.querySelectorAll<HTMLButtonElement>('.vamis-collapse__header')]
    expect(headers.map((el) => el.getAttribute('aria-expanded'))).toEqual(['true', 'false', 'false'])

    // Click panel-1 header: change + collapse + group change, each exactly once.
    headers[0].click()
    await vi.waitFor(() => expect(toastMessages(notify, 'group-change')).toEqual(['group-change:1:true']))
    expect(toastMessages(notify, 'p1-change')).toEqual(['p1-change:true'])
    expect(toastMessages(notify, 'p1-collapse')).toEqual(['p1-collapse'])
    expect(headers[0].getAttribute('aria-expanded')).toBe('false')

    // Action expand on a closed panel: same single-event contract.
    clickLabel(host, '展开2')
    await vi.waitFor(() =>
      expect(toastMessages(notify, 'group-change')).toEqual(['group-change:1:true', 'group-change:2:false']),
    )
    expect(toastMessages(notify, 'p2-change')).toEqual(['p2-change:false'])
    expect(toastMessages(notify, 'p2-expand')).toEqual(['p2-expand'])
    expect(headers[1].getAttribute('aria-expanded')).toBe('true')

    // Disabled panel ignores the action without emitting events.
    clickLabel(host, '展开3')
    await nextTick()
    expect(headers[2].getAttribute('aria-expanded')).toBe('false')
    expect(toastMessages(notify, 'p3-')).toEqual([])

    // Collapsing an already collapsed panel is a no-op (Amis changeCollapsedState).
    clickLabel(host, '收起1')
    await nextTick()
    expect(toastMessages(notify, 'p1-')).toEqual(['p1-change:true', 'p1-collapse'])
    expect(toastMessages(notify, 'group-change').length).toBe(2)
  })

  it('supports standalone expand/collapse actions and blocked change events', async () => {
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'button',
            label: '展开',
            onEvent: { click: { actions: [{ actionType: 'expand', componentId: 'standalone' }] } },
          },
          {
            type: 'button',
            label: '收起',
            onEvent: { click: { actions: [{ actionType: 'collapse', componentId: 'standalone' }] } },
          },
          {
            type: 'collapse',
            id: 'standalone',
            header: '独立面板',
            body: '内容',
            active: true,
            onEvent: {
              change: { actions: [{ actionType: 'toast', msg: 'standalone:${event.data.collapsed}' }] },
            },
          },
        ],
      },
      { notify },
    )
    await nextTick()
    const header = host.querySelector<HTMLButtonElement>('.vamis-collapse__header')!
    const wrapper = host.querySelector<HTMLElement>('.vamis-collapse__wrapper')!
    expect(header.getAttribute('aria-expanded')).toBe('true')

    clickLabel(host, '收起')
    await vi.waitFor(() => expect(header.getAttribute('aria-expanded')).toBe('false'))
    expect(toastMessages(notify, 'standalone:')).toEqual(['standalone:true'])
    await vi.waitFor(() => expect(wrapper.classList.contains('is-collapsed')).toBe(true))

    clickLabel(host, '收起')
    await nextTick()
    expect(toastMessages(notify, 'standalone:')).toEqual(['standalone:true'])

    clickLabel(host, '展开')
    await vi.waitFor(() => expect(header.getAttribute('aria-expanded')).toBe('true'))
    expect(toastMessages(notify, 'standalone:')).toEqual(['standalone:true', 'standalone:false'])
    await vi.waitFor(() => expect(wrapper.classList.contains('is-collapsed')).toBe(false))

    // Clicking the header itself is also a single dispatch.
    header.click()
    await vi.waitFor(() => expect(header.getAttribute('aria-expanded')).toBe('false'))
    expect(toastMessages(notify, 'standalone:')).toEqual([
      'standalone:true',
      'standalone:false',
      'standalone:true',
    ])
  })

  it('does not change state when change / collapse events prevent default', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'collapse',
          id: 'blocked-panel',
          header: '阻止面板',
          body: '内容',
          active: true,
          onEvent: {
            change: { actions: [{ actionType: 'toast', msg: 'blocked', preventDefault: true }] },
          },
        },
      ],
    })
    await nextTick()
    const header = host.querySelector<HTMLButtonElement>('.vamis-collapse__header')!
    header.click()
    await nextTick()
    expect(header.getAttribute('aria-expanded')).toBe('true')
  })
})
