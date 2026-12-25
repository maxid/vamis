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
    expect(home?.closest('.vamis-nav__item')?.classList.contains('is-active')).toBe(true)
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
      navButton('第二组-1', host)?.closest('.vamis-nav__item')?.classList.contains('is-active'),
    ).toBe(true)

    click(navButton('首页', host))
    await vi.waitFor(() => expect(jumpTo).toHaveBeenCalledWith('/home', undefined))
  })

  it('loads deferred children once and reports loaded', async () => {
    let resolveFetch!: (value: unknown) => void
    const fetcher = vi.fn(
      (_api?: { url?: string }) =>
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

    const nav = scoped.getComponentById('asideNav') as { doAction?: (action: unknown) => unknown } | undefined
    expect(nav?.doAction).toBeTruthy()

    await nav?.doAction?.({ actionType: 'updateItems', args: { value: '分组 A' } })
    await nextTick()
    expect(navLabels(host)).toEqual(['A-1'])

    await nav?.doAction?.({ actionType: 'reset' })
    await nextTick()
    expect(navLabels(host)).toEqual(['分组 A', '分组 B'])
  })

  it('collapses long child lists with link overflow and expands all after click', async () => {
    const { host } = mount(
      {
        type: 'page',
        body: {
          type: 'nav',
          stacked: true,
          links: [
            {
              label: 'Parent',
              unfolded: true,
              overflow: { enable: true },
              children: [
                { label: 'C1' },
                { label: 'C2' },
                { label: 'C3' },
                { label: 'C4' },
                { label: 'C5' },
              ],
            },
          ],
        },
      },
    )

    await nextTick()
    expect(navLabels(host)).toEqual(['Parent', 'C1', 'C2', ''])
    const overflow = host.querySelector<HTMLElement>('.vamis-nav__item--overflow .vamis-nav__link')
    expect(overflow).toBeTruthy()
    click(overflow)
    await vi.waitFor(() =>
      expect(navLabels(host)).toEqual(['Parent', 'C1', 'C2', 'C3', 'C4', 'C5']),
    )
    expect(host.querySelector('.vamis-nav__item--overflow')).toBeNull()
  })

  it('supports collapsed rendering, the collapse action and the collapsed event', async () => {
    const notify = vi.fn()
    const { host, scoped } = mount(
      {
        type: 'page',
        body: {
          type: 'nav',
          id: 'navCol',
          stacked: true,
          collapsed: true,
          onEvent: {
            collapsed: {
              actions: [{ actionType: 'toast', args: { msg: '折叠:${event.data.collapsed}' } }],
            },
          },
          links: [
            { label: 'Home', icon: 'fa fa-home' },
            { label: 'Docs', children: [{ label: 'Sub' }] },
          ],
        },
      },
      { notify },
    )

    await nextTick()
    expect(host.querySelector('.vamis-nav')?.classList.contains('vamis-nav--collapsed')).toBe(true)
    expect(navLabels(host)).toEqual(['', 'D'])
    expect(notify).not.toHaveBeenCalled()

    const nav = scoped.getComponentById('navCol') as { doAction?: (action: unknown) => unknown } | undefined
    await nav?.doAction?.({ actionType: 'collapse', args: { value: false } })
    await vi.waitFor(() =>
      expect(notify.mock.calls.map((call) => call[1])).toContain('折叠:false'),
    )
    expect(host.querySelector('.vamis-nav')?.classList.contains('vamis-nav--collapsed')).toBe(false)
    expect(navLabels(host)).toEqual(['Home', 'Docs'])
  })

  it('filters links with searchConfig.matchFunc after typing', async () => {
    const { host } = mount(
      {
        type: 'page',
        body: {
          type: 'nav',
          stacked: true,
          searchable: true,
          searchConfig: { matchFunc: 'return link.searchKey === keyword;' },
          links: [
            { label: 'Nav 1', searchKey: '1' },
            {
              label: 'Nav 2',
              searchKey: '2',
              children: [
                {
                  label: 'Nav 2-1',
                  searchKey: '2-1',
                  children: [{ label: 'Nav 2-1-1', searchKey: '2-1-1' }],
                },
              ],
            },
            { label: 'Nav 3', searchKey: '3' },
          ],
        },
      },
      { trusted: true },
    )

    await nextTick()
    const input = host.querySelector<HTMLInputElement>('.vamis-searchbox__input')
    expect(input).toBeTruthy()
    if (!input) return
    input.value = '2-1'
    input.dispatchEvent(new Event('input'))
    await vi.waitFor(
      () => expect(navLabels(host)).toEqual(['Nav 2', 'Nav 2-1', 'Nav 2-1-1']),
      { timeout: 1500 },
    )
  })

  it('renders itemBadge and itemActions with each link as context data', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'nav',
        stacked: true,
        itemBadge: {
          mode: 'text',
          text: '${hot}',
          visibleOn: 'this.hot',
        },
        itemActions: [{ type: 'tpl', tpl: 'ACT:${label}' }],
        links: [
          { label: 'A', hot: 'HOT' },
          { label: 'B' },
        ],
      },
    })

    await nextTick()
    expect(host.querySelectorAll('[data-vamis-badge]').length).toBe(1)
    expect(host.querySelector('[data-vamis-badge]')?.textContent).toContain('HOT')
    const extras = [...host.querySelectorAll('.vamis-nav__extra')].map((el) => el.textContent?.trim())
    expect(extras).toEqual(['ACT:A', 'ACT:B'])
  })

  it('shows disabledTip in a tooltip bubble instead of a native title', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'nav',
        links: [{ label: 'Disabled', disabled: true, disabledTip: '不可点击' }],
      },
    })

    await nextTick()
    const item = host.querySelector<HTMLElement>('.vamis-nav__item')
    expect(item?.querySelector('.vamis-nav__link')?.getAttribute('title')).toBe('Disabled')
    item?.dispatchEvent(new MouseEvent('mouseenter'))
    await nextTick()
    await nextTick()
    const tooltip = document.body.querySelector('.vamis-tooltip')
    expect(tooltip?.textContent).toContain('不可点击')
  })

  it('uses the current URL for automatic active state', async () => {
    window.history.replaceState({}, '', '/navtest?tab=2')
    try {
      const { host } = mount({
        type: 'page',
        body: {
          type: 'nav',
          links: [
            { label: 'Other', to: '/other' },
            { label: 'Current', to: '/navtest?tab=2' },
          ],
        },
      })
      await nextTick()
      expect(
        navButton('Current', host)?.closest('.vamis-nav__item')?.classList.contains('is-active'),
      ).toBe(true)
      expect(
        navButton('Other', host)?.closest('.vamis-nav__item')?.classList.contains('is-active'),
      ).toBe(false)
    } finally {
      window.history.replaceState({}, '', '/')
    }
  })

  it('opens panel mode popups on hover with grouped third-level links', async () => {
    const { host } = mount({
      type: 'page',
      body: {
        type: 'nav',
        stacked: false,
        mode: 'panel',
        links: [
          {
            label: 'P',
            children: [
              { label: 'Group A', children: [{ label: 'Leaf A1' }, { label: 'Leaf A2' }] },
              { label: 'Group B' },
            ],
          },
        ],
      },
    })

    await nextTick()
    expect(document.body.querySelector('.vamis-nav__panel-wrapper')).toBeNull()
    host.querySelector<HTMLElement>('.vamis-nav__item')?.dispatchEvent(new MouseEvent('mouseenter'))
    await vi.waitFor(() =>
      expect(document.body.querySelector('.vamis-nav__panel-wrapper')).toBeTruthy(),
    )
    const wrapper = document.body.querySelector('.vamis-nav__panel-wrapper')
    expect(wrapper?.textContent).toContain('Group A')
    expect(wrapper?.textContent).toContain('Leaf A1')
    expect(wrapper?.textContent).toContain('Leaf A2')
    expect(wrapper?.textContent).toContain('Group B')
  })
})
