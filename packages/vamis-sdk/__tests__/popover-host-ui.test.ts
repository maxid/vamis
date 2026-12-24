import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown, data?: Record<string, unknown>, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, data ? { data } : undefined, { notify: () => {}, ...(env || {}) })
  mounts.push(scoped)
  return { host, scoped }
}

const popLayers = () => [...document.querySelectorAll<HTMLElement>('.vamis-popover-layer')]

describe('PopOverHost + CRUD/list host integration', () => {
  it('CRUD cell popover: zoom-in button opens layer, title/body rendered, outside closes', async () => {
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: '',
      data: { items: [{ id: 1, engine: 'Alpha engine' }, { id: 2, engine: 'Beta engine' }], total: 2 },
    }))
    const { host } = mount(
      {
        type: 'crud',
        name: 'crudPop',
        syncLocation: false,
        api: '/api/mock2/sample',
        columns: [
          { name: 'id', label: 'ID' },
          {
            name: 'engine',
            label: 'Rendering engine',
            tpl: '${engine}',
            popOver: { title: '标题', body: { type: 'tpl', tpl: '${engine}' }, trigger: 'click' },
          },
        ],
      },
      undefined,
      { fetcher },
    )
    const btns = () => [...host.querySelectorAll<HTMLElement>('.vamis-popover-btn')]
    await vi.waitFor(() => expect(btns().length).toBe(2))
    expect(host.textContent).toContain('Alpha engine')
    btns()[0].click()
    await vi.waitFor(() => expect(popLayers().length).toBe(1))
    const layer = popLayers()[0]
    expect(layer.textContent).toContain('标题')
    expect(layer.querySelector('.vamis-popover-layer__title')?.textContent).toBe('标题')
    expect(layer.querySelector('.vamis-popover-layer__body')?.textContent).toContain('Alpha engine')
    expect(layer.getAttribute('role')).toBe('dialog')
    // outside pointer down closes via VamisOverlay
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await vi.waitFor(() => expect(popLayers().length).toBe(0))
  })

  it('CRUD popOverEnableOn suppresses button on filtered rows', async () => {
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: '',
      data: { items: [{ id: 1, engine: 'A' }, { id: 2, engine: 'B' }], total: 2 },
    }))
    const { host } = mount(
      {
        type: 'crud',
        name: 'crudPopEnable',
        syncLocation: false,
        api: '/api/mock2/sample',
        columns: [
          {
            name: 'id',
            label: 'ID',
            popOver: { body: 'id ${id}' },
            popOverEnableOn: 'this.id == 1',
          },
          { name: 'engine', label: 'Engine' },
        ],
      },
      undefined,
      { fetcher },
    )
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-popover-btn').length).toBe(1))
    const rows = [...host.querySelectorAll('tbody tr')]
    expect(rows.length).toBe(2)
    expect(rows[0].querySelectorAll('.vamis-popover-btn').length).toBe(1)
    expect(rows[1].querySelectorAll('.vamis-popover-btn').length).toBe(0)
    rows[0].querySelector<HTMLElement>('.vamis-popover-btn')!.click()
    await vi.waitFor(() => expect(popLayers()[0]?.textContent).toContain('id 1'))
  })

  it('hover trigger without icon: shows on host mouseenter, closes later on mouseleave, offset honored', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'tpl',
          tpl: 'Hover me',
          popOver: { trigger: 'hover', showIcon: false, body: '悬浮内容', offset: { left: 3, top: 5 } },
        },
      ],
    })
    await nextTick()
    const hostEl = host.querySelector<HTMLElement>('.vamis-popover-host')!
    expect(host.querySelector('.vamis-popover-btn')).toBeNull()
    expect(host.querySelector('.vamis-popover-wrap')).toBeTruthy()
    hostEl.dispatchEvent(new MouseEvent('mouseenter'))
    await vi.waitFor(() => expect(popLayers().length).toBe(1))
    expect(popLayers()[0].textContent).toContain('悬浮内容')
    hostEl.dispatchEvent(new MouseEvent('mouseleave'))
    // Amis closePopOverLater = 500ms
    await vi.waitFor(() => expect(popLayers().length).toBe(0), { timeout: 1200 })
  })

  it('ellipsis textOverflow only opens when content overflows and defaults hover', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        { type: 'tpl', tpl: 'short', textOverflow: 'ellipsis' },
        { type: 'tpl', tpl: 'very long text', textOverflow: 'ellipsis', name: 'long' },
      ],
    })
    await nextTick()
    const hosts = [...host.querySelectorAll<HTMLElement>('.vamis-popover-host')]
    expect(hosts.length).toBe(2)
    expect(hosts[0].querySelector('.vamis-popover-wrap')?.classList.contains('vamis-popover-wrap--ellipsis')).toBe(true)
    // jsdom has no layout: clientHeight/scrollHeight both 0 → contentFits true → no popover on hover.
    hosts[1].dispatchEvent(new MouseEvent('mouseenter'))
    await new Promise((r) => setTimeout(r, 30))
    expect(popLayers().length).toBe(0)
  })

  it('list and cards fields wrap popOver the same host (icon-button click path)', async () => {
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: '',
      data: { items: [{ id: 1, engine: 'Alpha' }], total: 1 },
    }))
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'service',
            api: '/api/mock2/sample',
            body: [
              {
                type: 'list',
                source: '$items',
                listItem: { body: [{ type: 'hbox', columns: [{ label: 'Engine', name: 'engine', popOver: '列表弹出' }] }] },
              },
              {
                type: 'cards',
                source: '$items',
                card: { body: [{ label: 'Engine', name: 'engine', popOver: '卡片弹出' }] },
              },
            ],
          },
        ],
      },
      undefined,
      { fetcher },
    )
    await vi.waitFor(() => expect(host.querySelectorAll('.vamis-popover-btn').length).toBe(2))
    const listHost = host.querySelector('.vamis-list-field__value .vamis-popover-host')
    const cardHost = host.querySelector('.vamis-card-fieldValue .vamis-popover-host')
    expect(listHost).toBeTruthy()
    expect(cardHost).toBeTruthy()
    host.querySelector<HTMLElement>('.vamis-list-field__value .vamis-popover-btn')!.click()
    await vi.waitFor(() => expect(popLayers()[0]?.textContent).toContain('列表弹出'))
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await vi.waitFor(() => expect(popLayers().length).toBe(0))
    host.querySelector<HTMLElement>('.vamis-card-fieldValue .vamis-popover-btn')!.click()
    await vi.waitFor(() => expect(popLayers()[0]?.textContent).toContain('卡片弹出'))
  })
})
