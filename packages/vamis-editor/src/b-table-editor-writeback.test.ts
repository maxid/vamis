// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  fieldItems,
  fieldNumberInput,
  flush,
  mountBl01Editor,
  setInputValue,
  setTextareaValue,
  singleFieldItem,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { shouldRunFullUndoRedo } from './test-undo-sampler'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function textareaOf(el: HTMLElement, field: string): HTMLTextAreaElement {
  const item = fieldItems(el, field)[0]
  const textarea = item?.querySelector<HTMLTextAreaElement>('textarea')
  if (!textarea) throw new Error(`Textarea field not found: ${field}`)
  return textarea
}

async function writeJson(el: HTMLElement, field: string, value: unknown) {
  await setTextareaValue(textareaOf(el, field), JSON.stringify(value))
}

async function writeText(el: HTMLElement, field: string, value: string) {
  await setInputValue(fieldInput(el, field), value)
}

async function writeNumber(el: HTMLElement, field: string, value: number) {
  await setInputValue(fieldNumberInput(el, field), String(value))
}

async function writeColumnsLabel(el: HTMLElement, value: string) {
  const item = singleFieldItem(el, 'columns')
  const input = item.querySelector<HTMLInputElement>('.vamis-list-items-editor__input[data-key="label"]')
  if (!input) throw new Error('columns list label input not found')
  await setInputValue(input, value)
}

