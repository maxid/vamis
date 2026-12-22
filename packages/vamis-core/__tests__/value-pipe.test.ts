import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  applyPipeIn,
  applyPipeOut,
  clearValuePipes,
  registerValuePipe,
  resolveValuePipe,
} from '../src/utils/value-pipe'

afterEach(() => {
  clearValuePipes()
})

describe('wrapControl pipeIn / pipeOut', () => {
  it('calls function pipes with Amis argument order and context', () => {
    const pipeIn = vi.fn((value: unknown, store: { prefix: string }, data: { unit: string }) =>
      `${store.prefix}${value}:${data.unit}`,
    )
    const pipeOut = vi.fn((value: unknown, oldValue: unknown, data: { unit: string }) => ({
      value,
      oldValue,
      unit: data.unit,
    }))
    const schema = { name: 'score', pipeIn, pipeOut }

    expect(
      applyPipeIn(schema, 3, {
        store: { prefix: '#' },
        data: { unit: 'pt' },
      }),
    ).toBe('#3:pt')
    expect(pipeIn.mock.calls[0][1]).toEqual({ prefix: '#' })

    expect(applyPipeOut(schema, 4, 3, { data: { unit: 'pt' } })).toEqual({
      value: 4,
      oldValue: 3,
      unit: 'pt',
    })
    expect(pipeOut).toHaveBeenCalledTimes(1)
  })

  it('resolves registered names even when the schema is untrusted', () => {
    registerValuePipe('upperIn', (value) => String(value ?? '').toUpperCase())
    registerValuePipe('lowerOut', (value) => String(value ?? '').toLowerCase())
    expect(resolveValuePipe('upperIn', 'pipeIn', false)).toBeTypeOf('function')
    expect(applyPipeIn({ pipeIn: 'upperIn' }, 'abc', { trusted: false })).toBe('ABC')
    expect(applyPipeOut({ pipeOut: 'lowerOut' }, 'ABC', 'abc', { trusted: false })).toBe('abc')
  })

  it('compiles string bodies only when trusted', () => {
    expect(applyPipeIn({ pipeIn: 'return String(value).toUpperCase()' }, 'abc')).toBe('abc')
    expect(applyPipeOut({ pipeOut: 'return value + oldValue' }, 'b', 'a')).toBe('b')
    expect(
      applyPipeIn({ pipeIn: 'return String(value).toUpperCase()' }, 'abc', { trusted: true }),
    ).toBe('ABC')
    expect(
      applyPipeOut({ pipeOut: 'return value + oldValue' }, 'b', 'a', { trusted: true }),
    ).toBe('ba')
  })

  it('keeps the value when a pipe is missing or a body fails to compile', () => {
    expect(applyPipeIn(null, 'x')).toBe('x')
    expect(applyPipeIn({}, 'x')).toBe('x')
    expect(applyPipeOut({}, 'x', 'y')).toBe('x')
    expect(applyPipeIn({ pipeIn: 'return (' }, 'x', { trusted: true })).toBe('x')
    expect(applyPipeIn({ pipeIn: 42 }, 'x', { trusted: true })).toBe('x')
  })

  it('clears named pipes', () => {
    registerValuePipe('named', (value) => `named:${String(value)}`)
    expect(applyPipeIn({ pipeIn: 'named' }, 'x')).toBe('named:x')
    clearValuePipes('named')
    expect(applyPipeIn({ pipeIn: 'named' }, 'x')).toBe('x')
  })
})
