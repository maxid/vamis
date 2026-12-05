import { describe, expect, it } from 'vitest'
import { makeTranslator } from '../src/locale'
import { parseValidations, validateValue } from '../src/validate'
import {
  inputTableCanAdd,
  inputTableCanRemove,
  inputTableCellMode,
  inputTableCellSchema,
  inputTableComparePaths,
  inputTableDeleteByCondition,
  inputTableDeleteByIndexes,
  inputTableEnsureTreeKeys,
  inputTableFindPathByValue,
  inputTableGetAt,
  inputTableIncomingItems,
  inputTableInsertKey,
  inputTableInsertPath,
  inputTableKeyAt,
  inputTableMergeRemote,
  inputTableParseIndexPaths,
  inputTableRemoveKey,
  inputTableResolveLimit,
  inputTableSplice,
  inputTableUniqueError,
  inputTableValidateRows,
} from '../src/utils/input-table'

const translate = makeTranslator('zh-CN')

describe('inputTableResolveLimit', () => {
  it('resolves numbers, numeric strings, variables and Amis defaults', () => {
    expect(inputTableResolveLimit({ type: 'input-table' }, {}, 'minLength')).toBe(0)
    expect(inputTableResolveLimit({ type: 'input-table' }, {}, 'maxLength')).toBe(
      Number.POSITIVE_INFINITY,
    )
    expect(
      inputTableResolveLimit({ type: 'input-table', minLength: 2, maxLength: 4 }, {}, 'minLength'),
    ).toBe(2)
    expect(
      inputTableResolveLimit({ type: 'input-table', maxLength: '3' }, {}, 'maxLength'),
    ).toBe(3)
    expect(
      inputTableResolveLimit(
        { type: 'input-table', minLength: '${minLength}' },
        { minLength: 2 },
        'minLength',
      ),
    ).toBe(2)
    expect(
      inputTableResolveLimit({ type: 'input-table', maxLength: 0 }, {}, 'maxLength'),
    ).toBe(Number.POSITIVE_INFINITY)
  })
})

describe('inputTableCanAdd / inputTableCanRemove', () => {
  it('matches Amis truthy min/max gating', () => {
    expect(inputTableCanAdd(5, 4)).toBe(true)
    expect(inputTableCanAdd(5, 5)).toBe(false)
    expect(inputTableCanAdd(0, 9)).toBe(true)
    expect(inputTableCanAdd(Number.POSITIVE_INFINITY, 9)).toBe(true)
    expect(inputTableCanRemove(1, 2)).toBe(true)
    expect(inputTableCanRemove(1, 1)).toBe(false)
    expect(inputTableCanRemove(0, 1)).toBe(true)
  })
})

describe('inputTableCellSchema', () => {
  it('fills typeless columns with input-text and honors quickEdit false', () => {
    expect(inputTableCellSchema({ name: 'a', label: 'A' })).toEqual({
      name: 'a',
      type: 'input-text',
      label: false,
    })
    expect(inputTableCellSchema({ name: 'b', label: 'B', quickEdit: false })).toEqual({
      name: 'b',
      type: 'static',
      label: false,
    })
    expect(inputTableCellSchema({ name: 'n', type: 'input-number', required: true })).toMatchObject({
      type: 'input-number',
      name: 'n',
      required: true,
      label: false,
    })
    expect(inputTableCellSchema({ name: 'a', label: 'A' }, 'static')).toEqual({
      name: 'a',
      label: false,
      type: 'static',
    })
    expect(inputTableCellSchema({ name: 'a', type: 'radio' }, 'idle')).toMatchObject({
      type: 'radio',
      name: 'a',
      label: false,
    })
    expect(inputTableCellSchema({ name: 'a' }, 'idle')).toEqual({
      name: 'a',
      type: 'static',
      label: false,
    })
  })
})

describe('inputTableCellMode', () => {
  it('keeps Amis needConfirm / addable wrapping', () => {
    expect(inputTableCellMode({ needConfirm: false, editing: false, wrapped: false })).toBe('edit')
    expect(inputTableCellMode({ needConfirm: true, editing: true, wrapped: true })).toBe('edit')
    expect(inputTableCellMode({ needConfirm: true, editing: false, wrapped: true })).toBe('static')
    expect(inputTableCellMode({ needConfirm: true, editing: false, wrapped: false })).toBe('idle')
  })
})

describe('inputTableMergeRemote', () => {
  it('merges or replaces the row from a successful payload', () => {
    expect(inputTableMergeRemote({ a: '1', b: '2' }, null)).toEqual({ a: '1', b: '2' })
    expect(inputTableMergeRemote({ a: '1' }, { ok: false, data: { a: 'x' } })).toEqual({ a: '1' })
    expect(inputTableMergeRemote({ a: '1', b: '2' }, { ok: true, data: { a: 'x' } })).toEqual({
      a: 'x',
      b: '2',
    })
    expect(
      inputTableMergeRemote({ a: '1', b: '2' }, { ok: true, replaceData: true, data: { a: 'x' } }),
    ).toEqual({ a: 'x' })
  })
})

