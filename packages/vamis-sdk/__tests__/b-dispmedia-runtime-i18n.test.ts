// @vitest-environment happy-dom
import { createApp, defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, registerLocale } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis'

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []
const rootMounts: Array<{ unmount: () => void; remove: () => void }> = []

afterEach(async () => {
  vi.unstubAllGlobals()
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
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  schema: Record<string, unknown>,
  options: {
    data?: Record<string, unknown>
    locale?: string
    notify?: (level: string, msg: string) => boolean | void
    fetcher?: (api: any, data?: any, opts?: any) => Promise<unknown>
  } = {},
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
    { notify: options.notify || (() => {}), ...(options.fetcher ? { fetcher: options.fetcher } : {}) },
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

describe('B-DispMedia runtime i18n, host overrides and locale switching', () => {
  it('localizes Images empty placeholder on one mounted instance and honors host preset/custom placeholder', async () => {
    const empty = mount({ type: 'images', value: [] }, { locale: 'zh-CN' })
    await flush()
    const text = () => empty.host.querySelector('.vamis-images__empty')?.textContent?.trim()
    expect(text()).toBe('暂无图片')
    empty.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(text()).toBe('No image')
    empty.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(text()).toBe('暂无图片')

    const custom = mount({ type: 'images', value: [], placeholder: '空图片' }, { locale: 'en-US' })
    await flush()
    expect(custom.host.querySelector('.vamis-images__empty')?.textContent?.trim()).toBe('空图片')

    try {
      registerLocale('zh-CN', { 'Images.runtime.empty': 'HOST_EMPTY_IMAGES' })
      const preset = mount({ type: 'images', value: [] }, { locale: 'zh-CN' })
      await flush()
      expect(preset.host.querySelector('.vamis-images__empty')?.textContent?.trim()).toBe('HOST_EMPTY_IMAGES')
    } finally {
      registerLocale('zh-CN', { 'Images.runtime.empty': '暂无图片' })
    }
  })

  it('localizes Log filter placeholder and stopped-stream notification in zh/en', async () => {
    const staticLog = mount(
      { type: 'log', source: 'static line', operation: ['filter'] },
      { locale: 'zh-CN' },
    )
    await flush()
    const filterPlaceholder = () =>
      staticLog.host.querySelector<HTMLInputElement>('.vamis-log__filter')?.getAttribute('placeholder')
    expect(filterPlaceholder()).toBe('过滤词')
    staticLog.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(filterPlaceholder()).toBe('Filter')
    staticLog.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(filterPlaceholder()).toBe('过滤词')

    async function stopStream(locale: 'zh-CN' | 'en-US') {
      const enc = new TextEncoder()
      let first = true
      const pending: { resolve: ((value: { done: boolean; value?: Uint8Array }) => void) | null } = {
        resolve: null,
      }
      const reader = {
        read: () => {
          if (first) {
            first = false
            return Promise.resolve({ done: false, value: enc.encode('line1\n') })
          }
          return new Promise<{ done: boolean; value?: Uint8Array }>((resolve) => {
            pending.resolve = resolve
          })
        },
        cancel: () => Promise.resolve(),
      }
      const fetchMock = vi.fn(async () => ({ status: 200, body: { getReader: () => reader } }))
      vi.stubGlobal('fetch', fetchMock)
      const messages: Array<[string, string]> = []
      const mounted = mount(
        { type: 'log', source: '/stream-logs', operation: ['stop', 'filter'] },
        {
          locale,
          notify: (level, msg) => {
            messages.push([level, msg])
          },
        },
      )
      await flush(10)
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(mounted.host.querySelector('.vamis-log__filter')?.getAttribute('placeholder')).toBe(
        locale === 'zh-CN' ? '过滤词' : 'Filter',
      )
      mounted.host.querySelector<HTMLElement>('.vamis-log__operation a')!.click()
      await flush()
      pending.resolve?.({ done: false, value: new TextEncoder().encode('line2\n') })
      await flush(12)
      expect(messages).toContainEqual([
        'success',
        locale === 'zh-CN' ? '日志已经停止刷新' : 'Log refresh stopped',
      ])
      mounted.scoped.unmount()
      mounted.host.remove()
      const idx = mounts.indexOf(mounted)
      if (idx >= 0) mounts.splice(idx, 1)
      vi.unstubAllGlobals()
    }

    await stopStream('zh-CN')
    await stopStream('en-US')
  })

  it('localizes OfficeViewer empty placeholder and fetch error live, switches locale and honors host overrides', async () => {
    const office = mount({ type: 'office-viewer' }, { locale: 'zh-CN' })
    await flush()
    expect(office.host.querySelector('[data-slot="office-viewer"] .vamis-office-viewer__empty')).toBeTruthy()
    expect(office.host.textContent).toContain('office viewer')
    office.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(office.host.querySelector('[data-slot="office-viewer"] .vamis-office-viewer__empty')).toBeTruthy()

    const failing = () =>
      mount(
        { type: 'office-viewer', src: '/doc/a.docx' },
        { locale: 'zh-CN', fetcher: vi.fn(async () => ({ ok: false, status: 404 })) },
      )
    const failed = failing()
    await flush(10)
    expect(failed.host.querySelector('.vamis-office-viewer__error')?.textContent).toBe('加载失败 url:/doc/a.docx')
    failed.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(failed.host.querySelector('.vamis-office-viewer__error')?.textContent).toBe('Loading failed url:/doc/a.docx')

    const pdf = mount({ type: 'pdf-viewer' }, { locale: 'zh-CN' })
    await flush()
    expect(pdf.host.querySelector('[data-slot="pdf-viewer"] .vamis-pdf-viewer__empty')).toBeTruthy()
    expect(pdf.host.textContent).toContain('PDF viewer')
    pdf.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(pdf.host.querySelector('[data-slot="pdf-viewer"] .vamis-pdf-viewer__empty')).toBeTruthy()

    try {
      registerLocale('en-US', { loadingFailed: 'HOST_LOAD_FAILED' })
      const presetOffice = mount(
        { type: 'office-viewer', src: '/doc/a.docx' },
        { locale: 'en-US', fetcher: vi.fn(async () => ({ ok: false, status: 500 })) },
      )
      await flush(10)
      expect(presetOffice.host.querySelector('.vamis-office-viewer__error')?.textContent).toBe(
        'HOST_LOAD_FAILED url:/doc/a.docx',
      )
      extendLocale('en-US', { loadingFailed: 'LATE_LOAD_FAILED' })
      const late = mount(
        { type: 'office-viewer', src: '/doc/b.docx' },
        { locale: 'en-US', fetcher: vi.fn(async () => ({ ok: false, status: 500 })) },
      )
      await flush(10)
      expect(late.host.querySelector('.vamis-office-viewer__error')?.textContent).toBe(
        'LATE_LOAD_FAILED url:/doc/b.docx',
      )
    } finally {
      registerLocale('en-US', { loadingFailed: 'Loading failed' })
    }
  })

  it('localizes Video poster labels, duration warning and load failure with live locale switching', async () => {
    const video = mount(
      {
        type: 'video',
        src: 'raw:/v.mp4',
        poster: 'raw:/poster.png',
        splitPoster: true,
        minPosterDimension: { width: 100, height: 80 },
        minVideoDuration: 10,
      },
      { locale: 'zh-CN' },
    )
    await flush()
    const posterImg = video.host.querySelector<HTMLImageElement>('img[alt="poster"]')!
    expect(video.host.textContent).toContain('封面')
    Object.defineProperty(posterImg, 'naturalWidth', { value: 50, configurable: true })
    Object.defineProperty(posterImg, 'naturalHeight', { value: 40, configurable: true })
    posterImg.dispatchEvent(new Event('load'))
    const videoEl = video.host.querySelector<HTMLVideoElement>('video.vamis-video__video')!
    Object.defineProperty(videoEl, 'duration', { value: 5, configurable: true })
    videoEl.dispatchEvent(new Event('loadedmetadata'))
    await flush()
    expect(video.host.textContent).toContain('封面尺寸小于')
    expect(video.host.textContent).toContain('视频时长小于 10 秒')

    video.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(video.host.textContent).toContain('Poster')
    expect(video.host.textContent).toContain('Poster size is smaller than')
    expect(video.host.textContent).toContain('Video duration is less than 10 seconds')
    video.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(video.host.textContent).toContain('视频时长小于 10 秒')

    const hls = mount(
      { type: 'video', src: '/live.m3u8', videoType: 'application/x-mpegURL' },
      { locale: 'zh-CN' },
    )
    await vi.waitFor(
      () => expect(hls.host.querySelector('.vamis-video__error')?.textContent?.trim()).toBe('视频加载失败'),
      { timeout: 5000 },
    )
    hls.scoped.updateProps({ locale: 'en-US' })
    await flush(10)
    expect(hls.host.querySelector('.vamis-video__error')?.textContent?.trim()).toBe('Video failed to load')
  })

  it('lets VamisRoot translate override runtime copy and falls back to built-in locale packs', async () => {
    const rootHost = document.createElement('div')
    document.body.appendChild(rootHost)
    const app = createApp(
      defineComponent({
        setup() {
          return () =>
            h(VamisRoot as never, {
              schema: { type: 'images', value: [] },
              locale: 'zh-CN',
              translate: (key: string) =>
                key === 'Images.runtime.empty' ? 'ROOT_IMAGES_EMPTY' : key,
            })
        },
      }),
    )
    app.mount(rootHost)
    rootMounts.push({ unmount: () => app.unmount(), remove: () => rootHost.remove() })
    await flush()
    expect(rootHost.querySelector('.vamis-images__empty')?.textContent?.trim()).toBe('ROOT_IMAGES_EMPTY')

    const enHost = document.createElement('div')
    document.body.appendChild(enHost)
    const enApp = createApp(
      defineComponent({
        setup() {
          return () =>
            h(VamisRoot as never, {
              schema: { type: 'images', value: [] },
              locale: 'en-US',
            })
        },
      }),
    )
    enApp.mount(enHost)
    rootMounts.push({ unmount: () => enApp.unmount(), remove: () => enHost.remove() })
    await flush()
    expect(enHost.querySelector('.vamis-images__empty')?.textContent?.trim()).toBe('No image')
  })
})
