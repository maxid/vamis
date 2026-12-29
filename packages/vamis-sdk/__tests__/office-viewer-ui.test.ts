// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ApiObject, PlainObject } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

class MockOfficeBase {
  static instances: MockOfficeBase[] = []
  kind = 'word'
  buffer: ArrayBuffer
  fileName: string
  options: Record<string, any> | null = null
  rendered: HTMLElement | null = null
  renderCalls = 0
  loadExcelCalls = 0
  updateVariableCalls = 0
  downloadCalls: Array<string | undefined> = []
  printCalls = 0
  destroyed = false

  constructor(buffer: ArrayBuffer, fileName: string) {
    this.buffer = buffer
    this.fileName = fileName
    MockOfficeBase.instances.push(this)
  }
  updateOptions(options: Record<string, any>) {
    this.options = options
  }
  async loadExcel() {
    this.loadExcelCalls += 1
  }
  async render(el: HTMLElement) {
    this.renderCalls += 1
    if (mockOffice.renderError) throw new Error('render failed')
    this.rendered = el
    el.innerHTML = `<div class="mock-office">${this.kind}:${this.fileName}</div>`
  }
  download(name?: string) {
    this.downloadCalls.push(name)
    return Promise.resolve()
  }
  print() {
    this.printCalls += 1
  }
  updateVariable() {
    this.updateVariableCalls += 1
  }
  destroy() {
    this.destroyed = true
  }
}

class MockWord extends MockOfficeBase {
  kind = 'word'
}
class MockExcel extends MockOfficeBase {
  kind = 'excel'
}

const mockOffice = vi.hoisted(() => ({
  renderError: false,
  createCalls: [] as Array<{ byteLength: number; fileName?: string }>,
  createError: false,
}))

vi.mock('../../vamis/src/renderers/display/office-preview', () => ({
  loadOfficeViewer: vi.fn(async () => ({
    Word: MockWord,
    Excel: MockExcel,
    createOfficeViewer: async (buffer: ArrayBuffer, _options: unknown, fileName?: string) => {
      if (mockOffice.createError) throw new Error('create failed')
      mockOffice.createCalls.push({ byteLength: buffer.byteLength, fileName })
      const lower = String(fileName || '').toLowerCase()
      if (lower.endsWith('.xlsx') || lower.endsWith('.csv') || lower.endsWith('.tsv')) {
        return new MockExcel(buffer, fileName || '')
      }
      return new MockWord(buffer, fileName || '')
    },
  })),
}))

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  mockOffice.renderError = false
  mockOffice.createError = false
  mockOffice.createCalls.length = 0
  MockOfficeBase.instances.length = 0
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

