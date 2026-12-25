import { describe, expect, it } from 'vitest'
import {
  applyFormOnValidateResult,
  compileFormOnValidate,
  compileSchemaValidate,
  runFormOnValidate,
  runSchemaValidate,
  schemaValidateMessage,
} from '../src/utils/form-validate'

describe('schema validate helpers', () => {
  it('only compiles string bodies when trusted', () => {
    expect(compileSchemaValidate('return "no"', false)).toBeNull()
    expect(compileSchemaValidate('', true)).toBeNull()
    expect(compileSchemaValidate(null, true)).toBeNull()
    const fn = compileSchemaValidate('return value === "北京" ? true : "只能填北京"', true)
    expect(fn).toEqual(expect.any(Function))
  })

  it('keeps real functions even when untrusted', () => {
    const fn = compileSchemaValidate((_values: unknown, value: unknown) => (value === 1 ? 'bad' : true), false)
    expect(fn).toEqual(expect.any(Function))
  })

  it('treats only string / non-empty array as errors, matching Amis wrapControl', () => {
    expect(schemaValidateMessage(true)).toBeNull()
    expect(schemaValidateMessage(false)).toBeNull()
    expect(schemaValidateMessage(undefined)).toBeNull()
    expect(schemaValidateMessage('')).toBeNull()
    expect(schemaValidateMessage('只能填北京')).toBe('只能填北京')
    expect(schemaValidateMessage(['a', 'b'])).toBe('a, b')
    expect(schemaValidateMessage([])).toBeNull()
  })

  it('awaits a Promise-returning validate function', async () => {
    const fn = compileSchemaValidate(async (_values: unknown, value: unknown) => {
      await Promise.resolve()
      return value === 'ok' ? true : '异步失败'
    }, false)
    expect(fn).toBeTruthy()
    expect(await runSchemaValidate(fn!, {}, 'ok', 'city')).toBeNull()
    expect(await runSchemaValidate(fn!, {}, 'no', 'city')).toBe('异步失败')
  })

  it('runs trusted string bodies with values / value / name', async () => {
    const fn = compileSchemaValidate(
      'if (value === values.other) return true; return name + " 必须等于 other"',
      true,
    )
    expect(await runSchemaValidate(fn!, { other: 'x' }, 'x', 'city')).toBeNull()
    expect(await runSchemaValidate(fn!, { other: 'x' }, 'y', 'city')).toBe('city 必须等于 other')
  })
})

describe('form onValidate helpers', () => {
  it('maps object results onto known fields and leftover copy onto __form', () => {
    expect(
      applyFormOnValidateResult(
        { a: 'a is wrong', b: ['b is wrong', 'b is wrong 2'], ghost: 'no field' },
        ['a', 'b'],
      ),
    ).toEqual({
      a: 'a is wrong',
      b: 'b is wrong, b is wrong 2',
      __form: 'no field',
    })
  })

  it('ignores empty field messages and unknown non-object results', () => {
    expect(applyFormOnValidateResult({ a: '', b: [] }, ['a', 'b'])).toEqual({})
    expect(applyFormOnValidateResult(true, ['a'])).toEqual({})
    expect(applyFormOnValidateResult(undefined, ['a'])).toEqual({})
    expect(applyFormOnValidateResult('整表失败', ['a'])).toEqual({ __form: '整表失败' })
    expect(applyFormOnValidateResult(false, ['a'])).toEqual({ __form: '' })
  })

  it('compiles trusted onValidate strings as (values, form)', async () => {
    expect(compileFormOnValidate('return { a: "x" }', false)).toBeNull()
    const fn = compileFormOnValidate(
      'if (values.a === values.b) return true; return { a: "a 必须等于 b" }',
      true,
    )
    expect(await runFormOnValidate(fn!, { a: '1', b: '1' }, {}, ['a', 'b'])).toEqual({})
    expect(await runFormOnValidate(fn!, { a: '1', b: '2' }, {}, ['a', 'b'])).toEqual({
      a: 'a 必须等于 b',
    })
  })
})
