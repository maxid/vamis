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
    { notify: options.notify || (() => {}) },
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

  it('localizes OfficeViewer/PdfViewer default name and placeholder hint, switches live and honors host overrides', async () => {
    const office = mount({ type: 'office-viewer' }, { locale: 'zh-CN' })
    await flush()
    const officeFile = () => office.host.querySelector('.vamis-viewer-stub__file')?.textContent?.trim()
    const officeHint = () => office.host.querySelector('.vamis-viewer-stub__hint')?.textContent?.trim()
    expect(officeFile()).toBe('office 文档')
    expect(officeHint()).toBe('未接入预览')
    office.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(officeFile()).toBe('Office document')
    expect(officeHint()).toBe('Preview not connected')
    office.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(officeHint()).toBe('未接入预览')

    const pdf = mount({ type: 'pdf-viewer' }, { locale: 'zh-CN' })
    await flush()
    const pdfFile = () => pdf.host.querySelector('.vamis-viewer-stub__file')?.textContent?.trim()
    const pdfHint = () => pdf.host.querySelector('.vamis-viewer-stub__hint')?.textContent?.trim()
    expect(pdfFile()).toBe('pdf 文档')
    expect(pdfHint()).toBe('未接入预览')
    pdf.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(pdfFile()).toBe('PDF document')
    expect(pdfHint()).toBe('Preview not connected')

    try {
      registerLocale('en-US', { 'OfficeViewer.runtime.notConnected': 'HOST_OFFICE_HINT' })
      registerLocale('en-US', { 'PdfViewer.runtime.notConnected': 'HOST_PDF_HINT' })
      const presetOffice = mount({ type: 'office-viewer', src: '/doc/a.docx' }, { locale: 'en-US' })
      const presetPdf = mount({ type: 'pdf-viewer', src: '/pdf/a.pdf' }, { locale: 'en-US' })
      await flush()
      expect(presetOffice.host.querySelector('.vamis-viewer-stub__hint')?.textContent?.trim()).toBe('HOST_OFFICE_HINT')
      expect(presetPdf.host.querySelector('.vamis-viewer-stub__hint')?.textContent?.trim()).toBe('HOST_PDF_HINT')
      extendLocale('en-US', { 'OfficeViewer.runtime.notConnected': 'LATE_OFFICE_HINT' })
      const late = mount({ type: 'office-viewer', src: '/doc/b.docx' }, { locale: 'en-US' })
      await flush()
      expect(late.host.querySelector('.vamis-viewer-stub__hint')?.textContent?.trim()).toBe('LATE_OFFICE_HINT')
      registerLocale('en-US', {
        'OfficeViewer.runtime.notConnected': 'Preview not connected',
        'PdfViewer.runtime.notConnected': 'Preview not connected',
      })
    } finally {
      registerLocale('en-US', {
        'OfficeViewer.runtime.notConnected': 'Preview not connected',
        'PdfViewer.runtime.notConnected': 'Preview not connected',
      })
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
              schema: { type: 'office-viewer', src: '/doc/a.docx' },
              locale: 'zh-CN',
              translate: (key: string) =>
                key === 'OfficeViewer.runtime.notConnected' ? 'ROOT_OFFICE_HINT' : key,
            })
        },
      }),
    )
    app.mount(rootHost)
    rootMounts.push({ unmount: () => app.unmount(), remove: () => rootHost.remove() })
    await flush()
    expect(rootHost.querySelector('.vamis-viewer-stub__hint')?.textContent?.trim()).toBe('ROOT_OFFICE_HINT')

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
