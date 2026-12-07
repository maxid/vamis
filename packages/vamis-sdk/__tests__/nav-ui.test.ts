import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import 'vamis'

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

function click(element: Element | null) {
  if (!(element instanceof HTMLElement)) throw new Error('element not found')
  element.click()
}

function navButtons(root: ParentNode = document) {
  return [...root.querySelectorAll<HTMLElement>('.vamis-nav__link')]
}

function navButton(label: string, root: ParentNode = document) {
  return navButtons(root).find((button) => (button.textContent || '').trim() === label) || null
}

function navLabels(root: ParentNode = document) {
  return navButtons(root).map((button) => (button.textContent || '').trim())
}

describe('Nav interactions', () => {
  it('renders active state and indentation, then toggles nested children', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'nav',
        links: [
          { label: '首页', to: '/home', active: true },
          {
            label: '文档',
            children: [{ label: '组件', children: [{ label: '导航' }] }],
          },
        ],
      },
    })

    await nextTick()
    const home = navButton('首页', host)
    expect(home?.parentElement?.classList.contains('is-active')).toBe(true)
    expect(home?.style.paddingLeft).toBe('16px')
    expect(navLabels(host)).toEqual(['首页', '文档'])
    expect(navButton('组件', host)).toBeNull()

    click(navButton('文档', host))
    await vi.waitFor(() =>
      expect(navButton('文档', host)?.getAttribute('aria-expanded')).toBe('true'),
    )
    const docs = navButton('文档', host)
    expect(docs?.querySelector('.vamis-nav__arrow')?.classList.contains('is-open')).toBe(true)
    expect(navButton('组件', host)?.style.paddingLeft).toBe('32px')

    click(navButton('组件', host))
    await vi.waitFor(() => expect(navButton('导航', host)?.style.paddingLeft).toBe('48px'))

    click(navButton('文档', host))
    await vi.waitFor(() => expect(navButton('组件', host)).toBeNull())
  })

  it('fires click, toggled and change, and only jumps for links with to', async () => {
    const notify = vi.fn()
    const jumpTo = vi.fn()
    const { host } = mount(
      {
        type: 'page',
        body: {
          type: 'nav',
          onEvent: {
            click: {
              actions: [{ actionType: 'toast', args: { msg: '点击:${event.data.item.label}' } }],
            },
            change: {
              actions: [{ actionType: 'toast', args: { msg: '选中:${event.data.value.length}' } }],
            },
            toggled: {
              actions: [{ actionType: 'toast', args: { msg: '展开:${event.data.open}' } }],
            },
          },
          links: [
            { label: '第二组', to: '/second', children: [{ label: '第二组-1' }] },
            { label: '首页', to: '/home' },
          ],
        },
      },
      { notify, jumpTo },
    )

    await nextTick()
    click(navButton('第二组', host))
    await vi.waitFor(() =>
      expect(notify.mock.calls.map((call) => call[1])).toEqual(['点击:第二组', '展开:true']),
    )
    expect(jumpTo).not.toHaveBeenCalled()
    expect(navButton('第二组-1', host)).toBeTruthy()

    click(navButton('第二组-1', host))
    await vi.waitFor(() =>
      expect(notify.mock.calls.map((call) => call[1])).toEqual([
        '点击:第二组',
        '展开:true',
        '点击:第二组-1',
        '选中:1',
      ]),
    )
    expect(jumpTo).not.toHaveBeenCalled()
    expect(
      navButton('第二组-1', host)?.parentElement?.classList.contains('is-active'),
    ).toBe(true)

    click(navButton('首页', host))
    await vi.waitFor(() => expect(jumpTo).toHaveBeenCalledWith('/home', undefined))
  })

  it('loads deferred children once and reports loaded', async () => {
    let resolveFetch!: (value: unknown) => void
    const fetcher = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        }),
    )
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'page',
        body: {
          type: 'nav',
          deferApi: '/api/nav/children?parentId=${value}',
          onEvent: {
            loaded: {
              actions: [{ actionType: 'toast', args: { msg: '加载:${event.data.item.label}' } }],
            },
          },
          links: [{ label: '懒加载', value: 'lazy', defer: true }],
        },
      },
      { fetcher, notify },
    )

    await nextTick()
    click(navButton('懒加载', host))
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1))
    expect(fetcher.mock.calls[0]?.[0]).toMatchObject({
      url: '/api/nav/children?parentId=lazy',
    })
    await vi.waitFor(() =>
      expect(navButton('懒加载', host)?.querySelector('.vamis-nav__spinner')).toBeTruthy(),
    )

    resolveFetch({
      status: 0,
      msg: '',
      data: { links: [{ label: '子项', value: 'child' }] },
    })
    await vi.waitFor(() => expect(navButton('子项', host)).toBeTruthy())
    expect(notify.mock.calls.map((call) => call[1])).toContain('加载:懒加载')
    expect(navButton('懒加载', host)?.getAttribute('aria-expanded')).toBe('true')

    click(navButton('懒加载', host))
    await vi.waitFor(() => expect(navButton('子项', host)).toBeNull())
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('loads links from source', async () => {
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: '',
      data: { links: [{ label: '远端 A' }, { label: '远端 B' }] },
    }))
    const { host } = mount(
      {
        type: 'page',
        body: { type: 'nav', source: '/api/nav' },
      },
      { fetcher },
    )

    await nextTick()
    await vi.waitFor(() => expect(navLabels(host)).toEqual(['远端 A', '远端 B']))
  })

  it('updates and resets items through component actions', async () => {
    const { host, scoped } = mount({
      type: 'page',
      body: {
        type: 'nav',
        id: 'asideNav',
        links: [
          { label: '分组 A', value: 'a', children: [{ label: 'A-1', value: 'a1' }] },
          { label: '分组 B', value: 'b', children: [{ label: 'B-1', value: 'b1' }] },
        ],
      },
    })

    await nextTick()
    expect(navLabels(host)).toEqual(['分组 A', '分组 B'])

    const nav = scoped.getComponentById('asideNav')
    expect(nav?.doAction).toBeTruthy()

    await nav?.doAction?.({ actionType: 'updateItems', args: { value: '分组 A' } })
    await nextTick()
    expect(navLabels(host)).toEqual(['A-1'])

    await nav?.doAction?.({ actionType: 'reset' })
    await nextTick()
    expect(navLabels(host)).toEqual(['分组 A', '分组 B'])
  })
})
