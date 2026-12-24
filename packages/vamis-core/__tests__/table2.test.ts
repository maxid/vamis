import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  table2ApplySelection,
  table2Bordered,
  table2CanSort,
  table2CellIsRenderer,
  table2CheckboxDisabled,
  table2ColumnFilters,
  table2ColumnQuickEdit,
  table2ColumnResizable,
  table2ColumnSortable,
  table2ColumnsModel,
  table2ColumnsTogglable,
  table2ColumnsTogglableConfig,
  table2ExpandableBody,
  table2ExpandPosition,
  table2ExpandedRowClassName,
  table2FlattenRowTree,
  table2Footer,
  table2InitialExpandedKeys,
  table2InitialSelectedKeys,
  table2KeyField,
  table2LeafColumns,
  table2NextSort,
  table2Placeholder,
  table2RowClassName,
  table2RowDisabled,
  table2RowExpandable,
  table2RowExpandableKey,
  table2RowId,
  table2RowSelectionKeyField,
  table2RowsByKeys,
  table2RowTree,
  table2SelectableKeys,
  table2SelectedKeys,
  table2SelectionType,
  table2ShowHeader,
  table2Size,
  table2Source,
  table2Title,
  table2ToggleRowKeys,
} from '../src/utils/table2'

const rows = [
  { id: 1, engine: 'Trident', browser: 'IE' },
  { id: 2, engine: 'Gecko', browser: 'Firefox' },
  { id: 3, engine: 'Webkit', browser: 'Safari' },
  { id: 4, engine: 'Presto', browser: 'Opera' },
]

describe('table2 source', () => {
  it('defaults to ${items}, and reads $rows like Amis', () => {
    expect(table2Source({}, { items: rows })).toEqual(rows)
    expect(table2Source({ source: '$rows' }, { rows })).toEqual(rows)
    expect(table2Source({ source: '${items}' }, { items: rows })).toEqual(rows)
    expect(table2Source({ source: '${rows}' }, { rows })).toEqual(rows)
    expect(table2Source({ data: { items: rows } }, {})).toEqual(rows)
    expect(table2Source({}, {})).toEqual([])
  })

  it('prefers injected items over source (crud2 host)', () => {
    expect(table2Source({ source: '$rows' }, { rows: [] }, rows)).toEqual(rows)
  })
})

describe('table2 selection', () => {
  it('keyField: primaryField > rowSelection.keyField > keyField > id', () => {
    expect(table2KeyField({})).toBe('id')
    expect(table2KeyField({ keyField: 'sid' })).toBe('sid')
    expect(table2KeyField({ rowSelection: { keyField: 'rid' }, keyField: 'sid' })).toBe('rid')
    expect(table2KeyField({ primaryField: 'pid', rowSelection: { keyField: 'rid' }, keyField: 'sid' })).toBe(
      'pid',
    )
  })

  it('selectable/multiple override rowSelection; default checkbox when rowSelection true', () => {
    expect(table2SelectionType({})).toBe('')
    expect(table2SelectionType({ rowSelection: true })).toBe('checkbox')
    expect(table2SelectionType({ rowSelection: { type: 'radio' } })).toBe('radio')
    expect(table2SelectionType({ selectable: true })).toBe('checkbox')
    expect(table2SelectionType({ selectable: true, multiple: false })).toBe('radio')
    expect(table2SelectionType({ selectable: true, multiple: false, rowSelection: { type: 'checkbox' } })).toBe(
      'radio',
    )
    expect(table2SelectionType({ selectable: false, rowSelection: true })).toBe('')
  })

  it('disableOn evaluates against {record, rowIndex} like Amis Table2', () => {
    expect(table2RowDisabled({ rowSelection: { disableOn: 'this.record.id === 1' } }, rows[0], 0)).toBe(true)
    expect(table2RowDisabled({ rowSelection: { disableOn: 'this.record.id === 1' } }, rows[1], 1)).toBe(false)
  })

  it('selectedRowKeys match by keyField', () => {
    expect(table2SelectedKeys({ rowSelection: { selectedRowKeys: [1, 2] } }, rows)).toEqual([1, 2])
    expect(table2RowId(rows[0], 0, 'id')).toBe(1)
  })

  it('selection menu: all / none / invert / odd / even on changable keys', () => {
    const keys = rows.map((row) => row.id)
    expect(table2ApplySelection('all', keys, [1])).toEqual([1, 2, 3, 4])
    expect(table2ApplySelection('none', keys, [1, 2])).toEqual([])
    expect(table2ApplySelection('invert', keys, [1, 3])).toEqual([2, 4])
    expect(table2ApplySelection('odd', keys, [])).toEqual([1, 3])
    expect(table2ApplySelection('even', keys, [])).toEqual([2, 4])
  })
})

