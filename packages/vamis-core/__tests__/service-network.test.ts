import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDefaultEnv } from '../src/env'
import { normalizeApi, requestApi, defaultFetcher } from '../src/utils/api'
import { normalizeServiceWsApi } from '../src/utils/service'
import type { RendererEnv } from '../src/types'
import { handleMockApi, isMockFile } from '../../../playground/src/mock/handler'
import { makeTranslator } from '../src/locale'

function env(fetcher: RendererEnv['fetcher'], extra: Partial<RendererEnv> = {}): RendererEnv {
  return {
    fetcher,
    notify: vi.fn(),
    jumpTo: vi.fn(),
    alert: vi.fn(),
    confirm: vi.fn(async () => true),
    translate: makeTranslator(),
    ...extra,
  }
}

type FakeHead = {
  appendChild(script: FakeScript): FakeScript
  removeChild(script: FakeScript): FakeScript
}

type FakeScript = {
  tagName: string
  async: boolean
  src: string
  parentNode: FakeHead | null
  onload: (() => void) | null
  onerror: (() => void) | null
  readyState?: string
}

function stubJsonpDom() {
  const appended: FakeScript[] = []
  const head = {
    appendChild(script: FakeScript) {
      script.parentNode = head
      appended.push(script)
      return script
    },
    removeChild(script: FakeScript) {
      if (script.parentNode === head) script.parentNode = null
      return script
    },
  }
  const doc = {
    createElement(tag: string) {
      return {
        tagName: tag.toUpperCase(),
        async: false,
        src: '',
        parentNode: null as FakeHead | null,
        onload: null as (() => void) | null,
        onerror: null as (() => void) | null,
      }
    },
    head,
  }
  const location = {
    href: 'http://localhost/',
    origin: 'http://localhost',
    search: '',
    pathname: '/',
  }
  const win: Record<string, unknown> = { location }
  vi.stubGlobal('window', win)
  vi.stubGlobal('document', doc)
  return { win, doc, head, appended }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('jsonp / js schemaApi pipeline', () => {
  it('parses jsonp: and js: method prefixes and object methods', () => {
    expect(normalizeApi('jsonp:/api/mock2/service/jsonp', {})).toEqual({
      method: 'jsonp',
      url: '/api/mock2/service/jsonp',
    })
    expect(normalizeApi('js:/api/mock2/service/jsschema', {})).toEqual({
      method: 'js',
      url: '/api/mock2/service/jsschema',
    })
    expect(normalizeApi({ method: 'js', url: '/api/x' }, {})).toMatchObject({
      method: 'js',
      url: '/api/x',
    })
  })

  it('loads jsonp via script callback, cleans up, and bypasses env.fetcher', async () => {
    const { win, appended, head } = stubJsonpDom()
    const fetcher = vi.fn(async () => ({ status: 0, data: { never: true } }))
    const promise = requestApi('jsonp:/api/mock2/service/jsonp', {
      env: env(fetcher),
      data: {},
    })

    await vi.waitFor(() => expect(appended).toHaveLength(1))
    const script = appended[0]
    const src = new URL(script.src, 'http://localhost')
    const callback = src.searchParams.get('_callback') || ''
    expect(callback).toMatch(/^axiosJsonpCallback/)
    expect(src.searchParams.get('_')).toBeTruthy()
    expect(script.async).toBe(true)
    expect(script.parentNode).toBe(head)
    expect(typeof win[callback]).toBe('function')
    expect(fetcher).not.toHaveBeenCalled()

    ;(win[callback] as (data: unknown) => void)({
      status: 0,
      msg: '',
      data: { type: 'page', title: 'jsonp 示例' },
    })
    const result = await promise
    expect(result.ok).toBe(true)
    expect(result.data).toEqual({ type: 'page', title: 'jsonp 示例' })
    expect(script.parentNode).toBeNull()
    expect(win[callback]).toBeUndefined()
  })

  it('honors callback from query / URL and restores an existing global', async () => {
    const { win, appended } = stubJsonpDom()
    const previous = vi.fn()
    win.customCallback = previous
    const fetcher = vi.fn(async () => ({ status: 0, data: {} }))
    const promise = requestApi(
      { method: 'jsonp', url: '/api/x?callback=customCallback', query: { q: 'a' } },
      { env: env(fetcher), data: { extra: '${q}' } },
    )
    await vi.waitFor(() => expect(appended).toHaveLength(1))
    const script = appended[0]
    const src = new URL(script.src, 'http://localhost')
    expect(src.searchParams.get('_callback')).toBe('customCallback')
    expect(src.searchParams.get('callback')).toBe('customCallback')
    expect(src.searchParams.get('q')).toBe('a')
    expect(typeof win.customCallback).toBe('function')
    expect(win.customCallback).not.toBe(previous)
    ;(win.customCallback as (data: unknown) => void)({ status: 0, data: { ok: 1 } })
    await expect(promise).resolves.toMatchObject({ ok: true, data: { ok: 1 } })
    expect(win.customCallback).toBe(previous)
  })

  it('rejects jsonp on script error and removes the script', async () => {
    const { appended, win } = stubJsonpDom()
    const fetcher = vi.fn(async () => ({ status: 0, data: {} }))
    const promise = requestApi('jsonp:/api/missing', {
      env: env(fetcher),
      data: {},
    })
    await vi.waitFor(() => expect(appended).toHaveLength(1))
    const script = appended[0]
    const callback = new URL(script.src, 'http://localhost').searchParams.get('_callback') || ''
    script.onerror?.()
    await expect(promise).rejects.toThrow('jsonp 请求失败')
    expect(script.parentNode).toBeNull()
    expect(win[callback]).toBeUndefined()
  })

  it('runs trusted js: source returned by fetcher and exposes api', async () => {
    const fetcher = vi.fn<RendererEnv['fetcher']>(async () => `return { type: 'button', label: '按钮修改', url: api.url }`)
    const result = await requestApi('js:/api/mock2/service/jsschema', {
      env: env(fetcher, { trusted: true }),
      data: {},
    })
    expect(result.ok).toBe(true)
    expect(result.data).toEqual({
      type: 'button',
      label: '按钮修改',
      url: '/api/mock2/service/jsschema',
    })
    expect(fetcher.mock.calls[0][0]).toMatchObject({
      method: 'get',
      url: '/api/mock2/service/jsschema',
    })
  })

  it('supports fetcher payloads wrapping the JS source string', async () => {
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: 'ok',
      data: 'return { type: "tpl", tpl: "wrapped" }',
    }))
    const result = await requestApi({ method: 'js', url: '/api/js' }, {
      env: env(fetcher, { trusted: true }),
      data: {},
    })
    expect(result.data).toEqual({ type: 'tpl', tpl: 'wrapped' })
  })

  it('rejects non-string js source and syntax errors', async () => {
    const nonString = vi.fn(async () => ({ unexpected: true }))
    await expect(
      requestApi('js:/api/js', { env: env(nonString, { trusted: true }), data: {} }),
    ).rejects.toThrow(/must return string/)

    const syntax = vi.fn(async () => 'return {')
    await expect(
      requestApi('js:/api/js', { env: env(syntax, { trusted: true }), data: {} }),
    ).rejects.toThrow(SyntaxError)
  })

  it('skips js: completely without env.trusted', async () => {
    const fetcher = vi.fn(async () => 'return { type: "tpl", tpl: "nope" }')
    const untrusted = await requestApi('js:/api/js', {
      env: env(fetcher, { trusted: false }),
      data: {},
    })
    expect(untrusted.skipped).toBe(true)
    expect(untrusted.data).toBeUndefined()
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('reads text/javascript bodies as raw strings for js: downloads', async () => {
    const fetchSpy = vi.fn(async () => ({
      status: 200,
      headers: {
        get(name: string) {
          return name.toLowerCase() === 'content-type' ? 'text/javascript; charset=utf-8' : null
        },
      },
      async text() {
        return 'return { type: "tpl", tpl: "from http" }'
      },
      async json() {
        throw new Error('should not parse js as json')
      },
    }))
    vi.stubGlobal('fetch', fetchSpy)
    const source = await defaultFetcher({ method: 'get', url: '/api/mock2/service/jsschema' })
    expect(source).toBe('return { type: "tpl", tpl: "from http" }')
  })
})

