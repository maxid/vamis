// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface CapturedEvent {
  kind: 'event'
  type: string
  native?: string
  data: Record<string, any>
}

interface CapturedFlow {
  kind: 'flow'
  msg?: string
}

const captured: Array<CapturedEvent | CapturedFlow> = []
const eventsOf = () => captured.filter((item): item is CapturedEvent => item.kind === 'event')
const flowsOf = () => captured.filter((item): item is CapturedFlow => item.kind === 'flow')

registerAction('bDispMediaCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  captured.push({
    kind: 'event',
    type: event.type,
    native: event.context?.nativeEvent?.type,
    data: { ...((event.data || {}) as Record<string, any>) },
  })
})

registerAction('bDispMediaPrevent', (_action, ctx) => {
  ctx.event?.preventDefault()
})

registerAction('bDispMediaFlow', (action, _ctx) => {
  captured.push({ kind: 'flow', msg: (action as Record<string, any>).msg })
})

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []

beforeEach(() => {
  captured.length = 0
})

afterEach(async () => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  captured.length = 0
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  schema: Record<string, unknown>,
  options: { data?: Record<string, unknown>; locale?: string; notify?: (level: string, msg: string) => void } = {},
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

const HOST = ['click', 'mouseenter', 'mouseleave']
const EVENT_ACTIONS = (names: string[]) =>
  Object.fromEntries(names.map((name) => [name, { actions: [{ actionType: 'bDispMediaCapture' }] }]))

function buttonByLabel(host: HTMLElement, label: string): HTMLButtonElement {
  const found = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(
    (button) => button.textContent?.trim() === label,
  )
  if (!found) throw new Error(`Button not found: ${label}`)
  return found
}

function setInputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('B-DispMedia runtime contract: iframe / image / images', () => {
  it('iframe renders native attributes, host events once and dynamic amis:* message events', async () => {
    const { host } = mount(
      {
        type: 'page',
        data: { iframeName: 'Alice' },
        body: [
          {
            type: 'iframe',
            id: 'media-iframe',
            src: 'data:text/html;base64,PGh0bWw+PC9odG1sPg==',
            width: 320,
            height: '200px',
            name: 'frameA',
            allow: 'camera',
            sandbox: 'allow-scripts',
            referrerpolicy: 'origin',
            frameBorder: 2,
            onEvent: {
              ...EVENT_ACTIONS(HOST),
              detail: { actions: [{ actionType: 'bDispMediaCapture' }] },
            },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    const iframe = host.querySelector<HTMLIFrameElement>('.vamis-iframe')!
    expect(iframe).toBeTruthy()
    expect(iframe.getAttribute('src')).toBe('data:text/html;base64,PGh0bWw+PC9odG1sPg==')
    expect(iframe.style.width).toBe('320px')
    expect(iframe.style.height).toBe('200px')
    expect(iframe.getAttribute('name')).toBe('frameA')
    expect(iframe.getAttribute('allow')).toBe('camera')
    expect(iframe.getAttribute('sandbox')).toBe('allow-scripts')
    expect(iframe.getAttribute('referrerpolicy')).toBe('origin')
    expect(iframe.getAttribute('frameborder')).toBe('2')

    const wrapper = iframe.closest('.vamis-node') || iframe
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    wrapper.dispatchEvent(new MouseEvent('click'))
    await flush()
    expect(eventsOf().map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
      ['click', 'click'],
    ])
    expect(eventsOf().filter((item) => item.type === 'click')).toHaveLength(1)

    captured.length = 0
    window.dispatchEvent(
      new MessageEvent('message', { data: { type: 'amis:detail', data: { iframeId: '111' } } }),
    )
    await flush()
    expect(eventsOf()).toHaveLength(1)
    expect(eventsOf()[0].type).toBe('detail')
    expect(eventsOf()[0].data.iframeId).toBe('111')
    expect(eventsOf()[0].data.iframeName).toBe('Alice')

    const invalid = mount({ type: 'iframe', src: 'javascript:alert(1)' }, { locale: 'zh-CN' })
    await flush()
    expect(invalid.host.querySelector('.vamis-iframe')).toBeNull()
    expect(invalid.host.textContent).toContain('iframe 地址不合法')
  })

  it('image dispatches click once with native context, host hover events, clickAction/prevented and preview/zoom actions', async () => {
    const { host } = mount(
      {
        type: 'page',
        data: { name: 'Alice', imageUrl: '/a.png' },
        body: [
          {
            type: 'image',
            id: 'media-image',
            src: '/a.png',
            title: '标题 ${name}',
            imageCaption: '描述',
            enlargeAble: true,
            originalSrc: '/orig.png',
            showToolbar: true,
            clickAction: { actionType: 'bDispMediaFlow', msg: 'IMG-CLICK' },
            onEvent: EVENT_ACTIONS(HOST),
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    const field = host.querySelector<HTMLElement>('.vamis-image-field')!
    expect(field).toBeTruthy()
    expect(field.querySelector('img')?.getAttribute('src')).toBe('/a.png')
    expect(field.textContent).toContain('标题 Alice')
    expect(field.textContent).toContain('描述')
    expect(field.querySelector('.vamis-image-overlay__view')).toBeTruthy()

    const wrapper = field.closest('.vamis-node') || field
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()
    expect(eventsOf().map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
    ])
    captured.length = 0

    field.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(eventsOf()).toHaveLength(1)
    expect(eventsOf()[0].type).toBe('click')
    expect(eventsOf()[0].native).toBe('click')
    expect(eventsOf()[0].data.name).toBe('Alice')
    expect(flowsOf().map((item) => item.msg)).toEqual(['IMG-CLICK'])

    captured.length = 0
    field.querySelector<HTMLElement>('.vamis-image-overlay__view')!.click()
    await flush()
    expect(eventsOf()).toHaveLength(0)
    expect(document.querySelector('.vamis-image-gallery')).toBeTruthy()
    document.querySelector<HTMLElement>('.vamis-image-gallery__close')!.click()
    await flush()
    expect(document.querySelector('.vamis-image-gallery')).toBeNull()

    const prevented = mount(
      {
        type: 'image',
        src: '/b.png',
        clickAction: { actionType: 'bDispMediaFlow', msg: 'IMG-PREVENTED' },
        onEvent: {
          click: { actions: [{ actionType: 'bDispMediaPrevent' }, { actionType: 'bDispMediaCapture' }] },
        },
      },
      { locale: 'zh-CN' },
    )
    await flush()
    prevented.host.querySelector<HTMLElement>('.vamis-image-field')!.click()
    await flush()
    expect(flowsOf().map((item) => item.msg)).not.toContain('IMG-PREVENTED')
    expect(eventsOf().filter((item) => item.type === 'click')).toHaveLength(1)

    captured.length = 0
    const actionsMount = mount(
      {
        type: 'page',
        body: [
          {
            type: 'image',
            id: 'img-actions',
            src: '/zoom.png',
            title: 'Zoom',
            minScale: 50,
            maxScale: 200,
            enlargeAble: true,
          },
          {
            type: 'button',
            label: '放大',
            onEvent: {
              click: { actions: [{ actionType: 'zoom', componentId: 'img-actions', args: { scale: 50 } }] },
            },
          },
          {
            type: 'button',
            label: '预览',
            onEvent: { click: { actions: [{ actionType: 'preview', componentId: 'img-actions' }] } },
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    buttonByLabel(actionsMount.host, '放大').click()
    await flush()
    expect(actionsMount.host.querySelector<HTMLElement>('.vamis-image-field')!.style.transform).toBe('scale(1.5)')
    buttonByLabel(actionsMount.host, '放大').click()
    await flush()
    expect(actionsMount.host.querySelector<HTMLElement>('.vamis-image-field')!.style.transform).toBe('scale(2)')
    buttonByLabel(actionsMount.host, '预览').click()
    await flush()
    expect(document.querySelector('.vamis-image-gallery')).toBeTruthy()
  })

  it('images resolves source/options/value/delimiter, displayMode full, sortType layout and host events once', async () => {
    const data = { photos: [{ image: '/a.png', title: 'A' }, { image: '/b.png', title: 'B' }] }
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'images',
            source: '${photos}',
            displayMode: 'thumb',
            hoverMode: 'text-style-4',
            onEvent: EVENT_ACTIONS(HOST),
          },
        ],
      },
      { data, locale: 'zh-CN' },
    )
    await flush()
    const field = host.querySelector<HTMLElement>('.vamis-images-field')!
    expect(field).toBeTruthy()
    expect(field.querySelectorAll('.vamis-images__item')).toHaveLength(2)
    expect(Array.from(field.querySelectorAll<HTMLImageElement>('img')).map((img) => img.getAttribute('src'))).toEqual([
      '/a.png',
      '/b.png',
    ])
    const wrapper = field.closest('.vamis-node') || field
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    wrapper.dispatchEvent(new MouseEvent('click'))
    await flush()
    expect(eventsOf().map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
      ['click', 'click'],
    ])

    const full = mount(
      { type: 'images', source: '${photos}', displayMode: 'full', fullThumbMode: 'contain' },
      { data, locale: 'zh-CN' },
    )
    await flush()
    expect(full.host.querySelector('.vamis-images__full-image')?.getAttribute('src')).toBe('/a.png')
    expect(full.host.querySelector('.vamis-images__full-index')?.textContent?.trim()).toBe('1/2')
    expect(full.host.querySelector('.vamis-images__full-image')?.classList.contains('is-contain')).toBe(true)

    const delimited = mount(
      { type: 'images', value: '/x.png|/y.png', delimiter: '|' },
      { locale: 'zh-CN' },
    )
    await flush()
    expect(
      Array.from(delimited.host.querySelectorAll<HTMLImageElement>('.vamis-images img')).map((img) => img.getAttribute('src')),
    ).toEqual(['/x.png', '/y.png'])

    const sorted = mount(
      {
        type: 'images',
        options: ['/s1.png', '/s2.png'],
        sortType: 'sm-ss-sss-m',
        width: 800,
        height: 450,
        hoverMode: 'text-style-4',
      },
      { locale: 'zh-CN' },
    )
    await flush()
    const sortRoot = sorted.host.querySelector<HTMLElement>('.vamis-images__sort')!
    expect(sortRoot).toBeTruthy()
    expect(sortRoot.classList.contains('sm-ss-sss-m')).toBe(true)
    expect(sortRoot.style.width).toBe('800px')
    expect(sortRoot.style.height).toBe('450px')
    expect(sortRoot.querySelectorAll('.vamis-images__item')).toHaveLength(2)
  })
})

describe('B-DispMedia runtime contract: log / office / pdf / video', () => {
  it('log renders static lines, operations, filter, clear and host events once', async () => {
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'log',
            source: '${logs}',
            height: 200,
            maxLength: 10,
            autoScroll: true,
            operation: ['stop', 'restart', 'showLineNumber', 'clear', 'filter'],
            onEvent: EVENT_ACTIONS(HOST),
          },
        ],
      },
      { data: { logs: ['line A', 'line B', 'line C'] }, locale: 'zh-CN' },
    )
    await flush()
    const log = host.querySelector<HTMLElement>('.vamis-log')!
    expect(log).toBeTruthy()
    const lines = () => Array.from(log.querySelectorAll('.vamis-log__line')).map((node) => node.textContent?.trim() || '')
    expect(lines()).toEqual(['line A', 'line B', 'line C'])
    expect(log.querySelector<HTMLElement>('.vamis-log__body')!.style.height).toBe('200px')

    const operations = Array.from(log.querySelectorAll<HTMLElement>('.vamis-log__operation a'))
    expect(operations.map((node) => node.getAttribute('title'))).toEqual([
      '停止',
      '刷新',
      '显示行号',
      '清空',
    ])
    expect(log.querySelector('.vamis-log__filter')).toBeTruthy()
    const filter = log.querySelector<HTMLInputElement>('.vamis-log__filter')!
    expect(filter.getAttribute('placeholder')).toBe('过滤词')

    operations.find((node) => node.getAttribute('title') === '显示行号')!.click()
    await flush()
    expect(log.querySelectorAll('.vamis-log__line-number').length).toBe(3)
    expect(log.querySelector('.vamis-log__line-number')?.textContent?.trim()).toBe('1')

    setInputValue(filter, 'B')
    await flush()
    expect(lines()).toHaveLength(1)
    expect(lines()[0]).toContain('line B')
    expect(log.querySelector('.vamis-log__line-highlight')?.textContent).toBe('B')

    operations.find((node) => node.getAttribute('title') === '清空')!.click()
    await flush()
    expect(log.querySelectorAll('.vamis-log__line')).toHaveLength(0)
    expect(log.querySelector('.vamis-log__body')?.textContent).toContain('加载中')

    captured.length = 0
    const wrapper = log.closest('.vamis-node') || log
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    wrapper.dispatchEvent(new MouseEvent('click'))
    await flush()
    expect(eventsOf().map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
      ['click', 'click'],
    ])
  })

  it('office-viewer and pdf-viewer resolve src/name, render their own canonical stub and host events once', async () => {
    const { host } = mount(
      {
        type: 'page',
        data: { docField: '/doc/from-data.docx', pdfField: '/pdf/from-data.pdf' },
        body: [
          {
            type: 'office-viewer',
            id: 'office-node',
            src: '/doc/report.docx',
            onEvent: EVENT_ACTIONS(HOST),
          },
          {
            type: 'office-viewer',
            id: 'office-by-name',
            name: 'docField',
          },
          {
            type: 'pdf-viewer',
            id: 'pdf-node',
            src: '/pdf/manual.pdf',
            onEvent: EVENT_ACTIONS(HOST),
          },
          {
            type: 'pdf-viewer',
            id: 'pdf-by-name',
            name: 'pdfField',
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    const office = host.querySelector('.vamis-viewer-stub[data-slot="office-viewer"]')!
    expect(office.querySelector('.vamis-viewer-stub__kind')?.textContent).toBe('office-viewer')
    expect(office.querySelector('.vamis-viewer-stub__file')?.textContent).toBe('report.docx')
    expect(office.querySelector('.vamis-viewer-stub__src')?.textContent).toBe('/doc/report.docx')
    expect(office.querySelector('.vamis-viewer-stub__hint')?.textContent).toBe('未接入预览')
    expect(host.querySelectorAll('.vamis-viewer-stub[data-slot="office-viewer"]').length).toBe(2)
    const officeByName = host.querySelectorAll('.vamis-viewer-stub[data-slot="office-viewer"]')[1]
    expect(officeByName.querySelector('.vamis-viewer-stub__src')?.textContent).toBe('/doc/from-data.docx')
    expect(officeByName.querySelector('.vamis-viewer-stub__file')?.textContent).toBe('from-data.docx')

    const pdf = host.querySelector('.vamis-viewer-stub[data-slot="pdf-viewer"]')!
    expect(pdf.querySelector('.vamis-viewer-stub__file')?.textContent).toBe('manual.pdf')
    expect(pdf.querySelector('.vamis-viewer-stub__src')?.textContent).toBe('/pdf/manual.pdf')
    expect(pdf.querySelector('.vamis-viewer-stub__hint')?.textContent).toBe('未接入预览')
    const pdfByName = host.querySelectorAll('.vamis-viewer-stub[data-slot="pdf-viewer"]')[1]
    expect(pdfByName.querySelector('.vamis-viewer-stub__src')?.textContent).toBe('/pdf/from-data.pdf')

    const officeNode = office.closest('.vamis-node')!
    officeNode.dispatchEvent(new MouseEvent('mouseenter'))
    officeNode.dispatchEvent(new MouseEvent('mouseleave'))
    officeNode.dispatchEvent(new MouseEvent('click'))
    await flush()
    expect(eventsOf().map((item) => item.type)).toEqual(['mouseenter', 'mouseleave', 'click'])
    captured.length = 0
    const pdfNode = pdf.closest('.vamis-node')!
    pdfNode.dispatchEvent(new MouseEvent('mouseenter'))
    pdfNode.dispatchEvent(new MouseEvent('mouseleave'))
    pdfNode.dispatchEvent(new MouseEvent('click'))
    await flush()
    expect(eventsOf().map((item) => item.type)).toEqual(['mouseenter', 'mouseleave', 'click'])

    const fallback = mount(
      { type: 'office-viewer', name: 'docField' },
      { data: { docField: '/doc/from-data.docx' }, locale: 'zh-CN' },
    )
    await flush()
    expect(fallback.host.querySelector('.vamis-viewer-stub__src')?.textContent).toBe('/doc/from-data.docx')
  })

  it('video renders source/poster/frames/rates, emits play/pause/ended with payload and host events once', async () => {
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'video',
            id: 'media-video',
            src: 'raw:/video/trailer.mp4',
            poster: 'raw:/poster.png',
            aspectRatio: '4:3',
            muted: true,
            loop: true,
            frames: { '00:10': '/f1.png', '00:20': '/f2.png', '$$id': 'u:ignored' },
            columnsCount: 2,
            framesClassName: 'fc',
            playerClassName: 'pc',
            rates: [1, 1.5],
            minPosterDimension: { width: 100, height: 80 },
            minVideoDuration: 10,
            splitPoster: false,
            onEvent: EVENT_ACTIONS(['play', 'pause', 'ended', ...HOST]),
          },
        ],
      },
      { locale: 'zh-CN' },
    )
    await flush()
    const root = host.querySelector<HTMLElement>('.vamis-video')!
    expect(root).toBeTruthy()
    const player = root.querySelector<HTMLElement>('.vamis-video__player')!
    expect(player.classList.contains('pc')).toBe(true)
    expect(player.style.paddingTop).toBe('75%')
    const video = root.querySelector<HTMLVideoElement>('video.vamis-video__video')!
    expect(video).toBeTruthy()
    expect(video.getAttribute('src')).toBe('/video/trailer.mp4')
    expect(video.getAttribute('muted')).toBe('')
    expect(video.hasAttribute('loop')).toBe(true)
    expect(root.querySelector('.vamis-video__poster')).toBeTruthy()
    expect(root.querySelector('.vamis-video__frame-list')?.classList.contains('fc')).toBe(true)
    expect(root.querySelectorAll('.vamis-video__frame')).toHaveLength(2)
    expect(root.querySelector('.vamis-video__rate')).toBeTruthy()

    video.dispatchEvent(new Event('play'))
    await flush()
    expect(eventsOf()).toHaveLength(1)
    expect(eventsOf()[0].type).toBe('play')
    expect(eventsOf()[0].data.src).toBe('/video/trailer.mp4')
    expect(typeof eventsOf()[0].data.currentTime).toBe('number')
    expect(typeof eventsOf()[0].data.duration).toBe('number')
    expect(eventsOf()[0].native).toBeUndefined()

    video.dispatchEvent(new Event('pause'))
    await flush()
    expect(eventsOf().map((item) => item.type)).toEqual(['play', 'pause'])
    expect(eventsOf()[1].data.src).toBe('/video/trailer.mp4')
    expect(typeof eventsOf()[1].data.currentTime).toBe('number')
    expect(typeof eventsOf()[1].data.duration).toBe('number')

    video.dispatchEvent(new Event('ended'))
    await flush()
    expect(eventsOf().map((item) => item.type)).toEqual(['play', 'pause', 'ended'])
    expect(typeof eventsOf()[2].data.duration).toBe('number')
    expect(eventsOf()[2].data.src).toBeUndefined()

    captured.length = 0
    const wrapper = root.closest('.vamis-node') || root
    wrapper.dispatchEvent(new MouseEvent('mouseenter'))
    wrapper.dispatchEvent(new MouseEvent('mouseleave'))
    wrapper.dispatchEvent(new MouseEvent('click'))
    await flush()
    expect(eventsOf().map((item) => [item.type, item.native])).toEqual([
      ['mouseenter', 'mouseenter'],
      ['mouseleave', 'mouseleave'],
      ['click', 'click'],
    ])
  })
})
