import { describe, expect, it, vi } from 'vitest'
import { createVamisEvent, eventEvalData, hideEventFields } from '../src/actions/event'
import { runActions, runOnEvent } from '../src/actions/run'
import type { ActionContext } from '../src/actions/run'
import { createScope } from '../src/scope'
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
    },
    data: { name: 'Ada' },
    ...partial,
  }
}

describe('VamisEvent', () => {
  it('builds event.data from payload and keeps __rendererData on the eval bag', () => {
    const scope = createScope({ name: 'Ada', hidden: 1 })
    const event = createVamisEvent('click', { name: 'Ada', extra: 2 }, { type: 'click' })
    const bag = eventEvalData(scope.resolved(), event)
    expect(bag.event.data.extra).toBe(2)
    expect(bag.__rendererData.name).toBe('Ada')
    expect(bag.event.context.nativeEvent.type).toBe('click')
    expect(bag.event.context.nativeEvent.target?.className).toBe('')
    expect(typeof bag.event.preventDefault).toBe('function')
    expect(typeof bag.event.stopPropagation).toBe('function')
    expect(typeof bag.event.setData).toBe('function')
  })

  it('keeps scope internals and parent-only data out of __rendererData', () => {
    const parent = createScope({ parentSecret: 'do-not-leak' })
    const scope = createScope({ name: 'Ada' }, parent)
    scope.set('name', 'Bob', 'input')
    const event = createVamisEvent('change', { value: 'Bob' })
    const bag = eventEvalData(scope.resolved(), event)
    expect(bag.__rendererData).toEqual({ name: 'Bob' })
    expect(bag.__rendererData).not.toHaveProperty('__super')
    expect(bag.__rendererData).not.toHaveProperty('__prev')
    expect(bag.__rendererData).not.toHaveProperty('__changeReason')
    expect(bag.__rendererData).not.toHaveProperty('parentSecret')
    expect(bag.__super.parentSecret).toBe('do-not-leak')
  })

  it('setData patches event.data for later actions', () => {
    const event = createVamisEvent('inited', { date: 'old' })
    event.setData({ date: 'now' })
    expect(event.data.date).toBe('now')
  })

  it('hides chain fields from JSON but keeps dotted access', () => {
    const event = createVamisEvent('initApiFinished', { date: 'now', name: '' })
    hideEventFields(event.data, { __trigger: 'init' })
    expect(event.data.__trigger).toBe('init')
    expect(JSON.stringify(event.data)).toBe('{"date":"now","name":""}')
    expect(JSON.stringify(event.data)).not.toContain('__trigger')
    expect(Object.keys(event.data)).not.toContain('__trigger')
  })

  it('preventDefault on an action stops the host default and stopPropagation skips later actions', async () => {
    const event = createVamisEvent('click', { name: 'Ada' })
    const context = ctx({ event, data: eventEvalData({ name: 'Ada' }, event) })
    await runActions(
      [
        { actionType: 'toast', msg: 'first', preventDefault: true, stopPropagation: true },
        { actionType: 'toast', msg: 'second' },
      ],
      context,
    )
    expect(event.prevented).toBe(true)
    expect(event.stopped).toBe(true)
    expect(context.env.notify).toHaveBeenCalledTimes(1)
    expect(context.env.notify).toHaveBeenCalledWith('info', 'first', expect.any(Object))
  })

  it('ignoreError keeps the chain going after a failed ajax', async () => {
    const context = ctx()
    context.env.fetcher = vi.fn(async () => ({ status: 500, msg: 'boom', data: {} }))
    await runActions(
      [
        { actionType: 'ajax', api: '/fail', ignoreError: true },
        { actionType: 'toast', msg: 'after' },
      ],
      context,
    )
    expect(context.env.notify).toHaveBeenCalledWith('info', 'after', expect.any(Object))
  })

  it('does not copy event payload value onto __rendererData', async () => {
    const formData = { job: 'hr', name: 'tt', age: '1' }
    const event = createVamisEvent('change', { ...formData, value: '2', age: '2' })
    const context = ctx({
      event,
      data: eventEvalData(formData, event),
      form: { getData: () => formData },
    })
    await runOnEvent(
      {
        type: 'input-text',
        name: 'age',
        onEvent: {
          change: { actions: [{ actionType: 'toast', msg: '${__rendererData|json}' }] },
        },
      },
      'change',
      context,
    )
    const message = (context.env.notify as ReturnType<typeof vi.fn>).mock.calls[0]?.[1] as string
    expect(JSON.parse(message)).toEqual({ job: 'hr', name: 'tt', age: '2' })
  })

  it('exposes __rendererData to onEvent formulas', async () => {
    const event = createVamisEvent('click', { name: 'Ada' })
    const context = ctx({
      event,
      data: eventEvalData({ name: 'Ada', role: 'dev' }, event),
    })
    await runOnEvent(
      {
        type: 'container',
        onEvent: {
          click: { actions: [{ actionType: 'toast', msg: '${__rendererData.role}' }] },
        },
      },
      'click',
      context,
    )
    expect(context.env.notify).toHaveBeenCalledWith('info', 'dev', expect.any(Object))
  })

  it('exposes nativeEvent.target.className for icon / tpl click formulas', () => {
    const event = createVamisEvent('click', {}, { type: 'click', target: { className: 'fa fa-cloud' } })
    expect(event.context.nativeEvent?.target?.className).toBe('fa fa-cloud')
  })

  it('submitSucc toast can read event.data.result together with form fields', async () => {
    const formData = { job: 'hr', name: 'test', age: '20', id: 1 }
    const event = createVamisEvent('submitSucc', { ...formData, result: { id: 1 } })
    const context = ctx({
      event,
      data: eventEvalData(formData, event),
      form: { getData: () => formData },
    })
    await runOnEvent(
      {
        type: 'form',
        onEvent: {
          submitSucc: { actions: [{ actionType: 'toast', args: { msg: '${event.data|json:2}' } }] },
        },
      },
      'submitSucc',
      context,
    )
    const message = (context.env.notify as ReturnType<typeof vi.fn>).mock.calls[0]?.[1] as string
    expect(JSON.parse(message)).toEqual({
      job: 'hr',
      name: 'test',
      age: '20',
      id: 1,
      result: { id: 1 },
    })
  })
})
