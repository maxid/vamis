import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.useRealTimers()
})

async function flushMicrotasks(rounds = 12) {
  for (let i = 0; i < rounds; i++) {
    await nextTick()
    await Promise.resolve()
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

function mountCrud(schema: Record<string, unknown>, fetcher: ReturnType<typeof vi.fn>, extraData?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    { type: 'page', body: { type: 'crud', columns: [{ name: 'id', label: 'ID' }, { name: 'title', label: '标题' }], ...schema } },
    extraData ? { data: extraData } : undefined,
    { fetcher, notify: vi.fn() },
  )
  mounts.push(scoped)
  return { host, scoped }
}

function findButton(root: ParentNode, label: string): HTMLButtonElement {
  const btn = [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === label)
  if (!btn) throw new Error(`missing button ${label}`)
  return btn
}

describe('CRUD polling track A', () => {
  it('clamps interval below 1000ms to 1000ms and ignores non-positive interval', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: { items: [{ id: 1, title: 'a' }], total: 1 } }))
    mountCrud({ api: '/api/track-a/crud', interval: 500 }, fetcher)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(999)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(2)

    const noPollFetcher = vi.fn(async () => ({ status: 0, msg: '', data: { items: [], total: 0 } }))
    mountCrud({ api: '/api/track-a/crud-zero', interval: 0 }, noPollFetcher)
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(5000)
    await flushMicrotasks()
    expect(noPollFetcher).toHaveBeenCalledTimes(1)
  })

  it('silentPolling: true keeps loading overlay away and rows intact during poll, then updates rows', async () => {
    const nextPoll = deferred<unknown>()
    let calls = 0
    const fetcher = vi.fn(() => {
      calls += 1
      if (calls === 1) {
        return Promise.resolve({ status: 0, msg: '', data: { items: [{ id: 1, title: '旧行' }], total: 1 } })
      }
      return nextPoll.promise
    })
    const { host } = mountCrud({ api: '/api/track-a/crud-silent', interval: 1000, silentPolling: true }, fetcher)
    await flushMicrotasks()
    expect(host.textContent).toContain('旧行')
    expect(host.querySelector('.vamis-crud')?.classList.contains('is-loading')).toBe(false)

    await vi.advanceTimersByTimeAsync(1000)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(host.querySelector('.vamis-crud')?.classList.contains('is-loading')).toBe(false)
    expect(host.querySelector('.vamis-spinner--overlay')).toBeNull()
    expect(host.textContent).toContain('旧行')

    nextPoll.resolve({ status: 0, msg: '', data: { items: [{ id: 1, title: '新行' }], total: 1 } })
    await flushMicrotasks()
    expect(host.textContent).toContain('新行')
    expect(host.querySelector('.vamis-crud')?.classList.contains('is-loading')).toBe(false)
  })

  it('silentPolling default triggers loading state during poll and clears it afterwards', async () => {
    const nextPoll = deferred<unknown>()
    let calls = 0
    const fetcher = vi.fn(() => {
      calls += 1
      if (calls === 1) {
        return Promise.resolve({ status: 0, msg: '', data: { items: [{ id: 1, title: '初值' }], total: 1 } })
      }
      return nextPoll.promise
    })
    const { host } = mountCrud({ api: '/api/track-a/crud-non-silent', interval: 1000 }, fetcher)
    await flushMicrotasks()
    expect(host.querySelector('.vamis-crud')?.classList.contains('is-loading')).toBe(false)

    await vi.advanceTimersByTimeAsync(1000)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(host.querySelector('.vamis-crud')?.classList.contains('is-loading')).toBe(true)

    nextPoll.resolve({ status: 0, msg: '', data: { items: [{ id: 1, title: '次值' }], total: 1 } })
    await flushMicrotasks()
    expect(host.querySelector('.vamis-crud')?.classList.contains('is-loading')).toBe(false)
    expect(host.textContent).toContain('次值')
  })

  it('pauses polling while dialog is open when stopAutoRefreshWhenModalIsOpen is true and resumes after close', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: { items: [{ id: 1, title: '行' }], total: 1 } }))
    const { host } = mountCrud(
      {
        api: '/api/track-a/crud-modal',
        interval: 1000,
        silentPolling: true,
        stopAutoRefreshWhenModalIsOpen: true,
        headerToolbar: [
          {
            type: 'button',
            label: '打开弹窗',
            actionType: 'dialog',
            dialog: {
              title: '详情弹窗',
              body: '弹窗正文',
              actions: [{ type: 'button', label: '关闭弹窗', actionType: 'cancel' }],
            },
          },
        ],
      },
      fetcher,
    )
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(1)

    findButton(host, '打开弹窗').click()
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(0)
    await flushMicrotasks()
    expect(document.body.textContent).toContain('弹窗正文')

    await vi.advanceTimersByTimeAsync(3500)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(1)

    findButton(document.body, '关闭弹窗').click()
    await flushMicrotasks()
    expect(document.body.textContent).not.toContain('弹窗正文')

    await vi.advanceTimersByTimeAsync(999)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('does not overlap slow polls and stops scheduling next timer after non-zero status failure', async () => {
    const slowPoll = deferred<unknown>()
    let calls = 0
    const fetcher = vi.fn(() => {
      calls += 1
      if (calls === 1) {
        return Promise.resolve({ status: 0, msg: '', data: { items: [{ id: 1 }], total: 1 } })
      }
      if (calls === 2) return slowPoll.promise
      return Promise.resolve({ status: 0, msg: '', data: { items: [{ id: 1 }], total: 1 } })
    })
    mountCrud({ api: '/api/track-a/crud-fail', interval: 1000, silentPolling: true }, fetcher)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1000)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(5000)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(2)

    slowPoll.resolve({ status: 500, msg: '服务异常', data: {} })
    await flushMicrotasks()

    await vi.advanceTimersByTimeAsync(10000)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('clears timer on unmount and leaves zero pending timers or later requests', async () => {
    const fetcher = vi.fn(async () => ({ status: 0, msg: '', data: { items: [{ id: 1 }], total: 1 } }))
    const { scoped } = mountCrud({ api: '/api/track-a/crud-unmount', interval: 1000, silentPolling: true }, fetcher)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(1)

    mounts.splice(mounts.indexOf(scoped), 1)
    scoped.unmount()
    await flushMicrotasks()
    expect(vi.getTimerCount()).toBe(0)

    await vi.advanceTimersByTimeAsync(10000)
    await flushMicrotasks()
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
})
