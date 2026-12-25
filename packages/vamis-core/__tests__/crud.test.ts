import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  compileCrudMatchFunc,
  compileCrudMatchFuncResult,
  crudApplyColumnFilters,
  crudApplyFilters,
  crudMatchSorter,
  type CrudMatchFuncOptions,
  crudQuickSaveData,
  crudQuickSaveItemData,
  crudRowDiff,
  crudRowsToCsv,
} from '../src/utils/crud'

const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(resolve(here, rel), 'utf8')
describe('crud', () => {
  it('keeps the CRUD shell wiring', () => {
    const vue = read('../../vamis/src/renderers/CRUD.vue')
    for (const t of [
      'loadDataOnce',
      'allItems',
      'paginateLocal',
      'syncFromLocation',
      'syncToLocation',
      'quickEdit',
      'QuickEditHost',
      'quickSaveApi',
      'quickSaveItemApi',
      'matchFunc',
      "['bulkActions']",
      '#headerToolbar',
      'vamis-crud-toolbar',
      'vamis-crud-actions',
      'isBulkToolbar',
    ])
      expect(vue).toContain(t)
  })

  it('compiles matchFunc strings only in trusted env', () => {
    const body = 'return items.filter(item => item.id > 1 && options.query.flag === true)'
    expect(compileCrudMatchFunc(body, false)).toBeNull()
    expect(compileCrudMatchFuncResult(body, false)).toMatchObject({
      fn: null,
      compiled: false,
    })
    const fn = compileCrudMatchFunc(body, true)
    expect(fn).toEqual(expect.any(Function))
    expect(
      fn!([{ id: 1 }, { id: 2 }], [], {
        query: { flag: true },
        columns: [],
        matchSorter: crudMatchSorter,
      }).map((item) => item.id),
    ).toEqual([2])
    const direct = (items: Array<{ id: number }>) => items.slice(0, 1)
    expect(compileCrudMatchFunc(direct, false)).toBe(direct)
    expect(compileCrudMatchFuncResult('return (', true).fn).toBeNull()
  })

  it('passes Amis matchFunc args and supports matchSorter', () => {
    const raw = [
      { id: 1, engine: 'Trident', grade: 'A' },
      { id: 2, engine: 'WebKit', grade: 'B' },
      { id: 3, engine: 'Gecko', grade: 'A' },
    ]
    const fn = compileCrudMatchFunc(
      `
        const grade = options.query.grade;
        const matched = options.matchSorter(items, 'tri', { keys: ['engine'], threshold: options.matchSorter.rankings.CONTAINS });
        return grade ? items.filter(item => item.grade === grade) : matched;
      `,
      true,
    )!
    const plain = [{ id: 9, engine: 'Other' }]
    const options = { query: {}, columns: [], matchSorter: crudMatchSorter }
    const seen: Array<{ raw: unknown; items: unknown }> = []
    const watched = (
      items: any[],
      itemsRaw: any[],
      opts: CrudMatchFuncOptions,
    ) => {
      seen.push({ items, raw: itemsRaw })
      expect(opts.query).toBe(options.query)
      expect(opts.columns).toBe(options.columns)
      expect(opts.matchSorter).toBe(crudMatchSorter)
      expect(opts.matchSorter.rankings.CONTAINS).toBe(3)
      return items
    }
    expect(crudApplyFilters(raw, plain, options.query, options.columns, watched)).toEqual(raw)
    expect(seen[0]).toEqual({ items: raw, raw: plain })
    expect(
      crudApplyFilters(raw, raw, { grade: 'A' }, [], fn, false).map((r) => r.id),
    ).toEqual([1, 3])
    expect(crudApplyFilters(raw, raw, {}, [], fn, false).map((r) => r.id)).toEqual([1])
  })

  it('filters searchable/filterable columns by CONTAINS like Amis applyFilters', () => {
    const rows = [
      { id: 1, engine: 'Trident', grade: 'A' },
      { id: 2, engine: 'WebKit', grade: 'B' },
      { id: 3, engine: 'Gecko', grade: 'A' },
    ]
    const columns = [
      { name: 'engine', searchable: true },
      { name: 'grade', filterable: true },
      { name: 'id' },
    ]
    expect(
      crudApplyColumnFilters(rows, { engine: 'tri' }, columns).map((r) => r.id),
    ).toEqual([1])
    expect(
      crudApplyColumnFilters(rows, { grade: ['A', 'B'] }, columns).map((r) => r.id),
    ).toEqual([1, 2, 3])
    expect(
      crudApplyColumnFilters(rows, { id: '2' }, columns).map((r) => r.id),
    ).toEqual([1, 2, 3])
    expect(
      crudApplyColumnFilters(rows, { id: '2' }, columns, true).map((r) => r.id),
    ).toEqual([2])
    expect(
      crudApplyFilters(rows, rows, { engine: 'kit' }, columns).map((r) => r.id),
    ).toEqual([2])
  })

  it('provides stable ranked matchSorter with keys and thresholds', () => {
    const rows = [
      { id: 1, engine: 'WebKit', browser: 'Safari' },
      { id: 2, engine: 'Trident', browser: 'Internet Explorer' },
      { id: 3, engine: 'Internet Explorer', browser: 'Trident' },
      { id: 4, engine: 'Gecko', browser: 'Firefox' },
    ]
    expect(
      crudMatchSorter(rows, 'explorer', {
        keys: ['browser'],
        threshold: crudMatchSorter.rankings.CONTAINS,
      }).map((r) => r.id),
    ).toEqual([2])
    expect(
      crudMatchSorter(rows, 'tri', { keys: ['engine', 'browser'] }).map((r) => r.id),
    ).toEqual([2, 3])
    expect(
      crudMatchSorter(rows, 'internet', {
        keys: ['engine', 'browser'],
        threshold: crudMatchSorter.rankings.STARTS_WITH,
      }).map((r) => r.id),
    ).toEqual([2, 3])
  })

  it('builds quickSave payloads and deep rowsDiff', () => {
    const origin = { id: 1, engine: 'Trident', meta: { grade: 'A', note: 'x' } }
    const row = { id: 1, engine: 'Vamis', meta: { grade: 'B', note: 'x' } }
    expect(crudRowDiff(row, origin, ['id'])).toEqual({
      id: 1,
      engine: 'Vamis',
      meta: { grade: 'B' },
    })
    expect(crudRowDiff(origin, origin, ['id'])).toEqual({ id: 1 })
    const data = crudQuickSaveData(
      { page: 1, total: 2 },
      [row],
      [crudRowDiff(row, origin, ['id'])],
      ['0'],
      [origin],
      'id',
      [],
    )
    expect(data).toMatchObject({
      page: 1,
      total: 2,
      rows: [row],
      indexes: ['0'],
      rowsOrigin: [origin],
      ids: '1',
      unModifiedItems: [],
    })
    const item = crudQuickSaveItemData({ page: 2 }, row, { engine: 'Vamis' }, origin)
    expect(item.data).toMatchObject({
      page: 2,
      item: row,
      modified: { engine: 'Vamis' },
      origin,
    })
    expect(item.request.engine).toBe('Vamis')
    expect(item.request.item).toBe(row)
  })

  it('serializes CSV with JSON objects, quotes, commas and newlines', () => {
    const csv = crudRowsToCsv([
      { id: 1, name: 'a,b', note: 'say "hi"', meta: { x: 1 } },
      { id: 2, name: 'line\nbreak', extra: true },
    ])
    expect(csv.split('\r\n')).toEqual([
      'id,name,note,meta,extra',
      '1,"a,b","say ""hi""","{""x"":1}",',
      '2,"line\nbreak",,,true',
    ])
    expect(crudRowsToCsv([])).toBe('')
  })
})
