import { afterEach, describe, expect, it, vi } from 'vitest'
import { cancelEventDebounce, runOnEvent, type ActionContext } from '../src/actions/run'
import { makeTranslator } from '../src/locale'

afterEach(() => vi.useRealTimers())

function listenerCtx(data: Record<string, unknown>, tracker?: ActionContext['env']['tracker']): ActionContext {
  return {
    env: {
      fetcher: vi.fn(async () => ({ status: 0, data: {} })),
      notify: vi.fn(),
      jumpTo: vi.fn(),
      alert: vi.fn(),
      confirm: vi.fn(async () => true),
      translate: makeTranslator(),
      tracker,
    },
    data,
  }
}

describe('listener debounce and track', () => {
  it('tracks every event but runs actions once with the latest payload', async () => {
    vi.useFakeTimers()
    const tracker = vi.fn()
    const schema = {
      type: 'input-text',
      onEvent: {
        change: {
          debounce: { wait: 80, maxWait: 120 },
          track: { id: 'search', name: '搜索输入' },
          actions: [{ actionType: 'toast', args: { msg: '${value}' } }],
        },
      },
    }
    const env = listenerCtx({}, tracker).env
    for (const value of ['a', 'ab', 'abc', 'abcd']) {
      await runOnEvent(schema, 'change', { ...listenerCtx({ value }, tracker), env })
    }

    expect(tracker).toHaveBeenCalledTimes(4)
    expect(tracker).toHaveBeenLastCalledWith({
      eventType: 'change',
      eventData: { trackId: 'search', trackName: '搜索输入' },
    })
    expect(env.notify).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(120)
    expect(env.notify).toHaveBeenCalledTimes(1)
    expect(env.notify).toHaveBeenCalledWith(
      'info',
      'abcd',
      expect.objectContaining({ position: 'top-center' }),
    )
  })

  it('cancelEventDebounce drops a pending listener action and allows a fresh cycle', async () => {
    vi.useFakeTimers()
    const schema = {
      type: 'input-text',
      onEvent: {
        change: {
          debounce: { wait: 100 },
          actions: [{ actionType: 'toast', args: { msg: '${value}' } }],
        },
      },
    }
    const first = listenerCtx({ value: 'stale' })
    await runOnEvent(schema, 'change', first)
    cancelEventDebounce(schema)
    cancelEventDebounce(schema)
    await vi.advanceTimersByTimeAsync(1000)
    expect(first.env.notify).not.toHaveBeenCalled()

    const second = listenerCtx({ value: 'fresh' })
    await runOnEvent(schema, 'change', second)
    await vi.advanceTimersByTimeAsync(100)
    expect(first.env.notify).not.toHaveBeenCalled()
    expect(second.env.notify).toHaveBeenCalledTimes(1)
    expect(second.env.notify).toHaveBeenCalledWith('info', 'fresh', expect.any(Object))
  })

  it('recreates and cancels the prior debouncer when the listener config changes', async () => {
    vi.useFakeTimers()
    const schema = {
      type: 'input-text',
      onEvent: {
        change: {
          debounce: { wait: 100 },
          actions: [{ actionType: 'toast', args: { msg: '${value}' } }],
        },
      },
    }
    const first = listenerCtx({ value: 'old window' })
    await runOnEvent(schema, 'change', first)
    schema.onEvent.change.debounce.wait = 20
    const second = listenerCtx({ value: 'new window' })
    await runOnEvent(schema, 'change', second)
    await vi.advanceTimersByTimeAsync(20)
    expect(first.env.notify).not.toHaveBeenCalled()
    expect(second.env.notify).toHaveBeenCalledTimes(1)
    expect(second.env.notify).toHaveBeenCalledWith('info', 'new window', expect.any(Object))
  })
})