describe('Service ws contract', () => {
  it('normalizes ws strings and objects like Amis buildApi', () => {
    expect(normalizeServiceWsApi('ws://localhost:8777', {})).toMatchObject({
      method: 'get',
      url: 'ws://localhost:8777',
    })
    expect(normalizeServiceWsApi('ws://localhost:8777/${room}', { room: 'live' })).toMatchObject({
      url: 'ws://localhost:8777/live',
    })

    const api = normalizeServiceWsApi(
      {
        url: 'ws://localhost:8777?name=${name}',
        data: { name: '${name}' },
        responseKey: 'name',
        messages: { failed: '连接失败' },
      },
      { name: 'Vamis' },
    )
    expect(api?.url).toBe('ws://localhost:8777?name=Vamis')
    expect(api?.url.match(/name=/g)).toHaveLength(1)
    expect(api?.body).toEqual({ name: 'Vamis' })
    expect(api?.data).toBeUndefined()
    expect(api?.query).toEqual({ name: 'Vamis' })
    expect(api?.responseKey).toBe('name')
    expect(api?.messages).toEqual({ failed: '连接失败' })
  })

  it('maps ws object data without duplicating template query values', () => {
    const api = normalizeServiceWsApi(
      { url: 'ws://localhost:8777?name=${name}', data: { name: '${name}', extra: 1 } },
      { name: 'Ada' },
    )
    expect(api?.url).toBe('ws://localhost:8777?name=Ada&extra=1')
    expect(api?.body).toEqual({ name: 'Ada', extra: 1 })
  })

  it('returns null for missing or invalid ws config', () => {
    expect(normalizeServiceWsApi(undefined, {})).toBeNull()
    expect(normalizeServiceWsApi('', {})).toBeNull()
    expect(normalizeServiceWsApi([], {})).toBeNull()
  })

  it('default wsFetcher sends body after open, parses JSON, falls back to responseKey, and closes', () => {
    const instances: Array<{
      url: string
      onopen: (() => void) | null
      onmessage: ((event: { data: unknown }) => void) | null
      onerror: ((error: unknown) => void) | null
      sent: unknown[]
      closed: boolean
      close: () => void
      send: (value: string) => void
    }> = []
    class FakeWebSocket {
      url: string
      onopen: (() => void) | null = null
      onmessage: ((event: { data: unknown }) => void) | null = null
      onerror: ((error: unknown) => void) | null = null
      sent: unknown[] = []
      closed = false
      constructor(url: string) {
        this.url = url
        instances.push(this as any)
      }
      send(value: string) {
        this.sent.push(value)
      }
      close() {
        this.closed = true
      }
    }
    vi.stubGlobal('WebSocket', FakeWebSocket)
    const defaultEnv = createDefaultEnv()
    const messages: unknown[] = []
    const errors: unknown[] = []
    const handle = defaultEnv.wsFetcher?.(
      { url: 'ws://localhost:8777', body: { name: 'Vamis' }, responseKey: 'name' },
      (data) => messages.push(data),
      (error) => errors.push(error),
    )
    expect(instances).toHaveLength(1)
    const socket = instances[0]
    expect(socket.url).toBe('ws://localhost:8777')
    socket.onopen?.()
    expect(socket.sent).toEqual(['{"name":"Vamis"}'])
    socket.onmessage?.({ data: '{"random":3}' })
    socket.onmessage?.({ data: 'plain text' })
    socket.onmessage?.({ data: '' })
    socket.onerror?.('boom')
    expect(messages).toEqual([{ random: 3 }, { name: 'plain text' }])
    expect(errors).toEqual(['boom'])
    handle?.close?.()
    expect(socket.closed).toBe(true)
  })
})

describe('service special mock endpoints', () => {
  it('serves jsonp and js schema as text/javascript sources', () => {
    const jsonp = handleMockApi({
      method: 'GET',
      pathname: '/api/mock2/service/jsonp',
      query: { _callback: 'vamisCallback' },
      body: {},
    })
    expect(isMockFile(jsonp)).toBe(true)
    if (isMockFile(jsonp)) {
      expect(jsonp.contentType).toContain('text/javascript')
      expect(jsonp.body).toContain('window["vamisCallback"]')
      expect(jsonp.body).toContain('jsonp 示例')
      expect(jsonp.body).toContain('this is tpl from jsonp')
    }

    const js = handleMockApi({
      method: 'GET',
      pathname: '/api/mock2/service/jsschema',
      query: {},
      body: {},
    })
    expect(isMockFile(js)).toBe(true)
    if (isMockFile(js)) {
      expect(js.contentType).toContain('text/javascript')
      expect(js.body).toContain('return {')
      expect(js.body).toContain('按钮修改')
      expect(js.body).toContain('onClick')
    }
  })
})
