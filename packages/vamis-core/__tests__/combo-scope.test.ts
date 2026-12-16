import { describe, expect, it } from 'vitest'
import {
  comboChildByName,
  comboDragIndexes,
  comboEnsureRowKeys,
  comboDuplicateIndexes,
  comboMoveItem,
  comboRowRequestData,
  comboRowScaffold,
  comboUniqueGroupFull,
  comboUniqueOptionCount,
  comboUniqueUsedValues,
  comboValidateRows,
  disableComboUniqueOptions,
} from '../src/utils/combo'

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

describe('comboDragIndexes', () => {
  it('maps page-local Sortable indexes onto the full Combo array', () => {
    expect(comboDragIndexes(0, 1, { page: 2, perPage: 5, length: 12 })).toEqual({
      from: 5,
      to: 6,
    })
    expect(comboDragIndexes(1, 0, { page: 1, perPage: 5, length: 7 })).toEqual({
      from: 1,
      to: 0,
    })
    expect(comboDragIndexes(0, 1, { length: 3 })).toEqual({ from: 0, to: 1 })
    expect(comboDragIndexes(0, 0, { page: 2, perPage: 5, length: 7 })).toBeNull()
    expect(comboDragIndexes(0, 1, { page: 2, perPage: 5, length: 6 })).toBeNull()
  })
})

describe('comboMoveItem / comboEnsureRowKeys', () => {
  it('moves a Combo row and keeps row keys aligned', () => {
    const rows = [{ id: 1 }, { id: 2 }, { id: 3 }]
    const seeded = ['a', 'b', 'c']
    expect(comboMoveItem(rows, 2, 0).map((row) => row.id)).toEqual([3, 1, 2])
    expect(comboMoveItem(seeded, 2, 0)).toEqual(['c', 'a', 'b'])
    expect(comboEnsureRowKeys(['a', 'b'], 4, () => 'x')).toEqual(['a', 'b', 'x', 'x'])
    expect(comboEnsureRowKeys(['a', 'b', 'c'], 2)).toEqual(['a', 'b'])
  })
})

describe('comboDuplicateIndexes', () => {
  it('marks every row that repeats a non-empty unique value', () => {
    expect(comboDuplicateIndexes([
      { key: '555' },
      { key: '' },
      { key: '555' },
      { key: 'a' },
    ], 'key')).toEqual([0, 2])
    expect(comboDuplicateIndexes([{ key: 'a' }, { key: 'b' }], 'key')).toEqual([])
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

describe('combo unique options', () => {
  it('collects other rows selected values, including nested-select objects', () => {
    expect(
      comboUniqueUsedValues(
        [{ choice: 'a' }, { choice: 'b' }, { choice: 'c' }],
        'choice',
        1,
      ),
    ).toEqual(['a', 'c'])
    expect(
      comboUniqueUsedValues(
        [{ city: { label: '北京', value: 'bj' } }, { city: 'sh' }],
        'city',
        1,
      ),
    ).toEqual(['bj'])
  })

  it('disables used values on resolved trees, not just the current schema.options array', () => {
    const tree = disableComboUniqueOptions(
      [
        {
          label: '华北',
          value: 'north',
          children: [
            { label: '北京', value: 'bj' },
            { label: '天津', value: 'tj' },
          ],
        },
      ],
      ['bj'],
    )
    expect(tree[0].disabled).toBeUndefined()
    expect(tree[0].children?.[0]).toMatchObject({ value: 'bj', disabled: true })
    expect(tree[0].children?.[1].disabled).toBeUndefined()
  })

  it('treats unique option trees as full like Amis ComboStore.addable', () => {
    const options = [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }]
    expect(comboUniqueOptionCount(options)).toBe(2)
    expect(comboUniqueGroupFull([
      { options, selected: 1 },
      { options, selected: 1 },
    ])).toBe(true)
    expect(comboUniqueGroupFull([
      { options, selected: 1 },
      { options, selected: 0 },
    ])).toBe(false)
    expect(comboUniqueGroupFull([{ options: [], selected: 2 }])).toBe(false)
  })
})
