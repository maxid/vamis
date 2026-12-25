import { describe, expect, it, vi } from 'vitest'
import { createVamisEvent, runAction, type ActionContext } from '../src/actions/run'
import { runHostAction, runSchemaOnClick } from '../src/actions/host'
import { notifyActionMessage, resolveActionMessage } from '../src/utils/api'
import { makeTranslator } from '../src/locale'

function ctx(partial: Partial<ActionContext> = {}): ActionContext {
  return {
    env: {
      fetcher: vi.fn(async () => ({ status: 0, msg: 'ok', data: {} })),
      notify: vi.fn(),
      jumpTo: vi.fn(),
      alert: vi.fn(),
      confirm: vi.fn(async () => true),
      translate: makeTranslator(),
    } as ActionContext['env'],
    data: { name: 'Ada', show: true },
    ...partial,
  }
}

describe('resolveActionMessage', () => {
  it('prefers api.messages then action messages then payload.msg/defaultMsg', () => {
    const api = { url: '/x', messages: { success: 'api-${name}' } }
    const payload = { status: 0, msg: 'payload-msg', defaultMsg: 'default-msg' }
    expect(
      resolveActionMessage('success', payload, {
        api,
        action: { messages: { success: 'action-msg' } },
        data: { name: 'Ada' },
      }),
    ).toBe('api-Ada')
    expect(
      resolveActionMessage('success', payload, {
        action: { messages: { success: 'action-${name}' } },
        data: { name: 'Ada' },
      }),
    ).toBe('action-Ada')
    expect(
      resolveActionMessage('success', payload, {
        action: { args: { messages: { success: 'args-msg' } } },
      }),
    ).toBe('args-msg')
    expect(resolveActionMessage('success', payload)).toBe('payload-msg')
    expect(resolveActionMessage('success', { status: 0, defaultMsg: 'default-msg' })).toBe(
      'default-msg',
    )
    expect(resolveActionMessage('success', { status: 0 })).toBe('')
  })

  it('uses failed precedence and fallback', () => {
    const api = { url: '/x', messages: { failed: 'api-fail' } }
    expect(
      resolveActionMessage(
        'failed',
        { status: 500, msg: 'payload-msg' },
        { api, action: { messages: { failed: 'action-fail' } }, fallback: 'fallback' },
      ),
    ).toBe('api-fail')
    expect(
      resolveActionMessage(
        'failed',
        { status: 500, msg: 'payload-msg' },
        { action: { messages: { failed: 'action-fail' } }, fallback: 'fallback' },
      ),
    ).toBe('action-fail')
    expect(resolveActionMessage('failed', { status: 500, msg: 'payload-msg' })).toBe('payload-msg')
    expect(resolveActionMessage('failed', { status: 500 }, { fallback: 'fallback' })).toBe(
      'fallback',
    )
  })

  it('notifyActionMessage respects silent and empty messages', () => {
    const context = ctx()
    expect(
      notifyActionMessage(context.env, 'success', { status: 0, msg: 'saved' }),
    ).toBe('saved')
    expect(context.env.notify).toHaveBeenCalledWith('success', 'saved')
    notifyActionMessage(context.env, 'success', { status: 0, msg: 'saved' }, { silent: true })
    expect(context.env.notify).toHaveBeenCalledTimes(1)
    notifyActionMessage(context.env, 'failed', { status: 500 }, { fallback: 'failed' })
    expect(context.env.notify).toHaveBeenLastCalledWith('error', 'failed')
  })
})

describe('runSchemaOnClick', () => {
  it('runs functions and trusted strings with event/props/data', async () => {
    const fn = vi.fn(() => false)
    expect(await runSchemaOnClick({ onClick: fn }, 'native', { data: { id: 1 } })).toBe(false)
    expect(fn).toHaveBeenCalledWith('native', expect.objectContaining({ data: { id: 1 } }))

    const spy = vi.fn()
    const host = { data: { id: 2 }, trusted: true, onAction: spy }
    expect(
      await runSchemaOnClick(
        { onClick: 'globalThis.__hostProbe = data.id;' },
        'native',
        host,
      ),
    ).toBe(true)
    expect((globalThis as any).__hostProbe).toBe(2)
    delete (globalThis as any).__hostProbe
    expect(spy).not.toHaveBeenCalled()
    expect(
      await runSchemaOnClick(
        { onClick: 'props.onAction(event, { actionType: "toast" }); return false;' },
        'native',
        host,
      ),
    ).toBe(false)
    expect(spy).toHaveBeenCalled()
  })

  it('skips untrusted strings and missing onClick', async () => {
    expect(await runSchemaOnClick({ onClick: 'return false' }, 'native', {})).toBe(true)
    expect(await runSchemaOnClick({}, 'native', {})).toBe(true)
  })
})

