// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction } from '@maxid-open/vamis-core'
import ExcelJS from 'exceljs'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Captured {
  tag: string
  type: string
  data: Record<string, any>
  nativeType?: string
  prevented: boolean
  errorText?: string
}

const captured: Captured[] = []

registerAction('bUploadCapture', (action, ctx) => {
  const event = ctx.event
  if (action.prevent === true) event?.preventDefault()
  const data = (event?.data || {}) as Record<string, any>
  captured.push({
    tag: String(action.tag || ''),
    type: String(event?.type || ''),
    data,
    ...(event?.context?.nativeEvent?.type ? { nativeType: String(event.context.nativeEvent.type) } : {}),
    prevented: !!event?.prevented,
    ...(data.error !== undefined
      ? { errorText: String((data.error as { message?: string })?.message ?? data.error) }
      : {}),
  })
})

registerAction('bUploadPrevent', (_action, ctx) => {
  ctx.event?.preventDefault()
})

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []

afterEach(async () => {
  captured.length = 0
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  document.body.innerHTML = ''
  await nextTick()
})

async function flush(rounds = 12) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

async function waitFor(check: () => boolean, timeout = 6000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
    await nextTick()
  }
  throw new Error('waitFor timeout')
}

function mount(
  schema: Record<string, unknown>,
  options: { data?: Record<string, unknown>; env?: Record<string, unknown> } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema as never, options.data ? { data: options.data } : undefined, options.env as never)
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function rowsOf(tag: string) {
  return captured.filter((row) => row.tag === tag)
}

