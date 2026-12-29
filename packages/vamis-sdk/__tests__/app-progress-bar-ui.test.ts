import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import '@maxid-open/vamis'
import { embed, type EmbedEnv, type VamisScoped } from '../src/embed'
import { invalidateEnvCache, type PlainObject } from '@maxid-open/vamis-core'

type ProgressPayload = { loading: boolean; info?: { kind?: string; key?: string; phase?: string } }

const mounts: Array<{ app: VamisScoped; host: HTMLElement }> = []
const initialUrl = window.location.href
const initialWidth = window.innerWidth

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function mount(schema: Record<string, unknown>, env?: EmbedEnv, path = '/home') {
  window.history.replaceState({}, '', `/index.html#${path}`)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = embed(host, { type: 'app', viewport: true, ...schema }, undefined, {
    notify: () => {},
    ...(env || {}),
  })
  mounts.push({ app, host })
  return { host, app }
}

afterEach(() => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.app.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  window.history.replaceState({}, '', initialUrl)
  window.innerWidth = initialWidth
  window.dispatchEvent(new Event('resize'))
  vi.restoreAllMocks()
})

describe('App 独立 progressBar 与 env 加载状态桥', () => {
  it('默认未传 progressBar：加载全程 0 个进度条节点，但 env 回调仍配对触发', async () => {
    const gate = deferred<{ status: number; data: Record<string, unknown> }>()
    const events: ProgressPayload[] = []
    const fetcher = vi.fn((api: { url?: string }) => {
      if (String(api.url).includes('/api/slow-page')) return gate.promise
      return Promise.resolve({ status: 0, data: { type: 'page', body: 'HOME' } })
    })
    const { host } = mount(
      {
        pages: [
          { label: '首页', url: '/home', schema: { type: 'page', body: 'HOME_BODY' } },
          { label: '远程页', url: '/remote', schemaApi: { url: '/api/slow-page', method: 'get' } },
        ],
      },
      {
        fetcher: fetcher as never,
        onAppSchemaLoadingChange: (loading, info) => events.push({ loading, info }),
      },
      '/remote',
    )

    await vi.waitFor(() => expect(events.some((e) => e.loading && e.info?.kind === 'route-schema')).toBe(true))
    const start = events.find((e) => e.loading && e.info?.kind === 'route-schema')!
    expect(start.info?.phase).toBe('start')
    expect(typeof start.info?.key).toBe('string')
    await sleep(150)
    expect(host.querySelectorAll('.vamis-pro-progress')).toHaveLength(0)

    gate.resolve({ status: 0, data: { type: 'page', body: 'REMOTE_LOADED' } })
    await vi.waitFor(() =>
      expect(events.some((e) => !e.loading && e.info?.kind === 'route-schema' && e.info?.key === start.info?.key)).toBe(true),
    )
    expect(host.textContent).toContain('REMOTE_LOADED')
    expect(host.querySelectorAll('.vamis-pro-progress')).toHaveLength(0)
  })

  it('progressBar: true：单个进度节点、默认 2px 无 spinner，经历 idle → active → finishing → idle', async () => {
    const gate = deferred<{ status: number; data: Record<string, unknown> }>()
    const fetcher = vi.fn((api: { url?: string }) => {
      if (String(api.url).includes('/api/progress-page')) return gate.promise
      return Promise.resolve({ status: 0, data: {} })
    })
    const { host } = mount({
      progressBar: true,
      pages: [
        { label: '首页', url: '/home', schema: { type: 'page', body: 'LOCAL_HOME' } },
        { label: '远程页', url: '/remote', schemaApi: '/api/progress-page' },
      ],
    }, { fetcher: fetcher as never }, '/home')

    await vi.waitFor(() => expect(host.textContent).toContain('LOCAL_HOME'))
    const bars = host.querySelectorAll<HTMLElement>('.vamis-pro-progress')
    expect(bars).toHaveLength(1)
    const bar = bars[0]!
    expect(bar.getAttribute('role')).toBe('progressbar')
    expect(bar.style.height).toBe('2px')
    expect(bar.getAttribute('aria-label')).toBeTruthy()
    expect(bar.getAttribute('aria-label')).not.toBe('App.runtime.loading')
    expect(bar.querySelector('.vamis-pro-progress__spinner')).toBeNull()
    expect(bar.dataset.progressState).toBe('idle')

    host.querySelector<HTMLButtonElement>('[data-app-path="/remote"]')!.click()
    await nextTick()
    expect(bar.dataset.progressState).toBe('idle')
    expect(host.querySelectorAll('.vamis-pro-progress')).toHaveLength(1)

    await sleep(160)
    expect(bar.dataset.progressState).toBe('active')
    expect(bar.classList.contains('is-active')).toBe(true)

    gate.resolve({ status: 0, data: { type: 'page', body: 'PROGRESS_DONE' } })
    await vi.waitFor(() => expect(bar.dataset.progressState).toBe('finishing'), { timeout: 1500 })
    expect(host.querySelectorAll('.vamis-pro-progress')).toHaveLength(1)
    await vi.waitFor(() => expect(bar.dataset.progressState).toBe('idle'), { timeout: 1500 })
    expect(host.textContent).toContain('PROGRESS_DONE')
  })

  it('自定义 progressBar 高度、spinner 与 delayMs/minVisibleMs 生效；enabled:false 不渲染', async () => {
    const { host } = mount({
      progressBar: { enabled: true, height: 3, showSpinner: true, delayMs: 50, minVisibleMs: 50, scope: 'viewport' },
      pages: [{ label: '首页', url: '/home', schema: { type: 'page', body: 'CUSTOM_HOME' } }],
    })
    await vi.waitFor(() => expect(host.textContent).toContain('CUSTOM_HOME'))
    const bar = host.querySelector<HTMLElement>('.vamis-pro-progress')!
    expect(bar).toBeTruthy()
    expect(bar.style.height).toBe('3px')
    expect(bar.classList.contains('vamis-pro-progress--viewport')).toBe(true)
    expect(bar.querySelector('.vamis-pro-progress__spinner')).toBeTruthy()

    const { host: offHost } = mount({
      progressBar: { enabled: false, height: 4, showSpinner: true },
      pages: [{ label: '首页', url: '/home', schema: { type: 'page', body: 'OFF_HOME' } }],
    })
    await vi.waitFor(() => expect(offHost.textContent).toContain('OFF_HOME'))
    expect(offHost.querySelectorAll('.vamis-pro-progress')).toHaveLength(0)
  })

  it('桥接时序：配对 success/error、同 key 旧 serial 迟到不误发 false、缓存失效发 reset', async () => {
    const aGates = [
      deferred<{ status: number; data: Record<string, unknown> }>(),
      deferred<{ status: number; data: Record<string, unknown> }>(),
    ]
    let aCalls = 0
    const events: ProgressPayload[] = []
    const cacheScope: PlainObject = {}
    const fetcher = vi.fn((api: { url?: string }) => {
      const url = String(api.url)
      if (url.includes('/api/schema-a')) return aGates[aCalls++]!.promise
      if (url.includes('/api/schema-err')) return Promise.reject(new Error('schema boom'))
      return Promise.resolve({ status: 0, data: { type: 'page', body: 'HOME_OK' } })
    })

    const { host, app } = mount(
      {
        name: 'bridgeApp',
        progressBar: false,
        pages: [
          { label: '首页', url: '/home', schema: { type: 'page', body: 'BRIDGE_HOME' } },
          { label: '甲页', url: '/page-a', schemaApi: '/api/schema-a' },
          { label: '失败页', url: '/page-err', schemaApi: '/api/schema-err' },
        ],
      },
      {
        fetcher: fetcher as never,
        cacheScope,
        onAppSchemaLoadingChange: (loading, info) => events.push({ loading, info }),
      },
      '/home',
    )

    await vi.waitFor(() => expect(host.textContent).toContain('BRIDGE_HOME'))
    host.querySelector<HTMLButtonElement>('[data-app-path="/page-a"]')!.click()
    await vi.waitFor(() =>
      expect(events.filter((e) => e.loading && e.info?.key?.includes('/page-a'))).toHaveLength(1),
    )
    const inst = app.getComponentByName('bridgeApp') as { refreshSchema: () => Promise<void> }
    void inst.refreshSchema()
    await vi.waitFor(() =>
      expect(events.filter((e) => e.loading && e.info?.key?.includes('/page-a'))).toHaveLength(2),
    )
    const keyA = events.find((e) => e.loading && e.info?.key?.includes('/page-a'))!.info!.key!
    expect(events.filter((e) => e.info?.key === keyA && e.loading)).toHaveLength(2)

    aGates[0]!.resolve({ status: 0, data: { type: 'page', body: 'LATE_A1_BODY' } })
    await sleep(50)
    expect(events.some((e) => !e.loading && e.info?.key === keyA)).toBe(false)
    expect(host.textContent).not.toContain('LATE_A1_BODY')

    aGates[1]!.resolve({ status: 0, data: { type: 'page', body: 'CURRENT_A2_BODY' } })
    await vi.waitFor(() => expect(events.filter((e) => !e.loading && e.info?.key === keyA)).toHaveLength(1))
    expect(events.find((e) => !e.loading && e.info?.key === keyA)?.info?.phase).toBe('success')
    expect(host.textContent).toContain('CURRENT_A2_BODY')

    host.querySelector<HTMLButtonElement>('[data-app-path="/page-err"]')!.click()
    await vi.waitFor(() =>
      expect(
        events.some(
          (e) => !e.loading && e.info?.kind === 'route-schema' && e.info?.phase === 'error' && e.info?.key?.includes('/page-err'),
        ),
      ).toBe(true),
    )

    events.length = 0
    invalidateEnvCache({ cacheScope })
    await vi.waitFor(() => expect(events.some((e) => !e.loading && e.info?.phase === 'reset')).toBe(true))
    const reset = events.find((e) => e.info?.phase === 'reset')!
    expect(reset.info?.kind).toBe('route-schema')
    expect(reset.info?.key).toBeUndefined()
  })

  it('根 schema.api 远程菜单 reloadApp 发 app-api start/success 配对，progressBar 计数联动归零', async () => {
    const apiGate = deferred<{ status: number; data: Record<string, unknown> }>()
    const events: ProgressPayload[] = []
    const fetcher = vi.fn(() => apiGate.promise)
    const { host } = mount(
      {
        api: '/api/remote-pages',
        progressBar: { delayMs: 50, minVisibleMs: 60 },
        pages: [{ label: '本地', url: '/home', schema: { type: 'page', body: 'LOCAL_FALLBACK' } }],
      },
      {
        fetcher: fetcher as never,
        onAppSchemaLoadingChange: (loading, info) => events.push({ loading, info }),
      },
      '/home',
    )
    await vi.waitFor(() => expect(events.some((e) => e.loading && e.info?.kind === 'app-api')).toBe(true))
    const bar = host.querySelector<HTMLElement>('.vamis-pro-progress')!
    expect(bar.dataset.progressState).toBe('idle')
    await sleep(140)
    expect(bar.dataset.progressState).toBe('active')

    apiGate.resolve({ status: 0, data: { pages: [{ label: '本地', url: '/home', schema: { type: 'page', body: 'REMOTE_MENU_BODY' } }] } })
    await vi.waitFor(() => expect(events.some((e) => !e.loading && e.info?.kind === 'app-api')).toBe(true))
    const end = events.find((e) => !e.loading && e.info?.kind === 'app-api')!
    expect(end.info?.phase).toBe('success')
    expect(end.info?.key).toBe('app-api')
    await vi.waitFor(() => expect(bar.dataset.progressState).toBe('idle'), { timeout: 1500 })
  })
})