describe('runHostAction', () => {
  it('creates the event context and executes itemAction with row data', async () => {
    const context = ctx({ data: { name: 'Ada' } })
    const native = { type: 'click', target: { className: 'row' } }
    const result = await runHostAction(
      { actionType: 'toast', msg: 'hi ${name} ${event.type} ${item.id}' },
      context,
      { eventName: 'click', native, payload: { item: { id: 7 } } },
    )
    expect(result.ran).toBe(true)
    expect(result.event.type).toBe('click')
    expect(result.event.context.nativeEvent?.type).toBe('click')
    expect(result.event.data.item).toEqual({ id: 7 })
    expect(context.env.notify).toHaveBeenCalledWith(
      'info',
      'hi Ada click 7',
      expect.objectContaining({ position: 'top-center' }),
    )
  })

  it('keeps the visibility gate, disabled flag and prevented events', async () => {
    const context = ctx({ data: { show: false, name: 'Ada' } })
    const hidden = await runHostAction({ actionType: 'toast', msg: 'hidden', visibleOn: '${show}' }, context)
    expect(hidden.ran).toBe(false)
    expect(context.env.notify).not.toHaveBeenCalled()

    const enabled = ctx({ data: { name: 'Ada' } })
    const disabled = await runHostAction(
      { actionType: 'toast', msg: 'disabled' },
      enabled,
      { disabled: true },
    )
    expect(disabled.ran).toBe(false)
    expect(enabled.env.notify).not.toHaveBeenCalled()

    const prevented = createVamisEvent('rowClick', { name: 'Ada' })
    prevented.preventDefault()
    const blocked = await runHostAction(
      { actionType: 'toast', msg: 'blocked' },
      enabled,
      { event: prevented },
    )
    expect(blocked.ran).toBe(false)
    expect(enabled.env.notify).not.toHaveBeenCalled()
  })

  it('handles onClick before actionType and stops on false / error', async () => {
    const context = ctx()
    await runHostAction(
      { actionType: 'toast', msg: 'ran', onClick: () => false },
      context,
    )
    expect(context.env.notify).not.toHaveBeenCalled()

    await runHostAction(
      {
        actionType: 'toast',
        msg: 'ran',
        onClick: () => {
          throw new Error('onClick blew up')
        },
      },
      context,
    )
    expect(context.env.notify).toHaveBeenCalledWith('error', 'onClick blew up')

    await runHostAction(
      {
        actionType: 'toast',
        msg: 'ran',
        preventDefault: true,
        onClick: () => true,
      },
      context,
    )
    expect(context.env.notify).toHaveBeenCalledWith(
      'info',
      'ran',
      expect.objectContaining({ position: 'top-center' }),
    )
  })

  it('reuses the provided event and lets actions stopPropagation on it', async () => {
    const context = ctx()
    const event = createVamisEvent('rowClick', { name: 'Ada' })
    await runHostAction(
      { actionType: 'toast', msg: 'x', stopPropagation: true },
      context,
      { event },
    )
    expect(event.stopped).toBe(true)
    expect(event.type).toBe('rowClick')
  })

  it('runs ajax once with shared feedback messages', async () => {
    const context = ctx()
    ;(context.env.fetcher as any).mockResolvedValue({
      status: 0,
      msg: 'payload-msg',
      data: { ok: true },
    })
    await runAction(
      {
        actionType: 'ajax',
        api: { url: '/api/save', messages: { success: 'api-${name}-ok' } },
        messages: { success: 'action-msg' },
      },
      context,
    )
    expect(context.env.notify).toHaveBeenCalledWith('success', 'api-Ada-ok')
    expect(context.env.notify).not.toHaveBeenCalledWith('success', 'action-msg')
  })
})
