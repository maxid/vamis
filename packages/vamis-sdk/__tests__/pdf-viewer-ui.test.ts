// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ApiObject, PlainObject } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const pdfMock = vi.hoisted(() => ({
  numPages: 3,
  calls: [] as Array<{ data: Uint8Array; destroyed: boolean }>,
  pages: [] as number[],
  getDocumentError: false,
  taskDestroyed: 0,
  docDestroyed: 0,
  cancelCalls: 0,
}))

vi.mock('../../vamis/src/renderers/display/pdf-preview', () => ({
  loadPdfJs: vi.fn(async () => ({
    GlobalWorkerOptions: { workerSrc: 'mock-worker.js' },
    getDocument: (options: { data: Uint8Array }) => {
      if (pdfMock.getDocumentError) {
        return {
          promise: Promise.reject(new Error('bad pdf')),
          destroy: vi.fn(async () => {
            pdfMock.taskDestroyed += 1
          }),
        }
      }
      const entry = { data: options.data, destroyed: false }
      pdfMock.calls.push(entry)
      return {
        promise: Promise.resolve({
          numPages: pdfMock.numPages,
          getPage: async (pageNumber: number) => {
            pdfMock.pages.push(pageNumber)
            return {
              getViewport: ({ scale }: { scale: number }) => ({
                width: 595 * scale,
                height: 842 * scale,
              }),
              render: () => ({
                promise: Promise.resolve(),
                cancel: () => {
                  pdfMock.cancelCalls += 1
                },
              }),
            }
          },
          destroy: async () => {
            entry.destroyed = true
            pdfMock.docDestroyed += 1
          },
        }),
        destroy: vi.fn(async () => {
          pdfMock.taskDestroyed += 1
        }),
      }
    },
  })),
}))

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  pdfMock.numPages = 3
  pdfMock.calls.length = 0
  pdfMock.pages.length = 0
  pdfMock.getDocumentError = false
  pdfMock.taskDestroyed = 0
  pdfMock.docDestroyed = 0
  pdfMock.cancelCalls = 0
  await nextTick()
})

