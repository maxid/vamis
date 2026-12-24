import { afterEach, describe, expect, it, vi } from 'vitest'
import { createScope } from '../src/scope'

afterEach(() => vi.useRealTimers())

describe('Scope.track', () => {
  it('debounces by 100ms by default and ignores unrelated or unchanged values', async () => {
    vi.useFakeTimers()
    const scope = createScope({ a: 1, b: 1 })
    const calls: Array<[number, number | undefined]> = []
    scope.track('${a}', (value, previous) => calls.push([value, previous]))

    scope.set('b', 2)
    await vi.advanceTimersByTimeAsync(200)
    expect(calls).toEqual([])

    scope.set('a', 2)
    scope.set('a', 3)
    await vi.advanceTimersByTimeAsync(99)
    expect(calls).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(calls).toEqual([[3, 1]])
  })

  it('tracks nested paths and expression chains across parent and child scopes', async () => {
    vi.useFakeTimers()
    const root = createScope({ user: { name: 'Ada' }, count: 2, flag: true, name: 'outer' })
    const child = createScope({ local: 'x', name: 'inner' }, root)
    const variants: unknown[] = []
    const shadows: string[] = []
    const supers: string[] = []
    const tuples: unknown[] = []

    child.track('user.name', (value) => variants.push(value))
    child.track('${user.name}-${count}', (value) => variants.push(value))
    child.track('${name}', (value) => shadows.push(String(value)))
    child.track('${__super.name}', (value) => supers.push(String(value)))
    child.track(['${flag}', '${count}'], (value) => tuples.push(value))

    root.set('user', { name: 'Bob' })
    await vi.advanceTimersByTimeAsync(100)
    expect(variants).toEqual(['Bob', 'Bob-2'])

    root.set('count', 3)
    await vi.advanceTimersByTimeAsync(100)
    expect(variants).toEqual(['Bob', 'Bob-2', 'Bob-3'])
    expect(tuples).toEqual([[true, 3]])

    // 父域同名值被本层遮蔽：表达式结果不变，不应触发本层回调。
    root.set('name', 'outer2')
    await vi.advanceTimersByTimeAsync(100)
    expect(shadows).toEqual([])
    expect(supers).toEqual(['outer2'])

    child.set('name', 'inner2')
    await vi.advanceTimersByTimeAsync(100)
    expect(shadows).toEqual(['inner2'])
    expect(supers).toEqual(['outer2'])

    root.set('flag', false)
    await vi.advanceTimersByTimeAsync(100)
    expect(tuples).toEqual([[true, 3], [false, 3]])
  })

  it('compares object and array results structurally and keeps order significant', async () => {
    vi.useFakeTimers()
    const scope = createScope({ obj: { b: 2, a: 1 }, list: [1, 2] })
    const objects: unknown[] = []
    const lists: unknown[] = []
    scope.track('${obj}', (value) => objects.push(value))
    scope.track('${list}', (value) => lists.push(value))

    scope.set('obj', { a: 1, b: 2 })
    scope.set('list', [1, 2])
    await vi.advanceTimersByTimeAsync(100)
    expect(objects).toEqual([])
    expect(lists).toEqual([])

    scope.set('obj', { a: 1, b: 3 })
    scope.set('list', [2, 1])
    await vi.advanceTimersByTimeAsync(100)
    expect(objects).toEqual([{ a: 1, b: 3 }])
    expect(lists).toEqual([[2, 1]])
  })

  it('forces the latest value out at maxWait during a long high-frequency burst', async () => {
    vi.useFakeTimers()
    const scope = createScope({ n: 0 })
    const calls: number[] = []
    scope.track('${n}', (value) => calls.push(value), { wait: 100, maxWait: 150 })

    for (let n = 1; n <= 4; n++) {
      scope.set('n', n)
      if (n < 4) await vi.advanceTimersByTimeAsync(40)
    }
    expect(calls).toEqual([])
    await vi.advanceTimersByTimeAsync(30)
    expect(calls).toEqual([4])
    await vi.advanceTimersByTimeAsync(1000)
    expect(calls).toEqual([4])
  })

  it('supports leading plus trailing without duplicating a single change', async () => {
    vi.useFakeTimers()
    const scope = createScope({ n: 0 })
    const calls: number[] = []
    scope.track('${n}', (value) => calls.push(value), {
      wait: 100,
      leading: true,
      trailing: true,
    })

    scope.set('n', 1)
    expect(calls).toEqual([1])
    await vi.advanceTimersByTimeAsync(100)
    expect(calls).toEqual([1])

    scope.set('n', 2)
    scope.set('n', 3)
    await vi.advanceTimersByTimeAsync(100)
    expect(calls).toEqual([1, 2, 3])
  })

  it('supports immediate delivery with wait 0 and disables invalid schedules', async () => {
    vi.useFakeTimers()
    const scope = createScope({ a: 1, b: 2 })
    const immediate: number[] = []
    const none: number[] = []
    const off: number[] = []

    scope.track('a', (value) => immediate.push(value), { wait: 0 })
    scope.track('none', (value) => none.push(value))
    scope.track('${b}', (value) => off.push(value), { leading: false, trailing: false })
    expect(scope.track([], () => undefined)).toBeTypeOf('function')

    scope.set('a', 2)
    scope.set('b', 3)
    await vi.advanceTimersByTimeAsync(500)
    expect(immediate).toEqual([2])
    expect(none).toEqual([])
    expect(off).toEqual([])
  })

  it('returns idempotent disposers, keeps other subscriptions, and clears pending timers', async () => {
    vi.useFakeTimers()
    const scope = createScope({ a: 1 })
    const first: number[] = []
    const second: number[] = []
    const stopFirst = scope.track('${a}', (value) => first.push(value))
    const stopSecond = scope.track('${a}', (value) => second.push(value))

    scope.set('a', 2)
    stopFirst()
    stopFirst()
    await vi.advanceTimersByTimeAsync(100)
    expect(first).toEqual([])
    expect(second).toEqual([2])

    scope.set('a', 3)
    stopSecond()
    await vi.advanceTimersByTimeAsync(100)
    expect(first).toEqual([])
    expect(second).toEqual([2])
  })

  it('disposes all subscriptions and refuses new tracking after destroy', async () => {
    vi.useFakeTimers()
    const parent = createScope({ a: 1 })
    const child = createScope({ local: 1 }, parent)
    const calls: number[] = []
    child.track('${a}', (value) => calls.push(value))
    child.track('${local}', (value) => calls.push(value))

    child.set('local', 2)
    child.dispose()
    child.dispose()
    const later: number[] = []
    const stop = child.track('${a}', (value) => later.push(value))
    stop()

    parent.set('a', 2)
    child.set('local', 3)
    await vi.advanceTimersByTimeAsync(500)
    expect(calls).toEqual([])
    expect(later).toEqual([])
  })

  it('can chain tracked writes through a second expression', async () => {
    vi.useFakeTimers()
    const scope = createScope({ source: 1, derived: 0 })
    const calls: number[] = []
    scope.track('${source}', (value) => scope.set('derived', Number(value) * 10))
    scope.track('${derived}', (value) => calls.push(value))

    scope.set('source', 2)
    await vi.advanceTimersByTimeAsync(100)
    expect(calls).toEqual([])
    await vi.advanceTimersByTimeAsync(100)
    expect(calls).toEqual([20])
  })
})