describe('OfficeViewer real preview parity', () => {
  it('shows empty placeholder only without src/name, accepts File/Blob/ArrayBuffer from name and resolves variables', async () => {
    const empty = mount({ type: 'office-viewer' })
    await flush(3)
    expect(empty.host.querySelector('[data-slot="office-viewer"] .vamis-office-viewer__empty')).toBeTruthy()
    expect(empty.host.textContent).toContain('office viewer')

    const unresolved = mount({ type: 'office-viewer', name: 'file' })
    await flush(3)
    expect(unresolved.host.querySelector('.vamis-office-viewer__empty')).toBeNull()
    expect(MockOfficeBase.instances).toHaveLength(0)

    const file = new File([new Uint8Array([1, 2, 3, 4])], 'local.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })
    const named = mount(
      { type: 'office-viewer', name: 'file', wordOptions: { padding: '8px', enableVar: true } },
      { data: { file, name: 'Alice', users: [{ name: 'u1' }] } },
    )
    await flush(12)
    expect(MockOfficeBase.instances).toHaveLength(1)
    const word = MockOfficeBase.instances[0]
    expect(word).toBeInstanceOf(MockWord)
    expect(word.buffer.byteLength).toBe(4)
    expect(word.fileName).toBe('local.docx')
    expect(word.renderCalls).toBe(1)
    expect(word.options?.padding).toBe('8px')
    expect(word.options?.data).toMatchObject({ name: 'Alice' })
    const evalVar = word.options?.evalVar as (text: string, data?: Record<string, unknown>) => unknown
    expect(evalVar('name', {})).toBe('Alice')
    expect(evalVar('name', { name: 'Row' })).toBe('Row')
    expect(evalVar('users.length', {})).toBe(1)
    expect(named.host.querySelector('.mock-office')?.textContent).toBe('word:local.docx')

    const replaced = new Blob([new Uint8Array([9, 8, 7])])
    named.scoped.updateProps({ data: { file: replaced, name: 'Alice' } })
    await flush(12)
    expect(MockOfficeBase.instances).toHaveLength(2)
    expect(MockOfficeBase.instances[0].destroyed).toBe(true)
    expect(MockOfficeBase.instances[1].buffer.byteLength).toBe(3)

    const buffer = new Uint8Array([5, 6]).buffer
    named.scoped.updateProps({ data: { file: buffer, name: 'Alice' } })
    await flush(12)
    expect(MockOfficeBase.instances).toHaveLength(3)
    expect(MockOfficeBase.instances[2].buffer.byteLength).toBe(2)
  })

  it('fetches src as arraybuffer through env.fetcher, resolves expressions/object src and parses filenames', async () => {
    const calls: FetchCall[] = []
    const fetcher = vi.fn(async (api: ApiObject, data?: PlainObject, opts?: { signal?: AbortSignal }) => {
      calls.push({ api, data, options: opts })
      return { ok: true, data: new ArrayBuffer(24) }
    })
    const { host, scoped } = mount(
      {
        type: 'office-viewer',
        src: '${docUrl}',
        wordOptions: { padding: '8px', ignoreWidth: true },
      },
      { data: { docUrl: '/examples/static/simple.docx', rowName: 'Bob' }, fetcher },
    )
    await flush(12)
    expect(calls).toHaveLength(1)
    expect(calls[0].api).toMatchObject({
      url: '/examples/static/simple.docx',
      method: 'get',
      responseType: 'arraybuffer',
    })
    const word = MockOfficeBase.instances[0]
    expect(word.fileName).toBe('simple.docx')
    expect(word.options?.ignoreWidth).toBe(true)
    expect(host.querySelector('[data-slot="office-viewer"] .mock-office')?.textContent).toBe('word:simple.docx')

    scoped.updateSchema({
      type: 'office-viewer',
      src: { value: '/files/page.docx?v=2', name: 'custom-name.docx' },
    })
    await flush(14)
    expect(calls).toHaveLength(2)
    expect(calls[1].api).toMatchObject({ url: '/files/page.docx?v=2', responseType: 'arraybuffer' })
    expect(MockOfficeBase.instances).toHaveLength(2)
    expect(MockOfficeBase.instances[0].destroyed).toBe(true)
    expect(MockOfficeBase.instances[1].fileName).toBe('custom-name.docx')
  })

  it('renders Excel documents through Excel + loadExcel and applies excelOptions', async () => {
    const { host } = mount({
      type: 'office-viewer',
      src: '/examples/static/all.xlsx',
      excelOptions: { height: 500, showFormulaBar: false },
    })
    await flush(12)
    expect(MockOfficeBase.instances).toHaveLength(1)
    const excel = MockOfficeBase.instances[0]
    expect(excel).toBeInstanceOf(MockExcel)
    expect(excel.loadExcelCalls).toBe(1)
    expect(excel.renderCalls).toBe(1)
    expect(excel.options?.height).toBe(500)
    expect(excel.options?.showFormulaBar).toBe(false)
    expect(host.querySelector('.mock-office')?.textContent).toBe('excel:all.xlsx')
  })

  it('supports display:false without rendering and exposes saveAs/print component actions', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'button',
          label: 'save',
          onEvent: { click: { actions: [{ actionType: 'saveAs', componentId: 'office-1' }] } },
        },
        {
          type: 'button',
          label: 'save-named',
          onEvent: {
            click: { actions: [{ actionType: 'saveAs', componentId: 'office-1', args: { name: 'renamed.docx' } }] },
          },
        },
        {
          type: 'button',
          label: 'print',
          onEvent: { click: { actions: [{ actionType: 'print', componentId: 'office-1' }] } },
        },
        {
          type: 'office-viewer',
          id: 'office-1',
          display: false,
          src: '/examples/static/simple.docx',
        },
      ],
    })
    await flush(12)
    expect(MockOfficeBase.instances).toHaveLength(1)
    const office = MockOfficeBase.instances[0]
    expect(office.renderCalls).toBe(0)
    expect(host.querySelector('.mock-office')).toBeNull()

    const buttons = [...host.querySelectorAll('button')]
    buttons.find((b) => b.textContent?.trim() === 'save')!.click()
    await flush(6)
    expect(office.downloadCalls[0]).toBe('simple.docx')
    buttons.find((b) => b.textContent?.trim() === 'save-named')!.click()
    await flush(6)
    expect(office.downloadCalls[1]).toBe('renamed.docx')
    buttons.find((b) => b.textContent?.trim() === 'print')!.click()
    await flush(6)
    expect(office.printCalls).toBe(1)
  })

  it('shows loading overlay only while fetching when loading:true', async () => {
    const pending: { resolve?: (value: unknown) => void } = {}
    const fetcher = vi.fn(
      () =>
        new Promise((resolve) => {
          pending.resolve = resolve as (value: unknown) => void
        }),
    )
    const { host } = mount(
      { type: 'office-viewer', src: '/slow.docx', loading: true },
      { fetcher },
    )
    await flush(3)
    expect(host.querySelector('.vamis-office-viewer__loading')).toBeTruthy()
    pending.resolve?.({ ok: true, data: new ArrayBuffer(8) })
    await flush(14)
    expect(host.querySelector('.vamis-office-viewer__loading')).toBeNull()
    expect(host.querySelector('.mock-office')).toBeTruthy()

    const noLoading = mount(
      { type: 'office-viewer', src: '/slow.docx' },
      { fetcher },
    )
    await flush(3)
    expect(noLoading.host.querySelector('.vamis-office-viewer__loading')).toBeNull()
    pending.resolve?.({ ok: true, data: new ArrayBuffer(8) })
    await flush(14)
  })

  it('rerenders on options/display changes, updates variables on data change and rerenders on tracked expression', async () => {
    const { host, scoped } = mount(
      {
        type: 'office-viewer',
        src: '/examples/static/table-list.docx',
        wordOptions: { enableVar: true, padding: '8px' },
        trackExpression: '${users}',
      },
      { data: { users: [{ name: 'u1' }], unrelated: 1 } },
    )
    await flush(12)
    expect(MockOfficeBase.instances).toHaveLength(1)
    const first = MockOfficeBase.instances[0]
    expect(first.options?.enableVar).toBe(true)

    scoped.updateProps({ data: { users: [{ name: 'u1' }], unrelated: 2 } })
    await flush(8)
    expect(MockOfficeBase.instances).toHaveLength(1)
    expect(MockOfficeBase.instances[0].updateVariableCalls).toBe(1)

    scoped.updateProps({ data: { users: [{ name: 'u2' }], unrelated: 2 } })
    await flush(14)
    expect(MockOfficeBase.instances).toHaveLength(2)
    expect(MockOfficeBase.instances[0].destroyed).toBe(true)
    expect(MockOfficeBase.instances[1].renderCalls).toBe(1)

    scoped.updateSchema({
      type: 'office-viewer',
      src: '/examples/static/table-list.docx',
      wordOptions: { enableVar: true, padding: '4px' },
      trackExpression: '${users}',
    })
    await flush(14)
    expect(MockOfficeBase.instances).toHaveLength(3)
    expect(MockOfficeBase.instances[2].options?.padding).toBe('4px')

    scoped.updateSchema({
      type: 'office-viewer',
      src: '/examples/static/table-list.docx',
      display: false,
      wordOptions: { enableVar: true, padding: '4px' },
      trackExpression: '${users}',
    })
    await flush(14)
    expect(MockOfficeBase.instances).toHaveLength(4)
    expect(MockOfficeBase.instances[3].renderCalls).toBe(0)
    expect(host.querySelector('.mock-office')).toBeNull()

    scoped.updateSchema({
      type: 'office-viewer',
      src: '/examples/static/table-list.docx',
      display: true,
      wordOptions: { enableVar: true, padding: '4px', ignoreWidth: true },
      trackExpression: '${users}',
    })
    await flush(14)
    expect(MockOfficeBase.instances).toHaveLength(5)
    expect(MockOfficeBase.instances[4].renderCalls).toBe(1)
    expect(host.querySelector('.mock-office')).toBeTruthy()

    scoped.updateSchema({
      type: 'office-viewer',
      src: '/examples/static/table-list.docx',
      wordOptions: { enableVar: true, padding: '4px', ignoreWidth: true },
      trackExpression: '${users}',
      loading: true,
    })
    scoped.updateProps({ data: { users: [{ name: 'u3' }] } })
    await flush(12)
    expect(MockOfficeBase.instances).toHaveLength(6)
  })

  it('shows localized loadingFailed error for fetch/render failures and updates live locale', async () => {
    const failing = mount(
      { type: 'office-viewer', src: '/missing.docx' },
      { fetcher: vi.fn(async () => ({ ok: false, status: 404 })) },
    )
    await flush(10)
    expect(failing.host.querySelector('.vamis-office-viewer__error')?.textContent).toBe(
      '加载失败 url:/missing.docx',
    )
    expect(failing.host.querySelector('.mock-office')).toBeNull()
    failing.scoped.updateProps({ locale: 'en-US' })
    await flush(4)
    expect(failing.host.querySelector('.vamis-office-viewer__error')?.textContent).toBe(
      'Loading failed url:/missing.docx',
    )

    mockOffice.renderError = true
    const badRender = mount({ type: 'office-viewer', src: '/broken.docx' })
    await flush(12)
    expect(badRender.host.querySelector('.vamis-office-viewer__error')?.textContent).toBe(
      '加载失败 url:/broken.docx',
    )

    mockOffice.renderError = false
    mockOffice.createError = true
    const badCreate = mount({ type: 'office-viewer', src: '/broken-create.docx' })
    await flush(12)
    expect(badCreate.host.querySelector('.vamis-office-viewer__error')?.textContent).toBe(
      '加载失败 url:/broken-create.docx',
    )
  })

  it('calls updateVariable on data changes when enableVar is enabled without trackExpression', async () => {
    const { scoped } = mount(
      { type: 'office-viewer', src: '/examples/static/info.docx', wordOptions: { enableVar: true } },
      { data: { name: 'vamis' } },
    )
    await flush(12)
    expect(MockOfficeBase.instances).toHaveLength(1)
    const office = MockOfficeBase.instances[0]
    expect(office.updateVariableCalls).toBe(0)
    scoped.updateProps({ data: { name: 'vamis-edited' } })
    await flush(8)
    expect(MockOfficeBase.instances).toHaveLength(1)
    expect(office.updateVariableCalls).toBe(1)
    expect(office.destroyed).toBe(false)
    expect(office.options?.data).toMatchObject({ name: 'vamis-edited' })

    const disabled = mount(
      { type: 'office-viewer', src: '/examples/static/info.docx' },
      { data: { name: 'vamis' } },
    )
    await flush(12)
    const off = MockOfficeBase.instances[1]
    disabled.scoped.updateProps({ data: { name: 'changed' } })
    await flush(6)
    expect(off.updateVariableCalls).toBe(0)
  })

  it('destroys the office instance on unmount', async () => {
    const { scoped } = mount({ type: 'office-viewer', src: '/examples/static/simple.docx' })
    await flush(12)
    expect(MockOfficeBase.instances).toHaveLength(1)
    const office = MockOfficeBase.instances[0]
    expect(office.destroyed).toBe(false)
    scoped.unmount()
    const idx = mounts.indexOf(scoped)
    if (idx >= 0) mounts.splice(idx, 1)
    await flush(2)
    expect(office.destroyed).toBe(true)
  })
})
