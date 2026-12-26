import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import { createDefaultEnv, runWithRouteGuardBypass } from '@maxid-open/vamis-core'
import type { PlainObject } from '@maxid-open/vamis-core'
import '@maxid-open/vamis'

type EmbedApp = ReturnType<typeof embed>
const mounts: Array<{ app: EmbedApp; host: HTMLElement }> = []
const origHref = window.location.href

afterEach(() => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.app.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  window.history.replaceState({}, '', origHref.split('#')[0])
  vi.restoreAllMocks()
})

function mount(schema: unknown, env?: Record<string, unknown>, data?: PlainObject) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = embed(host, schema, data ? { data } : undefined, {
    notify: () => {},
    ...(env || {}),
  })
  mounts.push({ app, host })
  return { host, scoped: app }
}

function sleep(ms = 30) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function navButtons(host: ParentNode = document) {
  return [...host.querySelectorAll<HTMLElement>('.vamis-app__nav')]
}

function clickNav(host: ParentNode, label: string) {
  const btn = navButtons(host).find((b) => b.textContent?.trim() === label)
  expect(btn, `nav button ${label}`).toBeTruthy()
  btn!.click()
}

function pushHash(hash: string) {
  const url = new URL(window.location.href)
  const next = `${url.pathname}${url.search}${hash}`
  window.history.pushState({}, '', next)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

async function typeInput(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  // 不等待 250ms trailing 懒写：覆盖输入后立刻离开的场景。
  await nextTick()
}

describe('Pro-01a NAV-01: query domain, restore, and navigation owner', () => {
  it('restores hash query into first list request once, keeps outer query, restores on back, and blocks inner URL writes', async () => {
    window.history.replaceState({}, '', '/index.html?lang=en#/pro-orders?status=pending&page=2')
    const fetcher = vi.fn(async (api: { url?: string }, data?: PlainObject) => {
      const url = String(api.url || '')
      if (url.includes('/api/pro-orders')) {
        return {
          status: 0,
          data: { items: [{ id: 1, orderNo: `ROW-${data?.page}-${data?.status || 'none'}` }], total: 50 },
        }
      }
      return { status: 0, data: {} }
    })
    const listCalls = () => fetcher.mock.calls.filter((c) => String(c[0]?.url).includes('/api/pro-orders'))
    const { host } = mount(
      {
        type: 'app',
        brandName: '订单中心',
        pages: [
          {
            label: '订单列表',
            url: '/pro-orders',
            schema: {
              type: 'page',
              body: [
                {
                  type: 'tabs',
                  tabs: [{ label: '页内标签', hash: 'proInnerTab', body: [{ type: 'tpl', tpl: 'TAB_BODY' }] }],
                },
                {
                  type: 'crud',
                  name: 'proOrdersCrud',
                  syncLocation: true,
                  api: '/api/pro-orders',
                  perPage: 10,
                  filter: { body: [{ type: 'input-text', name: 'status', label: '状态' }] },
                  columns: [{ name: 'orderNo', label: '订单号' }],
                },
              ],
            },
          },
          { label: '订单详情', url: '/pro-orders/:id', visible: false, schema: { type: 'page', body: 'DETAIL_${params.id}' } },
        ],
      },
      { fetcher },
    )

    await vi.waitFor(() => expect(host.textContent).toContain('ROW-2-pending'), { timeout: 3000 })
    await sleep(60)
    expect(listCalls()).toHaveLength(1)
    expect(listCalls()[0][1]).toMatchObject({ page: 2, perPage: 10, status: 'pending' })
    expect(listCalls()[0][1]).not.toHaveProperty('lang')
    const filterInput = host.querySelector<HTMLInputElement>('.vamis-crud-filter input')
    expect(filterInput?.value).toBe('pending')
    expect(window.location.search).toBe('?lang=en')
    expect(window.location.hash).toContain('page=2')

    // Inner Tabs hash must not overwrite App route hash.
    const tabBtn = [...host.querySelectorAll<HTMLElement>('[role="tab"], .vamis-tabs__item button, button')].find(
      (el) => el.textContent?.trim() === '页内标签',
    )
    if (tabBtn) tabBtn.click()
    await nextTick()
    expect(window.location.hash).not.toBe('#proInnerTab')
    expect(window.location.hash).toContain('/pro-orders')

    // Enter detail then browser back restores page 2 + filter.
    pushHash('#/pro-orders/42')
    await vi.waitFor(() => expect(host.textContent).toContain('DETAIL_42'))
    const beforeBackCount = listCalls().length
    window.history.back()
    await vi.waitFor(() => expect(host.textContent).toContain('ROW-2-pending'), { timeout: 3000 })
    await vi.waitFor(() => expect(listCalls().length).toBeGreaterThan(beforeBackCount))
    expect(listCalls().at(-1)?.[1]).toMatchObject({ page: 2, status: 'pending' })
    expect(window.location.search).toBe('?lang=en')
    expect(window.location.hash).toContain('page=2')
  })

  it('falls back invalid page/perPage and syncs only declared filter keys', async () => {
    window.history.replaceState({}, '', '/index.html?lang=en#/pro-orders?page=abc&perPage=9999&status=approved&unlisted=bad')
    const fetcher = vi.fn(async (_api: { url?: string }, _data?: PlainObject) => ({ status: 0, data: { items: [], total: 0 } }))
    const { host } = mount(
      {
        type: 'app',
        pages: [
          {
            label: '订单',
            url: '/pro-orders',
            schema: {
              type: 'page',
              body: {
                type: 'crud',
                api: '/api/pro-orders',
                perPage: 10,
                perPageAvailable: [10, 20],
                filter: { body: [{ type: 'input-text', name: 'status', label: '状态' }] },
                columns: [{ name: 'orderNo', label: '单号' }],
              },
            },
          },
        ],
      },
      { fetcher },
    )
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1))
    expect(fetcher.mock.calls[0][1]).toMatchObject({ page: 1, perPage: 10, status: 'approved' })
    expect(fetcher.mock.calls[0][1]).not.toHaveProperty('unlisted')
    expect(fetcher.mock.calls[0][1]).not.toHaveProperty('lang')
    await vi.waitFor(() => {
      const hash = decodeURIComponent(window.location.hash)
      expect(hash).toContain('status=approved')
      expect(hash).not.toContain('page=abc')
      expect(hash).not.toContain('perPage=9999')
      expect(hash).not.toContain('unlisted')
    })
    expect(window.location.search).toBe('?lang=en')
    expect(host.querySelector<HTMLInputElement>('.vamis-crud-filter input')?.value).toBe('approved')
  })

  it('uses host-provided location/watchRouteChange/updateLocation without touching window hash in embedded mode', async () => {
    window.history.replaceState({}, '', '/index.html#/foreign-host-hash')
    const hostLoc = { pathname: '/pro-orders', search: '?status=pending&page=2', hash: '' }
    const listeners = new Set<() => void>()
    const updateLocation = vi.fn((to: string, replace?: boolean) => {
      void replace
      const u = new URL(to, 'http://localhost')
      hostLoc.pathname = u.pathname
      hostLoc.search = u.search
      hostLoc.hash = u.hash
      for (const fn of [...listeners]) fn()
    })
    const fetcher = vi.fn(async (_api: { url?: string }, _data?: PlainObject) => ({ status: 0, data: { items: [], total: 0 } }))
    const { host, scoped } = mount(
      {
        type: 'app',
        pages: [
          {
            label: '宿主订单',
            url: '/pro-orders',
            schema: {
              type: 'page',
              body: [
                { type: 'tpl', tpl: 'HOST_ORDERS' },
                { type: 'crud', api: '/api/host-orders', filter: { body: [{ type: 'input-text', name: 'status' }] }, columns: [{ name: 'id' }] },
              ],
            },
          },
          { label: '其它页', url: '/pro-other', schema: { type: 'page', body: 'HOST_OTHER' } },
        ],
      },
      {
        location: hostLoc,
        fetcher,
        updateLocation,
        watchRouteChange: (fn: () => void) => {
          listeners.add(fn)
          return () => listeners.delete(fn)
        },
        isCurrentUrl: (link: string) => hostLoc.pathname === link,
      },
    )

    await vi.waitFor(() => expect(host.textContent).toContain('HOST_ORDERS'))
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled())
    expect(fetcher.mock.calls[0][1]).toMatchObject({ status: 'pending', page: 2 })
    expect(window.location.hash).toBe('#/foreign-host-hash')

    clickNav(host, '其它页')
    await vi.waitFor(() => expect(host.textContent).toContain('HOST_OTHER'))
    expect(updateLocation).toHaveBeenCalled()
    const target = String(updateLocation.mock.calls.at(-1)?.[0])
    expect(target.startsWith('/pro-other')).toBe(true)
    expect(window.location.hash).toBe('#/foreign-host-hash')

    scoped.unmount()
    expect(listeners.size).toBe(0)
  })

  it('keeps two side-by-side embedded Apps with separate memory route contexts isolated from each other and global hash', async () => {
    window.history.replaceState({}, '', '/index.html#/global-hash-untouched')
    const makeHost = (initialPath: string) => {
      const hostLoc = { pathname: initialPath, search: '', hash: '' }
      const listeners = new Set<() => void>()
      return {
        hostLoc,
        listeners,
        env: {
          location: hostLoc,
          watchRouteChange: (fn: () => void) => {
            listeners.add(fn)
            return () => listeners.delete(fn)
          },
          updateLocation: (to: string) => {
            const u = new URL(to, 'http://localhost')
            hostLoc.pathname = u.pathname
            hostLoc.search = u.search
            hostLoc.hash = u.hash
            for (const fn of [...listeners]) fn()
          },
        },
      }
    }
    const h1 = makeHost('/page-a1')
    const h2 = makeHost('/page-b1')
    const schema = {
      type: 'app',
      pages: [
        { label: '页面一', url: '/page-a1', schema: { type: 'page', body: 'P_A1' } },
        { label: '页面二', url: '/page-a2', schema: { type: 'page', body: 'P_A2' } },
      ],
    }
    const s2Schema = {
      type: 'app',
      pages: [
        { label: '页面一', url: '/page-b1', schema: { type: 'page', body: 'P_B1' } },
        { label: '页面二', url: '/page-b2', schema: { type: 'page', body: 'P_B2' } },
      ],
    }
    const m1 = mount(schema, h1.env)
    const m2 = mount(s2Schema, h2.env)
    await vi.waitFor(() => expect(m1.host.textContent).toContain('P_A1'))
    await vi.waitFor(() => expect(m2.host.textContent).toContain('P_B1'))

    clickNav(m1.host, '页面二')
    await vi.waitFor(() => expect(m1.host.textContent).toContain('P_A2'))
    expect(m2.host.textContent).toContain('P_B1')
    expect(m2.host.textContent).not.toContain('P_B2')
    expect(window.location.hash).toBe('#/global-hash-untouched')

    clickNav(m2.host, '页面二')
    await vi.waitFor(() => expect(m2.host.textContent).toContain('P_B2'))
    expect(m1.host.textContent).toContain('P_A2')
    expect(window.location.hash).toBe('#/global-hash-untouched')
  })
})

