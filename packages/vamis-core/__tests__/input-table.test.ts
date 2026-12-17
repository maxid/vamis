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
  inputTableApplyPageOrder,
  inputTablePageCount,
  inputTablePageForIndex,
  inputTableParseIndexPaths,
  inputTablePerPage,
  inputTableRemoveKey,
  inputTableReorder,
  inputTableResolveLimit,
  inputTableSlice,
  inputTableSplice,
  inputTableUniqueError,
  inputTableValidateRows,
  compileInputTableMatchFunc,
  inputTableApplyQuery,
  inputTableCopyData,
  inputTableApplySiblingOrder,
  inputTableCanAddChild,
  inputTableChildPath,
  inputTableIsPendingPath,
  inputTableDeferApiOf,
  inputTableIsDeferred,
  inputTableRowEventPayload,
  inputTableScaffoldRow,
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
      type: 'plain',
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
      type: 'plain',
    })
    expect(inputTableCellSchema({ name: 'a', type: 'radio' }, 'static')).toEqual({
      name: 'a',
      type: 'static',
      label: false,
    })
    expect(inputTableCellSchema({ name: 'a', type: 'radio' }, 'idle')).toMatchObject({
      type: 'radio',
      name: 'a',
      label: false,
    })
    expect(inputTableCellSchema({ name: 'a' }, 'idle')).toEqual({
      name: 'a',
      type: 'plain',
      label: false,
    })
    expect(inputTableCellSchema({
      name: 'a',
      label: 'A',
      quickEdit: { type: 'select', options: ['a1', 'a2'] },
    }, 'idle')).toEqual({
      name: 'a',
      type: 'plain',
      label: false,
      quickEdit: { type: 'select', options: ['a1', 'a2'] },
    })
    expect(inputTableCellSchema({ name: 'b', quickEdit: true }, 'idle')).toEqual({
      name: 'b',
      type: 'plain',
      label: false,
      quickEdit: true,
    })
    expect(inputTableCellSchema({
      name: 'a',
      type: 'radio',
      quickEdit: true,
    }, 'idle')).toEqual({
      name: 'a',
      type: 'radio',
      label: false,
    })
  })

  it('prefers quickEditOnUpdate for existing rows and quickEdit for new rows', () => {
    const col = {
      name: 'a',
      label: 'A',
      quickEdit: { type: 'input-text' },
      quickEditOnUpdate: { type: 'input-number', precision: 2 },
    }
    expect(inputTableCellSchema(col, 'edit', true)).toEqual({
      name: 'a',
      type: 'input-text',
      label: false,
    })
    expect(inputTableCellSchema(col, 'edit', false)).toEqual({
      name: 'a',
      type: 'input-number',
      precision: 2,
      label: false,
    })
    expect(inputTableCellSchema({ ...col, quickEditOnUpdate: false }, 'edit', false)).toEqual({
      name: 'a',
      type: 'plain',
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

describe('inputTable pagination helpers', () => {
  const six = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6']

  it('resolves perPage and skips paging when missing or invalid', () => {
    expect(inputTablePerPage({ type: 'input-table' }, {})).toBe(0)
    expect(inputTablePerPage({ type: 'input-table', perPage: 5 }, {})).toBe(5)
    expect(inputTablePerPage({ type: 'input-table', perPage: '${size}' }, { size: 10 })).toBe(10)
    expect(inputTablePerPage({ type: 'input-table', perPage: 0 }, {})).toBe(0)
    expect(inputTablePerPage({ type: 'input-table', perPage: -2 }, {})).toBe(0)
  })

  it('slices top-level rows only when length exceeds perPage', () => {
    expect(inputTableSlice(six, 1, 5)).toEqual(['a1', 'a2', 'a3', 'a4', 'a5'])
    expect(inputTableSlice(six, 2, 5)).toEqual(['a6'])
    expect(inputTableSlice(six, 9, 5)).toEqual(['a6'])
    expect(inputTableSlice(six.slice(0, 5), 1, 5)).toEqual(['a1', 'a2', 'a3', 'a4', 'a5'])
    expect(inputTableSlice(six, 1, 0)).toEqual(six)
  })

  it('jumps to the page that contains a top-level index', () => {
    expect(inputTablePageForIndex(4, 5)).toBe(1)
    expect(inputTablePageForIndex(5, 5)).toBe(2)
    expect(inputTablePageCount(6, 5)).toBe(2)
    expect(inputTablePageCount(5, 5)).toBe(1)
  })
})

describe('inputTableReorder / inputTableApplyPageOrder', () => {
  const four = ['a1', 'a2', 'a3', 'a4']

  it('moves an item inside the current list and copies on no-op', () => {
    expect(inputTableReorder(four, 0, 1)).toEqual(['a2', 'a1', 'a3', 'a4'])
    expect(inputTableReorder(four, 2, 0)).toEqual(['a3', 'a1', 'a2', 'a4'])
    expect(inputTableReorder(four, 1, 1)).toEqual(four)
    expect(inputTableReorder(four, 1, 1)).not.toBe(four)
    expect(inputTableReorder(four, -1, 1)).toEqual(four)
    expect(inputTableReorder(four, 1, 9)).toEqual(four)
  })

  it('splices the current-page order back into the full array', () => {
    expect(inputTableApplyPageOrder(four, ['a2', 'a1'])).toEqual(['a2', 'a1'])
    expect(inputTableApplyPageOrder(four, ['a4', 'a3'], { page: 2, perPage: 2 })).toEqual([
      'a1',
      'a2',
      'a4',
      'a3',
    ])
    expect(
      inputTableApplyPageOrder(['a1', 'a2', 'a3', 'a4', 'a5'], ['a3', 'a1', 'a2'], {
        page: 1,
        perPage: 3,
      }),
    ).toEqual(['a3', 'a1', 'a2', 'a4', 'a5'])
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

describe('inputTableCopyData', () => {
  it('defaults to copying the source row', () => {
    const src = { a: 'a1', id: 1 }
    expect(inputTableCopyData(undefined, { table: [src] }, src)).toEqual({ a: 'a1', id: 1 })
    expect(inputTableCopyData({ '&': '$$' }, { table: [src] }, src)).toEqual({ a: 'a1', id: 1 })
  })

  it('maps copyData fields on top of the source', () => {
    const src = { a: 'a1', id: 1 }
    expect(inputTableCopyData({ '&': '$$', copyFrom: '${id}', id: undefined }, {}, src)).toMatchObject({
      a: 'a1',
      copyFrom: 1,
    })
  })
})

describe('inputTableApplyQuery', () => {
  const columns = [
    { name: 'grade', filterable: true },
    { name: 'version', searchable: true, sortable: true },
  ]
  const items = [
    { grade: 'A', version: '1.8' },
    { grade: 'B', version: '21' },
    { grade: 'A', version: '3.2' },
  ]

  it('filters searchable and filterable columns with CONTAINS and then sorts', () => {
    expect(inputTableApplyQuery(items, { grade: 'A' }, columns).map((row) => row.version)).toEqual([
      '1.8',
      '3.2',
    ])
    expect(inputTableApplyQuery(items, { version: '1.8' }, columns).map((row) => row.version)).toEqual([
      '1.8',
    ])
    expect(inputTableApplyQuery(items, { version: '1' }, columns).map((row) => row.version)).toEqual([
      '1.8',
      '21',
    ])
    expect(
      inputTableApplyQuery(items, { orderBy: 'version', orderDir: 'desc' }, columns).map((row) => row.version),
    ).toEqual(['21', '3.2', '1.8'])
  })

  it('uses matchFunc only when trusted', () => {
    const body = 'return items.filter(item => item.grade === query.grade)'
    expect(compileInputTableMatchFunc(body, false)).toBeNull()
    const fn = compileInputTableMatchFunc(
      'return items.filter(item => item.version === "21")',
      true,
    )
    expect(fn).toEqual(expect.any(Function))
    expect(
      inputTableApplyQuery(items, { grade: 'A' }, columns, fn).map((row) => row.version),
    ).toEqual(['21'])
  })
})

describe('inputTable childrenAddable / nested sibling order', () => {
  it('gates childrenAddable by boolean, expression and showTableAddBtn', () => {
    const schema = { type: 'input-table', childrenAddable: true }
    expect(inputTableCanAddChild(schema, { a: 'a2', index: 1 })).toBe(true)
    expect(
      inputTableCanAddChild(
        { type: 'input-table', childrenAddable: "${a === 'a1' || index === 0}" },
        { a: 'a1', index: 2 },
      ),
    ).toBe(true)
    expect(
      inputTableCanAddChild(
        { type: 'input-table', childrenAddable: "${a === 'a1' || index === 0}" },
        { a: 'a2', index: 1 },
      ),
    ).toBe(false)
    expect(
      inputTableCanAddChild(
        { type: 'input-table', childrenAddable: true, showTableAddBtn: false },
        { a: 'a1' },
      ),
    ).toBe(false)
    expect(inputTableCanAddChild({ type: 'input-table' }, { a: 'a1' })).toBe(false)
  })

  it('inserts a new child at path 0 of the parent (Amis index + .-1)', () => {
    expect(inputTableChildPath([0])).toEqual([0, 0])
    expect(inputTableChildPath([1, 2])).toEqual([1, 2, 0])
  })

  it('matches the pending draft by path, not object identity', () => {
    const pending = { parentPath: [0], index: 0 }
    expect(inputTableIsPendingPath('0.0', pending)).toBe(true)
    expect(inputTableIsPendingPath('0', pending)).toBe(false)
    expect(inputTableIsPendingPath('1', pending)).toBe(false)
    expect(inputTableIsPendingPath('2', pending)).toBe(false)
    expect(inputTableIsPendingPath('0.0', null)).toBe(false)
  })

  it('maps scaffold against parent via injectObjectChain parent', () => {
    expect(
      inputTableScaffoldRow(
        { type: 'input-table', scaffold: { parentA: '${parent.a}' } },
        {},
        { a: 'a1' },
      ),
    ).toEqual({ parentA: 'a1' })
    expect(
      inputTableScaffoldRow({ type: 'input-table', scaffold: { a: 'x' } }, {}),
    ).toEqual({ a: 'x' })
  })

  it('reorders siblings under a parent without flattening the tree', () => {
    const tree = [
      { a: 'a1', children: [{ a: 'a1-1' }, { a: 'a1-2' }] },
      { a: 'a2' },
    ]
    expect(
      inputTableApplySiblingOrder(tree, [0], [{ a: 'a1-2' }, { a: 'a1-1' }]),
    ).toEqual([
      { a: 'a1', children: [{ a: 'a1-2' }, { a: 'a1-1' }] },
      { a: 'a2' },
    ])
    expect(
      inputTableApplySiblingOrder(tree, [], [{ a: 'a2' }, tree[0]]),
    ).toEqual([{ a: 'a2' }, { a: 'a1', children: [{ a: 'a1-1' }, { a: 'a1-2' }] }])
  })
})

describe('inputTable row events / deferApi', () => {
  it('builds Amis Table rowClick payload with rowItem + item + index + indexPath', () => {
    const row = { data: { id: 1, a: 'a1' }, index: 0, path: '0' }
    expect(inputTableRowEventPayload(row, 'rowClick')).toEqual({
      rowItem: { id: 1, a: 'a1' },
      item: { id: 1, a: 'a1' },
      index: 0,
      indexPath: '0',
    })
    expect(inputTableRowEventPayload(row, 'rowDbClick')).toEqual({
      item: { id: 1, a: 'a1' },
      index: 0,
      indexPath: '0',
    })
    expect(inputTableRowEventPayload({ data: { a: 'child' }, index: 1, path: '0.1' }, 'rowMouseEnter')).toEqual({
      item: { a: 'child' },
      index: 1,
      indexPath: '0.1',
    })
  })

  it('treats defer:true as expandable until the row has been loaded', () => {
    expect(inputTableIsDeferred({ defer: true })).toBe(true)
    expect(inputTableIsDeferred({ defer: true }, true)).toBe(false)
    expect(inputTableIsDeferred({ a: 'a1' })).toBe(false)
    expect(inputTableIsDeferred({ defer: false })).toBe(false)
  })

  it('prefers the row deferApi over the table schema', () => {
    expect(inputTableDeferApiOf({ deferApi: '/row' }, { deferApi: '/table' })).toBe('/row')
    expect(inputTableDeferApiOf({}, { deferApi: '/table' })).toBe('/table')
    expect(inputTableDeferApiOf({}, {})).toBeUndefined()
  })
})
