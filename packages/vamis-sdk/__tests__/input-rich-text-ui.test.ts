// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface MockCall {
  vendor: string
  value: string
  disabled: boolean
  locale: string
  placeholder: string
  fileField: string
  options: Record<string, any>
  buttons?: string[]
  richTextToken?: string
  imageApi: { url: string; data: Record<string, unknown> }
  videoApi: { url: string; data: Record<string, unknown> }
  uploadFile: (blob: Blob, filename: string, mediaType?: 'file' | 'image' | 'media') => Promise<any>
  target: HTMLElement
  onChange: (value: string) => void
  onFocus?: () => void
  onBlur?: () => void
}

interface MockHandle {
  call: MockCall
  value: string
  destroyed: boolean
  setContentCalls: string[]
  setContent(value: string): void
  destroy(): void
  emitChange(value: string): void
  emitFocus(): void
  emitBlur(): void
  upload(blob: Blob, filename: string, mediaType?: 'file' | 'image' | 'media'): Promise<any>
}

const richMock = vi.hoisted(() => ({
  fail: false,
  hold: false,
  calls: [] as MockCall[],
  handles: [] as MockHandle[],
  pending: [] as Array<() => void>,
}))

vi.mock('../../vamis/src/renderers/form/rich-text-editor', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    createRichTextEditor: vi.fn(async (opts: MockCall) => {
      if (richMock.fail) throw new Error('editor load failed')
      if (richMock.hold) {
        await new Promise<void>((resolve) => {
          richMock.pending.push(resolve)
        })
      }
      if (richMock.fail) throw new Error('editor load failed')
      const handle: MockHandle = {
        call: opts,
        value: opts.value,
        destroyed: false,
        setContentCalls: [],
        setContent(value: string) {
          this.value = value
          this.setContentCalls.push(value)
        },
        destroy() {
          this.destroyed = true
        },
        emitChange(value: string) {
          this.value = value
          opts.onChange?.(value)
        },
        emitFocus() {
          opts.onFocus?.()
        },
        emitBlur() {
          opts.onBlur?.()
        },
        upload(blob, filename, mediaType = 'image') {
          return opts.uploadFile(blob, filename, mediaType)
        },
      }
      richMock.calls.push(opts)
      richMock.handles.push(handle)
      return handle
    }),
  }
})

