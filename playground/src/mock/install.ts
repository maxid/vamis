import { handleMockApi, isMockFile, isMockRaw, waitMockDelay, type MockPayload } from './handler'
import { handleProMock, waitProMockDelay } from '../pro/server/handler'
import type { MockRaw } from './raw-response'

function isProMockPath(pathname: string): boolean {
  return pathname === '/api/pro-mock' || pathname.startsWith('/api/pro-mock/')
}

function dispatchMock(input: { method: string; pathname: string; query: Record<string, string>; body: Record<string, unknown> }): MockPayload | MockRaw {
  return isProMockPath(input.pathname) ? handleProMock(input) : handleMockApi(input)
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.href
  return input.url
}

function isMockPath(pathname: string) {
  return pathname === '/api' || pathname.startsWith('/api/')
}

/** GitHub Pages 没有后端：JSONP 的 `<script src="/api/...">` 同样走 mock handler，不真正发网络请求。 */
function installMockScripts() {
  if (typeof Node === 'undefined' || typeof HTMLScriptElement === 'undefined') return
  const origAppend = Node.prototype.appendChild
  Node.prototype.appendChild = function <T extends Node>(this: Node, child: T): T {
    if (child instanceof HTMLScriptElement && child.src) {
      let url: URL | null = null
      try {
        url = new URL(child.src, window.location.origin)
      } catch {
        url = null
      }
      if (url && url.origin === window.location.origin && isMockPath(url.pathname)) {
        const target = url
        const query = Object.fromEntries(target.searchParams)
        void (async () => {
          await waitMockDelay(query)
          await waitProMockDelay({ pathname: target.pathname, query })
          const payload = dispatchMock({
            method: 'GET',
            pathname: target.pathname,
            query,
            body: {},
          })
          const body = isMockFile(payload) || isMockRaw(payload) ? payload.body : JSON.stringify(payload)
          try {
            new Function(body)()
            child.dispatchEvent(new Event('load'))
          } catch {
            child.dispatchEvent(new Event('error'))
          }
        })()
        return child
      }
    }
    return origAppend.call(this, child) as T
  } as typeof Node.prototype.appendChild
}

/** GitHub Pages 没有 Vite 中间件；拦截 `/api/mock2` 走同一份 handler。 */
export function installMockFetch() {
  const orig = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(requestUrl(input), window.location.origin)
    if (!isMockPath(url.pathname)) return orig(input, init)

    const method = (
      init?.method ||
      (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')
    ).toUpperCase()

    let body: Record<string, any> = {}
    const raw = init?.body
    if (typeof raw === 'string') {
      try {
        body = JSON.parse(raw)
      } catch {
        body = raw.includes('=') ? Object.fromEntries(new URLSearchParams(raw)) : {}
      }
    } else if (typeof FormData !== 'undefined' && raw instanceof FormData) {
      body = Object.fromEntries(raw.entries())
    }

    const query = Object.fromEntries(url.searchParams)
    await waitMockDelay(query)
    await waitProMockDelay({ pathname: url.pathname, query })
    const payload = dispatchMock({
      method,
      pathname: url.pathname,
      query,
      body,
    })
    if (isMockRaw(payload)) {
      return new Response(payload.body, {
        status: payload.httpStatus,
        headers: { 'Content-Type': payload.contentType },
      })
    }
    if (isMockFile(payload)) {
      return new Response(payload.body, {
        status: 200,
        headers: {
          'Content-Type': payload.contentType,
          'Content-Disposition': `attachment; filename="${payload.filename}"`,
        },
      })
    }
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  installMockScripts()
}