describe('Pro-01a NAV-02: leave guard commit order and dedupe', () => {
  function editAppSchema() {
    return {
      type: 'app',
      pages: [
        { label: '工作台', url: '/pro-dash', schema: { type: 'page', body: 'DASH_BODY' } },
        {
          label: '设置',
          url: '/pro-settings',
          schema: { type: 'page', body: 'SETTINGS_HOME' },
          children: [
            {
              label: '编辑',
              url: 'edit',
              schema: {
                type: 'page',
                body: [
                  {
                    type: 'form',
                    promptPageLeave: true,
                    body: [{ type: 'input-text', name: 'title', label: '标题' }],
                    actions: [{ type: 'submit', label: '保存' }],
                  },
                ],
              },
            },
          ],
        },
        {
          label: '目标列表',
          url: '/pro-target',
          schema: {
            type: 'page',
            body: { type: 'crud', api: '/api/pro-target', columns: [{ name: 'name', label: '名称' }] },
          },
        },
        { label: '同窗外链', link: '/pro-leave' },
      ],
    }
  }

  it('blocks menu, breadcrumb, same-window link on cancel and dedupes rapid clicks', async () => {
    window.history.replaceState({}, '', '/index.html#/pro-settings/edit')
    const confirmMock = vi.fn(async () => false)
    const fetcher = vi.fn(async (_api: { url?: string }, _data?: PlainObject) => ({ status: 0, data: { items: [], total: 0 } }))
    const jumpTo = vi.fn()
    const { host } = mount(editAppSchema(), { confirm: confirmMock, fetcher, jumpTo })
    await vi.waitFor(() => expect(host.querySelector('input.vamis-text-control__native, .vamis-form input')).toBeTruthy())
    const input = host.querySelector<HTMLInputElement>('input.vamis-text-control__native, .vamis-form input')!
    await typeInput(input, 'draft-value')

    // 1) Menu cancel: URL / draft / target requests unchanged.
    clickNav(host, '目标列表')
    await vi.waitFor(() => expect(confirmMock).toHaveBeenCalledTimes(1))
    await sleep(60)
    expect(window.location.hash).toBe('#/pro-settings/edit')
    expect(host.querySelector<HTMLInputElement>('input.vamis-text-control__native, .vamis-form input')?.value).toBe('draft-value')
    expect(fetcher.mock.calls.filter((c) => String(c[0]?.url).includes('/api/pro-target'))).toHaveLength(0)

    // 2) Breadcrumb cancel: click ancestor "设置" crumb button.
    const crumbBtn = [...host.querySelectorAll<HTMLButtonElement>('.vamis-app__breadcrumb-link')].find(
      (b) => b.textContent?.trim() === '设置',
    )
    expect(crumbBtn).toBeTruthy()
    crumbBtn!.click()
    await vi.waitFor(() => expect(confirmMock).toHaveBeenCalledTimes(2))
    await sleep(50)
    expect(window.location.hash).toBe('#/pro-settings/edit')
    expect(input.value).toBe('draft-value')

    // 3) Same-window link cancel then confirm.
    clickNav(host, '同窗外链')
    await vi.waitFor(() => expect(confirmMock).toHaveBeenCalledTimes(3))
    await sleep(30)
    expect(jumpTo).not.toHaveBeenCalled()
    confirmMock.mockResolvedValueOnce(true)
    clickNav(host, '同窗外链')
    await vi.waitFor(() => expect(jumpTo).toHaveBeenCalledTimes(1))

    // 4) Rapid double click: one confirm, one switch, at most one history push.
    confirmMock.mockImplementationOnce(() => new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 40)))
    const callsBeforeRapid = confirmMock.mock.calls.length
    const lenBefore = window.history.length
    clickNav(host, '目标列表')
    clickNav(host, '目标列表')
    await vi.waitFor(() => expect(fetcher.mock.calls.some((c) => String(c[0]?.url).includes('/api/pro-target'))).toBe(true), {
      timeout: 3000,
    })
    await sleep(50)
    expect(confirmMock.mock.calls.length).toBe(callsBeforeRapid + 1)
    expect(window.location.hash).toBe('#/pro-target')
    expect(window.history.length - lenBefore).toBeLessThanOrEqual(1)
  })

  it('lets forced logout / permission revocation bypass draft confirmation immediately', async () => {
    window.history.replaceState({}, '', '/index.html#/pro-settings/edit')
    const confirmMock = vi.fn(async () => false)
    const baseEnv = createDefaultEnv({ confirm: confirmMock, notify: () => {} })
    const { host } = mount(editAppSchema(), { ...baseEnv, blockRouting: baseEnv.blockRouting }, undefined)
    await vi.waitFor(() => expect(host.querySelector('.vamis-form input')).toBeTruthy())
    await typeInput(host.querySelector<HTMLInputElement>('.vamis-form input')!, 'secret-draft')

    runWithRouteGuardBypass(baseEnv, () => {
      window.history.replaceState({}, '', '/index.html#/pro-dash')
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    await vi.waitFor(() => expect(host.textContent).toContain('DASH_BODY'))
    expect(host.querySelector('.vamis-form input')).toBeNull()
    expect(confirmMock).not.toHaveBeenCalled()
  })

  it('handles browser back with dirty form: cancel restores committed entry without new history and keeps forward/back working', async () => {
    window.history.replaceState({}, '', '/index.html#/pro-dash')
    const confirmMock = vi.fn(async () => false)
    const { host } = mount(editAppSchema(), { confirm: confirmMock })
    await vi.waitFor(() => expect(host.textContent).toContain('DASH_BODY'))

    pushHash('#/pro-settings/edit')
    await vi.waitFor(() => expect(host.querySelector('input.vamis-text-control__native, .vamis-form input')).toBeTruthy())
    await sleep(30)
    const input = host.querySelector<HTMLInputElement>('input.vamis-text-control__native, .vamis-form input')!
    await typeInput(input, 'keep-me')

    // Simulate browser Back with both popstate and hashchange firing for one transition.
    const onPopOnce = () => {
      window.removeEventListener('popstate', onPopOnce)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    }
    window.addEventListener('popstate', onPopOnce)
    confirmMock.mockResolvedValueOnce(false)
    const backCallsBefore = confirmMock.mock.calls.length
    window.history.back()

    await vi.waitFor(() => expect(confirmMock.mock.calls.length).toBe(backCallsBefore + 1))
    await sleep(80)
    expect(window.location.hash).toBe('#/pro-settings/edit')
    expect(host.querySelector<HTMLInputElement>('input.vamis-text-control__native, .vamis-form input')?.value).toBe('keep-me')
    expect(confirmMock.mock.calls.length).toBe(backCallsBefore + 1)

    // After cancel rollback, Back cancel again and then confirm must still traverse cleanly.
    confirmMock.mockResolvedValueOnce(false)
    window.history.back()
    await sleep(80)
    expect(window.location.hash).toBe('#/pro-settings/edit')

    confirmMock.mockResolvedValueOnce(true)
    window.history.back()
    await vi.waitFor(() => expect(host.textContent).toContain('DASH_BODY'), { timeout: 3000 })
    expect(window.location.hash).toBe('#/pro-dash')

    window.history.forward()
    await vi.waitFor(() => expect(window.location.hash).toBe('#/pro-settings/edit'), { timeout: 3000 })
    await vi.waitFor(() => expect(host.querySelector('.vamis-form input')).toBeTruthy())
  })
})

