import { describe, expect, it, vi } from 'vitest'
import { formAsyncFinished, formCheckInterval, formFinishedField } from '../src/utils/form-async'
import { until } from '../src/utils/until'

describe('until', () => {
  it('resolves on the first hit without waiting', async () => {
    const fn = vi.fn(async () => ({ finished: true }))
    const value = await until(fn, ret => !!ret.finished, undefined, 50)
    expect(value).toEqual({ finished: true })
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('retries until when() is true', async () => {
    vi.useFakeTimers()
    let n = 0
    const fn = vi.fn(async () => {
      n += 1
      return { finished: n >= 3 }
    })
    const pending = until(fn, ret => !!ret.finished, undefined, 100)
    await Promise.resolve()
    expect(fn).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(100)
    expect(fn).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(100)
    await expect(pending).resolves.toEqual({ finished: true })
    expect(fn).toHaveBeenCalledTimes(3)
    vi.useRealTimers()
  })

  it('stops retrying after cancel', async () => {
    vi.useFakeTimers()
    const fn = vi.fn(async () => ({ finished: false }))
    let cancel = () => {}
    const pending = until(fn, ret => !!ret.finished, stop => {
      cancel = stop
    }, 100)
    await Promise.resolve()
    cancel()
    await vi.advanceTimersByTimeAsync(400)
    expect(fn).toHaveBeenCalledTimes(1)
    pending.catch(() => {})
    vi.useRealTimers()
  })

  it('rejects when fn throws', async () => {
    await expect(
      until(
        async () => {
          throw new Error('boom')
        },
        () => true,
      ),
    ).rejects.toThrow('boom')
  })
})

describe('form async helpers', () => {
  it('reads finished field names with Amis defaults', () => {
    expect(formFinishedField({}, 'init')).toBe('finished')
    expect(formFinishedField({}, 'submit')).toBe('finished')
    expect(formFinishedField({ initFinishedField: 'ok' }, 'init')).toBe('ok')
    expect(formFinishedField({ finishedField: 'is_success' }, 'submit')).toBe('is_success')
  })

  it('uses until default 5000 when checkInterval is omitted', () => {
    expect(formCheckInterval({}, 'submit')).toBe(5000)
    expect(formCheckInterval({}, 'init')).toBe(5000)
    expect(formCheckInterval({ checkInterval: 3000 }, 'submit')).toBe(3000)
    expect(formCheckInterval({ initCheckInterval: 1200 }, 'init')).toBe(1200)
  })

  it('treats finished as truthy on the current data object', () => {
    expect(formAsyncFinished({ finished: true }, 'finished')).toBe(true)
    expect(formAsyncFinished({ finished: 1 }, 'finished')).toBe(true)
    expect(formAsyncFinished({ finished: false }, 'finished')).toBe(false)
    expect(formAsyncFinished({ is_success: true }, 'is_success')).toBe(true)
    expect(formAsyncFinished(undefined, 'finished')).toBe(false)
  })
})
