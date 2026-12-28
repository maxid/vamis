// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Captured {
  tag: string
  type: string
  data: Record<string, any>
  context: Record<string, any>
  prevented: boolean
}

const captured: Captured[] = []

registerAction('bPageSvcCapture', (action, ctx) => {
  const event = ctx.event as VamisEvent
  captured.push({
    tag: String(action.tag || ''),
    type: event.type,
    data: { ...((event.data || {}) as Record<string, any>) },
    context: { ...(event.context || {}) },
    prevented: event.prevented,
  })
})

registerAction('bPageSvcPrevent', (_action, ctx) => {
  ctx.event?.preventDefault()
})

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []
const origUrl = window.location.href
const originalIO = (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver

beforeEach(() => {
  captured.length = 0
  class VisibleIntersectionObserver {
    constructor(private callback: (entries: Array<{ isIntersecting: boolean }>) => void) {}
    observe(el: Element) {
      this.callback([{ isIntersecting: true, target: el } as never])
    }
    disconnect() {}
  }
  ;(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = VisibleIntersectionObserver
})

afterEach(async () => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  captured.length = 0
  document.body.innerHTML = ''
  window.history.replaceState({}, '', origUrl.split('#')[0])
  if (originalIO === undefined) {
    delete (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver
  } else {
    ;(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = originalIO
  }
  await nextTick()
})

async function flush(rounds = 12) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function rowList(tag: string) {
  return captured.filter((row) => row.tag === tag)
}

function mount(
  schema: Record<string, unknown>,
  options: {
    data?: Record<string, unknown>
    env?: Record<string, unknown>
    locale?: string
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
    options.env as never,
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

function touch(target: Element, type: 'touchstart' | 'touchmove' | 'touchend', x = 100, y = 100) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'touches', {
    value: type === 'touchend' ? [] : [{ clientX: x, clientY: y }],
  })
  target.dispatchEvent(event)
  return event
}

async function pullRefresh(target: Element) {
  touch(target, 'touchstart', 100, 100)
  await flush(3)
  touch(target, 'touchmove', 100, 170)
  await flush(3)
  const wrap = target.querySelector<HTMLElement>('.vamis-pull-refresh__wrap')
  expect(wrap?.style.transform, 'pull refresh moved before release').not.toBe('translate3d(0, 0px, 0)')
  touch(target, 'touchend')
  await flush()
}

describe('B-PageSvc runtime event payloads and lifecycle', () => {
  it('fires Page init/inited/pullRefresh and host mouse events once with contract payload fields', async () => {
    const fetcher = vi.fn(async (api: { url?: string }) => {
      if (String(api.url || '').includes('/init')) return { status: 0, msg: 'ok', data: { remote: 'page' } }
      return { status: 0, msg: '', data: {} }
    })
    const { host, scoped } = mount(
      {
        type: 'page',
        title: 'Page runtime',
        mobileUI: true,
        pullRefresh: { disabled: false },
        initApi: '/api/b-pagesvc/init',
        body: [{ type: 'tpl', tpl: 'seed=${seed};remote=${remote}' }],
        onEvent: {
          init: { actions: [{ actionType: 'bPageSvcCapture', tag: 'init' }] },
          inited: { actions: [{ actionType: 'bPageSvcCapture', tag: 'inited' }] },
          pullRefresh: { actions: [{ actionType: 'bPageSvcCapture', tag: 'pullRefresh' }] },
          click: { actions: [{ actionType: 'bPageSvcCapture', tag: 'click' }] },
          mouseenter: { actions: [{ actionType: 'bPageSvcCapture', tag: 'mouseenter' }] },
          mouseleave: { actions: [{ actionType: 'bPageSvcCapture', tag: 'mouseleave' }] },
        },
      },
      { data: { seed: 'page-scope' }, env: { fetcher, notify: vi.fn(), mobileUI: true } },
    )
    await vi.waitFor(() => expect(rowList('inited')).toHaveLength(1), { timeout: 4000 })
    await flush()
    expect(rowList('init')).toHaveLength(1)
    expect(rowList('init')[0].type).toBe('init')
    expect(rowList('init')[0].data.seed).toBe('page-scope')
    expect(rowList('init')[0].context).toEqual({})
    const inited = rowList('inited')[0]
    expect(inited.data.responseData).toEqual({ remote: 'page' })
    expect(inited.data.responseStatus).toBe(0)
    expect(inited.data.responseMsg).toBe('ok')
    expect(inited.data.error).toBe(false)
    expect(inited.data.remote).toBe('page')
    expect(inited.context).toEqual({})
    expect(host.textContent).toContain('seed=page-scope;remote=page')
    expect((await import('@maxid-open/vamis/contracts')).getComponentContract('page').status).toBe('found')

    const beforePull = fetcher.mock.calls.length
    const pullTarget = host.querySelector('.vamis-pull-refresh')!
    expect(pullTarget).toBeTruthy()
    await pullRefresh(pullTarget)
    expect(rowList('pullRefresh')).toHaveLength(1)
    expect(rowList('pullRefresh')[0].data.seed).toBe('page-scope')
    expect(rowList('pullRefresh')[0].context).toEqual({})
    expect(rowList('inited')).toHaveLength(2)
    expect(fetcher.mock.calls.length).toBe(beforePull + 1)

    const node = host.querySelector('.vamis-node')!
    expect(node).toBeTruthy()
    for (const type of ['click', 'mouseenter', 'mouseleave'] as const) {
      const before = rowList(type).length
      node.dispatchEvent(new MouseEvent(type, { bubbles: type === 'click' }))
      await flush(4)
      expect(rowList(type), type).toHaveLength(before + 1)
      expect(rowList(type).at(-1)!.context.nativeEvent.type).toBe(type)
      expect(rowList(type).at(-1)!.data.seed).toBe('page-scope')
    }

    scoped.updateProps({ locale: 'en-US' })
    await flush(4)
  })

  it('honors Page init/pullRefresh prevented and reports inited error=true on failure', async () => {
    const fetcher = vi.fn(async () => ({ status: 500, msg: 'bad', data: {} }))
    const blocked = mount(
      {
        type: 'page',
        initApi: '/api/b-pagesvc/blocked',
        onEvent: {
          init: { actions: [{ actionType: 'bPageSvcPrevent' }] },
        },
      },
      { env: { fetcher, notify: vi.fn() } },
    )
    await flush()
    expect(fetcher).not.toHaveBeenCalled()
    expect(blocked.host.textContent).not.toContain('bad')

    const notify = vi.fn()
    const failed = mount(
      {
        type: 'page',
        initApi: '/api/b-pagesvc/fail',
        onEvent: { inited: { actions: [{ actionType: 'bPageSvcCapture', tag: 'inited' }] } },
      },
      { env: { fetcher, notify } },
    )
    await vi.waitFor(() => expect(rowList('inited')).toHaveLength(1), { timeout: 4000 })
    expect(rowList('inited')[0].data.error).toBe(true)
    expect(rowList('inited')[0].data.responseStatus).toBe(500)
    expect(rowList('inited')[0].data.responseMsg).toBe('bad')
    expect(notify).toHaveBeenCalled()
    expect(failed.host).toBeTruthy()

    const pullFetcher = vi.fn(async () => ({ status: 0, msg: '', data: { ok: true } }))
    const pullBlocked = mount(
      {
        type: 'page',
        mobileUI: true,
        pullRefresh: { disabled: false },
        initApi: '/api/b-pagesvc/pull-blocked',
        onEvent: {
          pullRefresh: { actions: [{ actionType: 'bPageSvcPrevent' }] },
        },
      },
      { env: { fetcher: pullFetcher, notify: vi.fn(), mobileUI: true } },
    )
    await flush()
    expect(pullFetcher).toHaveBeenCalledTimes(1)
    await pullRefresh(pullBlocked.host.querySelector('.vamis-pull-refresh')!)
    expect(pullFetcher).toHaveBeenCalledTimes(1)
  })

  it('fires App init and host mouse events once with current data and honors prevented init', async () => {
    const fetcher = vi.fn(async () => ({
      status: 0,
      msg: '',
      data: {
        pages: [{ label: 'Remote', url: '/remote', schema: { type: 'page', body: 'REMOTE_PAGE' } }],
      },
    }))
    const { host } = mount(
      {
        type: 'app',
        api: '/api/b-pagesvc/menu',
        layout: 'side',
        onEvent: {
          init: { actions: [{ actionType: 'bPageSvcCapture', tag: 'init' }] },
          click: { actions: [{ actionType: 'bPageSvcCapture', tag: 'click' }] },
          mouseenter: { actions: [{ actionType: 'bPageSvcCapture', tag: 'mouseenter' }] },
          mouseleave: { actions: [{ actionType: 'bPageSvcCapture', tag: 'mouseleave' }] },
        },
      },
      { data: { seed: 'app-scope' }, env: { fetcher, notify: vi.fn() } },
    )
    await vi.waitFor(() => expect(host.textContent).toContain('REMOTE_PAGE'), { timeout: 4000 })
    await flush()
    expect(rowList('init')).toHaveLength(1)
    expect(rowList('init')[0].data.seed).toBe('app-scope')
    expect(rowList('init')[0].context).toEqual({})
    expect(fetcher).toHaveBeenCalledTimes(1)
    const node = host.querySelector('.vamis-node')!
    expect(node).toBeTruthy()
    for (const type of ['click', 'mouseenter', 'mouseleave'] as const) {
      node.dispatchEvent(new MouseEvent(type, { bubbles: type === 'click' }))
      await flush(4)
      expect(rowList(type), type).toHaveLength(1)
      expect(rowList(type)[0].context.nativeEvent.type).toBe(type)
    }

    const blockedFetcher = vi.fn()
    const blocked = mount(
      {
        type: 'app',
        api: '/api/b-pagesvc/menu-blocked',
        onEvent: { init: { actions: [{ actionType: 'bPageSvcPrevent' }] } },
      },
      { env: { fetcher: blockedFetcher, notify: vi.fn() } },
    )
    await flush()
    expect(blockedFetcher).not.toHaveBeenCalled()
    expect(blocked.host.textContent).toContain('页面不存在')
  })

  it('fires Service init/fetchInited/fetchSchemaInited and host mouse events once with real payloads', async () => {
    const fetcher = vi.fn(async (api: { url?: string }) => {
      const url = String(api.url || '')
      if (url.includes('/schema')) return { status: 0, msg: 'schema-ok', data: { type: 'tpl', tpl: 'REMOTE_SERVICE' } }
      if (url.includes('/data')) return { status: 0, msg: 'data-ok', data: { loaded: 'service' } }
      return { status: 0, msg: '', data: {} }
    })
    const { host, scoped } = mount(
      {
        type: 'service',
        api: '/api/b-pagesvc/data',
        schemaApi: '/api/b-pagesvc/schema',
        data: { seed: 'service-scope' },
        onEvent: {
          init: { actions: [{ actionType: 'bPageSvcCapture', tag: 'init' }] },
          fetchInited: { actions: [{ actionType: 'bPageSvcCapture', tag: 'fetchInited' }] },
          fetchSchemaInited: { actions: [{ actionType: 'bPageSvcCapture', tag: 'fetchSchemaInited' }] },
          click: { actions: [{ actionType: 'bPageSvcCapture', tag: 'click' }] },
          mouseenter: { actions: [{ actionType: 'bPageSvcCapture', tag: 'mouseenter' }] },
          mouseleave: { actions: [{ actionType: 'bPageSvcCapture', tag: 'mouseleave' }] },
        },
      },
      { env: { fetcher, notify: vi.fn() } },
    )
    await vi.waitFor(() => expect(rowList('fetchSchemaInited')).toHaveLength(1), { timeout: 4000 })
    await flush()
    expect(rowList('init')).toHaveLength(1)
    expect(rowList('init')[0].data.seed).toBe('service-scope')
    expect(rowList('init')[0].context).toEqual({})
    expect(rowList('fetchInited')).toHaveLength(1)
    expect(rowList('fetchInited')[0].data.responseData).toEqual({ loaded: 'service' })
    expect(rowList('fetchInited')[0].data.responseStatus).toBe(0)
    expect(rowList('fetchInited')[0].data.responseMsg).toBe('data-ok')
    expect(rowList('fetchInited')[0].data.error).toBe(false)
    expect(rowList('fetchInited')[0].context).toEqual({})
    expect(rowList('fetchSchemaInited')).toHaveLength(1)
    expect(rowList('fetchSchemaInited')[0].data.responseData).toEqual({ type: 'tpl', tpl: 'REMOTE_SERVICE' })
    expect(rowList('fetchSchemaInited')[0].data.responseStatus).toBe(0)
    expect(rowList('fetchSchemaInited')[0].data.responseMsg).toBe('schema-ok')
    expect(rowList('fetchSchemaInited')[0].data.error).toBe(false)
    expect(rowList('fetchSchemaInited')[0].context).toEqual({})
    expect(captured.indexOf(rowList('init')[0])).toBeLessThan(captured.indexOf(rowList('fetchInited')[0]))
    expect(captured.indexOf(rowList('fetchInited')[0])).toBeLessThan(captured.indexOf(rowList('fetchSchemaInited')[0]))
    expect(host.textContent).toContain('REMOTE_SERVICE')
    const node = host.querySelector('.vamis-node')!
    expect(node).toBeTruthy()
    for (const type of ['click', 'mouseenter', 'mouseleave'] as const) {
      node.dispatchEvent(new MouseEvent(type, { bubbles: type === 'click' }))
      await flush(4)
      expect(rowList(type), type).toHaveLength(1)
      expect(rowList(type)[0].context.nativeEvent.type).toBe(type)
    }

    const blockedFetcher = vi.fn()
    const blocked = mount(
      {
        type: 'service',
        api: '/api/b-pagesvc/blocked',
        initFetch: true,
        onEvent: { init: { actions: [{ actionType: 'bPageSvcPrevent' }] } },
      },
      { env: { fetcher: blockedFetcher, notify: vi.fn() } },
    )
    await flush()
    expect(blockedFetcher).not.toHaveBeenCalled()
    expect(blocked.host.querySelector('[data-vamis-service]')).toBeTruthy()
    scoped.updateProps({ locale: 'en-US' })
    await flush(4)
  })
})
