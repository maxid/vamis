import { describe, expect, it } from 'vitest'
import {
  cleanKvSource,
  formatKvCell,
  isInternalDataKey,
  kvSourceToRows,
  rowsToKvObject,
  serializeKvValue,
} from './kv-data'

describe('kv-data', () => {
  it('identifies $-prefixed internal keys', () => {
    expect(isInternalDataKey('$$id')).toBe(true)
    expect(isInternalDataKey('$sys')).toBe(true)
    expect(isInternalDataKey('a')).toBe(false)
    expect(isInternalDataKey('')).toBe(false)
  })

  it('cleans source objects by dropping internal keys, undefined values and non-objects', () => {
    expect(cleanKvSource({ $$id: 'u:abc', a: '1', $sys: 2, b: undefined })).toEqual({ a: '1' })
    expect(cleanKvSource(null)).toEqual({})
    expect(cleanKvSource(undefined)).toEqual({})
    expect(cleanKvSource(['a'])).toEqual({})
    expect(cleanKvSource('str')).toEqual({})
    expect(cleanKvSource(42)).toEqual({})
  })

  it('formats cell values with null and undefined mapped to empty string', () => {
    expect(formatKvCell(null)).toBe('')
    expect(formatKvCell(undefined)).toBe('')
    expect(formatKvCell('hello')).toBe('hello')
    expect(formatKvCell(0)).toBe('0')
    expect(formatKvCell(false)).toBe('false')
    expect(formatKvCell({ a: 1 })).toBe('{"a":1}')
    expect(formatKvCell([1, 2])).toBe('[1,2]')
    const circular: Record<string, unknown> = {}
    circular.self = circular
    expect(formatKvCell(circular)).toBe(String(circular))
  })

  it('converts source with $$id into rows without internal keys and with non-empty keys', () => {
    let seq = 0
    const rows = kvSourceToRows({ $$id: 'u:abc', a: '1', $sys: 2, '': 'empty-key', nil: null }, () => `id-${++seq}`)
    expect(rows).toHaveLength(2)
    expect(rows.map((r) => ({ key: r.key, value: r.value }))).toEqual([
      { key: 'a', value: '1' },
      { key: 'nil', value: '' },
    ])
    expect(rows.every((r) => r.id && r.key !== '')).toBe(true)
    expect(rows.some((r) => r.key === '$$id')).toBe(false)
  })

  it('converts rows to object trimming keys and filtering empty or $-prefixed keys', () => {
    const obj = rowsToKvObject([
      { key: '  a  ', value: 'first' },
      { key: '', value: 'ignored' },
      { key: '   ', value: 'ignored' },
      { key: '$$id', value: 'internal' },
      { key: '$sys', value: 'internal' },
      { key: 'b', value: 42 as unknown as string },
      { key: 'a', value: 'second' },
    ])
    expect(obj).toEqual({ a: 'second', b: '42' })
  })

  it('serializes cleaned values consistently for deduplication', () => {
    expect(serializeKvValue({ a: '1' })).toBe(serializeKvValue(cleanKvSource({ $$id: 'x', a: '1' })))
    expect(serializeKvValue({ a: '1' })).not.toBe(serializeKvValue({ a: '2' }))
    expect(serializeKvValue(cleanKvSource({ $$id: 'x' }))).toBe(serializeKvValue({}))
    expect(serializeKvValue(undefined)).toBe('__undefined__')
  })
})
