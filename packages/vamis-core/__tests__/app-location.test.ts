import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  appBreadcrumb,
  appReplaceUrlParams,
  appRoutes,
  buildAppSearch,
  parseAppLocation,
  parseAppQuery,
} from '../src/utils/app'
import { crudFilterFieldNames } from '../src/utils/crud'
import { createDefaultEnv } from '../src/env'
import { runWithRouteGuardBypass } from '../src/route-guard'

describe('App location & query pure helpers', () => {
  it('separates hash-inner query from outer host query (NAV-01)', () => {
    const loc = parseAppLocation({
      pathname: '/index.html',
      search: '?lang=en',
      hash: '#/pro-orders?status=pending&page=2',
    })
    expect(loc.path).toBe('/pro-orders')
    expect(loc.hash).toBe(true)
    expect(loc.raw).toBe('/pro-orders?status=pending&page=2')
    expect(loc.query).toEqual({ status: 'pending', page: '2' })
    expect(loc.query).not.toHaveProperty('lang')
  })

  it('reads pathname + search when no #/ hash is present', () => {
    const loc = parseAppLocation({ pathname: '/pro-orders', search: '?page=3', hash: '' })
    expect(loc.path).toBe('/pro-orders')
    expect(loc.hash).toBe(false)
    expect(loc.query).toEqual({ page: '3' })
  })

  it('parses query safely and serializes canonical sorted keys omitting empty values', () => {
    const query = parseAppQuery('?b=2&a=%E4%B8%AD&b=3&__proto__=x&constructor=y&empty=')
    expect(query.b).toBe('2')
    expect(query['a']).toBe('中')
    expect(Object.hasOwn(query, '__proto__')).toBe(false)
    expect(Object.hasOwn(query, 'constructor')).toBe(false)
    expect(query.empty).toBe('')

    const canonical = buildAppSearch({ page: 2, status: '', b: undefined, a: '中文 x', perPage: 10 })
    expect(canonical.startsWith('a=')).toBe(true)
    expect(canonical).not.toContain('status')
    expect(canonical).not.toContain('b=')
    expect(parseAppQuery(canonical)).toEqual({ a: '中文 x', page: '2', perPage: '10' })
  })

  it('fills and encodes :param in paths and rejects missing params', () => {
    expect(appReplaceUrlParams('/users/:userId/orders/:id', { userId: 'u 1', id: 42 })).toBe('/users/u%201/orders/42')
    expect(appReplaceUrlParams('/users/:userId/orders/:id', { userId: 'u1' })).toBe('')
    expect(appReplaceUrlParams('/orders', {})).toBe('/orders')
  })

  it('fills ancestor breadcrumb params and keeps missing-param ancestors as text only', () => {
    const routes = appRoutes({
      pages: [
        {
          label: '订单详情',
          url: '/pro-orders/:id',
          schema: { type: 'page', body: 'd' },
          children: [
            { label: '子信息', url: 'sub', schema: { type: 'page', body: 's' } },
          ],
        },
      ],
    })
    const withParams = appBreadcrumb(routes, '/pro-orders/:id/sub', {
      params: { id: 'A-1' },
      showBreadcrumbHomePath: false,
    })
    expect(withParams).toEqual([
      { label: '订单详情', path: '/pro-orders/A-1' },
      { label: '子信息', path: '' },
    ])

    const missing = appBreadcrumb(routes, '/pro-orders/:id/sub', {
      params: {},
      showBreadcrumbHomePath: false,
    })
    expect(missing).toHaveLength(2)
    expect(missing[0]).toEqual({ label: '订单详情', path: '' })
  })

  it('collects CRUD filter field names excluding pagination keys', () => {
    const names = crudFilterFieldNames({
      type: 'form',
      body: [
        { type: 'input-text', name: 'status' },
        { type: 'group', body: [{ type: 'input-number', name: 'minAmount' }] },
        { type: 'input-text', name: 'page' },
        { type: 'input-text', name: 'perPage' },
      ],
    })
    expect(names).toEqual(['status', 'minAmount'])
  })
})

describe('default env routing guard', () => {
  function fakeWindow() {
    const w = {
      location: { href: 'http://localhost/index.html?lang=en#/a', pathname: '/index.html', search: '?lang=en', hash: '#/a', assign: vi.fn() },
      history: { state: {}, pushState: vi.fn(), replaceState: vi.fn(), back: vi.fn() },
      dispatchEvent: vi.fn(),
      open: vi.fn(),
    }
    return w
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('wraps updateLocation with blockRouting confirmation (cancel keeps URL, confirm commits once)', async () => {
    const w = fakeWindow()
    vi.stubGlobal('window', w)
    vi.stubGlobal('HashChangeEvent', class HashChangeEvent { type: string; constructor(type: string) { this.type = type } })
    let allow = false
    const confirm = vi.fn(async () => allow)
    const env = createDefaultEnv({ confirm })
    const unblock = env.blockRouting?.(() => '有未保存的修改')
    expect(typeof unblock).toBe('function')

    env.updateLocation?.('#/b', false)
    await vi.waitFor(() => expect(confirm).toHaveBeenCalledTimes(1))
    expect(w.history.pushState).not.toHaveBeenCalled()

    allow = true
    env.updateLocation?.('#/b', false)
    await vi.waitFor(() => expect(w.history.pushState).toHaveBeenCalledTimes(1))
    expect(confirm).toHaveBeenCalledTimes(2)
    unblock?.()
  })

  it('dedupes concurrent confirmations and never blocks bypassed or blank navigation', async () => {
    const w = fakeWindow()
    vi.stubGlobal('window', w)
    vi.stubGlobal('HashChangeEvent', class HashChangeEvent { type: string; constructor(type: string) { this.type = type } })
    let resolveConfirm: ((ok: boolean) => void) | undefined
    const confirm = vi.fn(() => new Promise<boolean>((resolve) => { resolveConfirm = resolve }))
    const env = createDefaultEnv({ confirm })
    env.blockRouting?.(() => 'dirty')

    env.updateLocation?.('#/b', false)
    env.updateLocation?.('#/c', false)
    await vi.waitFor(() => expect(confirm).toHaveBeenCalledTimes(1))
    resolveConfirm?.(true)
    await vi.waitFor(() => expect(w.history.pushState).toHaveBeenCalledTimes(1))

    env.jumpTo('/other', { blank: true })
    expect(w.open).toHaveBeenCalledWith('/other', '_blank', 'noopener,noreferrer')

    runWithRouteGuardBypass(env, () => {
      env.updateLocation?.('#/silent', true)
    })
    expect(w.history.replaceState).toHaveBeenCalledTimes(1)
  })
})
