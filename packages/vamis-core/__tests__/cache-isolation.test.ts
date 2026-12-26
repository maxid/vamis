import { describe, expect, it, vi } from 'vitest'
import { requestApi } from '../src/utils/api'
import { createProtocolFetcher } from '../src/utils/api-protocol'
import {
  getCachePartitionKey,
  invalidateEnvCache,
  setEnvCacheIdentity,
} from '../src/utils/cache-scope'
import type { ApiObject, PlainObject, RendererEnv } from '../src/types'
import { makeTranslator } from '../src/locale'

function makeEnv(fetcher: RendererEnv['fetcher'], extra: Partial<RendererEnv> = {}): RendererEnv {
  return {
    fetcher,
    notify: vi.fn(),
    onDiagnostic: vi.fn(),
    jumpTo: vi.fn(),
    alert: vi.fn(),
    confirm: vi.fn(async () => true),
    translate: makeTranslator(),
    ...extra,
  }
}

describe('ACL-01 cache identity partitioning and invalidation (core)', () => {
  it('partitions keys by app instance and identity fields without including credentials', () => {
    const scope = { userId: 'u1', tenantId: 't1', permissionRevision: 'p1', token: 'TOP_SECRET_CREDENTIAL' } as Record<string, unknown>
    const env = makeEnv(async () => ({ status: 0, data: {} }), { cacheScope: scope as never })
    const key = getCachePartitionKey(env)
    expect(key).toContain('u1')
    expect(key).toContain('t1')
    expect(key).toContain('p1')
    expect(key).not.toContain('TOP_SECRET_CREDENTIAL')

    const envB = makeEnv(async () => ({ status: 0, data: {} }), { cacheScope: { userId: 'u1', tenantId: 't1', permissionRevision: 'p1' } })
    expect(getCachePartitionKey(envB)).not.toBe(key)
  })

  it('partitions numeric cache by identity and never serves previous user/tenant cache after switch or logout', async () => {
    let currentTag = 'u1'
    let fetchCalls = 0
    const fetcher = vi.fn(async () => {
      fetchCalls++
      return { status: 0, data: { tag: currentTag, call: fetchCalls } }
    })
    const scope: Record<string, unknown> = { userId: 'u1', tenantId: 't1', permissionRevision: 'r1' }
    const env = makeEnv(fetcher, { cacheScope: scope as never })
    const api = { url: '/api/identity-data', method: 'get' as const, cache: 60000 }

    const r1 = await requestApi(api, { env, data: {} })
    expect(r1.ok).toBe(true)
    expect(r1.data.tag).toBe('u1')
    const r1hit = await requestApi(api, { env, data: {} })
    expect(r1hit.data.tag).toBe('u1')
    expect(fetcher).toHaveBeenCalledTimes(1)

    // Switch user: same method+url+data must not reuse u1 numeric cache.
    currentTag = 'u2'
    setEnvCacheIdentity(scope, { userId: 'u2', tenantId: 't1', permissionRevision: 'r1' })
    const r2 = await requestApi(api, { env, data: {} })
    expect(r2.data.tag).toBe('u2')
    expect(fetcher).toHaveBeenCalledTimes(2)

    // Switch tenant: still no reuse.
    currentTag = 'u2-t2'
    setEnvCacheIdentity(scope, { userId: 'u2', tenantId: 't2', permissionRevision: 'r1' })
    const r3 = await requestApi(api, { env, data: {} })
    expect(r3.data.tag).toBe('u2-t2')
    expect(fetcher).toHaveBeenCalledTimes(3)

    // Bump permission revision: still no reuse.
    currentTag = 'u2-t2-pr2'
    setEnvCacheIdentity(scope, { userId: 'u2', tenantId: 't2', permissionRevision: 'r2' })
    const r4 = await requestApi(api, { env, data: {} })
    expect(r4.data.tag).toBe('u2-t2-pr2')
    expect(fetcher).toHaveBeenCalledTimes(4)

    // Logout / explicit invalidation: cached hits drop to zero.
    invalidateEnvCache(scope, { reason: 'logout' })
    currentTag = 'after-logout'
    const r5 = await requestApi(api, { env, data: {} })
    expect(r5.data.tag).toBe('after-logout')
    expect(fetcher).toHaveBeenCalledTimes(5)
  })

  it('does not share numeric cache across separate app env instances even with same URL', async () => {
    const fetcherA = vi.fn(async () => ({ status: 0, data: { from: 'A' } }))
    const fetcherB = vi.fn(async () => ({ status: 0, data: { from: 'B' } }))
    const envA = makeEnv(fetcherA)
    const envB = makeEnv(fetcherB)
    const api = { url: '/api/instance-cache', method: 'get' as const, cache: 60000 }
    const a = await requestApi(api, { env: envA, data: {} })
    const b = await requestApi(api, { env: envB, data: {} })
    expect(a.data.from).toBe('A')
    expect(b.data.from).toBe('B')
    expect(fetcherA).toHaveBeenCalledTimes(1)
    expect(fetcherB).toHaveBeenCalledTimes(1)
  })

  it('never caches failed results in numeric cache', async () => {
    let calls = 0
    const fetcher = vi.fn(async () => {
      calls++
      return calls === 1 ? { status: 500, msg: 'server failed' } : { status: 0, data: { ok: 1 } }
    })
    const env = makeEnv(fetcher)
    const api = { url: '/api/flaky', method: 'get' as const, cache: 60000 }
    const first = await requestApi(api, { env, data: {} })
    expect(first.ok).toBe(false)
    const second = await requestApi(api, { env, data: {} })
    expect(second.ok).toBe(true)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('invalidates in-flight non-cancellable requests on identity switch and drops late results without toast/diagnostics', async () => {
    let resolveOld: ((v: unknown) => void) | undefined
    const fetcher = vi.fn(async (api: ApiObject) => {
      if (api.url.includes('/slow-old')) {
        return new Promise((resolve) => { resolveOld = resolve })
      }
      return { status: 0, data: { v: 'u2-fresh' } }
    })
    const scope: Record<string, unknown> = { userId: 'u1' }
    const onDiagnostic = vi.fn()
    const env = makeEnv(fetcher, { cacheScope: scope as never, onDiagnostic })

    const oldPromise = requestApi('/api/slow-old', { env, data: {} })
    await vi.waitFor(() => expect(resolveOld).toBeTruthy())

    setEnvCacheIdentity(scope, { userId: 'u2' })
    onDiagnostic.mockClear()
    ;(env.notify as ReturnType<typeof vi.fn>).mockClear()

    const fresh = await requestApi('/api/fresh', { env, data: {} })
    expect(fresh.ok).toBe(true)
    expect(fresh.data.v).toBe('u2-fresh')

    resolveOld?.({ status: 0, data: { v: 'u1-late-secret' } })
    const oldResult = await oldPromise
    expect(oldResult.skipped).toBe(true)
    expect(oldResult.data?.v).not.toBe('u1-late-secret')
    expect(env.notify).not.toHaveBeenCalledWith('error', expect.anything())
    const staleDiags = onDiagnostic.mock.calls.filter((c) => String(c[0]?.message || '').includes('/slow-old'))
    expect(staleDiags).toHaveLength(0)
  })

  it('drops late rejected old requests without throwing or firing diagnostics/toasts', async () => {
    let rejectOld: ((e: unknown) => void) | undefined
    const fetcher = vi.fn(async () => new Promise((_resolve, reject) => { rejectOld = reject }))
    const scope: Record<string, unknown> = { userId: 'u1' }
    const onDiagnostic = vi.fn()
    const env = makeEnv(fetcher, { cacheScope: scope as never, onDiagnostic })
    const oldPromise = requestApi('/api/slow-reject', { env, data: {} })
    await vi.waitFor(() => expect(rejectOld).toBeTruthy())

    invalidateEnvCache(scope, { reason: 'revoke' })
    onDiagnostic.mockClear()
    rejectOld?.(new Error('OLD_SECRET_FAILURE'))
    await expect(oldPromise).resolves.toMatchObject({ skipped: true })
    expect(onDiagnostic).not.toHaveBeenCalled()
    expect(env.notify).not.toHaveBeenCalledWith('error', expect.anything())
  })

  it('aborts in-flight requests through signal when using cancellable protocol fetcher', async () => {
    let sawAbort = false
    let requestSignalSeen: AbortSignal | undefined
    const fetcher = createProtocolFetcher({
      defaultService: { format: 'vamis' },
      transport: (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          requestSignalSeen = init.signal || undefined
          init.signal?.addEventListener('abort', () => {
            sawAbort = true
            reject(new DOMException('Aborted', 'AbortError'))
          })
        }),
    })
    const scope: Record<string, unknown> = { userId: 'u1' }
    const env = makeEnv(fetcher, { cacheScope: scope as never })
    const pending = requestApi({ url: '/api/abortable', method: 'get' }, { env, data: {} })
    await vi.waitFor(() => expect(requestSignalSeen).toBeTruthy())

    setEnvCacheIdentity(scope, { userId: 'u2' })
    const res = await pending
    expect(sawAbort).toBe(true)
    expect(requestSignalSeen?.aborted).toBe(true)
    expect(res.skipped).toBe(true)
    expect(env.notify).not.toHaveBeenCalledWith('error', expect.anything())
  })
})