describe('Pro-01a NAV-03: schema identity, refresh intent, and page definitions', () => {
  it('isolates param schema races, separates refreshSchema from reload, and avoids schema refetch on paging', async () => {
    window.history.replaceState({}, '', '/index.html#/pro-schema-list')
    let resolveOrder1: ((value: unknown) => void) | undefined
    let order1Requested = false
    const fetcher = vi.fn(async (api: { url?: string }) => {
      const url = String(api.url || '')
      if (url.includes('/api/pro-menu')) return { status: 0, data: {} }
      if (url.includes('/api/pro-schema/list')) {
        return {
          status: 0,
          data: {
            type: 'page',
            body: {
              type: 'crud',
              name: 'schemaItemsCrud',
              api: '/api/pro-items',
              filter: { body: [{ type: 'input-text', name: 'kw', label: '关键词' }] },
              columns: [{ name: 'name', label: '名称' }],
            },
          },
        }
      }
      if (url.includes('/api/pro-schema/order/1')) {
        order1Requested = true
        return new Promise((resolve) => {
          resolveOrder1 = (data) => resolve({ status: 0, data })
        })
      }
      if (url.includes('/api/pro-schema/order/2')) {
        return {
          status: 0,
          data: {
            type: 'page',
            definitions: { localDef: { type: 'tpl', tpl: 'ORDER2_DEF' } },
            body: [{ type: 'tpl', tpl: 'ORDER_DETAIL_2' }, { $ref: 'localDef' }],
          },
        }
      }
      return { status: 0, data: { items: [{ name: 'n1' }], total: 20 } }
    })
    const schemaListCalls = () => fetcher.mock.calls.filter((c) => String(c[0]?.url).includes('/api/pro-schema/list'))
    const menuCalls = () => fetcher.mock.calls.filter((c) => String(c[0]?.url).includes('/api/pro-menu'))

    const { host, scoped } = mount(
      {
        type: 'app',
        id: 'mainApp',
        name: 'mainApp',
        api: '/api/pro-menu',
        pages: [
          { label: '结构列表', url: '/pro-schema-list', schemaApi: { url: '/api/pro-schema/list', method: 'get' } },
          { label: '订单', url: '/pro-schema-order/:id', visible: false, schemaApi: '/api/pro-schema/order/${params.id}' },
        ],
      },
      { fetcher },
    )

    await vi.waitFor(() => expect(schemaListCalls()).toHaveLength(1))
    await vi.waitFor(() => expect(host.querySelector('.vamis-crud')).toBeTruthy())

    // Refresh current Schema only: schema +1, menu unchanged.
    await scoped.doAction({ actionType: 'refreshSchema', componentId: 'mainApp' })
    await vi.waitFor(() => expect(schemaListCalls()).toHaveLength(2))
    expect(menuCalls()).toHaveLength(1)

    // App.reload still only refreshes top menu.
    const appComp = scoped.getComponentById('mainApp') as { reload?: (extra?: PlainObject) => Promise<void> } | undefined
    await appComp?.reload?.()
    await vi.waitFor(() => expect(menuCalls()).toHaveLength(2))
    expect(schemaListCalls()).toHaveLength(2)

    // List query / page sync must not refetch Schema.
    const crud = scoped.getComponentByName('schemaItemsCrud') as { reload?: (extra?: PlainObject) => Promise<void> } | undefined
    await crud?.reload?.({ kw: 'abc' })
    await sleep(50)
    expect(schemaListCalls()).toHaveLength(2)

    // Param race: /1 delayed, /2 fast; late /1 must not overwrite /2.
    pushHash('#/pro-schema-order/1')
    await vi.waitFor(() => expect(order1Requested).toBe(true))
    pushHash('#/pro-schema-order/2')
    await vi.waitFor(() => expect(host.textContent).toContain('ORDER_DETAIL_2'), { timeout: 3000 })
    expect(host.textContent).toContain('ORDER2_DEF')
    resolveOrder1?.({ type: 'page', body: 'ORDER_DETAIL_1_LATE' })
    await sleep(80)
    expect(host.textContent).toContain('ORDER_DETAIL_2')
    expect(host.textContent).not.toContain('ORDER_DETAIL_1_LATE')
  })

  it('scopes page-level definitions locally with root fallback across sibling pages and fills breadcrumb params', async () => {
    window.history.replaceState({}, '', '/index.html#/pro-ref-a/7')
    const { host } = mount({
      type: 'app',
      definitions: { shared: { type: 'tpl', tpl: 'ROOT_SHARED' }, rootOnly: { type: 'tpl', tpl: 'ROOT_ONLY' } },
      pages: [
        {
          label: '甲详情',
          url: '/pro-ref-a/:id',
          schema: {
            type: 'page',
            definitions: { shared: { type: 'tpl', tpl: 'PAGE_A_DEF' } },
            body: [{ $ref: 'shared' }, { $ref: 'rootOnly' }],
          },
          children: [
            {
              label: '甲子页',
              url: 'sub',
              schema: {
                type: 'page',
                definitions: { shared: { type: 'tpl', tpl: 'CHILD_DEF' } },
                body: [{ $ref: 'shared' }],
              },
            },
          ],
        },
        {
          label: '乙详情',
          url: '/pro-ref-b/:id',
          schema: {
            type: 'page',
            definitions: { shared: { type: 'tpl', tpl: 'PAGE_B_DEF' } },
            body: [{ $ref: 'shared' }, { $ref: 'rootOnly' }],
          },
        },
      ],
    })

    await vi.waitFor(() => expect(host.textContent).toContain('PAGE_A_DEF'))
    expect(host.textContent).toContain('ROOT_ONLY')

    pushHash('#/pro-ref-b/8')
    await vi.waitFor(() => expect(host.textContent).toContain('PAGE_B_DEF'))
    expect(host.textContent).not.toContain('PAGE_A_DEF')

    pushHash('#/pro-ref-a/7/sub')
    await vi.waitFor(() => expect(host.textContent).toContain('CHILD_DEF'))
    const crumbBtn = [...host.querySelectorAll<HTMLButtonElement>('.vamis-app__breadcrumb-link')].find(
      (b) => b.textContent?.trim() === '甲详情',
    )
    expect(crumbBtn).toBeTruthy()
    crumbBtn!.click()
    await vi.waitFor(() => expect(window.location.hash).toBe('#/pro-ref-a/7'))
    await vi.waitFor(() => expect(host.textContent).toContain('PAGE_A_DEF'))
    expect(window.location.hash).not.toContain(':id')
  })
})