function selectFile(host: HTMLElement, file: File) {
  const input = host.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('file input missing')
  Object.defineProperty(input, 'files', { configurable: true, value: [file] })
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

function dispatchMouse(node: Element | null | undefined, type: 'click' | 'mouseenter' | 'mouseleave') {
  if (!node) throw new Error(`event target missing: ${type}`)
  node.dispatchEvent(new MouseEvent(type, { bubbles: type === 'click', cancelable: true }))
}

function formData(scoped: ReturnType<typeof embed>, name: string): Record<string, any> {
  return (
    (scoped.getComponentByName(name) as { getData?: () => Record<string, any> } | undefined)?.getData?.() || {}
  )
}

function uploadFetcher(results: Array<Record<string, unknown>>) {
  let index = 0
  return vi.fn(async (api: unknown) => {
    const url = typeof api === 'string' ? api : String((api as { url?: string })?.url || '')
    if (url.includes('/api/upload')) {
      const data = results[Math.min(index, results.length - 1)]
      index += 1
      return { status: 0, msg: 'ok', data }
    }
    return { status: 0, msg: 'ok', data: {} }
  })
}

const HOST_EVENTS = {
  click: { actions: [{ actionType: 'bUploadCapture', tag: 'hostClick' }] },
  mouseenter: { actions: [{ actionType: 'bUploadCapture', tag: 'hostEnter' }] },
  mouseleave: { actions: [{ actionType: 'bUploadCapture', tag: 'hostLeave' }] },
}

describe('B-Upload runtime contract events and payload', () => {
  it('input-file dispatches change/success/remove and host mouse once with contract payloads; clear action works', async () => {
    const fetcher = uploadFetcher([
      { value: '/uploaded/hello.txt' },
      { value: '/uploaded/second.txt' },
    ])
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'upload-file-form',
        actions: [],
        body: [
          {
            type: 'input-file',
            id: 'file-rt',
            name: 'attachment',
            label: '文件',
            receiver: '/api/upload',
            accept: '*',
            autoUpload: true,
            onEvent: {
              change: { actions: [{ actionType: 'bUploadCapture', tag: 'change' }] },
              success: { actions: [{ actionType: 'bUploadCapture', tag: 'success' }] },
              fail: { actions: [{ actionType: 'bUploadCapture', tag: 'fail' }] },
              remove: { actions: [{ actionType: 'bUploadCapture', tag: 'remove' }] },
              ...HOST_EVENTS,
            },
          },
        ],
      },
      { env: { fetcher } },
    )
    await flush()

    selectFile(host, new File(['hello'], 'hello.txt', { type: 'text/plain' }))
    await waitFor(() => rowsOf('success').length === 1 && rowsOf('change').length === 1)
    await flush(4)
    expect(rowsOf('success')).toHaveLength(1)
    expect(rowsOf('change')).toHaveLength(1)
    const success = rowsOf('success')[0]
    expect(success.type).toBe('success')
    expect(success.nativeType).toBeUndefined()
    expect(success.data.value).toBe('/uploaded/hello.txt')
    expect(success.data.attachment).toBe('/uploaded/hello.txt')
    expect(success.data.item.name).toBe('hello.txt')
    expect(success.data.item.value).toBe('/uploaded/hello.txt')
    expect(success.data.item.state).toBe('uploaded')
    expect(success.data.result).toEqual({ value: '/uploaded/hello.txt' })
    expect(success.data.path).toBe('hello.txt')
    expect(success.data.file.name).toBe('hello.txt')
    expect(success.data.file.value).toBe('/uploaded/hello.txt')
    expect(success.data.file.state).toBe('uploaded')
    const firstChange = rowsOf('change')[0]
    expect(firstChange.type).toBe('change')
    expect(firstChange.nativeType).toBeUndefined()
    expect(firstChange.data.value).toBe('/uploaded/hello.txt')
    expect(firstChange.data.attachment).toBe('/uploaded/hello.txt')
    expect(firstChange.data.file.state).toBe('uploaded')
    expect(formData(scoped, 'upload-file-form').attachment).toBe('/uploaded/hello.txt')

    const node = host.querySelector('.vamis-file')?.closest('.vamis-node')
    dispatchMouse(node, 'mouseenter')
    dispatchMouse(node, 'click')
    dispatchMouse(node, 'mouseleave')
    await waitFor(
      () =>
        rowsOf('hostEnter').length === 1 &&
        rowsOf('hostClick').length === 1 &&
        rowsOf('hostLeave').length === 1,
    )
    await flush(2)
    expect(rowsOf('hostEnter')[0].nativeType).toBe('mouseenter')
    expect(rowsOf('hostClick')[0].nativeType).toBe('click')
    expect(rowsOf('hostLeave')[0].nativeType).toBe('mouseleave')

    host.querySelector<HTMLElement>('.vamis-file__clear')!.click()
    await waitFor(() => rowsOf('remove').length === 1 && rowsOf('change').length === 2)
    await flush(4)
    expect(rowsOf('remove')).toHaveLength(1)
    const remove = rowsOf('remove')[0]
    expect(remove.type).toBe('remove')
    expect(remove.nativeType).toBeUndefined()
    expect(remove.data.item.name).toBe('hello.txt')
    expect(remove.data.path).toBe('hello.txt')
    expect(remove.data.value).toBe('/uploaded/hello.txt')
    expect(remove.data.attachment).toBe('/uploaded/hello.txt')
    expect(rowsOf('change')[1].data.value).toBe('')
    expect(formData(scoped, 'upload-file-form').attachment).toBe('')
    expect(host.querySelector('.vamis-file__item')).toBeNull()

    selectFile(host, new File(['second'], 'second.txt', { type: 'text/plain' }))
    await waitFor(() => rowsOf('success').length === 2 && rowsOf('change').length === 3)
    await flush(4)
    expect(rowsOf('success')[1].data.value).toBe('/uploaded/second.txt')
    expect(formData(scoped, 'upload-file-form').attachment).toBe('/uploaded/second.txt')
    await scoped.doAction({ actionType: 'clear', componentId: 'file-rt' })
    await flush(6)
    expect(formData(scoped, 'upload-file-form').attachment).toBe('')
    expect(host.querySelector('.vamis-file__item')).toBeNull()
    expect(rowsOf('change')).toHaveLength(3)
  }, 120000)

  it('input-file dispatches fail once with error payload and keeps change on failure', async () => {
    const fetcher = vi.fn(async (api: unknown): Promise<{ status: number; msg: string; data: any }> => {
      const url = typeof api === 'string' ? api : String((api as { url?: string })?.url || '')
      if (url.includes('/api/upload')) return { status: 500, msg: '上传失败', data: null }
      return { status: 0, msg: 'ok', data: {} }
    })
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'upload-file-fail-form',
        actions: [],
        body: [
          {
            type: 'input-file',
            id: 'file-fail-rt',
            name: 'attachment',
            label: '文件',
            receiver: '/api/upload',
            autoUpload: true,
            onEvent: {
              change: { actions: [{ actionType: 'bUploadCapture', tag: 'change' }] },
              success: { actions: [{ actionType: 'bUploadCapture', tag: 'success' }] },
              fail: { actions: [{ actionType: 'bUploadCapture', tag: 'fail' }] },
            },
          },
        ],
      },
      { env: { fetcher } },
    )
    await flush()
    selectFile(host, new File(['broken'], 'broken.txt', { type: 'text/plain' }))
    await waitFor(() => rowsOf('fail').length === 1 && rowsOf('change').length === 1)
    await flush(4)
    expect(rowsOf('success')).toHaveLength(0)
    expect(rowsOf('fail')).toHaveLength(1)
    const fail = rowsOf('fail')[0]
    expect(fail.type).toBe('fail')
    expect(fail.nativeType).toBeUndefined()
    expect(fail.data.item.name).toBe('broken.txt')
    expect(fail.data.item.state).toBe('error')
    expect(fail.data.item.error).toBe('上传失败')
    expect(fail.errorText).toBe('上传失败')
    expect(fail.data.path).toBe('broken.txt')
    expect(fail.data.value).toBe('')
    expect(fail.data.file.state).toBe('error')
    expect(rowsOf('change')[0].data.value).toBe('')
    expect(formData(scoped, 'upload-file-fail-form').attachment).toBe('')
    expect(host.querySelector('.vamis-file__item.is-invalid')).toBeTruthy()
  }, 120000)

  it('input-image dispatches success/remove once, honors remove preventDefault and host mouse events', async () => {
    const fetcher = uploadFetcher([{ value: '/uploaded/pic.png' }])
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'upload-image-form',
        actions: [],
        body: [
          {
            type: 'input-image',
            id: 'image-rt',
            name: 'photo',
            label: '图片',
            receiver: '/api/upload',
            accept: 'image/*',
            autoUpload: true,
            onEvent: {
              change: { actions: [{ actionType: 'bUploadCapture', tag: 'change' }] },
              success: { actions: [{ actionType: 'bUploadCapture', tag: 'success' }] },
              fail: { actions: [{ actionType: 'bUploadCapture', tag: 'fail' }] },
              remove: { actions: [{ actionType: 'bUploadCapture', tag: 'remove', prevent: true }] },
              ...HOST_EVENTS,
            },
          },
        ],
      },
      { env: { fetcher } },
    )
    await flush()
    selectFile(host, new File(['image-bytes'], 'pic.png', { type: 'image/png' }))
    await waitFor(() => rowsOf('success').length === 1 && rowsOf('change').length === 1)
    await flush(4)
    expect(rowsOf('fail')).toHaveLength(0)
    expect(rowsOf('success')).toHaveLength(1)
    const success = rowsOf('success')[0]
    expect(success.type).toBe('success')
    expect(success.data.value).toBe('/uploaded/pic.png')
    expect(success.data.photo).toBe('/uploaded/pic.png')
    expect(success.data.item.value).toBe('/uploaded/pic.png')
    expect(success.data.item.state).toBe('uploaded')
    expect(success.data.result).toEqual({ value: '/uploaded/pic.png' })
    expect(success.data.path).toBe('pic.png')
    expect(success.data.file.value).toBe('/uploaded/pic.png')
    expect(rowsOf('change')[0].data.value).toBe('/uploaded/pic.png')
    expect(formData(scoped, 'upload-image-form').photo).toBe('/uploaded/pic.png')

    const node = host.querySelector('.vamis-image-control')?.closest('.vamis-node')
    dispatchMouse(node, 'mouseenter')
    dispatchMouse(node, 'click')
    dispatchMouse(node, 'mouseleave')
    await waitFor(
      () =>
        rowsOf('hostEnter').length === 1 &&
        rowsOf('hostClick').length === 1 &&
        rowsOf('hostLeave').length === 1,
    )
    expect(rowsOf('hostClick')[0].nativeType).toBe('click')

    host.querySelector<HTMLElement>('.vamis-image-control__remove')!.click()
    await waitFor(() => rowsOf('remove').length === 1)
    await flush(6)
    const remove = rowsOf('remove')[0]
    expect(remove.type).toBe('remove')
    expect(remove.prevented).toBe(true)
    expect(remove.data.item.name).toBe('pic.png')
    expect(remove.data.path).toBe('pic.png')
    expect(host.querySelector('.vamis-image-control__item')).toBeTruthy()
    expect(formData(scoped, 'upload-image-form').photo).toBe('/uploaded/pic.png')
  }, 120000)

  it('input-excel parses xlsx, dispatches change once with parsed rows and supports clear/reset/setValue actions', async () => {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Sheet1')
    sheet.addRow(['名称', '数量'])
    sheet.addRow(['苹果', 3])
    const out = await workbook.xlsx.writeBuffer()
    const bytes = new Uint8Array(out as ArrayBuffer)
    const xlsx = new File([bytes], 'fruit.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    if (typeof xlsx.arrayBuffer !== 'function') {
      Object.defineProperty(xlsx, 'arrayBuffer', { value: async () => bytes.buffer })
    }
    const { host, scoped } = mount(
      {
        type: 'form',
        id: 'upload-excel-form',
        actions: [],
        body: [
          {
            type: 'input-excel',
            id: 'excel-rt',
            name: 'excel',
            label: 'Excel',
            resetValue: [{ fallback: true }],
            onEvent: {
              change: { actions: [{ actionType: 'bUploadCapture', tag: 'change' }] },
              ...HOST_EVENTS,
            },
          },
        ],
      },
    )
    await flush()
    expect(host.querySelector('.vamis-excel-control__dropzone')?.textContent).toContain('拖拽 Excel 到这，或点击上传')
    selectFile(host, xlsx)
    await waitFor(() => rowsOf('change').length === 1)
    await flush(4)
    const expected = [{ 名称: '苹果', 数量: 3 }]
    const change = rowsOf('change')[0]
    expect(change.type).toBe('change')
    expect(change.nativeType).toBeUndefined()
    expect(change.data.value).toEqual(expected)
    expect(change.data.excel).toEqual(expected)
    expect(formData(scoped, 'upload-excel-form').excel).toEqual(expected)
    expect(host.querySelector('.vamis-excel-control__dropzone')?.textContent).toContain('已解析 fruit.xlsx')

    const node = host.querySelector('.vamis-excel-control')?.closest('.vamis-node')
    dispatchMouse(node, 'mouseenter')
    dispatchMouse(node, 'click')
    dispatchMouse(node, 'mouseleave')
    await waitFor(
      () =>
        rowsOf('hostEnter').length === 1 &&
        rowsOf('hostClick').length === 1 &&
        rowsOf('hostLeave').length === 1,
    )
    expect(rowsOf('hostClick')[0].nativeType).toBe('click')

    await scoped.doAction({ actionType: 'setValue', componentId: 'excel-rt', args: { value: [{ a: 1 }] } })
    await flush(6)
    expect(formData(scoped, 'upload-excel-form').excel).toEqual([{ a: 1 }])
    await scoped.doAction({ actionType: 'reset', componentId: 'excel-rt' })
    await flush(6)
    expect(formData(scoped, 'upload-excel-form').excel).toEqual([{ fallback: true }])
    await scoped.doAction({ actionType: 'clear', componentId: 'excel-rt' })
    await flush(6)
    expect(formData(scoped, 'upload-excel-form').excel).toBe('')
    expect(rowsOf('change')).toHaveLength(1)
  }, 120000)

  it('input-excel rejects .xls with a clear error and still emits change with no parsed value', async () => {
    const { host } = mount(
      {
        type: 'form',
        id: 'upload-excel-xls-form',
        actions: [],
        body: [
          {
            type: 'input-excel',
            id: 'excel-xls-rt',
            name: 'excel',
            label: 'Excel',
            onEvent: { change: { actions: [{ actionType: 'bUploadCapture', tag: 'change' }] } },
          },
        ],
      },
    )
    await flush()
    selectFile(host, new File(['xls'], 'legacy.xls', { type: 'application/vnd.ms-excel' }))
    await waitFor(() => rowsOf('change').length === 1)
    await flush(4)
    expect(host.querySelector('.vamis-excel-control__dropzone')?.textContent).toContain(
      '.xls 暂不支持（需要 xlsx 转换库）',
    )
    const change = rowsOf('change')[0]
    expect(change.type).toBe('change')
    expect(change.data.value).toBeUndefined()
    expect(change.data.excel).toBeUndefined()
  }, 120000)
})