describe('inputTable tree keys', () => {
  it('keeps sibling keys stable when inserting and removing in the middle', () => {
    const seeded = inputTableEnsureTreeKeys(
      [],
      [{ a: 1 }, { a: 2 }, { a: 3 }],
      'children',
      (() => {
        let n = 0
        return () => `k${++n}`
      })(),
    )
    expect(seeded.map((node) => node.key)).toEqual(['k1', 'k2', 'k3'])

    const inserted = inputTableInsertKey(seeded, [], 1, () => 'k-new')
    expect(inserted.map((node) => node.key)).toEqual(['k1', 'k-new', 'k2', 'k3'])
    expect(inputTableKeyAt(inserted, [2])).toBe('k2')

    const removed = inputTableRemoveKey(inserted, [0])
    expect(removed.map((node) => node.key)).toEqual(['k-new', 'k2', 'k3'])
  })

  it('inserts a child key without reshuffling the parent', () => {
    let n = 0
    const makeKey = () => `k${++n}`
    const seeded = inputTableEnsureTreeKeys(
      [],
      [{ a: 1, children: [{ a: 11 }] }, { a: 2 }],
      'children',
      makeKey,
    )
    const next = inputTableInsertKey(seeded, [0], 1, makeKey)
    expect(next[0]?.key).toBe('k1')
    expect(next[1]?.key).toBe('k3')
    expect(next[0]?.children.map((node) => node.key)).toEqual(['k2', 'k4'])
  })
})

describe('inputTableValidateRows', () => {
  it('collects required errors by row path, including nested children', () => {
    expect(
      inputTableValidateRows(
        [{ type: 'input-text', name: 'text', required: true }],
        [{ text: 'ok' }, { text: '' }],
        translate,
      ),
    ).toEqual([{ rowPath: '1', name: 'text', message: '这是必填项' }])

    expect(
      inputTableValidateRows(
        [{ type: 'input-text', name: 'text', required: true }],
        [{ text: 'parent', children: [{ text: '' }] }],
        translate,
      ),
    ).toEqual([{ rowPath: '0.0', name: 'text', message: '这是必填项' }])
  })

  it('runs column validations after quickEdit inference', () => {
    expect(
      inputTableValidateRows(
        [
          {
            name: 'input',
            required: true,
            validations: { isNumeric: true },
            validationErrors: { isNumeric: '请输入数字' },
          },
        ],
        [{ input: 'abc' }],
        translate,
      ),
    ).toEqual([{ rowPath: '0', name: 'input', message: '请输入数字' }])
  })
})

describe('inputTableUniqueError', () => {
  it('fails when a unique column repeats, including empty values', () => {
    expect(
      inputTableUniqueError(
        [{ name: 'a', label: 'A', unique: true }],
        [{ a: 'x' }, { a: 'x' }],
        translate,
      ),
    ).toBe('列`A`没有通过唯一验证')
    expect(
      inputTableUniqueError(
        [{ name: 'a', unique: true }],
        [{ a: 'x' }, { a: 'y' }],
        translate,
      ),
    ).toBeNull()
    expect(
      inputTableUniqueError(
        [{ name: 'a', label: 'A', unique: true }],
        [{}, {}],
        translate,
      ),
    ).toBe('列`A`没有通过唯一验证')
  })
})

describe('parseValidations input-table', () => {
  it('does not treat InputTable minLength as character length', () => {
    const schema = { type: 'input-table', name: 'table', minLength: 2, maxLength: 3 }
    expect(parseValidations(schema).minLength).toBeUndefined()
    expect(parseValidations(schema).comboMinLength).toBeUndefined()
    expect(parseValidations(schema).maxLength).toBeUndefined()
    expect(validateValue(schema, [{}, {}])).toBeNull()
  })
})

describe('inputTable public action helpers', () => {
  const rows = [{ a: 'a1' }, { a: 'a2' }, { a: 'a3' }, { a: 'a4' }]

  it('parses addItem index and deleteItem comma / tree paths', () => {
    expect(inputTableInsertPath(3)).toEqual([3])
    expect(inputTableInsertPath('1.2')).toEqual([1, 2])
    expect(inputTableInsertPath(undefined)).toEqual([])
    expect(inputTableParseIndexPaths('1,2,3')).toEqual([[1], [2], [3]])
    expect(inputTableParseIndexPaths('1.2')).toEqual([[1, 2]])
    expect(inputTableComparePaths([2], [1])).toBeLessThan(0)
  })

  it('inserts at a path and appends when index is omitted', () => {
    expect(inputTableSplice(rows, [3], 0, [{ a: 'a5' }])).toEqual([
      { a: 'a1' },
      { a: 'a2' },
      { a: 'a3' },
      { a: 'a5' },
      { a: 'a4' },
    ])
    expect(inputTableGetAt(rows, [2])).toEqual({ a: 'a3' })
  })

  it('deletes by indexes from right to left and by condition', () => {
    expect(inputTableDeleteByIndexes(rows, '1,2,3').items).toEqual([{ a: 'a1' }])
    expect(
      inputTableDeleteByCondition(rows, "${a === 'a3' || a === 'a4'}").items,
    ).toEqual([{ a: 'a1' }, { a: 'a2' }])
  })

  it('dedupes incoming rows by valueField and finds payload rows in a tree', () => {
    expect(inputTableIncomingItems({ a: 'a2' }, rows, 'a')).toEqual([])
    expect(inputTableIncomingItems({ a: 'a5' }, rows, 'a')).toEqual([{ a: 'a5' }])
    const tree = [{ id: 'p', children: [{ id: 'c' }] }]
    expect(inputTableFindPathByValue(tree, 'c', 'id')).toEqual([0, 0])
  })
})
