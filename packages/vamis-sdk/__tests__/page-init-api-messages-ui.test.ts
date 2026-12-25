import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.useRealTimers()
})

async function flush(ms = 20) {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, ms))
  await nextTick()
}

function mountPage(schema: Record<string, unknown>, env?: Parameters<typeof embed>[3]) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, { type: 'page', body: [], ...schema }, undefined, env)
  mounts.push(scoped)
  return { host, scoped }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('Page initApi silent and messages consumption', () => {
  it('consumes initApi.silent for loading overlay and failure notify suppression', async () => {
    const pending = deferred<unknown>()
    const notify = vi.fn()
    const fetcher = vi.fn(() => pending.promise)

    const { host } = mountPage(
      { initApi: { url: '/api/init-silent', silent: true } },
      { fetcher, notify },
    )
    await flush(40)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(host.querySelector('[data-vamis-spinner]')).toBeNull()
    expect(document.body.querySelector('.vamis-sdk [data-vamis-spinner]')).toBeNull()

    pending.resolve({ status: 500, msg: 'server boom', data: {} })
    await flush()
    expect(notify.mock.calls.filter((c) => c[0] === 'error')).toHaveLength(0)
  })

  it('shows non-silent loading overlay and resolves messages.failed before payload.msg with template interpolation', async () => {
    const pending = deferred<unknown>()
    const notify = vi.fn()
    const fetcher = vi.fn(() => pending.promise)

    mountPage(
      {
        initApi: {
          url: '/api/init-failed-msg',
          messages: { failed: '失败啦:${reason}' },
        },
      },
      { fetcher, notify },
    )
    await flush(40)
    expect(document.body.querySelector('[data-vamis-spinner]')).not.toBeNull()

    pending.resolve({ status: 500, msg: 'server boom', data: { reason: '网络异常' } })
    await flush()
    expect(document.body.querySelector('[data-vamis-spinner]')).toBeNull()
    const errors = notify.mock.calls.filter((c) => c[0] === 'error').map((c) => c[1])
    expect(errors).toContain('失败啦:网络异常')
    expect(errors).not.toContain('server boom')
  })

  it('falls back to payload.msg or 初始化失败 when messages empty and does not emit empty/default success toast', async () => {
    const notifyA = vi.fn()
    mountPage(
      { initApi: { url: '/api/init-empty-messages', messages: {} } },
      { fetcher: vi.fn(async () => ({ status: 500, msg: 'payload 错误', data: {} })), notify: notifyA },
    )
    await flush()
    expect(notifyA.mock.calls).toEqual([['error', 'payload 错误']])

    const notifyB = vi.fn()
    mountPage(
      { initApi: { url: '/api/init-ok-no-success-msg', messages: {} } },
      { fetcher: vi.fn(async () => ({ status: 0, msg: 'ok', data: { a: 1 } })), notify: notifyB },
    )
    await flush()
    expect(notifyB.mock.calls).toEqual([])

    const notifyC = vi.fn()
    mountPage(
      { initApi: { url: '/api/init-no-msg-field' } },
      { fetcher: vi.fn(async () => ({ status: 0, msg: 'ok', data: { a: 1 } })), notify: notifyC },
    )
    await flush()
    expect(notifyC.mock.calls).toEqual([])
  })

  it('consumes messages.success on init success and suppresses it when silent', async () => {
    const notify = vi.fn()
    mountPage(
      {
        initApi: {
          url: '/api/init-success-msg',
          messages: { success: '加载成功:${user}' },
        },
      },
      { fetcher: vi.fn(async () => ({ status: 0, msg: '', data: { user: '小明' } })), notify },
    )
    await flush()
    expect(notify.mock.calls).toEqual([['success', '加载成功:小明']])

    const silentNotify = vi.fn()
    mountPage(
      {
        initApi: {
          url: '/api/init-success-silent',
          silent: true,
          messages: { success: '加载成功', failed: '失败啦' },
        },
      },
      { fetcher: vi.fn(async () => ({ status: 0, data: {} })), notify: silentNotify },
    )
    await flush()
    expect(silentNotify.mock.calls).toEqual([])
  })

  it('applies messages.failed to thrown request errors and keeps polling silent when silentPolling or initApi.silent', async () => {
    const notifyThrow = vi.fn()
    mountPage(
      {
        initApi: {
          url: '/api/init-throw',
          messages: { failed: '请求挂了:${responseMsg}' },
        },
      },
      {
        fetcher: vi.fn(async () => {
          throw new Error('network down')
        }),
        notify: notifyThrow,
      },
    )
    await flush()
    expect(notifyThrow.mock.calls).toEqual([['error', '请求挂了:network down']])

    vi.useFakeTimers()
    const pollNotify = vi.fn()
    let countA = 0
    const fetcher = vi.fn(async () => {
      countA += 1
      return countA === 1 ? { status: 0, data: {} } : { status: 500, msg: 'poll boom', data: {} }
    })
    mountPage(
      {
        interval: 1000,
        silentPolling: true,
        initApi: { url: '/api/init-poll-silent', messages: { failed: '轮询失败' } },
      },
      { fetcher, notify: pollNotify },
    )
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(50)
    expect(fetcher).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1100)
    expect(fetcher.mock.calls.length).toBeGreaterThan(1)
    expect(pollNotify.mock.calls).toHaveLength(0)

    const nonSilentPollNotify = vi.fn()
    let countB = 0
    const fetcher3 = vi.fn(async () => {
      countB += 1
      return countB === 1 ? { status: 0, data: {} } : { status: 500, msg: 'poll boom', data: {} }
    })
    mountPage(
      {
        interval: 1000,
        silentPolling: false,
        initApi: { url: '/api/init-poll-non-silent', messages: { failed: '轮询失败提示' } },
      },
      { fetcher: fetcher3, notify: nonSilentPollNotify },
    )
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(50)
    await vi.advanceTimersByTimeAsync(1100)
    expect(nonSilentPollNotify.mock.calls.some((c) => c[0] === 'error' && c[1] === '轮询失败提示')).toBe(true)

    const pollApiSilentNotify = vi.fn()
    let countC = 0
    const fetcher2 = vi.fn(async () => {
      countC += 1
      return countC === 1 ? { status: 0, data: {} } : { status: 500, msg: 'poll boom', data: {} }
    })
    mountPage(
      {
        interval: 1000,
        silentPolling: false,
        initApi: { url: '/api/init-poll-api-silent', silent: true, messages: { failed: '不应弹' } },
      },
      { fetcher: fetcher2, notify: pollApiSilentNotify },
    )
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(50)
    await vi.advanceTimersByTimeAsync(1100)
    expect(fetcher2.mock.calls.length).toBeGreaterThan(1)
    expect(pollApiSilentNotify.mock.calls).toHaveLength(0)
  })

  it('executes string requestAdaptor only when env.trusted === true', async () => {
    const requestAdaptor = 'api.headers = Object.assign({}, api.headers, { "X-Adapt": "1" }); return api;'
    const fetcherUntrusted = vi.fn(async (_api: unknown) => ({ status: 0, data: {} }))
    mountPage(
      { initApi: { url: '/api/adaptor-untrusted', requestAdaptor } },
      { fetcher: fetcherUntrusted, trusted: false, notify: vi.fn() },
    )
    await flush()
    expect(fetcherUntrusted).toHaveBeenCalledTimes(1)
    expect((fetcherUntrusted.mock.calls[0][0] as Record<string, unknown>).headers || {}).not.toHaveProperty('X-Adapt')

    const fetcherTrusted = vi.fn(async (_api: unknown) => ({ status: 0, data: {} }))
    mountPage(
      { initApi: { url: '/api/adaptor-trusted', requestAdaptor } },
      { fetcher: fetcherTrusted, trusted: true, notify: vi.fn() },
    )
    await flush()
    expect(fetcherTrusted).toHaveBeenCalledTimes(1)
    expect((fetcherTrusted.mock.calls[0][0] as Record<string, unknown>).headers).toMatchObject({
      'X-Adapt': '1',
    })
  })
})