describe('table2 columns and chrome', () => {
  it('columnsTogglable defaults auto and opens when leaf columns > 5', () => {
    expect(table2ColumnsTogglable({}, 4)).toBe(false)
    expect(table2ColumnsTogglable({}, 5)).toBe(false)
    expect(table2ColumnsTogglable({}, 6)).toBe(true)
    expect(table2ColumnsTogglable({ columnsTogglable: true }, 2)).toBe(true)
    expect(table2ColumnsTogglable({ columnsTogglable: false }, 8)).toBe(false)
  })

  it('placeholder 暂无数据; bordered false; size default; showHeader true', () => {
    expect(table2Placeholder({})).toBe('暂无数据')
    expect(table2Placeholder({ placeholder: '空空' })).toBe('空空')
    expect(table2Bordered({})).toBe(false)
    expect(table2Bordered({ bordered: true })).toBe(true)
    expect(table2Size({})).toBe('default')
    expect(table2Size({ size: 'large' })).toBe('large')
    expect(table2Size({ size: 'small' })).toBe('small')
    expect(table2Size({ size: 'oops' })).toBe('default')
    expect(table2ShowHeader({})).toBe(true)
    expect(table2ShowHeader({ showHeader: false })).toBe(false)
  })

  it('flattens grouped children to leaf columns', () => {
    const leaves = table2LeafColumns({
      columns: [
        { title: 'Engine', name: 'engine' },
        {
          title: 'Browser',
          children: [
            { title: 'Grade', name: 'grade' },
            { title: 'Badge', name: 'badgeText' },
          ],
        },
      ],
    })
    expect(leaves.map((col) => col.name)).toEqual(['engine', 'grade', 'badgeText'])
  })

  it('cell renderer / sorter / title interpolation', () => {
    expect(table2CellIsRenderer({ type: 'button' })).toBe(true)
    expect(table2CellIsRenderer({ tpl: '${engine}' })).toBe(true)
    expect(table2CellIsRenderer({ name: 'engine' })).toBe(false)
    expect(table2CanSort({ name: 'engine', sorter: true })).toBe(true)
    expect(table2CanSort({ name: 'engine', sortable: true })).toBe(true)
    expect(table2CanSort({ name: 'engine' })).toBe(false)
    expect(table2Title({ title: '表格标题 - ${rows.length}' }, { rows })).toBe('表格标题 - 4')
    expect(table2Footer({ footer: 'Footer' })).toBe('Footer')
    expect(table2NextSort('engine', {})).toEqual({ orderBy: 'engine', orderDir: 'asc' })
    expect(table2NextSort('engine', { orderBy: 'engine', orderDir: 'asc' })).toEqual({
      orderBy: 'engine',
      orderDir: 'desc',
    })
    expect(table2NextSort('engine', { orderBy: 'engine', orderDir: 'desc' })).toEqual({
      orderBy: '',
      orderDir: '',
    })
  })
})

