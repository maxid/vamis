import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mountInClip(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, {
    type: 'container',
    className: 'overlay-preview-clip',
    style: { overflow: 'clip' },
    body: schema,
  })
  mounts.push(scoped)
  return host
}

describe('PopOver portal contract', () => {
  it('teleports NestedSelect menus outside clipped ancestors', async () => {
    const host = mountInClip({
      type: 'nested-select',
      name: 'city',
      options: [
        {
          label: '浙江',
          value: 'zj',
          children: [{ label: '杭州', value: 'hz' }],
        },
      ],
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('button')?.click()
    const menu = await vi.waitFor(() => {
      const next = document.querySelector<HTMLElement>('.vamis-overlay .vamis-nested-select__menu')
      expect(next).toBeTruthy()
      return next!
    })
    expect(menu.closest('.overlay-preview-clip')).toBeNull()
  })

  it('teleports Table2 selection menus outside clipped ancestors', async () => {
    const host = mountInClip({
      type: 'table2',
      items: [{ id: 1, name: 'A' }],
      columns: [{ name: 'name', label: '名称' }],
      selectable: true,
      rowSelection: {
        selectedRowKeys: [1],
        selections: [{ key: 'all', text: '全选' }],
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-table2-selection-btn')?.click()
    const menu = await vi.waitFor(() => {
      const next = document.querySelector<HTMLElement>('.vamis-overlay .vamis-table2-selection-menu')
      expect(next).toBeTruthy()
      return next!
    })
    expect(menu.closest('.overlay-preview-clip')).toBeNull()
  })

  it('teleports Breadcrumb dropdowns outside clipped ancestors', async () => {
    const host = mountInClip({
      type: 'breadcrumb',
      items: [
        {
          label: '更多',
          dropdown: [{ label: '首页', href: '/' }],
        },
      ],
    })

    await nextTick()
    host.querySelector<HTMLElement>('.vamis-breadcrumb__caret')?.click()
    const menu = await vi.waitFor(() => {
      const next = document.querySelector<HTMLElement>('.vamis-overlay .vamis-breadcrumb__dropdown')
      expect(next).toBeTruthy()
      return next!
    })
    expect(menu.closest('.overlay-preview-clip')).toBeNull()
  })

  it('teleports Static quickEdit popovers outside clipped ancestors', async () => {
    const host = mountInClip({
      type: 'form',
      body: {
        type: 'static',
        name: 'static',
        label: '静态展示',
        value: 'aaa',
        quickEdit: { type: 'number' },
      },
    })

    await nextTick()
    host.querySelector<HTMLButtonElement>('.vamis-field-quick-edit-btn')?.click()
    const layer = await vi.waitFor(() => {
      const next = document.querySelector<HTMLElement>('.vamis-overlay .vamis-quick-edit-popover')
      expect(next).toBeTruthy()
      return next!
    })
    expect(layer.closest('.overlay-preview-clip')).toBeNull()
  })

  it('teleports ChainedSelect mobile PopUp outside clipped ancestors', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const clip = document.createElement('div')
    clip.className = 'overlay-preview-clip'
    clip.style.overflow = 'clip'
    host.appendChild(clip)
    const scoped = embed(
      clip,
      {
        type: 'form',
        body: [
          {
            type: 'chained-select',
            name: 'select3',
            source: '/api/mock2/options/chainedOptions',
          },
        ],
      },
      {},
      {
        mobileUI: true,
        notify: () => {},
        fetcher: async () => ({
          status: 0,
          data: [
            { label: 'A0', value: 'a' },
            { label: 'B0', value: 'b' },
          ],
        }),
      } as Parameters<typeof embed>[3],
    )
    mounts.push(scoped)
    const trigger = await vi.waitFor(() => {
      const el = clip.querySelector<HTMLElement>('.vamis-select__input')
      expect(el).toBeTruthy()
      return el!
    })
    trigger.click()
    const popup = await vi.waitFor(() => {
      const next = document.querySelector<HTMLElement>('.vamis-popup')
      expect(next).toBeTruthy()
      return next!
    })
    expect(popup.closest('.overlay-preview-clip')).toBeNull()
  })

  it('teleports App folded submenu flyout outside clipped ancestors', async () => {
    const previousWidth = window.innerWidth
    window.innerWidth = 1440
    window.dispatchEvent(new Event('resize'))
    const host = mountInClip({
      type: 'app',
      layout: 'side',
      collapsibleSidebar: true,
      sidebarFolded: true,
      pages: [
        { label: '工作台', icon: 'fa fa-home', url: '/dashboard', schema: 'DASHBOARD' },
        { label: '订单中心', icon: 'fa fa-list', children: [
          { label: '订单查询', url: '/orders', schema: 'ORDERS' },
        ] },
      ],
    })
    try {
      await vi.waitFor(() => expect(host.textContent).toContain('DASHBOARD'))
      const parent = host.querySelector<HTMLButtonElement>('[data-app-submenu="订单中心"]')
      expect(parent).toBeTruthy()
      parent!.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
      const flyout = await vi.waitFor(() => {
        const next = document.body.querySelector<HTMLElement>('.vamis-app__submenu-flyout')
        expect(next).toBeTruthy()
        return next!
      })
      expect(flyout.closest('.overlay-preview-clip')).toBeNull()
    } finally {
      window.innerWidth = previousWidth
      window.dispatchEvent(new Event('resize'))
    }
  })
})