async function flush(times = 10) {
  for (let i = 0; i < times; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

interface FetchCall {
  api: ApiObject
  data: PlainObject | undefined
  options: unknown
}

function mount(
  schema: Record<string, unknown>,
  options: {
    data?: Record<string, unknown>
    locale?: string
    fetcher?: (api: ApiObject, data?: PlainObject, opts?: { signal?: AbortSignal }) => Promise<unknown>
  } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const fetcher = options.fetcher || vi.fn(async () => ({ ok: true, data: new ArrayBuffer(16) }))
  const scoped = embed(
    host,
    schema,
    { data: options.data, locale: options.locale || 'zh-CN' },
    { notify: () => {}, fetcher } as unknown as Parameters<typeof embed>[3],
  )
  mounts.push(scoped)
  return { host, scoped, fetcher }
}

describe('PdfViewer real preview parity', () => {
  it('renders empty SVG placeholder without src/name, empty wrapper for unresolved name, and loads ArrayBuffer from name field', async () => {
    const empty = mount({ type: 'pdf-viewer' })
    await flush(3)
    expect(empty.host.querySelector('[data-slot="pdf-viewer"] .vamis-pdf-viewer__empty')).toBeTruthy()
    expect(empty.host.textContent).toContain('PDF viewer')
    expect(empty.host.querySelector('.vamis-pdf-viewer')).toBeNull()

    const namedEmpty = mount({ type: 'pdf-viewer', name: 'file' })
    await flush(3)
    expect(namedEmpty.host.querySelector('[data-slot="pdf-viewer"] .vamis-pdf-viewer__empty')).toBeNull()
    expect(namedEmpty.host.textContent?.trim()).toBe('')

    const bytes = new Uint8Array([37, 80, 68, 70]).buffer
    const named = mount({ type: 'pdf-viewer', name: 'file', width: 400 })
    named.scoped.updateProps({ data: { file: new Blob([bytes], { type: 'application/pdf' }) } })
    await flush(12)
    const canvas = named.host.querySelector<HTMLCanvasElement>('.vamis-pdf-viewer__canvas')
    expect(canvas).toBeTruthy()
    expect(canvas!.style.width).toBe('400px')
    expect(canvas!.style.height).toBe('566px')
    expect(named.host.querySelector('.vamis-pdf-viewer__tool')?.textContent).toContain('/3')
    expect(pdfMock.calls[0]?.data.byteLength).toBe(bytes.byteLength)
  })

  it('fetches src as arraybuffer through env.fetcher, renders canvas/tool, paginates, validates page input and zooms', async () => {
    const calls: FetchCall[] = []
    const fetcher = vi.fn(async (api: ApiObject, data?: PlainObject, opts?: { signal?: AbortSignal }) => {
      calls.push({ api, data, options: opts })
      return { ok: true, data: new ArrayBuffer(24) }
    })
    const { host } = mount(
      { type: 'pdf-viewer', src: '/examples/static/simple.pdf', width: 500 },
      { fetcher },
    )
    await flush(12)
    expect(calls).toHaveLength(1)
    expect(calls[0].api).toMatchObject({
      url: '/examples/static/simple.pdf',
      method: 'get',
      responseType: 'arraybuffer',
    })
    const canvas = host.querySelector<HTMLCanvasElement>('.vamis-pdf-viewer__canvas')!
    expect(canvas.style.width).toBe('500px')
    expect(canvas.style.height).toBe('707px')
    expect(canvas.width).toBe(500)
    expect(canvas.height).toBe(707)
    expect(host.querySelector('.vamis-pdf-viewer__content')?.classList.contains('is-loaded')).toBe(true)
    const tool = host.querySelector<HTMLElement>('.vamis-pdf-viewer__tool')!
    expect(tool.textContent).toContain('/3')
    const input = tool.querySelector<HTMLInputElement>('.page-input')!
    expect(input.value).toBe('1')
    const icons = [...tool.querySelectorAll<HTMLElement>('.vamis-pdf-viewer__icon')]
    expect(icons).toHaveLength(4)

    icons[1].click()
    await flush(6)
    expect(input.value).toBe('2')
    expect(pdfMock.pages[pdfMock.pages.length - 1]).toBe(2)
    icons[0].click()
    await flush(6)
    expect(input.value).toBe('1')
    icons[0].click()
    await flush(6)
    expect(input.value).toBe('1')

    input.value = '3'
    input.dispatchEvent(new Event('blur'))
    await flush(6)
    expect(pdfMock.pages[pdfMock.pages.length - 1]).toBe(3)
    input.value = '9'
    input.dispatchEvent(new Event('blur'))
    await flush(4)
    expect(input.value).toBe('3')
    input.value = 'abc'
    input.dispatchEvent(new Event('blur'))
    await flush(4)
    expect(input.value).toBe('3')

    icons[2].click()
    await flush(8)
    expect(canvas.style.width).toBe('600px')
    expect(canvas.style.height).toBe('849px')
    icons[3].click()
    await flush(8)
    expect(canvas.style.width).toBe('480px')
    expect(canvas.style.height).toBe('679px')
  })

  it('resolves expression src, background and height, refetches on schema change and destroys old document', async () => {
    const fetcher = vi.fn(async () => ({ ok: true, data: new ArrayBuffer(16) }))
    const { host, scoped } = mount(
      {
        type: 'pdf-viewer',
        src: '${pdfUrl}',
        width: 500,
        height: 400,
        background: '#f5f5f5',
      },
      { data: { pdfUrl: '/first.pdf' }, fetcher },
    )
    await flush(12)
    expect((fetcher.mock.calls[0] as unknown as [ApiObject])[0].url).toBe('/first.pdf')
    const page = host.querySelector<HTMLElement>('.vamis-pdf-viewer__page')!
    expect(page.getAttribute('style')).toContain('#f5f5f5')
    const canvas = host.querySelector<HTMLCanvasElement>('.vamis-pdf-viewer__canvas')!
    expect(canvas.style.maxHeight).toBe('400px')
    expect(pdfMock.calls).toHaveLength(1)
    scoped.updateSchema({ type: 'pdf-viewer', src: '/second.pdf', width: 500 })
    await flush(12)
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect((fetcher.mock.calls[1] as unknown as [ApiObject])[0].url).toBe('/second.pdf')
    expect(pdfMock.calls).toHaveLength(2)
    expect(pdfMock.calls[0].destroyed).toBe(true)
  })

  it('shows localized loadingFailed error for fetch/PDF errors and updates live locale', async () => {
    const fetcher = vi.fn(async () => ({ ok: false, status: 404 }))
    const { host, scoped } = mount(
      { type: 'pdf-viewer', src: '/missing.pdf' },
      { fetcher },
    )
    await flush(10)
    expect(host.querySelector('.vamis-pdf-viewer')).toBeNull()
    expect(host.querySelector('.vamis-pdf-viewer__error')?.textContent).toBe('加载失败 url:/missing.pdf')
    scoped.updateProps({ locale: 'en-US' })
    await flush(4)
    expect(host.querySelector('.vamis-pdf-viewer__error')?.textContent).toBe('Loading failed url:/missing.pdf')

    pdfMock.getDocumentError = true
    const bad = mount({ type: 'pdf-viewer', src: '/bad.pdf' }, { fetcher: vi.fn(async () => new ArrayBuffer(8)) })
    await flush(12)
    expect(bad.host.querySelector('.vamis-pdf-viewer__error')?.textContent).toBe('加载失败 url:/bad.pdf')
  })
})
