import { describe, expect, it } from 'vitest'
import { comboChildByName, comboRowRequestData, comboRowScaffold, comboValidateRows } from '../src/utils/combo'

describe('comboRowScaffold', () => {
  it('copies the top-level scaffold object for a new Combo row', () => {
    const scaffold = { a: 'hello', b: 1 }
    expect(comboRowScaffold({ type: 'combo', scaffold })).toEqual({ a: 'hello', b: 1 })
    expect(comboRowScaffold({ type: 'combo', scaffold })).not.toBe(scaffold)
  })

  it('prefers condition scaffold and falls back to Combo scaffold', () => {
    expect(
      comboRowScaffold(
        { type: 'combo', scaffold: { type: 'text' } },
        { condition: { test: '1', scaffold: { type: 'number', min: 0 } } },
      ),
    ).toEqual({ type: 'number', min: 0 })
    expect(
      comboRowScaffold(
        { type: 'combo', scaffold: { type: 'text' } },
        { condition: { test: '1' } },
      ),
    ).toEqual({ type: 'text' })
  })

  it('uses scaffold or empty string in flat mode', () => {
    expect(comboRowScaffold({ type: 'combo', scaffold: 'x' }, { flat: true })).toBe('x')
    expect(comboRowScaffold({ type: 'combo' }, { flat: true })).toBe('')
  })
})

describe('comboRowRequestData', () => {
  it('puts row fields over parent data for Combo item APIs', () => {
    const ctx = comboRowRequestData({ kind: 'parent', keep: 1 }, { kind: 'fruit', id: 9 })
    expect(ctx.kind).toBe('fruit')
    expect(ctx.id).toBe(9)
    expect(ctx.keep).toBe(1)
    expect(Object.prototype.hasOwnProperty.call(ctx, 'kind')).toBe(true)
    expect(Object.prototype.hasOwnProperty.call(ctx, 'keep')).toBe(true)
  })
})

describe('comboChildByName', () => {
  it('finds the Combo item schema by name', () => {
    expect(
      comboChildByName(
        [
          { type: 'input-text', name: 'code' },
          { type: 'input-text', name: 'title' },
        ],
        'title',
      ),
    ).toEqual({ type: 'input-text', name: 'title' })
    expect(comboChildByName([{ type: 'input-text', name: 'code' }], 'missing')).toBeUndefined()
  })
})

describe('comboValidateRows', () => {
  it('collects nested required errors by row path instead of parent field names', () => {
    expect(
      comboValidateRows(
        [{ type: 'input-text', name: 'text', required: true }],
        [{ text: 'ok' }, { text: '' }],
      ),
    ).toEqual([
      { index: 1, name: 'text', path: '1.text', message: '这是必填项' },
    ])
  })

  it('recurses into nested combo values', () => {
    expect(
      comboValidateRows(
        [
          {
            type: 'combo',
            name: 'kids',
            multiple: true,
            items: [{ type: 'input-text', name: 'title', required: true }],
          },
        ],
        [{ kids: [{ title: '' }] }],
      ),
    ).toEqual([
      { index: 0, name: 'title', path: '0.kids.0.title', message: '这是必填项' },
    ])
  })
})
