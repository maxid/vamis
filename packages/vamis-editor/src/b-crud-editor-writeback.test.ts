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
  manager: { schema: SchemaObject; undo: () => void; redo: () => void; canUndo: boolean },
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

describe('B-CRUD real VamisEditor writeback, undo/redo and defaultValue safety', () => {
  it('writes all 56 crud properties with exact undo/redo and preserves unknown schema', async () => {
    const initial: SchemaObject = {
      type: 'crud',
      id: 'crud-write-1',
      title: '旧标题',
      name: 'oldCrud',
      mode: 'table',
      columns: [{ name: 'id', label: 'ID' }],
      filter: { title: '旧查询', body: [] },
      filterTogglable: false,
      filterDefaultVisible: true,
      selectable: true,
      multiple: true,
      checkOnItemClick: false,
      checkAll: true,
      hideCheckToggler: false,
      itemClassName: 'old-item',
      syncLocation: false,
      primaryField: 'id',
      keepItemSelectionOnPageChange: false,
      strictMode: false,
      maxTagCount: 2,
      overflowTagPopover: { placement: 'bottom' },
      popOverContainerSelector: '#old-pop',
      childrenColumnName: 'children',
      expandConfig: { expand: 'first' },
      enlargeWithGallary: true,
      bulkActions: [{ type: 'button', label: '旧批量' }],
      itemAction: { actionType: 'toast', msg: '旧行点击' },
      headerToolbar: ['bulkActions'],
      footerToolbar: ['statistics'],
      alwaysShowPagination: false,
      card: { title: '旧卡片' },
      listItem: { title: '旧列表' },
      api: '/api/old-list',
      source: '${items}',
      quickSaveApi: '/api/old-save',
      quickSaveItemApi: '/api/old-save-item',
      saveImmediately: false,
      hideQuickSaveBtn: false,
      reload: 'oldCrud',
      messages: { quickSaveSuccess: '旧保存成功' },
      loadingConfig: { show: true },
      loadDataOnce: false,
      loadDataOnceFetchOnFilter: true,
      matchFunc: 'items',
      perPage: 10,
      perPageAvailable: [10, 20, 50],
      loadMoreProps: { showIcon: true },
      dataAppendTo: 'bottom',
      columnsTogglable: 'auto',
      headingClassName: 'old-heading',
      tableClassName: 'old-table',
      headerClassName: 'old-header',
      footerClassName: 'old-footer',
      toolbarClassName: 'old-toolbar',
      headerToolbarClassName: 'old-ht',
      footerToolbarClassName: 'old-ft',
      labelField: 'label',
      valueField: 'value',
      unknownCrud: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownCrudEnum: 'legacy-crud-value',
      themeCss: { unknownCrudTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-crud': { padding: '1px' } },
      onEvent: { customCrudEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-CRUD' }] } },
    }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    await switchRightTab(el, 'general')
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
    expect(m.canUndo).toBe(false)

    const generalSteps: Step[] = [
      ['title', () => writeText(el, 'title', '新标题'), '新标题'],
      ['columns', () => writeColumnsLabel(el, '编号'), [{ name: 'id', label: '编号' }]],
      [
        'filter',
        () => writeJson(el, 'filter', { title: '新查询', body: [{ type: 'input-text', name: 'k2', label: 'K2' }] }),
        { title: '新查询', body: [{ type: 'input-text', name: 'k2', label: 'K2' }] },
      ],
      ['filterTogglable', () => writeText(el, 'filterTogglable', '{"label":"更多"}'), { label: '更多' }],
      ['filterDefaultVisible', () => clickSwitch(el, 'filterDefaultVisible'), false],
      ['multiple', () => clickSwitch(el, 'multiple'), false],
      ['checkOnItemClick', () => clickSwitch(el, 'checkOnItemClick'), true],
      ['checkAll', () => clickSwitch(el, 'checkAll'), false],
      ['hideCheckToggler', () => clickSwitch(el, 'hideCheckToggler'), true],
      ['itemClassName', () => writeText(el, 'itemClassName', 'new-item'), 'new-item'],
      ['syncLocation', () => clickSwitch(el, 'syncLocation'), true],
      ['primaryField', () => writeText(el, 'primaryField', 'uid'), 'uid'],
      ['keepItemSelectionOnPageChange', () => clickSwitch(el, 'keepItemSelectionOnPageChange'), true],
      ['strictMode', () => clickSwitch(el, 'strictMode'), true],
      ['maxTagCount', () => writeNumber(el, 'maxTagCount', 3), 3],
      ['overflowTagPopover', () => writeJson(el, 'overflowTagPopover', { placement: 'top' }), { placement: 'top' }],
      ['popOverContainerSelector', () => writeText(el, 'popOverContainerSelector', '#new-pop'), '#new-pop'],
      ['childrenColumnName', () => writeText(el, 'childrenColumnName', 'kids'), 'kids'],
      ['expandConfig', () => writeJson(el, 'expandConfig', { expand: 'all', accordion: true }), { expand: 'all', accordion: true }],
      ['name', () => writeText(el, 'name', 'newCrud'), 'newCrud'],
      ['bulkActions', () => writeJson(el, 'bulkActions', [{ type: 'button', label: '新批量' }]), [{ type: 'button', label: '新批量' }]],
      ['itemAction', () => writeJson(el, 'itemAction', { actionType: 'toast', msg: '新行点击' }), { actionType: 'toast', msg: '新行点击' }],
      ['enlargeWithGallary', () => clickSwitch(el, 'enlargeWithGallary'), false],
    ]
    expect(generalSteps).toHaveLength(23)
    for (const [field, run, expected] of generalSteps) {
      await writeAndUndoRedo(m, field, run, expected, `crud.${field}`)
    }
    // selectable 放最后，避免 hiddenOn 隐藏依赖它的字段。
    await writeAndUndoRedo(m, 'selectable', () => clickSwitch(el, 'selectable'), false, 'crud.selectable')

    await switchRightTab(el, 'api')
    const apiSteps: Step[] = [
      ['api', () => writeText(el, 'api', '/api/new-list'), '/api/new-list'],
      ['source', () => writeText(el, 'source', '${rows}'), '${rows}'],
      ['quickSaveApi', () => writeText(el, 'quickSaveApi', '/api/new-save'), '/api/new-save'],
      ['quickSaveItemApi', () => writeText(el, 'quickSaveItemApi', '/api/new-save-item'), '/api/new-save-item'],
      ['saveImmediately', () => clickSwitch(el, 'saveImmediately'), true],
      ['hideQuickSaveBtn', () => clickSwitch(el, 'hideQuickSaveBtn'), true],
      ['reload', () => writeText(el, 'reload', 'otherCrud'), 'otherCrud'],
      ['messages', () => writeJson(el, 'messages', { quickSaveSuccess: '新保存成功' }), { quickSaveSuccess: '新保存成功' }],
      ['loadingConfig', () => writeJson(el, 'loadingConfig', { show: false }), { show: false }],
      ['loadDataOnce', () => clickSwitch(el, 'loadDataOnce'), true],
      ['loadDataOnceFetchOnFilter', () => clickSwitch(el, 'loadDataOnceFetchOnFilter'), false],
      ['matchFunc', () => writeText(el, 'matchFunc', 'items.filter(i => i.id > 1)'), 'items.filter(i => i.id > 1)'],
      ['perPage', () => writeNumber(el, 'perPage', 25), 25],
      ['perPageAvailable', () => writeText(el, 'perPageAvailable', '5, 10, 25'), [5, 10, 25]],
      [
        'loadMoreProps',
        () => writeJson(el, 'loadMoreProps', { showIcon: false, contentText: { contentdown: '更多' } }),
        { showIcon: false, contentText: { contentdown: '更多' } },
      ],
      ['dataAppendTo', () => chooseSelectOption(el, 'dataAppendTo', '顶部'), 'top'],
    ]
    expect(apiSteps).toHaveLength(16)
    for (const [field, run, expected] of apiSteps) {
      await writeAndUndoRedo(m, field, run, expected, `crud.${field}`)
    }

    await switchRightTab(el, 'appearance')
    const appearanceSteps: Step[] = [
      ['mode', () => chooseSelectOption(el, 'mode', '卡片'), 'cards'],
      ['card', () => writeJson(el, 'card', { title: '新卡片' }), { title: '新卡片' }],
      ['listItem', () => writeJson(el, 'listItem', { title: '新列表' }), { title: '新列表' }],
      ['alwaysShowPagination', () => clickSwitch(el, 'alwaysShowPagination'), true],
      ['columnsTogglable', () => writeText(el, 'columnsTogglable', 'false'), false],
      ['headerToolbar', () => writeJson(el, 'headerToolbar', [{ type: 'button', label: '新增' }]), [{ type: 'button', label: '新增' }]],
      ['footerToolbar', () => writeJson(el, 'footerToolbar', ['statistics']), ['statistics']],
      ['headerToolbarClassName', () => writeText(el, 'headerToolbarClassName', 'new-ht'), 'new-ht'],
      ['footerToolbarClassName', () => writeText(el, 'footerToolbarClassName', 'new-ft'), 'new-ft'],
      ['headingClassName', () => writeText(el, 'headingClassName', 'new-heading'), 'new-heading'],
      ['tableClassName', () => writeText(el, 'tableClassName', 'new-table'), 'new-table'],
      ['headerClassName', () => writeText(el, 'headerClassName', 'new-header'), 'new-header'],
      ['footerClassName', () => writeText(el, 'footerClassName', 'new-footer'), 'new-footer'],
      ['toolbarClassName', () => writeText(el, 'toolbarClassName', 'new-toolbar'), 'new-toolbar'],
    ]
    expect(appearanceSteps).toHaveLength(14)
    for (const [field, run, expected] of appearanceSteps) {
      await writeAndUndoRedo(m, field, run, expected, `crud.${field}`)
    }

    await switchRightTab(el, 'other')
    const otherSteps: Step[] = [
      ['labelField', () => writeText(el, 'labelField', 'name'), 'name'],
      ['valueField', () => writeText(el, 'valueField', 'id'), 'id'],
    ]
    for (const [field, run, expected] of otherSteps) {
      await writeAndUndoRedo(m, field, run, expected, `crud.${field}`)
    }
    expect(23 + 1 + 16 + 14 + 2).toBe(56)
    expect(clone(cleanNodeSourceValue(m.schema))).toEqual(clone(initial))
  }, 240000)

  it('never writes default values when opening panels and preserves explicit falsy values or unknown enums', async () => {
    const bare: SchemaObject = { type: 'crud', id: 'crud-default-1', columns: [{ name: 'id', label: 'ID' }] }
    const mounted = await mountBl01Editor(bare)
    for (const tab of ['general', 'api', 'appearance', 'events', 'other'] as const) {
      await switchRightTab(mounted.el, tab)
    }
    expect(clone(cleanNodeSourceValue(mounted.manager().schema))).toEqual(clone(bare))
    expect(mounted.manager().canUndo).toBe(false)

    const explicit: SchemaObject = {
      type: 'crud',
      id: 'crud-falsy-1',
      columns: [{ name: 'id', label: 'ID' }],
      mode: 'legacy-mode',
      selectable: false,
      multiple: false,
      checkAll: false,
      filterDefaultVisible: false,
      loadDataOnceFetchOnFilter: false,
      enlargeWithGallary: false,
      saveImmediately: false,
      perPage: 0,
      maxTagCount: 0,
      primaryField: '',
      columnsTogglable: false,
      filterTogglable: false,
      dataAppendTo: 'legacy-append',
      expandConfig: null,
      messages: null,
    }
    const mounted2 = await mountBl01Editor(explicit)
    const m2 = mounted2.manager()
    for (const tab of ['general', 'api', 'appearance', 'events', 'other'] as const) {
      await switchRightTab(mounted2.el, tab)
    }
    expect(clone(cleanNodeSourceValue(m2.schema))).toEqual(clone(explicit))
    expect(m2.canUndo).toBe(false)
    await switchRightTab(mounted2.el, 'general')
    await writeText(mounted2.el, 'title', '临时')
    m2.undo()
    await flush()
    expect(clone(cleanNodeSourceValue(m2.schema))).toEqual(clone(explicit))
  }, 120000)
})
