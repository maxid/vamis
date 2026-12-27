import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []
const origUrl = window.location.href

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  window.history.replaceState({}, '', origUrl.split('#')[0])
})

function mount(
  schema: unknown,
  data?: Record<string, unknown>,
  env?: Parameters<typeof embed>[3],
  updateLocation?: (to: string, replace?: boolean) => void,
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, data ? { data } : undefined, {
    notify: () => {},
    ...(updateLocation ? { updateLocation } : {}),
    ...(env || {}),
  })
  mounts.push(scoped)
  return { host, scoped }
}

function setHash(hash: string) {
  window.history.replaceState({}, '', `${window.location.pathname}${window.location.search}${hash}`)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

const navButtons = (host: ParentNode = document) => [...host.querySelectorAll<HTMLElement>('.vamis-app__nav')]

describe('App routing / remote pages / schemaApi', () => {
  it('navigates internal pages via hash and selects default page when no hash route', async () => {
    const updateLocation = vi.fn()
    const { host } = mount(
      {
        type: 'app',
        brandName: 'Demo',
        pages: [
          { label: '分组', children: [
            { label: 'Page A', url: '/pageA', schema: { type: 'page', body: 'Body A' } },
            { label: 'Page B', url: '/pageB', schema: { type: 'page', body: 'Body B' } },
          ] },
        ],
      },
      undefined,
      undefined,
      updateLocation,
    )
    await vi.waitFor(() => expect(host.textContent).toContain('Body A'))
    expect(host.textContent).not.toContain('Body B')
    expect(navButtons(host).find((b) => b.textContent?.trim() === 'Page A')?.classList.contains('is-active')).toBe(true)
    // 无 hash 默认页有面包屑（首页/当前页）
    expect(host.querySelector('.vamis-app__breadcrumb')?.textContent).toContain('首页')
    expect(host.querySelector('.vamis-app__breadcrumb')?.textContent).toContain('Page A')

    navButtons(host).find((b) => b.textContent?.trim() === 'Page B')!.click()
    await vi.waitFor(() => expect(host.textContent).toContain('Body B'))
    expect(updateLocation).toHaveBeenCalledWith('#/pageB', false)
    expect(navButtons(host).find((b) => b.textContent?.trim() === 'Page B')?.classList.contains('is-active')).toBe(true)
    expect(host.querySelector('.vamis-app__breadcrumb')?.textContent).toContain('Page B')
  })

  it('reads initial #/path, responds to hashchange/popstate, unknown hash -> 404 page or 页面不存在', async () => {
    const { host } = mount({
      type: 'app',
      pages: [
        { label: 'A', url: '/a', schema: { type: 'page', body: 'AA' } },
        { label: 'B', url: '/b', schema: { type: 'page', body: 'BB' } },
        { label: '404', isDefaultPage: true, url: '/404', schema: { type: 'page', body: 'Custom 404' } },
      ],
    })
    setHash('#/b')
    await vi.waitFor(() => expect(host.textContent).toContain('BB'))
    expect(host.textContent).not.toContain('Custom 404')
    setHash('#/unknown')
    await vi.waitFor(() => expect(host.textContent).toContain('Custom 404'))
    window.history.replaceState({}, '', `${window.location.pathname}#/a`)
    window.dispatchEvent(new PopStateEvent('popstate'))
    await vi.waitFor(() => expect(host.textContent).toContain('AA'))
  })

  it('matches :param routes, passes params to page schema, hides param page from menu', async () => {
    const { host } = mount({
      type: 'app',
      pages: [
        { label: '首页', url: '/home', schema: { type: 'page', body: 'Home' } },
        { label: '用户详情', url: '/user/:id', schema: { type: 'page', body: [{ type: 'tpl', tpl: 'user=${params.id}' }] } },
      ],
    })
    setHash('#/user/42')
    await vi.waitFor(() => expect(host.textContent).toContain('user=42'))
    expect(navButtons(host).map((b) => b.textContent?.trim())).not.toContain('用户详情')
  })

  it('redirect updates hash to target; rewrite renders target without changing URL; hidden pages still routable', async () => {
    const updateLocation = vi.fn()
    const { host } = mount(
      {
        type: 'app',
        pages: [
          { label: 'Home', url: '/home', schema: { type: 'page', body: 'HOME' } },
          { label: 'Old', url: '/old', redirect: '/new' },
          { label: 'New', url: '/new', schema: { type: 'page', body: 'NEW_PAGE' } },
          { label: 'Alias', url: '/alias', rewrite: '/real' },
          { label: 'Real', url: '/real', schema: { type: 'page', body: 'REAL_PAGE' } },
          { label: 'HiddenMenu', url: '/hidden', visible: false, schema: { type: 'page', body: 'HIDDEN_BODY' } },
        ],
      },
      undefined,
      undefined,
      updateLocation,
    )
    setHash('#/old')
    await vi.waitFor(() => expect(host.textContent).toContain('NEW_PAGE'))
    expect(updateLocation).toHaveBeenCalledWith('#/new', true)
    // rewrite
    updateLocation.mockClear()
    setHash('#/alias')
    await vi.waitFor(() => expect(host.textContent).toContain('REAL_PAGE'))
    expect(host.querySelector('.vamis-app__nav.is-active')?.textContent).toContain('Alias')
    expect(updateLocation).not.toHaveBeenCalled()
    // hidden page routing (and menu hidden)
    setHash('#/hidden')
    await vi.waitFor(() => expect(host.textContent).toContain('HIDDEN_BODY'))
    expect(navButtons(host).map((b) => b.textContent?.trim())).not.toContain('HiddenMenu')
  })

  it('loads page schemaApi with post + _replace=1, env replaceText and renders remote schema', async () => {
    const schemaApi = { url: '/api/schema/remote', method: 'get' }
    const fetcher = vi.fn(async (api: any) => ({
      status: 0,
      msg: '',
      data: { type: 'page', title: 'REMOTE_TITLE', body: 'REMOTE_BODY' },
      echo: api,
    }))
    const { host } = mount(
      {
        type: 'app',
        replaceText: { VAMIS_HOST: 'https://host.test/' },
        pages: [{ label: 'Remote', url: '/remote', schemaApi }],
      },
      undefined,
      { fetcher, replaceText: { VAMIS_HOST: 'https://host.test/' } },
    )
    setHash('#/remote')
    await vi.waitFor(() => expect(host.textContent).toContain('REMOTE_BODY'))
    expect(fetcher).toHaveBeenCalled()
    const apiArg = fetcher.mock.calls[0][0]
    expect(String(apiArg.url)).toContain('/api/schema/remote')
    expect(String(apiArg.url)).toContain('_replace=1')
    expect(String(apiArg.method).toLowerCase()).toBe('get')
    expect(host.textContent).not.toContain('页面不存在')
  })

  it('loads pages from schema api (json>data>pages) and routes them; keeps local until loaded', async () => {
    const fetcher = vi.fn(async (api: any) => {
      if (String(api.url).includes('/api/pages')) {
        return {
          status: 0,
          msg: '',
          data: {
            pages: [
              { label: 'Remote One', url: '/r1', schema: { type: 'page', body: 'REMOTE_ONE' } },
              { label: 'Remote Two', url: '/r2', schema: { type: 'page', body: 'REMOTE_TWO' } },
            ],
          },
        }
      }
      return { status: 0, data: {} }
    })
    const { host } = mount(
      {
        type: 'app',
        brandName: 'ApiApp',
        api: '/api/pages',
        pages: [{ label: 'Local', url: '/local', schema: { type: 'page', body: 'LOCAL' } }],
      },
      undefined,
      { fetcher },
    )
    setHash('#/r2')
    await vi.waitFor(() => expect(host.textContent).toContain('REMOTE_TWO'))
    expect(navButtons(host).map((b) => b.textContent?.trim())).toEqual(['Remote One', 'Remote Two'])
    expect(host.textContent).not.toContain('LOCAL')
    expect(fetcher.mock.calls[0][0].url).toContain('/api/pages')
  })

  it('renders isDefaultPage when host history path is unknown', async () => {
    const hostLoc = { pathname: '/no-such-page', search: '', hash: '' }
    const { host } = mount(
      {
        type: 'app',
        pages: [
          { label: 'A', url: '/a', schema: { type: 'page', body: 'AAA' } },
          { label: '404', isDefaultPage: true, url: '/404', schema: { type: 'page', body: 'Custom 404' } },
        ],
      },
      undefined,
      {
        location: hostLoc,
        watchRouteChange: () => () => {},
        updateLocation: () => {},
      },
    )
    await vi.waitFor(() => expect(host.textContent).toContain('Custom 404'))
    expect(host.textContent).not.toContain('AAA')
  })

  it('renders 页面不存在 when host history path is unknown and no isDefaultPage', async () => {
    const hostLoc = { pathname: '/no-such-page', search: '', hash: '' }
    const { host } = mount(
      {
        type: 'app',
        pages: [{ label: 'A', url: '/a', schema: { type: 'page', body: 'AAA' } }],
      },
      undefined,
      {
        location: hostLoc,
        watchRouteChange: () => () => {},
        updateLocation: () => {},
      },
    )
    await vi.waitFor(() => expect(host.textContent).toContain('页面不存在'))
    expect(host.textContent).not.toContain('AAA')
  })

  it('renders 页面不存在 when no route/default matches an explicit unknown hash and breadcrumb can be disabled', async () => {
    const { host } = mount({
      type: 'app',
      showBreadcrumb: false,
      pages: [{ label: 'A', url: '/a', schema: { type: 'page', body: 'AAA' } }],
    })
    setHash('#/nope')
    await vi.waitFor(() => expect(host.textContent).toContain('页面不存在'))
    expect(host.querySelector('.vamis-app__breadcrumb')).toBeNull()
  })
})