describe('table2 columns model / grouping / fixed inheritance', () => {
  it('builds multi-level headers with rowSpan / colSpan and leaf order', () => {
    const model = table2ColumnsModel([
      { title: 'Engine', name: 'engine' },
      { title: 'Version', name: 'version' },
      { title: 'Grade', name: 'grade' },
      { title: 'Grade1', name: 'grade1', children: [{ title: 'Browser', name: 'browser' }, { title: 'Badge', name: 'badgeText' }] },
      { title: 'Platform', name: 'platform' },
    ])
    expect(model.leaves.map((col) => col.name)).toEqual(['engine', 'version', 'grade', 'browser', 'badgeText', 'platform'])
    expect(model.maxDepth).toBe(2)
    expect(model.headRows[0].map((cell) => [cell.column.name, cell.rowSpan, cell.colSpan, cell.leaf])).toEqual([
      ['engine', 2, 1, true],
      ['version', 2, 1, true],
      ['grade', 2, 1, true],
      ['grade1', 1, 2, false],
      ['platform', 2, 1, true],
    ])
    expect(model.headRows[1].map((cell) => [cell.column.name, cell.leafIndex, cell.firstLeafIndex, cell.lastLeafIndex])).toEqual([
      ['browser', 3, 3, 3],
      ['badgeText', 4, 4, 4],
    ])
  })

  it('supports three levels, visibility filtering and fixed inheritance', () => {
    const columns = [
      { title: 'Hidden', name: 'hidden', toggled: false },
      { title: 'Engine', name: 'engine' },
      {
        title: 'Group',
        name: 'group',
        fixed: 'left',
        children: [
          { title: 'Browser', name: 'browser', children: [{ title: 'ID', name: 'id' }] },
          { title: 'Badge', name: 'badge' },
        ],
      },
    ]
    const model = table2ColumnsModel(columns)
    expect(model.leaves.map((col) => col.name)).toEqual(['engine', 'id', 'badge'])
    expect(model.leaves[1].fixed).toBe('left')
    expect(model.maxDepth).toBe(3)
    const filtered = table2ColumnsModel(columns, (col) => col.name !== 'group')
    expect(filtered.leaves.map((col) => col.name)).toEqual(['engine'])
    expect(table2ColumnsTogglableConfig({ columnsTogglable: { icon: 'fa fa-user' } }, 2)).toEqual({ icon: 'fa fa-user' })
    expect(table2ColumnsTogglableConfig({ columnsTogglable: 'auto' }, 6)).toEqual({})
    expect(table2ColumnsTogglableConfig({ columnsTogglable: false }, 8)).toBeNull()
  })
})

describe('table2 selection helpers', () => {
  const tree = [
    { id: 1, name: 'A', children: [{ id: 11, name: 'A1', children: [{ id: 111, name: 'A11' }] }, { id: 12, name: 'A2' }] },
    { id: 2, name: 'B' },
  ]

  it('builds row tree / flatten / descendants with stable keys', () => {
    const nodes = table2RowTree(tree, 'id')
    expect(nodes.map((node) => node.key)).toEqual([1, 2])
    expect(nodes[0].children.map((node) => node.key)).toEqual([11, 12])
    expect(table2FlattenRowTree(nodes).map((node) => node.key)).toEqual([1, 11, 111, 12, 2])
    expect(table2FlattenRowTree(nodes, (node) => node.key === 1).map((node) => node.key)).toEqual([1, 11, 12, 2])
  })

  it('cascades checkbox keys to descendants and removes them on uncheck', () => {
    expect(table2ToggleRowKeys([], tree[0], true, { keyField: 'id', childrenField: 'children', cascade: true })).toEqual([1, 11, 111, 12])
    expect(
      table2ToggleRowKeys([1, 11, 111, 12, 2], tree[0], false, { keyField: 'id', childrenField: 'children', cascade: true }),
    ).toEqual([2])
    expect(table2ToggleRowKeys([1], tree[1], true, { keyField: 'id', childrenField: 'children', cascade: true })).toEqual([1, 2])
    expect(table2ToggleRowKeys([1, 11], tree[0], false, { keyField: 'id', radio: true })).toEqual([])
    expect(table2ToggleRowKeys([], tree[1], true, { keyField: 'id', radio: true })).toEqual([2])
  })

  it('resolves selected / unselected rows by keys and honors primaryField / rowSelection.keyField', () => {
    expect(table2RowSelectionKeyField({ primaryField: 'pid', rowSelection: { keyField: 'rid' }, keyField: 'id' })).toBe('pid')
    expect(table2RowSelectionKeyField({ rowSelection: { keyField: 'rid' } })).toBe('rid')
    expect(table2RowsByKeys(tree, [1, 111, 2], 'id').map((row) => row.id)).toEqual([1, 111, 2])
    expect(table2InitialSelectedKeys({ rowSelection: { selectedRowKeysExpr: 'data.record.id === 2' } }, tree)).toEqual([2])
    expect(
      table2InitialSelectedKeys({ rowSelection: { selectedRowKeys: [1], selectedRowKeysExpr: 'data.record.id === 2' } }, tree),
    ).toEqual([2])
  })

  it('selectable keys exclude disabled / tree children as needed and clamp to maxKeep', () => {
    expect(table2SelectableKeys(tree, { keyField: 'id' })).toEqual([1, 11, 111, 12, 2])
    expect(table2SelectableKeys(tree, { keyField: 'id', expandable: true })).toEqual([1, 2])
    expect(table2SelectableKeys(tree, { keyField: 'id', maxKeep: 3 })).toEqual([1, 11, 111])
    expect(table2SelectableKeys(tree, { keyField: 'id', disabled: (row) => row.id === 2 })).toEqual([1, 11, 111, 12])
    const schema = { rowSelection: { disableOn: 'this.record.id === 1' }, maxKeepItemSelectionLength: 2 }
    expect(table2CheckboxDisabled(schema, tree[0], 0, [])).toBe(true)
    expect(table2CheckboxDisabled(schema, tree[1], 1, [1, 12])).toBe(true)
    expect(table2CheckboxDisabled(schema, tree[1], 1, [1])).toBe(false)
  })
})

