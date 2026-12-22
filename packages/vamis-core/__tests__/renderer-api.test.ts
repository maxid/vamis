import { describe, expect, it, vi } from 'vitest'
import { createRendererApi, type RendererApiHost } from '../src/renderer-api'
import { ScopedContext } from '../src/scoped'
import type { RendererEnv, SchemaObject } from '../src/types'
import type { Scope } from '../src/scope'

function makeEnv(): RendererEnv {
  return {
    fetcher: vi.fn(async () => ({ status: 0, msg: 'ok', data: {} })),
    notify: vi.fn(),
    jumpTo: vi.fn(),
    alert: vi.fn(),
    confirm: vi.fn(async () => true),
    translate: (key: string) => key,
  } as unknown as RendererEnv
}

function host(partial: Partial<RendererApiHost> = {}): RendererApiHost {
  return {
    getSchema: () => ({ type: 'demo' }),
    getData: () => ({ name: 'Ada' }),
    env: makeEnv(),
    ...partial,
  }
}

describe('createRendererApi.dispatch', () => {
  it('merges current data + payload and runs onEvent through the shared pipeline', async () => {
    const env = makeEnv()
    const schema: SchemaObject = {
      type: 'editor',
      onEvent: {
        change: {
          actions: [{ actionType: 'toast', msg: '${name}:${value}:${extra}' }],
        },
      },
    }
    const api = createRendererApi(
      host({ env, getSchema: () => schema, getData: () => ({ name: 'Ada' }) }),
    )
    const event = await api.dispatch('change', { value: 'next', extra: 1 })
    expect(env.notify).toHaveBeenCalledWith(
      'info',
      'Ada:next:1',
      expect.objectContaining({ position: 'top-center' }),
    )
    expect(event.type).toBe('change')
    expect(event.data).toMatchObject({ name: 'Ada', value: 'next', extra: 1 })
    expect(event.prevented).toBe(false)
  })

  it('returns the event so callers can see preventDefault / stopPropagation', async () => {
    const schema: SchemaObject = {
      type: 'collapse',
      onEvent: {
        change: {
          actions: [{ actionType: 'toast', msg: 'blocked', preventDefault: true, stopPropagation: true }],
        },
      },
    }
    const api = createRendererApi(host({ getSchema: () => schema }))
    const event = await api.dispatch('change', { collapsed: true }, { type: 'click' })
    expect(event.prevented).toBe(true)
    expect(event.stopped).toBe(true)
    expect(event.context.nativeEvent?.type).toBe('click')
  })

  it('wraps a non-object payload as value', async () => {
    const env = makeEnv()
    const schema: SchemaObject = {
      type: 'demo',
      onEvent: { input: { actions: [{ actionType: 'toast', msg: '${value}' }] } },
    }
    const api = createRendererApi(host({ env, getSchema: () => schema }))
    const event = await api.dispatch('input', 'raw')
    expect(env.notify).toHaveBeenCalledWith('info', 'raw', expect.any(Object))
    expect(event.data.value).toBe('raw')
  })

  it('is a no-op without a schema', async () => {
    const api = createRendererApi(host({ getSchema: () => undefined }))
    const event = await api.dispatch('change', { value: 'x' })
    expect(event.type).toBe('change')
    expect(event.data.value).toBe('x')
  })
})

describe('createRendererApi.doAction', () => {
  it('runs built-in actions through runAction', async () => {
    const env = makeEnv()
    const api = createRendererApi(host({ env }))
    await api.doAction({ actionType: 'toast', msg: 'hi ${name}' })
    expect(env.notify).toHaveBeenCalledWith('info', 'hi Ada', expect.any(Object))
  })

  it('routes component actions to the scoped component doAction', async () => {
    const scoped = new ScopedContext()
    const doAction = vi.fn()
    scoped.register({ name: 'panel-1', doAction })
    const api = createRendererApi(host({ scoped }))
    await api.doAction({ actionType: 'expand', componentId: 'panel-1' })
    expect(doAction).toHaveBeenCalledTimes(1)
    expect(doAction.mock.calls[0][0]).toMatchObject({ actionType: 'expand' })
  })

  it('routes setValue to the target component setData (not a second pipeline)', async () => {
    const scoped = new ScopedContext()
    const setData = vi.fn()
    scoped.register({ name: 'field-1', setData })
    const api = createRendererApi(host({ scoped }))
    await api.doAction({ actionType: 'setValue', componentId: 'field-1', args: { value: 'changed' } })
    expect(setData).toHaveBeenCalledWith({ value: 'changed' }, false)
  })
})

describe('createRendererApi.reload', () => {
  it('reloads the component registered for the current schema id', async () => {
    const scoped = new ScopedContext()
    const ownReload = vi.fn()
    const otherReload = vi.fn()
    scoped.register({ id: 'editor-1', name: 'editor-1', reload: ownReload })
    scoped.register({ name: 'other', reload: otherReload })
    const api = createRendererApi(
      host({ scoped, getSchema: () => ({ type: 'editor', id: 'editor-1' }) }),
    )
    await api.reload({ q: 1 })
    expect(ownReload).toHaveBeenCalledWith({ q: 1 })
    expect(otherReload).not.toHaveBeenCalled()
  })

  it('falls back to schema name and ignores unrelated renderers', async () => {
    const scoped = new ScopedContext()
    const byName = vi.fn()
    const other = vi.fn()
    scoped.register({ name: 'field', reload: byName })
    scoped.register({ name: 'other', reload: other })
    const api = createRendererApi(host({ scoped, getSchema: () => ({ type: 'x', name: 'field' }) }))
    await api.reload()
    expect(byName).toHaveBeenCalledTimes(1)
    expect(other).not.toHaveBeenCalled()
  })

  it('lets the host override reload and does nothing without a target', async () => {
    const scoped = new ScopedContext()
    const hostReload = vi.fn()
    const api = createRendererApi(host({ scoped, reload: hostReload }))
    await api.reload({ page: 2 })
    expect(hostReload).toHaveBeenCalledWith({ page: 2 })

    const empty = createRendererApi(host({ scoped, getSchema: () => ({ type: 'x' }) }))
    await expect(empty.reload()).resolves.toBeUndefined()
  })
})

describe('createRendererApi.setData / component', () => {
  it('merges into the current scope by default', () => {
    const merge = vi.fn()
    const scope = { merge } as unknown as Scope
    const api = createRendererApi(host({ getScope: () => scope }))
    api.setData({ a: 1 })
    expect(merge).toHaveBeenCalledWith({ a: 1 })
  })

  it('prefers a host setData implementation', () => {
    const setData = vi.fn()
    const merge = vi.fn()
    const scope = { merge } as unknown as Scope
    const api = createRendererApi(host({ getScope: () => scope, setData }))
    api.setData({ value: 'x' })
    expect(setData).toHaveBeenCalledWith({ value: 'x' })
    expect(merge).not.toHaveBeenCalled()
  })

  it('looks up components by name and id', () => {
    const scoped = new ScopedContext()
    const byName = { name: 'alpha' }
    const byId = { id: 'beta' }
    scoped.register(byName)
    scoped.register(byId)
    const api = createRendererApi(host({ scoped }))
    expect(api.component('alpha')).toBe(byName)
    expect(api.component('beta')).toBe(byId)
    expect(api.component('missing')).toBeUndefined()
  })
})
