// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

vi.mock('../../vamis/src/renderers/display/code-highlight', () => ({
  applyEditorTheme: () => 'vs',
  editorChrome: () => ({}),
  registerCustomLang: () => undefined,
  mountCodeEditor: async () => ({
    monaco: { editor: { setModelLanguage() {} } },
    editor: {
      getModel: () => null,
      setValue() {},
      updateOptions() {},
    },
    fit() {},
    dispose() {},
  }),
}))

interface Captured {
  type: string
  native?: string
  data: Record<string, unknown>
}

const rows: Captured[] = []
let preventSearch = false

registerAction('bDispTextCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  rows.push({
    type: event.type,
    native: event.context.nativeEvent?.type,
    data: { ...(event.data || {}) },
  })
  if (event.type === 'search' && preventSearch) event.preventDefault()
})

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []

afterEach(async () => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  rows.length = 0
  preventSearch = false
  localStorage.clear()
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
  options: { data?: Record<string, unknown>; locale?: string; env?: Record<string, unknown> } = {},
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
    { notify: () => {}, ...(options.env || {}) },
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function setInputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function click(el: Element | null | undefined) {
  if (!el) throw new Error('expected clickable element')
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
}

const HOST = ['click', 'mouseenter', 'mouseleave']
const MINIMAL: Record<string, Record<string, unknown>> = {
  code: { type: 'code', value: 'const x = 1' },
  date: { type: 'date', value: '2026-12-28' },
  datetime: { type: 'datetime', value: '2026-12-28 10:00:00' },
  time: { type: 'time', value: '10:00' },
  month: { type: 'month', value: '2026-12' },
  tpl: { type: 'tpl', tpl: 'Hello' },
  html: { type: 'html', html: '<b>Hello</b>' },
  json: { type: 'json', value: { a: 1 } },
  link: { type: 'link', href: '/a', body: 'A' },
  mapping: { type: 'mapping', name: 'status', map: { online: '在线' } },
  markdown: { type: 'markdown', value: '# Hi' },
  remark: { type: 'remark', content: 'tip' },
  'search-box': { type: 'search-box', name: 'q' },
}

describe('B-DispText runtime contract events, payload and boundary behavior', () => {
  it('fires host mouse events exactly once for all 12 canonicals + html alias with nativeEvent payload', async () => {
    for (const [type, minimal] of Object.entries(MINIMAL)) {
      rows.length = 0
      const { host } = mount({
        type: 'page',
        body: [
          {
            ...minimal,
            onEvent: {
              click: { actions: [{ actionType: 'bDispTextCapture' }] },
              mouseenter: { actions: [{ actionType: 'bDispTextCapture' }] },
              mouseleave: { actions: [{ actionType: 'bDispTextCapture' }] },
            },
          },
        ],
      })
      await flush()
      const target = host.querySelector<HTMLElement>('.vamis-node .vamis-node')!
      expect(target, `${type} target node`).toBeTruthy()
      target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      target.dispatchEvent(new MouseEvent('mouseenter'))
      target.dispatchEvent(new MouseEvent('mouseleave'))
      await flush()
      expect(rows.map((row) => row.type), `${type} host events`).toEqual(HOST)
      expect(rows.map((row) => row.native), `${type} native types`).toEqual(HOST)
    }
  }, 120000)

  it('emits SearchBox search/change/focus/blur once with real payloads and blocks query side effects on prevented search', async () => {
    const { host } = mount({
      type: 'search-box',
      name: 'keywords',
      value: 'start',
      history: { enable: true, key: 'b-disptext-history', limit: 5 },
      onEvent: {
        search: { actions: [{ actionType: 'bDispTextCapture' }] },
        change: { actions: [{ actionType: 'bDispTextCapture' }] },
        focus: { actions: [{ actionType: 'bDispTextCapture' }] },
        blur: { actions: [{ actionType: 'bDispTextCapture' }] },
      },
    })
    await flush()
    const input = host.querySelector<HTMLInputElement>('.vamis-searchbox input')!
    input.dispatchEvent(new FocusEvent('focus'))
    await flush()
    setInputValue(input, 'hello')
    await flush()
    input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(rows.map((row) => row.type).filter((type) => type !== 'search')).toEqual([
      'focus',
      'change',
      'blur',
    ])
    const focusRow = rows.find((row) => row.type === 'focus')!
    const changeRow = rows.find((row) => row.type === 'change')!
    const blurRow = rows.find((row) => row.type === 'blur')!
    expect([focusRow.native, changeRow.native, blurRow.native]).toEqual(['focus', 'input', 'blur'])
    expect(focusRow.data.value).toBe('start')
    expect(changeRow.data.value).toBe('hello')
    expect('keywords' in changeRow.data).toBe(false)
    expect(blurRow.data.value).toBe('hello')

    rows.length = 0
    preventSearch = true
    click(host.querySelector('.vamis-searchbox__search-btn'))
    await flush()
    const prevented = rows.filter((row) => row.type === 'search')
    expect(prevented).toHaveLength(1)
    expect(prevented[0].native).toBeUndefined()
    expect(prevented[0].data.keywords).toBe('hello')
    expect('value' in prevented[0].data).toBe(false)
    expect(localStorage.getItem('b-disptext-history')).toBeNull()

    rows.length = 0
    preventSearch = false
    click(host.querySelector('.vamis-searchbox__search-btn'))
    await flush()
    expect(rows.filter((row) => row.type === 'search')).toHaveLength(1)
    expect(localStorage.getItem('b-disptext-history')).toContain('hello')
  }, 60000)

  it('keeps Tpl default interpolation escaped and only opts into raw HTML explicitly', async () => {
    const { host } = mount(
      {
        type: 'page',
        body: [
          { type: 'tpl', tpl: '<span class="tpl-default">${evil}</span>' },
          { type: 'tpl', html: '<span class="tpl-html">${evil}</span>' },
          { type: 'tpl', text: '${evil}' },
          { type: 'tpl', raw: '<i class="raw-field">R</i>' },
          { type: 'tpl', tpl: '<span class="tpl-raw-filter">${evil|raw}</span>' },
        ],
      },
      {
        data: {
          evil:
            '<b class="injected-tpl">X</b><em class="injected-html">Y</em>',
        },
      },
    )
    await flush()
    expect(host.querySelector('.tpl-default .injected-tpl')).toBeNull()
    expect(host.querySelector('.tpl-default')?.textContent).toContain('<b class="injected-tpl">')
    expect(host.querySelector('.tpl-html .injected-html')).toBeNull()
    expect(host.querySelector('.tpl-html')?.textContent).toContain('<em class="injected-html">')
    const texts = [...host.querySelectorAll('.vamis-html')].map((node) => node.textContent || '')
    expect(texts.some((text) => text.includes('<b class="injected-tpl">'))).toBe(true)
    expect(host.querySelector('.raw-field')).toBeTruthy()
    expect(host.querySelector('.tpl-raw-filter .injected-tpl')).toBeTruthy()
  })

  it('keeps JSON text escaped and blocks Markdown raw HTML unless author enables options.html', async () => {
    const unsafe = '<img class="json-injected" src=x onerror="window.__jsonXss=1">'
    const json = mount({ type: 'json', value: { unsafe } })
    await flush()
    expect(json.host.querySelector('.vamis-json img')).toBeNull()
    expect(json.host.textContent).toContain('json-injected')
    expect((window as unknown as Record<string, unknown>).__jsonXss).toBeUndefined()

    const markdown = mount(
      {
        type: 'page',
        body: [
          { type: 'markdown', value: '<b class="md-injected">raw</b>' },
          {
            type: 'markdown',
            value: '<b class="md-allowed">allowed</b>',
            options: { html: true },
          },
        ],
      },
      { env: { trusted: false } },
    )
    await flush()
    expect(markdown.host.querySelector('.md-injected')).toBeNull()
    expect(markdown.host.textContent).toContain('<b class="md-injected">raw</b>')
    expect(markdown.host.querySelector('.md-allowed')?.textContent).toBe('allowed')
  })

  it('keeps Code read-only shell free of HTML injection from code text', async () => {
    const { host } = mount({
      type: 'code',
      language: 'html',
      value: '<img class="code-injected" src=x onerror="window.__codeXss=1">',
    })
    await flush()
    expect(host.querySelector('.vamis-code')?.getAttribute('data-lang')).toBe('html')
    expect(host.querySelector('.vamis-code img')).toBeNull()
    expect((window as unknown as Record<string, unknown>).__codeXss).toBeUndefined()
  })
})
