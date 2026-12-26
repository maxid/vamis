import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import { setEnvCacheIdentity } from '@maxid-open/vamis-core'
import { compileResourcePage, type ResourcePattern } from '@maxid-open/vamis-pro'
import '@maxid-open/vamis'

const cleanups: Array<() => void> = []
afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
  document.body.innerHTML = ''
  window.history.replaceState({}, '', window.location.pathname)
})

function mountApp(schema: unknown, env: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = embed(host, schema, undefined, { notify: () => {}, ...(env || {}) })
  cleanups.push(() => {
    app.unmount()
    host.remove()
  })
  return { host, app }
}

const sleep = (ms = 30) => new Promise((r) => setTimeout(r, ms))

describe('ACL-01 App-level identity cache, schema, draft and menu invalidation', () => {
  it('clears cached page instance/draft and does not reuse list numeric cache across user switch', async () => {
    window.history.replaceState({}, '', '/index.html#/orders-home')
    const scope: Record<string, unknown> = { userId: 'u1', tenantId: 't1', permissionRevision: 'r1' }
    let currentUser = 'u1'
    const listFetcherCalls: string[] = []
    const fetcher = vi.fn(async (api: { url?: string }) => {
      const url = String(api.url || '')
      if (url.includes('/api/acl-list')) {
        listFetcherCalls.push(currentUser)
        const who = currentUser
        await sleep(10)
        return { status: 0, data: { items: [{ name: `ROW_FOR_${who}` }], total: 1 } }
      }
      return { status: 0, data: {} }
    })
    const { host } = mountApp(
      {
        type: 'app',
        pages: [
          {
            label: '首页',
            url: '/orders-home',
            schema: {
              type: 'page',
              body: [
                { type: 'form', name: 'draftForm', promptPageLeave: false, body: [{ type: 'input-text', name: 'draft', label: '草稿' }] },
                { type: 'crud', name: 'aclCrud', api: { url: '/api/acl-list', method: 'get', cache: 60000 }, columns: [{ name: 'name', label: '值' }] },
              ],
            },
          },
        ],
      },
      { fetcher, cacheScope: scope },
    )

    await vi.waitFor(() => expect(host.textContent).toContain('ROW_FOR_u1'), { timeout: 5000 })
    const input = host.querySelector<HTMLInputElement>('.vamis-form input')!
    input.value = 'U1_SECRET_DRAFT'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await sleep(20)
    const callsBeforeSwitch = listFetcherCalls.length

    // Switch user via shared scope handle: App page instance remounts, draft disappears, numeric cache isolated.
    currentUser = 'u2'
    setEnvCacheIdentity(scope, { userId: 'u2', tenantId: 't1', permissionRevision: 'r2' })

    await vi.waitFor(() => expect(host.textContent).toContain('ROW_FOR_u2'), { timeout: 5000 })
    await sleep(30)
    expect(host.textContent).not.toContain('ROW_FOR_u1')
    expect(input.isConnected).toBe(false)
    expect(host.querySelector<HTMLInputElement>('.vamis-form input')?.value || '').not.toContain('U1_SECRET_DRAFT')
    expect(listFetcherCalls.length).toBeGreaterThan(callsBeforeSwitch)
    expect(listFetcherCalls).toContain('u2')
  })

  it('drops late remote Schema response from before identity switch and loads new user Schema only', async () => {
    window.history.replaceState({}, '', '/index.html#/detail-page')
    const scope: Record<string, unknown> = { userId: 'u1' }
    let resolveU1Schema: ((v: unknown) => void) | undefined
    const schemaApiCalls: string[] = []
    const fetcher = vi.fn(async () => {
      schemaApiCalls.push(currentUser)
      if (currentUser === 'u1' && schemaApiCalls.length === 1) {
        return new Promise((resolve) => {
          resolveU1Schema = (data) => resolve({ status: 0, data })
        })
      }
      return { status: 0, data: { type: 'page', body: `SCHEMA_BODY_${currentUser}` } }
    })
    let currentUser = 'u1'
    const { host } = mountApp(
      {
        type: 'app',
        pages: [{ label: '详情', url: '/detail-page', schemaApi: '/api/remote-page-schema' }],
      },
      { fetcher, cacheScope: scope },
    )

    await vi.waitFor(() => expect(schemaApiCalls).toContain('u1'))
    currentUser = 'u2'
    setEnvCacheIdentity(scope, { userId: 'u2', tenantId: 't2' })

    await vi.waitFor(() => expect(host.textContent).toContain('SCHEMA_BODY_u2'), { timeout: 5000 })
    resolveU1Schema?.({ type: 'page', body: 'SCHEMA_BODY_u1_STALE' })
    await sleep(60)
    expect(host.textContent).toContain('SCHEMA_BODY_u2')
    expect(host.textContent).not.toContain('SCHEMA_BODY_u1_STALE')
  })

  it('refetches remote menu on identity switch and removes pages no longer permitted', async () => {
    window.history.replaceState({}, '', '/index.html#/u1-only')
    const scope: Record<string, unknown> = { userId: 'u1' }
    let currentUser = 'u1'
    const fetcher = vi.fn(async (api: { url?: string }) => {
      if (String(api.url).includes('/api/acl-menu')) {
        if (currentUser === 'u1') {
          return {
            status: 0,
            data: {
              pages: [
                { label: '甲专属', url: '/u1-only', schema: { type: 'page', body: 'MENU_BODY_U1' } },
              ],
            },
          }
        }
        return {
          status: 0,
          data: {
            pages: [{ label: '乙首页', url: '/u2-home', schema: { type: 'page', body: 'MENU_BODY_U2' } }],
          },
        }
      }
      return { status: 0, data: {} }
    })
    const { host } = mountApp({ type: 'app', api: '/api/acl-menu', pages: [] }, { fetcher, cacheScope: scope })
    await vi.waitFor(() => expect(host.textContent).toContain('MENU_BODY_U1'), { timeout: 5000 })

    currentUser = 'u2'
    setEnvCacheIdentity(scope, { userId: 'u2' })

    await vi.waitFor(() => expect(host.textContent).toContain('MENU_BODY_U2'), { timeout: 5000 })
    await sleep(40)
    expect(host.textContent).not.toContain('MENU_BODY_U1')
    expect(host.textContent).not.toContain('甲专属')
  })

  it('vamis-pro generator rejects numeric cache injection in pattern input', () => {
    const pattern = {
      pattern: 'resource-management',
      version: 1,
      resource: 'Order',
      list: { columns: ['orderNo'], cache: 60000 },
    } as unknown as ResourcePattern
    const binding = {
      resource: 'Order',
      title: '订单',
      fields: { orderNo: '订单号' },
      labels: { operation: '操作', detail: '详情', close: '关闭', search: '查询' },
      operations: { list: { method: 'get', url: '/api/orders' } },
    } as const
    expect(() => compileResourcePage(pattern, binding)).toThrow(/UNSUPPORTED_PATTERN/)
  })
})
