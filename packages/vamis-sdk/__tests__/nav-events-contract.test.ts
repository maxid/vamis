import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

function btnByText(root: ParentNode, text: string): HTMLElement {
  const btn = [...root.querySelectorAll<HTMLElement>('button.vamis-nav__link')].find((b) => (b.textContent || '').trim() === text)
  if (!btn) throw new Error(`Nav button "${text}" not found; got ${[...root.querySelectorAll('button.vamis-nav__link')].map((b) => b.textContent?.trim()).join(',')}`)
  return btn
}

describe('B-F01 Nav real 5 proprietary events payloads and preventDefault semantics', () => {
  it('emits click/change/toggled/collapsed/loaded once with typed item/open/value payloads and honors per-event prevented paths', async () => {
    const bodies: Array<{ url: string; body: Record<string, unknown> }> = []
    const jumpTo = vi.fn()
    const fetcher = vi.fn(async (api: unknown, req: Record<string, unknown>) => {
      const url = typeof api === 'string' ? api : String((api as { url?: string })?.url || '')
      if (url.startsWith('/mock/nav-')) {
        bodies.push({ url, body: (req?.data || req || {}) as Record<string, unknown> })
        return { status: 0, msg: '', data: {} }
      }
      if (url === '/api/nav-source-real') {
        return { status: 0, msg: '', data: { value: [{ label: '远程甲', to: '/remote-a' }], items: [{ label: '远程甲', to: '/remote-a' }] } }
      }
      if (url === '/api/nav-defer-real') {
        return { status: 0, msg: '', data: [{ label: '懒子甲', key: 'lz1' }] }
      }
      return { status: 0, msg: '', data: {} }
    })

    const mkFetcher = (tag: string) => vi.fn(async (api: unknown, req: Record<string, unknown>) => {
      const url = typeof api === 'string' ? api : String((api as { url?: string })?.url || '')
      const key = `${tag}:${url}`
      bodies.push({ url: key, body: (req?.data || req || {}) as Record<string, unknown> })
      if (url === '/api/nav-source-real') {
        return { status: 0, msg: '', data: { value: [{ label: '远程甲', to: '/remote-a' }], items: [{ label: '远程甲', to: '/remote-a' }] } }
      }
      if (url === '/api/nav-defer-real') {
        return { status: 0, msg: '', data: [{ label: '懒子甲', key: 'lz1' }] }
      }
      return { status: 0, msg: '', data: {} }
    })
    void fetcher

    const f1 = mkFetcher('main')
    const host1 = document.createElement('div')
    document.body.appendChild(host1)
    const m1 = embed(host1, {
      type: 'nav',
      links: [
        { label: '父目录', key: 'dir1', children: [{ label: '子甲', key: 'c1', to: '/c1' }] },
        { label: '叶子乙', key: 'leaf2', to: '/leaf2' },
      ],
      onEvent: {
        click: { actions: [{ actionType: 'ajax', api: { url: '/log-click', method: 'post', data: { itemLabel: '${event.data.item.label}', nativeType: '${event.context.nativeEvent.type}' } }, options: { silent: true } }] },
        change: { actions: [{ actionType: 'ajax', api: { url: '/log-change', method: 'post', data: { firstLabel: '${event.data.value[0].label}' } }, options: { silent: true } }] },
        toggled: { actions: [{ actionType: 'ajax', api: { url: '/log-toggled', method: 'post', data: { itemLabel: '${event.data.item.label}', open: '${event.data.open}' } }, options: { silent: true } }] },
      },
    }, undefined, { fetcher: f1, jumpTo } as never)
    mounts.push(m1)
    await flush()

    btnByText(host1, '叶子乙').click()
    await vi.waitFor(() => expect(bodies.some((b) => b.url === 'main:/log-change' && b.body.firstLabel === '叶子乙')).toBe(true), { timeout: 5000 })
    expect(jumpTo.mock.calls.some((c) => String(c[0]).includes('/leaf2'))).toBe(true)
    const leafClicks = bodies.filter((b) => b.url === 'main:/log-click' && b.body.itemLabel === '叶子乙')
    expect(leafClicks).toHaveLength(1)
    expect(leafClicks[0].body.nativeType).toBe('click')

    btnByText(host1, '父目录').click()
    await vi.waitFor(() => expect(bodies.some((b) => b.url === 'main:/log-toggled' && b.body.itemLabel === '父目录')).toBe(true))
    const toggled = bodies.find((b) => b.url === 'main:/log-toggled')!
    expect(toggled.body.open).toBe(true)
    expect(typeof toggled.body.open).toBe('boolean')
    const pClickIdx = bodies.findIndex((b) => b.url === 'main:/log-click' && b.body.itemLabel === '父目录')
    const pTogIdx = bodies.findIndex((b) => b.url === 'main:/log-toggled')
    expect(pClickIdx).toBeGreaterThanOrEqual(0)
    expect(pClickIdx).toBeLessThan(pTogIdx)
    await vi.waitFor(() => expect(btnByText(host1, '子甲')).toBeTruthy())

    // click prevented: no jump and no select
    const f2 = mkFetcher('preventClick')
    const host2 = document.createElement('div')
    document.body.appendChild(host2)
    const m2 = embed(host2, {
      type: 'nav',
      links: [{ label: '禁止跳转', to: '/no-jump' }],
      onEvent: { click: { actions: [{ actionType: 'preventDefault' }] } },
    }, undefined, { fetcher: f2, jumpTo } as never)
    mounts.push(m2)
    await flush()
    const jumpBefore = jumpTo.mock.calls.length
    btnByText(host2, '禁止跳转').click()
    await flush(8)
    expect(jumpTo.mock.calls.length).toBe(jumpBefore)

    // toggled prevented: aria-expanded stays false
    const host3 = document.createElement('div')
    document.body.appendChild(host3)
    const m3 = embed(host3, {
      type: 'nav',
      links: [{ label: '锁定父', children: [{ label: '藏子', to: '/hidden' }] }],
      onEvent: { toggled: { actions: [{ actionType: 'preventDefault' }] } },
    }, undefined, { fetcher: mkFetcher('preventToggle'), jumpTo } as never)
    mounts.push(m3)
    await flush()
    const lockBtn = btnByText(host3, '锁定父')
    expect(lockBtn.getAttribute('aria-expanded')).toBe('false')
    lockBtn.click()
    await flush(8)
    expect(btnByText(host3, '锁定父').getAttribute('aria-expanded')).toBe('false')

    // collapsed via schema prop update
    const reactiveSchema = { type: 'nav', collapsed: false, links: [{ label: '甲' }], onEvent: { collapsed: { actions: [{ actionType: 'ajax', api: { url: '/log-collapsed', method: 'post', data: { value: '${event.data.collapsed}' } }, options: { silent: true } }] } } }
    void reactiveSchema
    const fCol = mkFetcher('col')
    const hostCol = document.createElement('div')
    document.body.appendChild(hostCol)
    const mCol = embed(hostCol, {
      type: 'nav',
      collapsed: false,
      links: [{ label: '甲' }],
      onEvent: { collapsed: { actions: [{ actionType: 'ajax', api: { url: '/log-collapsed', method: 'post', data: { value: '${event.data.collapsed}' } }, options: { silent: true } }] } },
    }, undefined, { fetcher: fCol } as never)
    mounts.push(mCol)
    await flush()
    mCol.updateSchema({ type: 'nav', collapsed: true, links: [{ label: '甲' }], onEvent: { collapsed: { actions: [{ actionType: 'ajax', api: { url: '/log-collapsed', method: 'post', data: { value: '${event.data.collapsed}' } }, options: { silent: true } }] } } })
    await vi.waitFor(() => expect(bodies.some((b) => b.url === 'col:/log-collapsed' && b.body.value === true)).toBe(true), { timeout: 5000 })

    // source loaded with preventDefault: payload items emitted and links still rendered (source sets remoteLinks before emit)
    const hostSrc = document.createElement('div')
    document.body.appendChild(hostSrc)
    const mSrc = embed(hostSrc, {
      type: 'nav',
      source: '/api/nav-source-real',
      onEvent: {
        loaded: {
          actions: [
            { actionType: 'preventDefault' },
            { actionType: 'ajax', api: { url: '/log-loaded-source', method: 'post', data: { payload: '${event.data.data}', items: '${event.data.items}' } }, options: { silent: true } },
          ],
        },
      },
    }, undefined, { fetcher: mkFetcher('src'), jumpTo } as never)
    mounts.push(mSrc)
    await vi.waitFor(() => expect(bodies.some((b) => b.url === 'src:/log-loaded-source')).toBe(true), { timeout: 5000 })
    const srcLoaded = bodies.find((b) => b.url === 'src:/log-loaded-source')!
    expect(Array.isArray(srcLoaded.body.items)).toBe(true)
    expect((srcLoaded.body.items as Array<{ label: string }>)[0].label).toBe('远程甲')
    await flush()
    expect(hostSrc.textContent).toContain('远程甲')

    // defer loaded success + prevented blocks children apply
    const hostDef = document.createElement('div')
    document.body.appendChild(hostDef)
    const mDef = embed(hostDef, {
      type: 'nav',
      links: [{ label: '懒父', key: 'lp', defer: true }],
      deferApi: '/api/nav-defer-real',
      onEvent: {
        loaded: { actions: [{ actionType: 'ajax', api: { url: '/log-loaded-defer', method: 'post', data: { itemLabel: '${event.data.item.label}', payload: '${event.data.data}' } }, options: { silent: true } }] },
      },
    }, undefined, { fetcher: mkFetcher('def'), jumpTo } as never)
    mounts.push(mDef)
    await flush()
    btnByText(hostDef, '懒父').click()
    await vi.waitFor(() => expect(bodies.some((b) => b.url === 'def:/log-loaded-defer')).toBe(true), { timeout: 5000 })
    const defLoaded = bodies.find((b) => b.url === 'def:/log-loaded-defer')!
    expect(defLoaded.body.itemLabel).toBe('懒父')
    expect(Array.isArray(defLoaded.body.payload)).toBe(true)
    await vi.waitFor(() => expect(hostDef.textContent).toContain('懒子甲'))

    const hostDefPrev = document.createElement('div')
    document.body.appendChild(hostDefPrev)
    const mDefPrev = embed(hostDefPrev, {
      type: 'nav',
      links: [{ label: '懒父二', key: 'lp2', defer: true }],
      deferApi: '/api/nav-defer-real',
      onEvent: { loaded: { actions: [{ actionType: 'preventDefault' }] } },
    }, undefined, { fetcher: mkFetcher('defPrev'), jumpTo } as never)
    mounts.push(mDefPrev)
    await flush()
    btnByText(hostDefPrev, '懒父二').click()
    await flush(12)
    expect(hostDefPrev.textContent).not.toContain('懒子甲')
  }, 30000)
})