describe('table2 expandable helpers', () => {
  it('parses expandable position / body / default keys / class name', () => {
    const schema = {
      primaryField: 'id',
      expandable: {
        position: 'right',
        keyField: 'id',
        expandedRowKeys: ['3'],
        expandedRowKeysExpr: 'data.record.id === 1',
        expandableOn: 'this.record.id === 1 || this.record.id === 3',
        expandedRowClassNameExpr: "${ rowIndex % 2 ? 'bg-success' : '' }",
        type: 'container',
        body: [{ type: 'tpl', tpl: 'hi' }],
      },
    }
    expect(table2ExpandPosition(schema)).toBe('right')
    expect(table2ExpandPosition({ expandable: true })).toBe('left')
    expect(table2ExpandPosition({ expandable: { position: 'none' } })).toBe('none')
    expect(table2InitialExpandedKeys(schema, rows)).toEqual([1])
    expect(table2InitialExpandedKeys({ expandable: { expandedRowKeys: ['3'] } }, rows)).toEqual(['3'])
    expect(table2RowExpandable(schema, rows[0], 0)).toBe(true)
    expect(table2RowExpandable(schema, rows[1], 1)).toBe(false)
    expect(table2RowExpandable({ expandable: true }, rows[1], 1)).toBe(true)
    expect(table2RowExpandableKey(schema, rows[2], 2)).toBe(3)
    expect(table2ExpandedRowClassName(schema, rows[1], 1)).toBe('bg-success')
    expect(table2ExpandedRowClassName(schema, rows[2], 2)).toBe('')
    expect(table2ExpandableBody(schema)).toMatchObject({ type: 'container', body: [{ type: 'tpl', tpl: 'hi' }] })
    expect(table2ExpandableBody(schema)).not.toHaveProperty('expandableOn')
  })

  it('row / column display helpers', () => {
    expect(table2RowClassName({ rowClassName: 'row-a', rowClassNameExpr: "${ rowIndex === 1 ? 'row-b' : '' }" }, rows[1], 1)).toBe('row-a row-b')
    expect(table2ColumnSortable({ name: 'engine', sorter: true })).toBe(true)
    expect(table2ColumnSortable({ name: 'engine', sortable: true })).toBe(true)
    expect(table2ColumnSortable({ name: 'engine' })).toBe(false)
    expect(table2ColumnResizable({ name: 'engine' }, { resizable: true })).toBe(true)
    expect(table2ColumnResizable({ name: 'engine', width: 100 }, { resizable: true })).toBe(false)
    expect(table2ColumnResizable({ name: 'engine' }, {})).toBe(false)
    expect(table2ColumnFilters({ filters: [{ text: 'Joe', value: 'Joe' }, 'Jim'] })).toEqual([
      { text: 'Joe', value: 'Joe' },
      { text: 'Jim', value: 'Jim' },
    ])
    expect(table2ColumnFilters({ filterable: { options: ['A', { label: 'B', value: 'b' }] } })).toEqual([
      { text: 'A', value: 'A' },
      { text: 'B', value: 'b' },
    ])
    expect(table2ColumnFilters({})).toBeNull()
    expect(table2ColumnQuickEdit({ quickEdit: true })).toBe(true)
    expect(table2ColumnQuickEdit({ quickEdit: { type: 'select' } })).toBe(true)
    expect(table2ColumnQuickEdit({})).toBe(false)
  })
})

