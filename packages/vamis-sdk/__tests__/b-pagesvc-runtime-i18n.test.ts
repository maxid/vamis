// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []
const rootMounts: Array<{ unmount: () => void; remove: () => void }> = []
const origUrl = window.location.href

afterEach(async () => {
  while (rootMounts.length) {
    const item = rootMounts.pop()!
    item.unmount()
    item.remove()
  }
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  window.history.replaceState({}, '', origUrl.split('#')[0])
  await nextTick()
})

async function flush(rounds = 12) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  schema: Record<string, unknown>,
  options: { data?: Record<string, unknown>; env?: Record<string, unknown>; locale?: string } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema as never,
    {
      ...(options.data ? { data: options.data } : {}),
      ...(options.locale ? { locale: options.locale } : {}),
    },
    options.env as never,
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function setHash(hash: string) {
  window.history.replaceState({}, '', `${window.location.pathname}${window.location.search}${hash}`)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

function mountRoot(
  schema: Record<string, unknown>,
  options: { locale?: string; translate?: (key: string) => string } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(
    defineComponent({
      setup() {
        return () =>
          h(VamisRoot as never, {
            schema,
            locale: options.locale || 'zh-CN',
            ...(options.translate ? { translate: options.translate } : {}),
          })
      },
    }),
  )
  app.mount(host)
  rootMounts.push({ unmount: () => app.unmount(), remove: () => host.remove() })
  return host
}

describe('B-PageSvc runtime styles and i18n', () => {
  it('applies all six Page themeCss regions and wrapper selectors as real computed styles and cleans up on unmount', async () => {
    const { host, scoped } = mount({
      type: 'page',
      id: 'pagesvc-style-1',
      title: '样式标题',
      toolbar: [{ type: 'tpl', tpl: '工具栏' }],
      aside: [{ type: 'tpl', tpl: '边栏' }],
      body: [{ type: 'tpl', tpl: '正文' }],
      themeCss: {
        baseControlClassName: { background: 'rgb(10, 20, 30)' },
        headerControlClassName: { background: 'rgb(12, 24, 36)' },
        titleControlClassName: { color: 'rgb(1, 2, 3)', fontSize: '21px' },
        toolbarControlClassName: { background: 'rgb(4, 5, 6)' },
        bodyControlClassName: { background: 'rgb(7, 8, 9)' },
        asideControlClassName: { background: 'rgb(11, 12, 13)' },
      },
      wrapperCustomStyle: {
        root: { 'letter-spacing': '3px' },
        '.vamis-page__body': { 'word-spacing': '4px' },
        '.vamis-page__title': { 'padding-left': '7px' },
      },
    })
    await flush()
    const root = host.querySelector<HTMLElement>('.vamis-page')!
    const header = root.querySelector<HTMLElement>('.vamis-page__header')!
    const title = root.querySelector<HTMLElement>('.vamis-page__title')!
    const toolbar = root.querySelector<HTMLElement>('.vamis-page__toolbar')!
    const body = root.querySelector<HTMLElement>('.vamis-page__body')!
    const aside = root.querySelector<HTMLElement>('.vamis-page__aside')!
    expect(root.classList.contains('baseControlClassName-pagesvc-style-1')).toBe(true)
    expect(root.classList.contains('wrapperCustomStyle-pagesvc-style-1')).toBe(true)
    expect(header.classList.contains('headerControlClassName-pagesvc-style-1')).toBe(true)
    expect(title.classList.contains('titleControlClassName-pagesvc-style-1')).toBe(true)
    expect(toolbar.classList.contains('toolbarControlClassName-pagesvc-style-1')).toBe(true)
    expect(body.classList.contains('bodyControlClassName-pagesvc-style-1')).toBe(true)
    expect(aside.classList.contains('asideControlClassName-pagesvc-style-1')).toBe(true)
    expect(getComputedStyle(root).backgroundColor).toBe('rgb(10, 20, 30)')
    expect(getComputedStyle(root).letterSpacing).toBe('3px')
    expect(getComputedStyle(header).backgroundColor).toBe('rgb(12, 24, 36)')
    expect(getComputedStyle(title).color).toBe('rgb(1, 2, 3)')
    expect(getComputedStyle(title).fontSize).toBe('21px')
    expect(getComputedStyle(title).paddingLeft).toBe('7px')
    expect(getComputedStyle(toolbar).backgroundColor).toBe('rgb(4, 5, 6)')
    expect(getComputedStyle(body).backgroundColor).toBe('rgb(7, 8, 9)')
    expect(getComputedStyle(body).wordSpacing).toBe('4px')
    expect(getComputedStyle(aside).backgroundColor).toBe('rgb(11, 12, 13)')
    expect(document.getElementById('amis-pagesvc-style-1')?.textContent).toContain('.baseControlClassName-pagesvc-style-1')
    expect(document.getElementById('amis-wrapperCustomStyle-pagesvc-style-1')?.textContent).toContain(
      '.vamis-page__body',
    )

    scoped.unmount()
    mounts.pop()
    await flush(4)
    expect(document.getElementById('amis-pagesvc-style-1')).toBeNull()
    expect(document.getElementById('amis-wrapperCustomStyle-pagesvc-style-1')).toBeNull()
  })

  it('keeps App and Service themeCss unmounted because their contracts declare explicit empty styles', async () => {
    const app = mount({
      type: 'app',
      id: 'pagesvc-app-style-1',
      brandName: 'Style App',
      pages: [{ label: 'Home', url: '/', schema: { type: 'page', body: 'HOME' } }],
      themeCss: { baseControlClassName: { background: 'rgb(1, 2, 3)' } },
      wrapperCustomStyle: { root: { 'letter-spacing': '9px' } },
    })
    const service = mount({
      type: 'service',
      id: 'pagesvc-service-style-1',
      body: [{ type: 'tpl', tpl: 'SERVICE' }],
      themeCss: { baseControlClassName: { background: 'rgb(4, 5, 6)' } },
      wrapperCustomStyle: { root: { 'letter-spacing': '8px' } },
    })
    await flush()
    expect(document.getElementById('amis-pagesvc-app-style-1')).toBeNull()
    expect(document.getElementById('amis-wrapperCustomStyle-pagesvc-app-style-1')).toBeNull()
    expect(document.getElementById('amis-pagesvc-service-style-1')).toBeNull()
    expect(document.getElementById('amis-wrapperCustomStyle-pagesvc-service-style-1')).toBeNull()
    expect(app.host.querySelector('[data-vamis-app]')?.classList.contains('baseControlClassName-pagesvc-app-style-1')).toBe(false)
    expect(service.host.querySelector('[data-vamis-service]')?.classList.contains('baseControlClassName-pagesvc-service-style-1')).toBe(false)
  })

  it('switches App loading/not-found built-in copy live and honors host translate overrides', async () => {
    setHash('#/missing')
    const { host, scoped } = mount(
      {
        type: 'app',
        layout: 'side',
        pages: [{ label: 'Home', url: '/', schema: { type: 'page', body: 'HOME' } }],
      },
      { locale: 'zh-CN' },
    )
    await vi.waitFor(() => expect(host.textContent).toContain('页面不存在'))
    scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(host.textContent).toContain('Page not found')
    expect(host.textContent).not.toContain('页面不存在')
    scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(host.textContent).toContain('页面不存在')

    const root = mountRoot(
      {
        type: 'app',
        layout: 'side',
        pages: [{ label: 'Home', url: '/', schema: { type: 'page', body: 'HOME' } }],
      },
      {
        locale: 'zh-CN',
        translate: (key) => (key === 'App.runtime.notFound' ? 'HOST_NOT_FOUND' : key),
      },
    )
    await vi.waitFor(() => expect(root.textContent).toContain('HOST_NOT_FOUND'))
    expect(root.textContent).not.toContain('页面不存在')
  })

  it('localizes Page init failure fallback and Service error alert, preserving custom messages', async () => {
    const notifyZh = vi.fn()
    mount(
      { type: 'page', initApi: '/api/b-pagesvc/rt-fail' },
      {
        locale: 'zh-CN',
        env: { fetcher: async () => ({ status: 500, msg: '', data: {} }), notify: notifyZh },
      },
    )
    await vi.waitFor(() => expect(notifyZh).toHaveBeenCalledWith('error', '初始化失败'))
    const notifyEn = vi.fn()
    mount(
      { type: 'page', initApi: '/api/b-pagesvc/rt-fail-en' },
      {
        locale: 'en-US',
        env: { fetcher: async () => ({ status: 500, msg: '', data: {} }), notify: notifyEn },
      },
    )
    await vi.waitFor(() => expect(notifyEn).toHaveBeenCalledWith('error', 'Initialization failed'))

    const service = mount(
      {
        type: 'service',
        api: '/api/b-pagesvc/service-fail',
        body: [{ type: 'tpl', tpl: 'SERVICE' }],
      },
      { locale: 'zh-CN', env: { fetcher: async () => ({ status: 500, msg: '', data: {} }), notify: vi.fn() } },
    )
    await vi.waitFor(() => expect(service.host.textContent).toContain('加载失败'))
    service.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(service.host.textContent).toContain('Failed to load')
    expect(service.host.textContent).not.toContain('加载失败')
    service.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(service.host.textContent).toContain('加载失败')

    const custom = mount(
      {
        type: 'service',
        api: '/api/b-pagesvc/service-custom-fail',
        messages: { fetchFailed: 'CUSTOM_FAIL' },
        body: [{ type: 'tpl', tpl: 'SERVICE' }],
      },
      { locale: 'zh-CN', env: { fetcher: async () => ({ status: 500, msg: '', data: {} }), notify: vi.fn() } },
    )
    await vi.waitFor(() => expect(custom.host.textContent).toContain('CUSTOM_FAIL'))
    custom.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(custom.host.textContent).toContain('CUSTOM_FAIL')
  })
})