interface Captured {
  tag: string
  type: string
  value: unknown
  nativeType?: string
}
const captured: Captured[] = []
registerAction('richCapture', (action, ctx) => {
  const event = ctx.event
  captured.push({
    tag: String(action.tag || ''),
    type: String(event?.type || ''),
    value: ((event?.data || {}) as Record<string, any>).value,
    ...((event?.context as any)?.nativeEvent?.type
      ? { nativeType: String((event?.context as any).nativeEvent.type) }
      : {}),
  })
})
registerAction('richPrevent', (_action, ctx) => {
  ctx.event?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  richMock.fail = false
  richMock.hold = false
  richMock.calls.length = 0
  richMock.handles.length = 0
  richMock.pending.length = 0
  captured.length = 0
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(times = 10) {
  for (let i = 0; i < times; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

async function waitFor(check: () => boolean, timeout = 3000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
  }
  throw new Error('waitFor timeout')
}

interface FetchCall {
  api: any
  data: any
}

function mount(
  schema: Record<string, unknown>,
  options: {
    data?: Record<string, unknown>
    locale?: string
    fetcher?: (api: any, data?: any, opts?: any) => Promise<unknown>
    env?: Record<string, unknown>
  } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const fetcher =
    options.fetcher ||
    vi.fn(async () => ({ status: 0, ok: true, data: { link: '/uploaded.png' } }))
  const scoped = embed(
    host,
    schema,
    { data: options.data, locale: options.locale || 'zh-CN' },
    { notify: () => {}, fetcher, ...(options.env || {}) } as unknown as Parameters<typeof embed>[3],
  )
  mounts.push(scoped)
  return { host, scoped, fetcher }
}

describe('InputRichText real editor integration', () => {
  it('renders loading overlay then real host with Amis defaults, env token vendor switch and default options', async () => {
    richMock.hold = true
    const { host } = mount({ type: 'input-rich-text', name: 'rich', label: 'Rich' })
    await flush(2)
    expect(host.querySelector('.vamis-rich-text-control')).toBeTruthy()
    expect(host.querySelector('.vamis-rich-text__loading')).toBeTruthy()
    expect(host.querySelector('.vamis-rich-text[data-vendor="tinymce"]')).toBeTruthy()
    richMock.pending.shift()!()
    await waitFor(() => host.querySelector('.vamis-rich-text__loading') === null)
    expect(richMock.calls).toHaveLength(1)
    const call = richMock.calls[0]
    expect(call.vendor).toBe('tinymce')
    expect(call.value).toBe('')
    expect(call.placeholder).toBe('请输入')
    expect(call.locale).toBe('zh-CN')
    expect(call.fileField).toBe('file')
    expect(call.options.toolbarButtons).toContain('undo')
    expect(call.imageApi).toEqual({ url: '/api/upload/image', data: {} })
    expect(call.videoApi).toEqual({ url: '/api/upload/video', data: {} })
    expect(call.disabled).toBe(false)
    richMock.hold = false

    const tokenEnv = mount(
      { type: 'input-rich-text', name: 'rich2', label: 'Token' },
      { env: { richTextToken: 'license-key' } },
    )
    await waitFor(() => richMock.calls.length === 2)
    expect(richMock.calls[1].vendor).toBe('froala')
    expect(richMock.calls[1].richTextToken).toBe('license-key')
    expect(tokenEnv.host.querySelector('.vamis-rich-text[data-vendor="froala"]')).toBeTruthy()

    const forced = mount(
      { type: 'input-rich-text', name: 'rich3', label: 'Tiny', vendor: 'tinymce' },
      { env: { richTextToken: 'license-key' } },
    )
    await waitFor(() => richMock.calls.length === 3)
    expect(richMock.calls[2].vendor).toBe('tinymce')
    expect(forced.host.querySelector('.vamis-rich-text[data-vendor="tinymce"]')).toBeTruthy()
  })

  it('writes form value on change, dispatches change event once, honors preventDefault and syncs external values', async () => {
    richMock.hold = true
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'rich-form',
        actions: [],
        data: { rich: '<p>old</p>' },
        body: [
          {
            type: 'input-rich-text',
            id: 'rich-field',
            name: 'rich',
            label: 'Rich',
            onEvent: {
              change: { actions: [{ actionType: 'richCapture', tag: 'change' }] },
              click: { actions: [{ actionType: 'richCapture', tag: 'click' }] },
            },
          },
        ],
      },
      { data: { rich: '<p>old</p>' } },
    )
    await flush(2)
    richMock.pending.shift()!()
    await waitFor(() => richMock.handles.length === 1)
    richMock.hold = false
    const handle = richMock.handles[0]
    expect(handle.call.value).toBe('<p>old</p>')
    expect(handle.value).toBe('<p>old</p>')

    handle.emitFocus()
    await flush(2)
    expect(host.querySelector('.vamis-rich-text-control')?.classList.contains('is-focused')).toBe(true)
    handle.emitBlur()
    await flush(2)
    expect(host.querySelector('.vamis-rich-text-control')?.classList.contains('is-focused')).toBe(false)
    expect(captured).toHaveLength(0)

    handle.emitChange('<p>new</p>')
    await waitFor(
      () =>
        (scoped.getComponentByName('rich-form') as { getData?: () => Record<string, unknown> } | undefined)
          ?.getData?.().rich === '<p>new</p>',
    )
    expect(captured).toHaveLength(1)
    expect(captured[0]).toMatchObject({ tag: 'change', type: 'change', value: '<p>new</p>' })
    expect(captured[0].nativeType).toBeUndefined()

    const external = mount(
      { type: 'input-rich-text', label: 'Rich', value: '<p>old</p>' },
      { data: { rich: '<p>external</p>' } },
    )
    await waitFor(() => richMock.handles.length === 2)
    external.scoped.updateSchema({ type: 'input-rich-text', label: 'Rich', value: '<p>external</p>' })
    await waitFor(() => richMock.handles[1].value === '<p>external</p>')
    expect(richMock.handles[1].setContentCalls).toContain('<p>external</p>')

    const node = host.querySelector('.vamis-rich-text-control')?.closest('.vamis-node')!
    node.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush(3)
    expect(captured.filter((item) => item.tag === 'click')).toHaveLength(1)

    // prevented change must not write the form value
    richMock.hold = false
    const prevented = mount(
      {
        type: 'form',
        id: 'rich-prevent-form',
        actions: [],
        data: { rich: '<p>keep</p>' },
        body: [
          {
            type: 'input-rich-text',
            name: 'rich',
            label: 'Rich',
            onEvent: { change: { actions: [{ actionType: 'richPrevent' }] } },
          },
        ],
      },
      { data: { rich: '<p>keep</p>' } },
    )
    await waitFor(() => richMock.handles.length === 3)
    richMock.handles[2].emitChange('<p>blocked</p>')
    await flush(6)
    expect(
      (prevented.scoped.getComponentByName('rich-prevent-form') as { getData?: () => Record<string, unknown> } | undefined)
        ?.getData?.().rich,
    ).toBe('<p>keep</p>')
  })

  it('reinitializes on config changes, reflects border/disabled/readOnly classes and renders sanitized static HTML', async () => {
    const { host, scoped } = mount(
      {
        type: 'input-rich-text',
        label: 'Rich',
        value: '<p>v</p>',
        vendor: 'froala',
        options: { toolbarButtons: ['bold'] },
        buttons: ['italic'],
        borderMode: 'half',
        fileField: 'upload',
        readOnly: false,
      },
      { locale: 'zh-CN' },
    )
    await waitFor(() => richMock.handles.length === 1)
    const first = richMock.handles[0]
    expect(first.call.vendor).toBe('froala')
    expect(first.call.options).toEqual({ toolbarButtons: ['bold'] })
    expect(first.call.buttons).toEqual(['italic'])
    expect(first.call.fileField).toBe('upload')
    expect(host.querySelector('.vamis-rich-text-control')?.classList.contains('vamis-rich-text-control--border-half')).toBe(true)

    scoped.updateProps({ locale: 'en-US' })
    await waitFor(() => richMock.handles.length === 2)
    expect(first.destroyed).toBe(true)
    expect(richMock.calls[1].locale).toBe('en-US')
    expect(richMock.calls[1].placeholder).toBe('Enter')

    scoped.updateSchema({
      type: 'input-rich-text',
      label: 'Rich',
      value: '<p>v</p>',
      vendor: 'froala',
      options: { toolbarButtons: ['undo'] },
      buttons: ['bold'],
      borderMode: 'none',
      fileField: 'upload',
      readOnly: true,
    })
    await waitFor(() => richMock.handles.length === 3)
    expect(richMock.handles[1].destroyed).toBe(true)
    expect(richMock.calls[2].disabled).toBe(true)
    expect(richMock.calls[2].buttons).toEqual(['bold'])
    const control = host.querySelector('.vamis-rich-text-control')!
    expect(control.classList.contains('vamis-rich-text-control--border-none')).toBe(true)
    expect(control.classList.contains('is-disabled')).toBe(true)
    expect(control.classList.contains('is-readonly')).toBe(true)

    scoped.updateSchema({
      type: 'input-rich-text',
      label: 'Rich',
      value: '<p>static <script>alert(1)</script><a href="javascript:alert(1)" onclick="bad()">link</a></p>',
      static: true,
    })
    await waitFor(() => host.querySelector('.vamis-rich-text-control__static') !== null)
    expect(richMock.handles[2].destroyed).toBe(true)
    const staticEl = host.querySelector('.vamis-rich-text-control__static')!
    expect(staticEl.innerHTML).toContain('static')
    expect(staticEl.innerHTML).toContain('link')
    expect(staticEl.querySelector('script')).toBeNull()
    expect(staticEl.innerHTML).not.toContain('onclick')
    expect(staticEl.innerHTML).not.toContain('javascript:')
  })

  it('uploads via receiver API form-data with mapped data, media fallbacks, base64 and error propagation', async () => {
    const calls: FetchCall[] = []
    const fetcher = vi.fn(async (api: any, data?: any) => {
      calls.push({ api, data })
      return { status: 0, ok: true, data: { link: '/files/uploaded.png' } }
    })
    const { host } = mount(
      {
        type: 'input-rich-text',
        name: 'rich',
        label: 'Rich',
        fileField: 'upload',
        receiver: {
          url: '${base}/upload',
          method: 'post',
          data: { token: '${token}', from: 'custom' },
        },
        videoReceiver: '/api/upload/video-new',
        fileReceiver: '/api/upload/file-new',
      },
      { data: { base: '/api', token: 'abc' }, fetcher },
    )
    await waitFor(() => richMock.handles.length === 1)
    const handle = richMock.handles[0]
    expect(handle.call.imageApi).toEqual({ url: '/api/upload', data: { token: 'abc', from: 'custom' } })
    expect(handle.call.videoApi.url).toBe('/api/upload/video-new')

    const blob = new Blob(['img-bytes'], { type: 'image/png' })
    const imageResult = await handle.upload(blob, 'pic.png', 'image')
    expect(imageResult.link).toBe('/files/uploaded.png')
    expect(imageResult.meta).toMatchObject({ alt: 'pic.png', text: 'pic.png', title: 'pic.png', type: 'image', size: blob.size })
    expect(calls).toHaveLength(1)
    expect(calls[0].api.url).toBe('/api/upload')
    expect(calls[0].api.method).toBe('post')
    expect(calls[0].api.dataType).toBe('form-data')
    expect(calls[0].api.data).toMatchObject({ token: 'abc', from: 'custom' })
    const uploaded = calls[0].api.data.upload
    expect(uploaded).toBeInstanceOf(Blob)
    expect((uploaded as File).name || 'pic.png').toBe('pic.png')
    expect(calls[0].data).toMatchObject({ token: 'abc', from: 'custom' })

    await handle.upload(blob, 'clip.mp4', 'media')
    expect(calls[1].api.url).toBe('/api/upload/video-new')
    expect(calls[1].api.data.upload).toBeInstanceOf(Blob)
    await handle.upload(blob, 'doc.pdf', 'file')
    expect(calls[2].api.url).toBe('/api/upload/file-new')
    expect(calls[2].api.data.upload).toBeInstanceOf(Blob)

    // file without fileReceiver falls back to image receiver; media falls back to default video receiver
    const fallback = mount(
      { type: 'input-rich-text', name: 'rich', label: 'Rich', receiver: '/custom/image' },
      { fetcher },
    )
    await waitFor(() => richMock.handles.length === 2)
    await richMock.handles[1].upload(blob, 'plain.bin', 'file')
    expect(calls[3].api.url).toBe('/custom/image')
    const defaults = mount({ type: 'input-rich-text', name: 'rich', label: 'Rich' }, { fetcher })
    await waitFor(() => richMock.handles.length === 3)
    await richMock.handles[2].upload(blob, 'a.png', 'image')
    expect(calls[4].api.url).toBe('/api/upload/image')
    expect(calls[4].api.data.file).toBeInstanceOf(Blob)
    await richMock.handles[2].upload(blob, 'v.mp4', 'media')
    expect(calls[5].api.url).toBe('/api/upload/video')

    // empty receiver -> base64 data URL
    const base64 = mount(
      { type: 'input-rich-text', name: 'rich', label: 'Rich', receiver: '' },
      { fetcher },
    )
    await waitFor(() => richMock.handles.length === 4)
    const encoded = await richMock.handles[3].upload(blob, 'inline.png', 'image')
    expect(encoded.link.startsWith('data:image/png;base64,')).toBe(true)
    expect(encoded.meta).toMatchObject({ alt: 'inline.png', text: 'inline.png', title: 'inline.png', size: blob.size })
    expect(host.querySelector('.vamis-rich-text__error')).toBeNull()

    // failed API rejects with localized error text
    const failing = mount(
      { type: 'input-rich-text', name: 'rich', label: 'Rich', receiver: '/fail' },
      {
        fetcher: vi.fn(async () => ({ status: 1, ok: false, msg: 'boom', data: null })),
      },
    )
    await waitFor(() => richMock.handles.length === 5)
    await expect(richMock.handles[4].upload(blob, 'fail.png', 'image')).rejects.toThrow('boom')
    const failingSilent = mount(
      { type: 'input-rich-text', name: 'rich', label: 'Rich', receiver: '/fail-silent' },
      {
        fetcher: vi.fn(async () => ({ status: 1, ok: false, data: null })),
      },
    )
    await waitFor(() => richMock.handles.length === 6)
    await expect(richMock.handles[5].upload(blob, 'fail.png', 'image')).rejects.toThrow('上传失败')
  })

  it('shows localized load error when editor module fails and destroys handle on unmount', async () => {
    richMock.fail = true
    const { host, scoped } = mount(
      { type: 'input-rich-text', name: 'rich', label: 'Rich' },
      { locale: 'zh-CN' },
    )
    await waitFor(
      () => host.querySelector('.vamis-rich-text__error')?.textContent?.trim() === '富文本编辑器加载失败',
    )
    expect(host.querySelector('.vamis-rich-text__loading')).toBeNull()

    richMock.fail = false
    const ok = mount({ type: 'input-rich-text', name: 'rich2', label: 'Rich' })
    await waitFor(() => richMock.handles.length === 1)
    const handle = richMock.handles[0]
    expect(handle.destroyed).toBe(false)
    scoped.unmount()
    const idx = mounts.indexOf(scoped)
    if (idx >= 0) mounts.splice(idx, 1)
    await flush(2)
    const okIdx = mounts.indexOf(ok.scoped)
    if (okIdx >= 0) {
      ok.scoped.unmount()
      mounts.splice(okIdx, 1)
    }
    await flush(2)
    expect(handle.destroyed).toBe(true)
  })
})