describe('table2 renderer pins Amis main-path markup', () => {
  it('复用 TableCellBody / TableHeadSearch / TableHeadFilter / ColumnToggler，皮肤在 styles.css', () => {
    const here = dirname(fileURLToPath(import.meta.url))
    const vue = readFileSync(resolve(here, '../../vamis/src/renderers/data/Table2.vue'), 'utf8')
    const ui = readFileSync(resolve(here, '../../vamis-ui/src/styles.css'), 'utf8')
    expect(vue).toContain('TableCellBody')
    expect(vue).toContain('TableHeadSearch')
    expect(vue).toContain('TableHeadFilter')
    expect(vue).toContain('ColumnToggler')
    expect(vue).toContain('BadgeHost')
    expect(vue).toContain('SchemaRenderer')
    expect(vue).toContain('table2ColumnsModel')
    expect(vue).toContain('table2RowTree')
    expect(vue).toContain('table2ToggleRowKeys')
    expect(vue).toContain('table2InitialExpandedKeys')
    expect(vue).toContain('table2ExpandedRowClassName')
    expect(vue).toContain('table2ColumnSortable')
    expect(vue).toContain('table2ColumnResizable')
    expect(vue).toContain('table2CheckboxDisabled')
    expect(vue).toContain('table2CheckboxDisabled')
    expect(vue).toContain('table2InitialSelectedKeys')
    expect(vue).toContain('quickSaveApi')
    expect(vue).toContain('quickSaveItemApi')
    expect(vue).toContain('quickSaveSubmitted')
    expect(vue).toContain('runOnEvent')
    expect(vue).toContain("dispatch('selectedChange'")
    expect(vue).toContain("dispatch('columnSort'")
    expect(vue).toContain("dispatch('columnFilter'")
    expect(vue).toContain("dispatch('columnSearch'")
    expect(vue).toContain("dispatch('columnToggled'")
    expect(vue).toContain("dispatch('orderChange'")
    expect(vue).toContain("dispatch('rowClick'")
    expect(vue).toContain("dispatch('rowDbClick'")
    expect(vue).toContain("dispatch('rowMouseEnter'")
    expect(vue).toContain("dispatch('rowMouseLeave'")
    expect(vue).toContain("dispatch('quickSaveSubmitted'")
    expect(vue).toContain('doAction')
    expect(vue).toContain('setData')
    expect(vue).not.toMatch(/<style[\s>]/)
    expect(vue).not.toContain('fetch(')
    expect(vue).not.toContain('cxd-')
    // 皮肤在 @maxid-open/vamis-ui 的 styles.css，渲染器不带 <style>
    expect(ui).toContain('.vamis-table2 {')
    expect(ui).toContain('.vamis-table2-title')
    expect(ui).toContain('.vamis-table2-footer')
    expect(ui).toContain('.vamis-table2-toolbar')
    expect(ui).toContain('.vamis-table2-heading')
    expect(ui).toContain('.vamis-table2-content.is-scroll-x')
    expect(ui).toContain('.vamis-table2-expand-cell')
    expect(ui).toContain('.vamis-table2-expanded-row')
    expect(ui).toContain('.vamis-table2-sticky-summary')
    expect(ui).toContain('.vamis-table2-cell-wrapper')
    expect(ui).toContain('.vamis-table2-table')
    expect(ui).toContain('.vamis-table2-head-cell-wrapper')
    expect(ui).toContain('.vamis-table2-check-wrap')
    expect(ui).toContain('.is-sticky')
    expect(ui).toContain('.vamis-table2.vamis-table-wrap.is-bordered')
    expect(ui).toContain('.vamis-table2.is-small')
    expect(ui).toContain('.vamis-table2.is-large')
    expect(ui).toContain('[data-density="comfortable"]')
    expect(ui).toMatch(/\[data-density="comfortable"\][\s\S]*?--table-row-h: 52px/)
    expect(ui).toContain('--table-row-h-sm')
    const table = readFileSync(resolve(here, '../../vamis-ui/src/ui/table/Table.vue'), 'utf8')
    const row = readFileSync(resolve(here, '../../vamis-ui/src/ui/table/TableRow.vue'), 'utf8')
    const cell = readFileSync(resolve(here, '../../vamis-ui/src/ui/table/TableCell.vue'), 'utf8')
    expect(table).toContain('border-separate')
    expect(row).not.toContain('border-b')
    expect(cell).not.toContain('translate-y-0.5')
    const checkbox = readFileSync(resolve(here, '../../vamis-ui/src/ui/checkbox/Checkbox.vue'), 'utf8')
    expect(checkbox).toContain('vamis-checkbox')
    expect(checkbox).not.toContain('size-4')
  })
})