async function writeAndUndoRedo(
  manager: {
    schema: SchemaObject
    undo: () => void
    redo: () => void
    canUndo: boolean
  },
  field: string,
  run: () => Promise<void>,
  expected: unknown,
  label: string,
) {
  const before = clone(cleanNodeSourceValue(manager.schema)) as SchemaObject
  await run()
  expect((cleanNodeSourceValue(manager.schema) as SchemaObject)[field], `${label} write`).toEqual(expected)
  expect(manager.canUndo, `${label} undoable`).toBe(true)
  const after: SchemaObject = { ...before, [field]: expected }
  expect(clone(cleanNodeSourceValue(manager.schema)), `${label} only target`).toEqual(clone(after))
  if (shouldRunFullUndoRedo(manager)) {
    manager.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} undo`).toEqual(before)
    manager.redo()
    await flush()
    expect((cleanNodeSourceValue(manager.schema) as SchemaObject)[field], `${label} redo`).toEqual(expected)
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} redo schema`).toEqual(clone(after))
    manager.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} undo again`).toEqual(before)
  } else {
    manager.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(manager.schema)), `${label} undo again`).toEqual(before)
  }
}

type Step = [string, () => Promise<void>, unknown]

describe('B-TABLE real VamisEditor writeback, undo/redo and defaultValue safety', () => {
  it('writes all 56 table properties with exact undo/redo and preserves unknown schema', async () => {
    const initial: SchemaObject = {
      type: 'table',
      id: 'table-write-1',
      title: '旧标题',
      columns: [{ name: 'id', label: 'ID' }],
      source: '${items}',
      showHeader: true,
      showFooter: true,
      showIndex: false,
      placeholder: '旧占位',
      selectable: true,
      multiple: true,
      draggable: false,
      resizable: true,
      columnsTogglable: 'auto',
      tableLayout: 'auto',
      bordered: false,
      footable: false,
      autoFillHeight: false,
      lazyRenderAfter: 100,
      persistKey: 'old-key',
      checkOnItemClick: false,
      hideCheckToggler: false,
      itemCheckableOn: '${true}',
      itemDraggableOn: '${true}',
      reUseRow: 'match',
      expandConfig: { expand: 'first' },
      childrenColumnName: 'children',
      deferApi: '/api/old-defer',
      combineNum: 2,
      combineFromIndex: 1,
      prefixRow: [[{ text: 'top' }]],
      prefixRowClassName: 'old-prefix',
      prefixRowClassNameExpr: '${true}',
      affixRow: [[{ text: 'bottom' }]],
      affixRowClassName: 'old-affix',
      affixRowClassNameExpr: '${true}',
      affixHeader: true,
      affixFooter: false,
      rowClassName: 'old-row',
      rowClassNameExpr: '${true}',
      itemBadge: { text: 'badge' },
      itemActions: [{ type: 'button', label: 'old-act' }],
      itemAction: { actionType: 'toast', msg: 'old' },
      hideQuickSaveBtn: false,
      header: [{ type: 'tpl', tpl: 'old-header' }],
      footer: [{ type: 'tpl', tpl: 'old-footer' }],
      headerToolbar: [{ type: 'tpl', tpl: 'old-ht' }],
      footerToolbar: [{ type: 'tpl', tpl: 'old-ft' }],
      actions: [{ type: 'button', label: 'old-action' }],
      headingClassName: 'old-heading',
      tableClassName: 'old-table',
      headerClassName: 'old-header-cls',
      footerClassName: 'old-footer-cls',
      toolbarClassName: 'old-toolbar-cls',
      headerToolbarClassName: 'old-ht-cls',
      footerToolbarClassName: 'old-ft-cls',
      name: 'oldTable',
      popOverContainerSelector: '#old-pop',
      unknownTable: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownTableEnum: 'legacy-table-value',
      themeCss: { unknownTableTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-table': { padding: '1px' } },
      onEvent: { customTableEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-TABLE' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    await switchRightTab(el, 'properties')
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)

    const steps: Step[] = [
      ['title', () => writeText(el, 'title', '新标题'), '新标题'],
      ['columns', () => writeColumnsLabel(el, '编号'), [{ name: 'id', label: '编号' }]],
      ['source', () => writeText(el, 'source', '${rows}'), '${rows}'],
      ['showHeader', () => clickSwitch(el, 'showHeader'), false],
      ['showFooter', () => clickSwitch(el, 'showFooter'), false],
      ['showIndex', () => clickSwitch(el, 'showIndex'), true],
      ['placeholder', () => writeText(el, 'placeholder', '新占位'), '新占位'],
      ['selectable', () => clickSwitch(el, 'selectable'), false],
      ['multiple', () => clickSwitch(el, 'multiple'), false],
      ['draggable', () => clickSwitch(el, 'draggable'), true],
      ['resizable', () => clickSwitch(el, 'resizable'), false],
      ['columnsTogglable', () => writeText(el, 'columnsTogglable', 'true'), true],
      ['tableLayout', () => chooseSelectOption(el, 'tableLayout', '固定'), 'fixed'],
      ['bordered', () => clickSwitch(el, 'bordered'), true],
      ['footable', () => writeJson(el, 'footable', { expand: 'all', accordion: true }), { expand: 'all', accordion: true }],
      ['autoFillHeight', () => writeJson(el, 'autoFillHeight', { height: 300 }), { height: 300 }],
      ['lazyRenderAfter', () => writeNumber(el, 'lazyRenderAfter', 50), 50],
      ['persistKey', () => writeText(el, 'persistKey', 'new-key'), 'new-key'],
      ['checkOnItemClick', () => clickSwitch(el, 'checkOnItemClick'), true],
      ['hideCheckToggler', () => clickSwitch(el, 'hideCheckToggler'), true],
      ['itemCheckableOn', () => writeText(el, 'itemCheckableOn', '${record.id > 0}'), '${record.id > 0}'],
      ['itemDraggableOn', () => writeText(el, 'itemDraggableOn', '${record.id > 0}'), '${record.id > 0}'],
      ['reUseRow', () => writeText(el, 'reUseRow', 'false'), false],
      ['expandConfig', () => writeJson(el, 'expandConfig', { expand: 'all' }), { expand: 'all' }],
      ['childrenColumnName', () => writeText(el, 'childrenColumnName', 'kids'), 'kids'],
      ['deferApi', () => writeText(el, 'deferApi', '/api/new-defer'), '/api/new-defer'],
      ['combineNum', () => writeText(el, 'combineNum', '3'), 3],
      ['combineFromIndex', () => writeNumber(el, 'combineFromIndex', 2), 2],
      ['prefixRow', () => writeJson(el, 'prefixRow', [[{ text: 'new-top' }]]), [[{ text: 'new-top' }]]],
      ['prefixRowClassName', () => writeText(el, 'prefixRowClassName', 'new-prefix'), 'new-prefix'],
      ['prefixRowClassNameExpr', () => writeText(el, 'prefixRowClassNameExpr', '${false}'), '${false}'],
      ['affixRow', () => writeJson(el, 'affixRow', [[{ text: 'new-bottom' }]]), [[{ text: 'new-bottom' }]]],
      ['affixRowClassName', () => writeText(el, 'affixRowClassName', 'new-affix'), 'new-affix'],
      ['affixRowClassNameExpr', () => writeText(el, 'affixRowClassNameExpr', '${false}'), '${false}'],
      ['affixHeader', () => clickSwitch(el, 'affixHeader'), false],
      ['affixFooter', () => clickSwitch(el, 'affixFooter'), true],
      ['rowClassName', () => writeText(el, 'rowClassName', 'new-row'), 'new-row'],
      ['rowClassNameExpr', () => writeText(el, 'rowClassNameExpr', '${false}'), '${false}'],
      ['itemBadge', () => writeJson(el, 'itemBadge', { text: 'new-badge' }), { text: 'new-badge' }],
      [
        'itemActions',
        () => writeJson(el, 'itemActions', [{ type: 'button', label: 'new-act' }]),
        [{ type: 'button', label: 'new-act' }],
      ],
      ['itemAction', () => writeJson(el, 'itemAction', { actionType: 'toast', msg: 'new' }), { actionType: 'toast', msg: 'new' }],
      ['hideQuickSaveBtn', () => clickSwitch(el, 'hideQuickSaveBtn'), true],
      ['header', () => writeJson(el, 'header', [{ type: 'tpl', tpl: 'new-header' }]), [{ type: 'tpl', tpl: 'new-header' }]],
      ['footer', () => writeJson(el, 'footer', [{ type: 'tpl', tpl: 'new-footer' }]), [{ type: 'tpl', tpl: 'new-footer' }]],
      ['headerToolbar', () => writeJson(el, 'headerToolbar', [{ type: 'tpl', tpl: 'new-ht' }]), [{ type: 'tpl', tpl: 'new-ht' }]],
      ['footerToolbar', () => writeJson(el, 'footerToolbar', [{ type: 'tpl', tpl: 'new-ft' }]), [{ type: 'tpl', tpl: 'new-ft' }]],
      ['actions', () => writeJson(el, 'actions', [{ type: 'button', label: 'new-action' }]), [{ type: 'button', label: 'new-action' }]],
      ['name', () => writeText(el, 'name', 'newTable'), 'newTable'],
      ['popOverContainerSelector', () => writeText(el, 'popOverContainerSelector', '#new-pop'), '#new-pop'],
    ]
    expect(steps).toHaveLength(49)
    for (const [field, run, expected] of steps) {
      await writeAndUndoRedo(m, field, run, expected, `table.${field}`)
    }
    // 7 个 className 属性保留在 Table 外观页旧分组中，使用契约引用。
    await switchRightTab(el, 'appearance')
    const appearanceSteps: Step[] = [
      ['headingClassName', () => writeText(el, 'headingClassName', 'new-heading'), 'new-heading'],
      ['tableClassName', () => writeText(el, 'tableClassName', 'new-table'), 'new-table'],
      ['headerClassName', () => writeText(el, 'headerClassName', 'new-header-cls'), 'new-header-cls'],
      ['footerClassName', () => writeText(el, 'footerClassName', 'new-footer-cls'), 'new-footer-cls'],
      ['toolbarClassName', () => writeText(el, 'toolbarClassName', 'new-toolbar-cls'), 'new-toolbar-cls'],
      ['headerToolbarClassName', () => writeText(el, 'headerToolbarClassName', 'new-ht-cls'), 'new-ht-cls'],
      ['footerToolbarClassName', () => writeText(el, 'footerToolbarClassName', 'new-ft-cls'), 'new-ft-cls'],
    ]
    expect(appearanceSteps).toHaveLength(7)
    for (const [field, run, expected] of appearanceSteps) {
      await writeAndUndoRedo(m, field, run, expected, `table.${field}`)
    }
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 240000)

  it('writes all 43 table2 properties with exact undo/redo and preserves unknown schema', async () => {
    const initial: SchemaObject = {
      type: 'table2',
      id: 'table2-write-1',
      title: '旧标题2',
      footer: '旧表尾2',
      source: '${items}',
      columns: [{ name: 'id', label: 'ID' }],
      columnsTogglable: 'auto',
      placeholder: '旧占位2',
      showHeader: true,
      bordered: false,
      size: 'default',
      loading: false,
      resizable: false,
      sticky: false,
      scroll: { y: 200 },
      tableLayout: 'auto',
      draggable: false,
      itemDraggableOn: '${true}',
      rowSelection: { type: 'checkbox' },
      selectable: false,
      multiple: true,
      maxKeepItemSelectionLength: 5,
      primaryField: 'id',
      keyField: 'id',
      childrenColumnName: 'children',
      indentSize: 15,
      expandable: { position: 'left' },
      rowClassName: 'old-row2',
      rowClassNameExpr: '${true}',
      headingClassName: 'old-heading2',
      itemBadge: { text: 'badge2' },
      showBadge: false,
      itemActions: [{ type: 'button', label: 'old-act2' }],
      actions: [{ type: 'button', label: 'old-action2' }],
      lineHeight: 'middle',
      perPage: 10,
      headSummary: [[{ text: 'head' }]],
      footSummary: [[{ text: 'foot' }]],
      quickSaveApi: '/api/old-save',
      quickSaveItemApi: '/api/old-save-item',
      saveImmediately: false,
      hideQuickSaveBtn: false,
      reload: 'oldTable2',
      messages: { quickSaveSuccess: 'old-ok' },
      name: 'oldTable2',
      unknownTable2: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownTable2Enum: 'legacy-table2-value',
      themeCss: { unknownTable2Theme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-table2': { padding: '1px' } },
      onEvent: { customTable2Event: { actions: [{ actionType: 'toast', msg: 'KEEP-TABLE2' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    await switchRightTab(el, 'properties')
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)

    const steps: Step[] = [
      ['title', () => writeText(el, 'title', '新标题2'), '新标题2'],
      ['footer', () => writeText(el, 'footer', '新表尾2'), '新表尾2'],
      ['source', () => writeText(el, 'source', '${rows}'), '${rows}'],
      ['columns', () => writeColumnsLabel(el, '编号'), [{ name: 'id', label: '编号' }]],
      ['columnsTogglable', () => writeText(el, 'columnsTogglable', '{"icon":"columns"}'), { icon: 'columns' }],
      ['placeholder', () => writeText(el, 'placeholder', '新占位2'), '新占位2'],
      ['showHeader', () => clickSwitch(el, 'showHeader'), false],
      ['bordered', () => clickSwitch(el, 'bordered'), true],
      ['size', () => chooseSelectOption(el, 'size', '小'), 'small'],
      ['loading', () => writeJson(el, 'loading', { type: 'tpl', tpl: '加载' }), { type: 'tpl', tpl: '加载' }],
      ['resizable', () => clickSwitch(el, 'resizable'), true],
      ['sticky', () => clickSwitch(el, 'sticky'), true],
      ['scroll', () => writeJson(el, 'scroll', { x: 400, y: 300 }), { x: 400, y: 300 }],
      ['tableLayout', () => chooseSelectOption(el, 'tableLayout', '固定'), 'fixed'],
      ['draggable', () => clickSwitch(el, 'draggable'), true],
      ['itemDraggableOn', () => writeText(el, 'itemDraggableOn', '${record.id > 0}'), '${record.id > 0}'],
      ['rowSelection', () => writeJson(el, 'rowSelection', { type: 'radio', keyField: 'uid' }), { type: 'radio', keyField: 'uid' }],
      ['selectable', () => clickSwitch(el, 'selectable'), true],
      ['multiple', () => clickSwitch(el, 'multiple'), false],
      ['maxKeepItemSelectionLength', () => writeNumber(el, 'maxKeepItemSelectionLength', 3), 3],
      ['primaryField', () => writeText(el, 'primaryField', 'uid'), 'uid'],
      ['keyField', () => writeText(el, 'keyField', 'code'), 'code'],
      ['childrenColumnName', () => writeText(el, 'childrenColumnName', 'kids'), 'kids'],
      ['indentSize', () => writeNumber(el, 'indentSize', 20), 20],
      ['expandable', () => writeJson(el, 'expandable', { position: 'right', expandableOn: '${true}' }), { position: 'right', expandableOn: '${true}' }],
      ['rowClassName', () => writeText(el, 'rowClassName', 'new-row2'), 'new-row2'],
      ['rowClassNameExpr', () => writeText(el, 'rowClassNameExpr', '${false}'), '${false}'],
      ['headingClassName', () => writeText(el, 'headingClassName', 'new-heading2'), 'new-heading2'],
      ['itemBadge', () => writeJson(el, 'itemBadge', { text: 'new-badge2' }), { text: 'new-badge2' }],
      ['showBadge', () => clickSwitch(el, 'showBadge'), true],
      ['itemActions', () => writeJson(el, 'itemActions', [{ type: 'button', label: 'new-act2' }]), [{ type: 'button', label: 'new-act2' }]],
      ['actions', () => writeJson(el, 'actions', [{ type: 'button', label: 'new-action2' }]), [{ type: 'button', label: 'new-action2' }]],
      ['lineHeight', () => chooseSelectOption(el, 'lineHeight', '大'), 'large'],
      ['perPage', () => writeNumber(el, 'perPage', 20), 20],
      ['headSummary', () => writeJson(el, 'headSummary', [[{ text: 'new-head' }]]), [[{ text: 'new-head' }]]],
      ['footSummary', () => writeJson(el, 'footSummary', [[{ text: 'new-foot' }]]), [[{ text: 'new-foot' }]]],
      ['quickSaveApi', () => writeText(el, 'quickSaveApi', '/api/new-save'), '/api/new-save'],
      ['quickSaveItemApi', () => writeText(el, 'quickSaveItemApi', '/api/new-save-item'), '/api/new-save-item'],
      ['saveImmediately', () => clickSwitch(el, 'saveImmediately'), true],
      ['hideQuickSaveBtn', () => clickSwitch(el, 'hideQuickSaveBtn'), true],
      ['reload', () => writeText(el, 'reload', 'otherTable2'), 'otherTable2'],
      ['messages', () => writeJson(el, 'messages', { quickSaveSuccess: 'new-ok' }), { quickSaveSuccess: 'new-ok' }],
      ['name', () => writeText(el, 'name', 'newTable2'), 'newTable2'],
    ]
    expect(steps).toHaveLength(43)
    for (const [field, run, expected] of steps) {
      await writeAndUndoRedo(m, field, run, expected, `table2.${field}`)
    }
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 240000)

  it('writes all 8 table-view properties with exact undo/redo and preserves unknown schema', async () => {
    const initial: SchemaObject = {
      type: 'table-view',
      id: 'table-view-write-1',
      width: '100%',
      padding: 'var(--TableCell-paddingY) var(--TableCell-paddingX)',
      border: true,
      borderColor: '#cccccc',
      caption: '旧标题',
      captionSide: 'top',
      trs: [{ tds: [{ body: { type: 'tpl', tpl: '旧单元格' } }] }],
      cols: [{ span: 1 }],
      unknownTableView: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownTableViewEnum: 'legacy-table-view-value',
      themeCss: { unknownTableViewTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-table-view': { padding: '1px' } },
      onEvent: { customTableViewEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-TABLE-VIEW' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    await switchRightTab(el, 'properties')
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)

    const steps: Step[] = [
      ['width', () => writeText(el, 'width', '80%'), '80%'],
      ['padding', () => writeText(el, 'padding', '12px'), '12px'],
      ['border', () => clickSwitch(el, 'border'), false],
      ['borderColor', () => writeText(el, 'borderColor', '#111111'), '#111111'],
      ['caption', () => writeText(el, 'caption', '新标题'), '新标题'],
      ['captionSide', () => chooseSelectOption(el, 'captionSide', '下方'), 'bottom'],
      [
        'trs',
        () => writeJson(el, 'trs', [{ height: 40, tds: [{ body: { type: 'tpl', tpl: '新单元格' } }] }]),
        [{ height: 40, tds: [{ body: { type: 'tpl', tpl: '新单元格' } }] }],
      ],
      ['cols', () => writeJson(el, 'cols', [{ span: 2, style: { width: '50%' } }]), [{ span: 2, style: { width: '50%' } }]],
    ]
    expect(steps).toHaveLength(8)
    for (const [field, run, expected] of steps) {
      await writeAndUndoRedo(m, field, run, expected, `table-view.${field}`)
    }
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 240000)

  it('opening panels without edits does not write defaultValue hints or add history entries', async () => {
    for (const type of ['table', 'table2', 'table-view']) {
      const initial: SchemaObject = { type }
      const { el, manager } = await mountBl01Editor(initial)
      const m = manager()
      await switchRightTab(el, 'properties')
      expect(clone(cleanNodeSourceValue(m.schema)), type).toEqual(clone(initial))
      expect(m.canUndo, type).toBe(false)
      await switchRightTab(el, 'appearance')
      expect(clone(cleanNodeSourceValue(m.schema)), type).toEqual(clone(initial))
      expect(m.canUndo, type).toBe(false)
    }
  })

  it('preserves explicit false/0/empty string/null/unknown enum and complex custom values without stringifying', async () => {
    const tableInitial: SchemaObject = {
      type: 'table',
      showHeader: false,
      showFooter: false,
      selectable: false,
      multiple: false,
      resizable: false,
      lazyRenderAfter: 0,
      combineFromIndex: 0,
      placeholder: '',
      title: '',
      reUseRow: false,
      columnsTogglable: false,
      tableLayout: 'legacy-layout',
      itemBadge: null,
      header: [[{ type: 'tpl', tpl: 'keep' }]],
      expandConfig: null,
      themeCss: { legacy: { color: 'red' } },
      wrapperCustomStyle: { root: { color: 'blue' } },
      onEvent: { legacyEvent: { actions: [] } },
    }
    const table = await mountBl01Editor(tableInitial)
    await switchRightTab(table.el, 'properties')
    expect(clone(cleanNodeSourceValue(table.manager().schema))).toEqual(clone(tableInitial))

    const table2Initial: SchemaObject = {
      type: 'table2',
      title: { type: 'tpl', tpl: '对象标题' },
      footer: [{ type: 'tpl', tpl: '对象表尾' }],
      placeholder: { type: 'tpl', tpl: '空' },
      loading: false,
      showHeader: false,
      resizable: false,
      sticky: false,
      draggable: false,
      selectable: false,
      multiple: false,
      saveImmediately: false,
      hideQuickSaveBtn: false,
      showBadge: false,
      indentSize: 0,
      perPage: 0,
      maxKeepItemSelectionLength: 0,
      expandable: null,
      rowSelection: null,
      quickSaveApi: { url: '/api/keep', method: 'post' },
      messages: null,
      tableLayout: 'legacy-layout',
      size: 'legacy-size',
      unknownKeep: { zero: 0, empty: '', flag: false, nil: null },
      themeCss: { legacy: { color: 'red' } },
      wrapperCustomStyle: { root: { color: 'blue' } },
      onEvent: { legacyEvent: { actions: [] } },
    }
    const table2 = await mountBl01Editor(table2Initial)
    await switchRightTab(table2.el, 'properties')
    expect(clone(cleanNodeSourceValue(table2.manager().schema))).toEqual(clone(table2Initial))

    const viewInitial: SchemaObject = {
      type: 'table-view',
      border: false,
      caption: false,
      captionSide: 'legacy-side',
      width: 0,
      padding: '',
      borderColor: null,
      trs: [{ tds: [{ body: { type: 'tpl', tpl: '保留' } }, { body: [] }] }],
      cols: [{ span: 2, style: { width: '50%' } }],
      themeCss: { legacy: { color: 'red' } },
      wrapperCustomStyle: { root: { color: 'blue' } },
      onEvent: { legacyEvent: { actions: [] } },
    }
    const view = await mountBl01Editor(viewInitial)
    await switchRightTab(view.el, 'properties')
    expect(clone(cleanNodeSourceValue(view.manager().schema))).toEqual(clone(viewInitial))
  })
})
