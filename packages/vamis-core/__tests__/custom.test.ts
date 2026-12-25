import { describe, expect, it, vi } from 'vitest'
import {
  cloneCustomData,
  customHookArguments,
  customWrapperTag,
  resolveCustomHook,
} from '../src/utils/custom'

describe('custom hooks', () => {
  it('uses the Amis argument names for each lifecycle hook', () => {
    expect(customHookArguments('onMount')).toEqual(['dom', 'value', 'onChange', 'props'])
    expect(customHookArguments('onUpdate')).toEqual(['dom', 'data', 'prevData', 'props'])
    expect(customHookArguments('onUnmount')).toEqual(['props'])
  })

  it('returns function values directly for every hook kind', () => {
    const onMount = vi.fn()
    const onUpdate = vi.fn()
    const onUnmount = vi.fn()
    expect(resolveCustomHook('onMount', onMount).fn).toBe(onMount)
    expect(resolveCustomHook('onUpdate', onUpdate).fn).toBe(onUpdate)
    expect(resolveCustomHook('onUnmount', onUnmount).fn).toBe(onUnmount)
  })

  it('compiles string bodies only when trusted and passes arguments in Amis order', () => {
    const mount = resolveCustomHook(
      'onMount',
      'return { dom, value, onChange, props }',
      true,
    )
    const onChange = vi.fn()
    const props = { env: { trusted: true, notify: vi.fn() } }
    expect((mount.fn as any)('dom', 'value', onChange, props)).toEqual({
      dom: 'dom',
      value: 'value',
      onChange,
      props,
    })

    const update = resolveCustomHook(
      'onUpdate',
      'return { dom, data, prevData, props }',
      true,
    )
    expect((update.fn as any)('dom', { a: 2 }, { a: 1 }, props)).toEqual({
      dom: 'dom',
      data: { a: 2 },
      prevData: { a: 1 },
      props,
    })

    const unmount = resolveCustomHook('onUnmount', 'return props.env.notify', true)
    expect((unmount.fn as any)(props)).toBe(props.env.notify)
  })

  it('keeps untrusted string bodies inert instead of falling back to new Function', () => {
    const untrusted = resolveCustomHook('onMount', 'globalThis.__customExecuted = true', false)
    expect(untrusted).toEqual({ fn: null, skipped: 'untrusted' })
    expect((globalThis as Record<string, unknown>).__customExecuted).toBeUndefined()
    const update = resolveCustomHook('onUpdate', 'void 0')
    expect(update).toEqual({ fn: null, skipped: 'untrusted' })
    const unmount = resolveCustomHook('onUnmount', 'void 0', false)
    expect(unmount).toEqual({ fn: null, skipped: 'untrusted' })
  })

  it('reports invalid syntax and treats empty bodies as missing', () => {
    expect(resolveCustomHook('onMount', 'return (', true)).toEqual({
      fn: null,
      skipped: 'invalid',
    })
    expect(resolveCustomHook('onMount', '   ')).toEqual({ fn: null })
    expect(resolveCustomHook('onUnmount', undefined)).toEqual({ fn: null })
    expect(resolveCustomHook('onUpdate', 1 as unknown)).toEqual({ fn: null })
  })
})

describe('custom wrapper tag', () => {
  it('matches Amis inline / wrapperComponent precedence', () => {
    expect(customWrapperTag({})).toBe('div')
    expect(customWrapperTag({ inline: false })).toBe('div')
    expect(customWrapperTag({ inline: true })).toBe('span')
    // Amis: wrapperComponent || inline ? 'span' : 'div'（|| 先求值）。
    expect(customWrapperTag({ wrapperComponent: 'section' })).toBe('span')
    expect(customWrapperTag({ wrapperComponent: false, inline: false })).toBe('div')
  })
})

describe('cloneCustomData', () => {
  it('deep-clones nested data for onUpdate prevData snapshots', () => {
    const source = {
      email: 'a@b.c',
      profile: { name: '张三', tags: ['a', 'b'] },
      nested: { count: 1 },
      when: new Date('2026-01-02T03:04:05Z'),
    }
    const copy = cloneCustomData(source)
    expect(copy).toEqual(source)
    expect(copy).not.toBe(source)
    expect(copy.profile).not.toBe(source.profile)
    expect(copy.profile.tags).not.toBe(source.profile.tags)
    expect(copy.when).not.toBe(source.when)
    copy.profile.tags.push('c')
    expect(source.profile.tags).toEqual(['a', 'b'])
  })

  it('preserves cycles, Map/Set and non-plain values', () => {
    const fn = vi.fn()
    const cyclic: Record<string, unknown> = { fn, map: new Map([['k', { n: 1 }]]), set: new Set([1]) }
    cyclic.self = cyclic
    const copy = cloneCustomData(cyclic) as typeof cyclic & { self?: unknown }
    expect(copy.self).toBe(copy)
    expect(copy.fn).toBe(fn)
    expect(copy.map).not.toBe(cyclic.map)
    expect(copy.map instanceof Map ? copy.map.get('k') : undefined).not.toBe((cyclic.map as Map<string, unknown>).get('k'))
    expect(copy.set).not.toBe(cyclic.set)
  })
})
