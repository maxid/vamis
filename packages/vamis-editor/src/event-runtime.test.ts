import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDefaultEnv, createVamisEvent, runOnEvent, type SchemaObject } from '@maxid-open/vamis-core'
import { createAction } from './event-actions'

const cleanups: Array<() => void> = []

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.()
  vi.restoreAllMocks()
})

function ctx(env: ReturnType<typeof createDefaultEnv>, data: Record<string, unknown> = {}) {
  const event = createVamisEvent('click', {})
  return { env, data, event }
}

describe('onEvent schema produced by EventEditor runs in Vamis runtime', () => {
  it('executes toast with real level/msg fields and honors expression condition', async () => {
    const notify = vi.fn()
    const env = createDefaultEnv({ notify })
    const toast = { ...createAction('toast'), msg: '已保存', level: 'success', expression: 'status === 1' }
    const schema: SchemaObject = { type: 'button', onEvent: { click: { actions: [toast] } } }

    await runOnEvent(schema, 'click', ctx(env, { status: 0 }))
    expect(notify).not.toHaveBeenCalled()

    await runOnEvent(schema, 'click', ctx(env, { status: 1 }))
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls[0][0]).toBe('success')
    expect(notify.mock.calls[0][1]).toContain('已保存')
  })

  it('passes toast args.title / args.timeout / args.position / closeButton / showIcon into env.notify conf', async () => {
    const notify = vi.fn()
    const env = createDefaultEnv({ notify })
    const toast = {
      actionType: 'toast',
      msg: '带配置提示',
      level: 'info',
      args: { title: '标题T', timeout: 1200, position: 'bottom-right', closeButton: true, showIcon: false },
    }
    const schema: SchemaObject = { type: 'button', onEvent: { click: { actions: [toast] } } }

    await runOnEvent(schema, 'click', ctx(env, {}))
    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify.mock.calls[0][2]).toMatchObject({
      position: 'bottom-right',
      timeout: 1200,
      title: '标题T',
      closeButton: true,
      showIcon: false,
    })
  })

  it('uses args.msg for confirmDialog and cancels subsequent actions when rejected', async () => {
    const confirm = vi.fn(async () => false)
    const notify = vi.fn()
    const env = createDefaultEnv({ confirm, notify })
    const schema: SchemaObject = {
      type: 'button',
      onEvent: {
        click: {
          actions: [
            { actionType: 'confirmDialog', args: { msg: '确定继续吗？', title: '提示' } },
            { actionType: 'toast', msg: '不该出现', level: 'info' },
          ],
        },
      },
    }

    await runOnEvent(schema, 'click', ctx(env, {}))
    expect(confirm).toHaveBeenCalledWith('确定继续吗？', '提示', expect.anything())
    expect(notify).not.toHaveBeenCalled()
  })

  it('honors confirmText confirmation before executing action', async () => {
    const confirmYes = vi.fn(async () => true)
    const confirmNo = vi.fn(async () => false)
    const notifyYes = vi.fn()
    const notifyNo = vi.fn()
    const schema: SchemaObject = {
      type: 'button',
      onEvent: { click: { actions: [{ actionType: 'toast', msg: '确认后执行', confirmText: '真的要执行？' }] } },
    }

    await runOnEvent(schema, 'click', ctx(createDefaultEnv({ confirm: confirmYes, notify: notifyYes }), {}))
    expect(confirmYes).toHaveBeenCalledWith('真的要执行？', undefined)
    expect(notifyYes).toHaveBeenCalledTimes(1)

    await runOnEvent(schema, 'click', ctx(createDefaultEnv({ confirm: confirmNo, notify: notifyNo }), {}))
    expect(confirmNo).toHaveBeenCalledTimes(1)
    expect(notifyNo).not.toHaveBeenCalled()
  })

  it('deduplicates debounce actions by wait ms and reports track on each event', async () => {
    const notify = vi.fn()
    const tracker = vi.fn()
    const env = createDefaultEnv({ notify, tracker })
    const schema: SchemaObject = {
      type: 'button',
      onEvent: {
        click: {
          actions: [{ actionType: 'toast', msg: '去抖后执行', level: 'info' }],
          debounce: { wait: 30 },
          track: { id: 'track_id_1', name: '按钮埋点' },
        },
      },
    }
    cleanups.push(() => {})

    const p1 = runOnEvent(schema, 'click', ctx(env, {}))
    const p2 = runOnEvent(schema, 'click', ctx(env, {}))
    await Promise.all([p1, p2])
    expect(tracker).toHaveBeenCalledTimes(2)
    expect(tracker.mock.calls[0][0]).toMatchObject({ eventType: 'click', eventData: { trackId: 'track_id_1', trackName: '按钮埋点' } })
    await new Promise((resolve) => setTimeout(resolve, 80))
    expect(notify).toHaveBeenCalledTimes(1)
  })
})
