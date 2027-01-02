// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  openReadonlySourceAndParseYaml,
  setInputValue,
  setTextareaValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { shouldRunFullUndoRedo } from './test-undo-sampler'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () =>
  (await import('./b-editor-code-highlight-fixtures')).bEditorCodeHighlightMock(),
)

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T

type FieldCase =
  | { kind: 'text'; name: string; value: string; expect: unknown }
  | { kind: 'json'; name: string; value: unknown; expect: unknown }
  | { kind: 'switch'; name: string; expect: boolean }
  | { kind: 'select'; name: string; option: string; expect: unknown }

function textareaOf(el: HTMLElement, field: string): HTMLTextAreaElement {
  const item = fieldItems(el, field)[0]
  const textarea = item?.querySelector<HTMLTextAreaElement>('textarea')
  if (!textarea) throw new Error(`JSON field not found: ${field}`)
  return textarea
}

async function writeJson(el: HTMLElement, field: string, value: unknown) {
  await setTextareaValue(textareaOf(el, field), JSON.stringify(value))
}

async function writeText(el: HTMLElement, field: string, value: string) {
  await setInputValue(fieldInput(el, field), value)
}

function panelFieldCount(el: HTMLElement, name: string): number {
  return (
    fieldItems(el, name).length +
    el.querySelectorAll(`[data-contract-readonly][data-field-name="${name}"]`).length
  )
}

function propNames(type: string): string[] {
  const lookup = ns.getComponentContract(type)
  if (lookup.status !== 'found') throw new Error(`contract missing: ${type}`)
  return (lookup.contract.properties || []).map((prop) => prop.name)
}

function eventNames(type: string): string[] {
  const lookup = ns.getComponentContract(type)
  if (lookup.status !== 'found') throw new Error(`contract missing: ${type}`)
  return (lookup.contract.events || []).map((event) => event.eventName)
}

async function setupUnit(initial: SchemaObject) {
  const type = String(initial.type)
  const { el, manager } = await mountBl01Editor({ type: 'form', actions: [], body: [clone(initial)] })
  const m = manager()
  const node = () => (m.schema.body as SchemaObject[])[0]
  const initialClean = clone(cleanNodeSourceValue({ type: 'form', actions: [], body: [clone(initial)] }))
  expect(clone(cleanNodeSourceValue(m.schema))).toEqual(initialClean)
  m.setActiveId(String(node().$$id || ''))
  await flush(8)
  await switchRightTab(el, 'properties')
  await flush(4)
  expect(clone(cleanNodeSourceValue(m.schema)), 'opening panel writes nothing').toEqual(initialClean)
  expect(m.getPropertyContractDiagnostics()).toEqual([])
  expect(m.getStyleContractDiagnostics()).toEqual([])
  expect(m.getEventContractDiagnostics()).toEqual([])
  const missing: string[] = []
  for (const name of propNames(type)) {
    const count = panelFieldCount(el, name)
    if (count !== 1) missing.push(`${name}:${count}`)
  }
  expect(missing, `${type} fields in real panel`).toEqual([])
  expect(m.getPluginProperties(type)?.map((prop) => prop.name)).toEqual(propNames(type))
  expect(m.getPluginStyles(type)).toEqual([])
  expect(m.canUndo).toBe(false)

  const assertWrite = async (field: string, run: () => Promise<void>, expected: unknown) => {
    const before = clone(cleanNodeSourceValue(m.schema)) as SchemaObject
    const beforeNode = clone(cleanNodeSourceValue(node())) as Record<string, unknown>
    const beforeKey = field in beforeNode
    await run()
    expect(node()[field], `${type}.${field} write`).toEqual(expected)
    const expectedNode = clone(beforeNode)
    expectedNode[field] = expected
    expect(clone(cleanNodeSourceValue(node())), `${type}.${field} only target`).toEqual(expectedNode)
    const expectedSchema = clone(before)
    ;(expectedSchema.body as SchemaObject[])[0] = expectedNode
    const after = clone(cleanNodeSourceValue(m.schema)) as SchemaObject
    expect(after, `${type}.${field} schema`).toEqual(expectedSchema)
    if (shouldRunFullUndoRedo(m)) {
      m.undo()
      await flush(6)
      const afterUndo = clone(cleanNodeSourceValue(m.schema)) as SchemaObject
      expect(afterUndo, `${type}.${field} undo`).toEqual(before)
      if (beforeKey) expect(field in (((afterUndo.body as SchemaObject[])[0] || {}) as Record<string, unknown>)).toBe(true)
      m.redo()
      await flush(6)
      expect(clone(cleanNodeSourceValue(m.schema)), `${type}.${field} redo`).toEqual(expectedSchema)
      m.undo()
      await flush(6)
      expect(clone(cleanNodeSourceValue(m.schema)), `${type}.${field} undo again`).toEqual(before)
    } else {
      m.undo()
      await flush(6)
      expect(clone(cleanNodeSourceValue(m.schema)), `${type}.${field} undo again`).toEqual(before)
    }
  }

  const applyCase = async (item: FieldCase) => {
    if (item.kind === 'text') await assertWrite(item.name, () => writeText(el, item.name, item.value), item.expect)
    else if (item.kind === 'json') await assertWrite(item.name, () => writeJson(el, item.name, item.value), item.expect)
    else if (item.kind === 'switch') await assertWrite(item.name, () => clickSwitch(el, item.name), item.expect)
    else await assertWrite(item.name, () => chooseSelectOption(el, item.name, item.option), item.expect)
  }

  const assertEventsMenu = async () => {
    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((item) => item.name), `${type} events`).toEqual(eventNames(type))
    expect(new Set(menu.map((item) => item.name)).size, `${type} duplicates`).toBe(menu.length)
    expect(menu.every((item) => item.label && !/^[A-Za-z]+\./.test(item.label)), `${type} labels`).toBe(true)
    await switchRightTab(el, 'properties')
  }

  return { el, m, node, initialClean, assertWrite, applyCase, assertEventsMenu }
}

const unknownSchema = (prefix: string) => ({
  [`unknown${prefix}`]: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
  [`unknown${prefix}Enum`]: `legacy-${prefix.toLowerCase()}-value`,
  themeCss: { [`unknown${prefix}Theme`]: { color: 'navy' } },
  wrapperCustomStyle: { [`.keep-${prefix.toLowerCase()}`]: { padding: '1px' } },
})

describe('B-Combo real VamisEditor writeback, undo/redo and unknown fidelity', () => {
  it('combo: writes all own controls, keeps unknowns and readonly validations source', async () => {
    const initial: SchemaObject = {
      type: 'combo',
      id: 'combo-write-1',
      name: 'items',
      label: '组合',
      description: '旧说明',
      placeholder: '旧占位',
      items: [{ type: 'input-text', name: 'label', label: '名称' }],
      columns: [],
      conditions: [],
      scaffold: { label: '新行' },
      addable: true,
      removable: true,
      draggable: false,
      minLength: 0,
      maxLength: 0,
      deleteApi: '/api/combo/delete',
      deleteConfirmText: '旧确认',
      multiple: false,
      flat: false,
      joinValues: false,
      delimiter: ',',
      draggableTip: '旧提示',
      addButtonText: '添加',
      addButtonClassName: 'old-add',
      addattop: false,
      nullable: false,
      tabsMode: false,
      tabsStyle: 'line',
      tabsLabelTpl: '${index}',
      lazyLoad: false,
      multiLine: false,
      noBorder: false,
      perPage: 5,
      typeSwitchable: true,
      canAccessSuperData: false,
      strictMode: true,
      syncFields: ['title'],
      syncDefaultValue: true,
      subFormMode: 'normal',
      subFormHorizontal: { left: 6 },
      itemClassName: 'old-item',
      itemsWrapperClassName: 'old-items',
      formClassName: 'old-form',
      mobileUI: false,
      deleteBtn: { type: 'button', label: '移除' },
      addBtn: { type: 'button', label: '新增行' },
      validations: [{ rule: 'required', message: '必填' }],
      ...unknownSchema('Combo'),
      onEvent: { customComboEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-COMBO' }] } },
    }
    const { el, node, applyCase, assertWrite, assertEventsMenu } = await setupUnit(initial)
    await assertWrite('name', () => writeText(el, 'name', 'rows'), 'rows')
    await assertWrite('label', () => writeText(el, 'label', '多行组合'), '多行组合')
    await assertWrite('description', () => writeText(el, 'description', '新说明'), '新说明')
    await assertWrite('placeholder', () => writeText(el, 'placeholder', '新占位'), '新占位')
    const cases: FieldCase[] = [
      { kind: 'json', name: 'items', value: [{ type: 'input-text', name: 'title' }], expect: [{ type: 'input-text', name: 'title' }] },
      { kind: 'json', name: 'columns', value: [{ type: 'input-text', name: 'title', label: '标题' }], expect: [{ type: 'input-text', name: 'title', label: '标题' }] },
      { kind: 'json', name: 'conditions', value: [{ label: 'A', test: '${a === 1}', items: [{ type: 'input-text', name: 'a' }] }], expect: [{ label: 'A', test: '${a === 1}', items: [{ type: 'input-text', name: 'a' }] }] },
      { kind: 'json', name: 'scaffold', value: { label: '默认' }, expect: { label: '默认' } },
      { kind: 'switch', name: 'addable', expect: false },
      { kind: 'switch', name: 'removable', expect: false },
      { kind: 'switch', name: 'draggable', expect: true },
      { kind: 'text', name: 'minLength', value: '2', expect: 2 },
      { kind: 'text', name: 'maxLength', value: '4', expect: 4 },
      { kind: 'text', name: 'deleteApi', value: '/api/combo/delete2', expect: '/api/combo/delete2' },
      { kind: 'text', name: 'deleteConfirmText', value: '确定删除？', expect: '确定删除？' },
      { kind: 'switch', name: 'multiple', expect: true },
      { kind: 'switch', name: 'flat', expect: true },
      { kind: 'switch', name: 'joinValues', expect: true },
      { kind: 'text', name: 'delimiter', value: '|', expect: '|' },
      { kind: 'text', name: 'draggableTip', value: '拖拽', expect: '拖拽' },
      { kind: 'text', name: 'addButtonText', value: '新增', expect: '新增' },
      { kind: 'text', name: 'addButtonClassName', value: 'new-add', expect: 'new-add' },
      { kind: 'switch', name: 'addattop', expect: true },
      { kind: 'switch', name: 'nullable', expect: true },
      { kind: 'switch', name: 'tabsMode', expect: true },
      { kind: 'select', name: 'tabsStyle', option: '卡片', expect: 'card' },
      { kind: 'text', name: 'tabsLabelTpl', value: '标签${index}', expect: '标签${index}' },
      { kind: 'switch', name: 'lazyLoad', expect: true },
      { kind: 'switch', name: 'multiLine', expect: true },
      { kind: 'switch', name: 'noBorder', expect: true },
      { kind: 'text', name: 'perPage', value: '3', expect: 3 },
      { kind: 'switch', name: 'typeSwitchable', expect: false },
      { kind: 'switch', name: 'canAccessSuperData', expect: true },
      { kind: 'switch', name: 'strictMode', expect: false },
      { kind: 'json', name: 'syncFields', value: ['a', 'b'], expect: ['a', 'b'] },
      { kind: 'switch', name: 'syncDefaultValue', expect: false },
      { kind: 'select', name: 'subFormMode', option: '水平', expect: 'horizontal' },
      { kind: 'json', name: 'subFormHorizontal', value: { left: 8, right: 4 }, expect: { left: 8, right: 4 } },
      { kind: 'text', name: 'itemClassName', value: 'new-item', expect: 'new-item' },
      { kind: 'text', name: 'itemsWrapperClassName', value: 'new-items', expect: 'new-items' },
      { kind: 'text', name: 'formClassName', value: 'new-form', expect: 'new-form' },
      { kind: 'switch', name: 'mobileUI', expect: true },
      { kind: 'json', name: 'deleteBtn', value: { type: 'button', label: '删除' }, expect: { type: 'button', label: '删除' } },
      { kind: 'json', name: 'addBtn', value: { type: 'button', label: '加点' }, expect: { type: 'button', label: '加点' } },
      { kind: 'switch', name: 'required', expect: true },
      { kind: 'switch', name: 'disabled', expect: true },
      { kind: 'switch', name: 'visible', expect: false },
    ]
    for (const item of cases) await applyCase(item)

    const readonly = el.querySelector<HTMLElement>('[data-contract-readonly][data-field-name="validations"]')
    expect(readonly).toBeTruthy()
    const sourceDoc = await openReadonlySourceAndParseYaml(el, 'validations')
    expect(sourceDoc.validations).toEqual([{ rule: 'required', message: '必填' }])
    const cleaned = cleanNodeSourceValue(node()) as Record<string, unknown>
    expect(cleaned.unknownCombo).toEqual(initial.unknownCombo)
    expect(cleaned.unknownComboEnum).toBe('legacy-combo-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(cleaned.onEvent).toEqual(initial.onEvent)
    await assertEventsMenu()
  }, 300000)

  it('input-table: writes all own controls, keeps unknowns and readonly validations source', async () => {
    const initial: SchemaObject = {
      type: 'input-table',
      id: 'input-table-write-1',
      name: 'list',
      label: '表格',
      description: '旧说明',
      placeholder: '旧占位',
      columns: [{ name: 'name', label: '名称' }],
      items: [],
      scaffold: { name: '' },
      addable: false,
      removable: false,
      draggable: false,
      minLength: 0,
      maxLength: 0,
      deleteApi: '/api/table/delete',
      deleteConfirmText: '旧确认',
      editable: false,
      needConfirm: true,
      copyable: false,
      copyData: { name: '${name}' },
      copyBtnLabel: '复制',
      copyBtnIcon: 'copy',
      showCopyBtn: true,
      addBtnLabel: '新增',
      addBtnIcon: 'plus',
      editBtnLabel: '编辑',
      editBtnIcon: 'pencil',
      updateBtnLabel: '保存',
      updateBtnIcon: 'check',
      deleteBtnLabel: '删除',
      deleteBtnIcon: 'minus',
      confirmBtnLabel: '确定',
      confirmBtnIcon: 'check',
      cancelBtnLabel: '取消',
      cancelBtnIcon: 'close',
      showIndex: false,
      resizable: true,
      showTableAddBtn: true,
      showFooterAddBtn: true,
      footerAddBtn: { type: 'button', label: '底部新增' },
      childrenAddable: false,
      childrenColumnName: 'children',
      subAddBtnLabel: '子新增',
      subAddBtnIcon: 'sub-plus',
      addApi: '/api/table/add',
      updateApi: '/api/table/update',
      perPage: 5,
      deferApi: '/api/table/defer',
      itemDraggableOn: '${true}',
      matchFunc: 'items => items',
      tableLayout: 'auto',
      toolbarClassName: 'old-tb',
      rowClassName: 'old-row',
      rowClassNameExpr: '${true}',
      valueField: 'id',
      resetValue: [],
      strictMode: true,
      canAccessSuperData: false,
      validations: [{ rule: 'required', message: '必填' }],
      ...unknownSchema('InputTable'),
      onEvent: { customInputTableEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-TABLE' }] } },
    }
    const { el, node, applyCase, assertWrite, assertEventsMenu } = await setupUnit(initial)
    await assertWrite('name', () => writeText(el, 'name', 'rows'), 'rows')
    await assertWrite('label', () => writeText(el, 'label', '明细表'), '明细表')
    await assertWrite('description', () => writeText(el, 'description', '新说明'), '新说明')
    await assertWrite('placeholder', () => writeText(el, 'placeholder', '新占位'), '新占位')
    const cases: FieldCase[] = [
      { kind: 'json', name: 'items', value: [{ name: 'title' }], expect: [{ name: 'title' }] },
      { kind: 'json', name: 'scaffold', value: { name: 'x' }, expect: { name: 'x' } },
      { kind: 'switch', name: 'addable', expect: true },
      { kind: 'switch', name: 'removable', expect: true },
      { kind: 'switch', name: 'draggable', expect: true },
      { kind: 'text', name: 'minLength', value: '1', expect: 1 },
      { kind: 'text', name: 'maxLength', value: '5', expect: 5 },
      { kind: 'text', name: 'deleteApi', value: '/api/table/delete2', expect: '/api/table/delete2' },
      { kind: 'text', name: 'deleteConfirmText', value: '确定？', expect: '确定？' },
      { kind: 'switch', name: 'editable', expect: true },
      { kind: 'switch', name: 'needConfirm', expect: false },
      { kind: 'switch', name: 'copyable', expect: true },
      { kind: 'json', name: 'copyData', value: { name: '${name}' }, expect: { name: '${name}' } },
      { kind: 'text', name: 'copyBtnLabel', value: '复制2', expect: '复制2' },
      { kind: 'text', name: 'copyBtnIcon', value: 'copy2', expect: 'copy2' },
      { kind: 'switch', name: 'showCopyBtn', expect: false },
      { kind: 'text', name: 'addBtnLabel', value: '新增2', expect: '新增2' },
      { kind: 'text', name: 'addBtnIcon', value: 'plus2', expect: 'plus2' },
      { kind: 'text', name: 'editBtnLabel', value: '编辑2', expect: '编辑2' },
      { kind: 'text', name: 'editBtnIcon', value: 'pencil2', expect: 'pencil2' },
      { kind: 'text', name: 'updateBtnLabel', value: '保存2', expect: '保存2' },
      { kind: 'text', name: 'updateBtnIcon', value: 'check2', expect: 'check2' },
      { kind: 'text', name: 'deleteBtnLabel', value: '删除2', expect: '删除2' },
      { kind: 'text', name: 'deleteBtnIcon', value: 'minus2', expect: 'minus2' },
      { kind: 'text', name: 'confirmBtnLabel', value: '确定2', expect: '确定2' },
      { kind: 'text', name: 'confirmBtnIcon', value: 'check3', expect: 'check3' },
      { kind: 'text', name: 'cancelBtnLabel', value: '取消2', expect: '取消2' },
      { kind: 'text', name: 'cancelBtnIcon', value: 'close2', expect: 'close2' },
      { kind: 'switch', name: 'showIndex', expect: true },
      { kind: 'switch', name: 'resizable', expect: false },
      { kind: 'switch', name: 'showTableAddBtn', expect: false },
      { kind: 'switch', name: 'showFooterAddBtn', expect: false },
      { kind: 'json', name: 'footerAddBtn', value: { type: 'button', label: '底部新增2' }, expect: { type: 'button', label: '底部新增2' } },
      { kind: 'switch', name: 'childrenAddable', expect: true },
      { kind: 'text', name: 'childrenColumnName', value: 'kids', expect: 'kids' },
      { kind: 'text', name: 'subAddBtnLabel', value: '子新增2', expect: '子新增2' },
      { kind: 'text', name: 'subAddBtnIcon', value: 'sub-plus2', expect: 'sub-plus2' },
      { kind: 'text', name: 'addApi', value: '/api/table/add2', expect: '/api/table/add2' },
      { kind: 'text', name: 'updateApi', value: '/api/table/update2', expect: '/api/table/update2' },
      { kind: 'text', name: 'perPage', value: '2', expect: 2 },
      { kind: 'text', name: 'deferApi', value: '/api/table/defer2', expect: '/api/table/defer2' },
      { kind: 'text', name: 'itemDraggableOn', value: '${row.id > 0}', expect: '${row.id > 0}' },
      { kind: 'text', name: 'matchFunc', value: 'items => items', expect: 'items => items' },
      { kind: 'select', name: 'tableLayout', option: '固定', expect: 'fixed' },
      { kind: 'text', name: 'toolbarClassName', value: 'new-tb', expect: 'new-tb' },
      { kind: 'text', name: 'rowClassName', value: 'new-row', expect: 'new-row' },
      { kind: 'text', name: 'rowClassNameExpr', value: '${row.id > 1}', expect: '${row.id > 1}' },
      { kind: 'text', name: 'valueField', value: 'id', expect: 'id' },
      { kind: 'json', name: 'resetValue', value: [{ name: 'x' }], expect: [{ name: 'x' }] },
      { kind: 'switch', name: 'strictMode', expect: false },
      { kind: 'switch', name: 'canAccessSuperData', expect: true },
      { kind: 'switch', name: 'required', expect: true },
      { kind: 'switch', name: 'disabled', expect: true },
      { kind: 'switch', name: 'visible', expect: false },
    ]
    for (const item of cases) await applyCase(item)

    const readonly = el.querySelector<HTMLElement>('[data-contract-readonly][data-field-name="validations"]')
    expect(readonly).toBeTruthy()
    const sourceDoc = await openReadonlySourceAndParseYaml(el, 'validations')
    expect(sourceDoc.validations).toEqual([{ rule: 'required', message: '必填' }])
    const cleaned = cleanNodeSourceValue(node()) as Record<string, unknown>
    expect(cleaned.unknownInputTable).toEqual(initial.unknownInputTable)
    expect(cleaned.unknownInputTableEnum).toBe('legacy-inputtable-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(cleaned.onEvent).toEqual(initial.onEvent)
    await assertEventsMenu()
  }, 300000)

  it('wizard: writes all own controls, keeps unknowns and unknown enum values', async () => {
    const initial: SchemaObject = {
      type: 'wizard',
      id: 'wizard-write-1',
      name: 'flow',
      steps: [{ title: '第一步', body: [{ type: 'input-text', name: 'a' }] }],
      mode: 'horizontal',
      startStep: 1,
      initApi: '/api/wizard/init',
      initFetch: false,
      initFetchOn: '${true}',
      api: '/api/wizard/finish',
      target: 'target1',
      redirect: '/done',
      reload: 'window',
      wrapWithPanel: true,
      actionPrevLabel: '旧上一步',
      actionNextLabel: '旧下一步',
      actionNextSaveLabel: '旧保存',
      actionFinishLabel: '旧完成',
      actionClassName: 'old-act',
      stepsClassName: 'old-steps',
      stepClassName: 'old-step',
      bodyClassName: 'old-body',
      footerClassName: 'old-footer',
      ...unknownSchema('Wizard'),
      onEvent: { customWizardEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-WIZARD' }] } },
    }
    const { el, node, applyCase, assertEventsMenu } = await setupUnit(initial)
    const cases: FieldCase[] = [
      { kind: 'json', name: 'steps', value: [{ title: '第一步', body: [{ type: 'input-text', name: 'a' }] }], expect: [{ title: '第一步', body: [{ type: 'input-text', name: 'a' }] }] },
      { kind: 'select', name: 'mode', option: '垂直', expect: 'vertical' },
      { kind: 'text', name: 'startStep', value: '2', expect: 2 },
      { kind: 'text', name: 'initApi', value: '/api/wizard/init2', expect: '/api/wizard/init2' },
      { kind: 'switch', name: 'initFetch', expect: true },
      { kind: 'text', name: 'initFetchOn', value: '${step === 1}', expect: '${step === 1}' },
      { kind: 'text', name: 'api', value: '/api/wizard/finish2', expect: '/api/wizard/finish2' },
      { kind: 'text', name: 'target', value: 'target2', expect: 'target2' },
      { kind: 'text', name: 'redirect', value: '/finish', expect: '/finish' },
      { kind: 'text', name: 'reload', value: 'list', expect: 'list' },
      { kind: 'text', name: 'name', value: 'flow2', expect: 'flow2' },
      { kind: 'switch', name: 'wrapWithPanel', expect: false },
      { kind: 'text', name: 'actionPrevLabel', value: '后退', expect: '后退' },
      { kind: 'text', name: 'actionNextLabel', value: '前进', expect: '前进' },
      { kind: 'text', name: 'actionNextSaveLabel', value: '保存', expect: '保存' },
      { kind: 'text', name: 'actionFinishLabel', value: '结束', expect: '结束' },
      { kind: 'text', name: 'actionClassName', value: 'new-act', expect: 'new-act' },
      { kind: 'text', name: 'stepsClassName', value: 'new-steps', expect: 'new-steps' },
      { kind: 'text', name: 'stepClassName', value: 'new-step', expect: 'new-step' },
      { kind: 'text', name: 'bodyClassName', value: 'new-body', expect: 'new-body' },
      { kind: 'text', name: 'footerClassName', value: 'new-footer', expect: 'new-footer' },
    ]
    for (const item of cases) await applyCase(item)
    const cleaned = cleanNodeSourceValue(node()) as Record<string, unknown>
    expect(cleaned.unknownWizard).toEqual(initial.unknownWizard)
    expect(cleaned.unknownWizardEnum).toBe('legacy-wizard-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(cleaned.onEvent).toEqual(initial.onEvent)
    await assertEventsMenu()
  }, 300000)

  it('never writes defaultValue hints on open and preserves explicit falsy/empty values', async () => {
    const bareSchemas: SchemaObject[] = [
      { type: 'combo', id: 'combo-default-1' },
      { type: 'input-table', id: 'input-table-default-1' },
      { type: 'wizard', id: 'wizard-default-1' },
    ]
    for (const bare of bareSchemas) {
      const { el, manager } = await mountBl01Editor({ type: 'form', actions: [], body: [clone(bare)] })
      const m = manager()
      const node = () => (m.schema.body as SchemaObject[])[0]
      m.setActiveId(String(node().$$id || ''))
      await flush(8)
      for (const tab of ['properties', 'appearance', 'events'] as const) {
        await switchRightTab(el, tab)
      }
      expect(clone(cleanNodeSourceValue(m.schema))).toEqual({ type: 'form', actions: [], body: [clone(bare)] })
      expect(m.canUndo).toBe(false)
      expect(m.getPropertyContractDiagnostics()).toEqual([])
    }

    const explicit: SchemaObject[] = [
      {
        type: 'combo',
        id: 'combo-falsy-1',
        name: '',
        addable: false,
        removable: false,
        multiple: false,
        typeSwitchable: false,
        strictMode: false,
        syncDefaultValue: false,
        minLength: 0,
        maxLength: 0,
        perPage: 0,
        addButtonText: '',
        deleteConfirmText: '',
        unknownComboEnum: 'legacy-combo-enum',
        themeCss: { unknownComboTheme: { color: 'navy' } },
        wrapperCustomStyle: { '.keep-combo': { padding: '1px' } },
        onEvent: { customCombo: { actions: [{ actionType: 'toast', msg: 'KEEP-COMBO' }] } },
      },
      {
        type: 'input-table',
        id: 'input-table-falsy-1',
        needConfirm: false,
        resizable: false,
        showCopyBtn: false,
        showTableAddBtn: false,
        showFooterAddBtn: false,
        strictMode: false,
        minLength: 0,
        maxLength: 0,
        perPage: 0,
        childrenColumnName: '',
        unknownInputTableEnum: 'legacy-inputtable-enum',
        themeCss: { unknownInputTableTheme: { color: 'navy' } },
        wrapperCustomStyle: { '.keep-input-table': { padding: '1px' } },
        onEvent: { customTable: { actions: [{ actionType: 'toast', msg: 'KEEP-TABLE' }] } },
      },
      {
        type: 'wizard',
        id: 'wizard-falsy-1',
        wrapWithPanel: false,
        initFetch: false,
        mode: 'legacy-mode',
        startStep: 0,
        actionPrevLabel: '',
        unknownWizardEnum: 'legacy-wizard-enum',
        themeCss: { unknownWizardTheme: { color: 'navy' } },
        wrapperCustomStyle: { '.keep-wizard': { padding: '1px' } },
        onEvent: { customWizard: { actions: [{ actionType: 'toast', msg: 'KEEP-WIZARD' }] } },
      },
    ]
    for (const schema of explicit) {
      const { el, manager } = await mountBl01Editor({ type: 'form', actions: [], body: [clone(schema)] })
      const m = manager()
      const node = () => (m.schema.body as SchemaObject[])[0]
      m.setActiveId(String(node().$$id || ''))
      await flush(8)
      for (const tab of ['properties', 'appearance', 'events'] as const) {
        await switchRightTab(el, tab)
      }
      expect(clone(cleanNodeSourceValue(m.schema))).toEqual({ type: 'form', actions: [], body: [clone(schema)] })
      expect(m.canUndo).toBe(false)
      const cleaned = cleanNodeSourceValue(node()) as Record<string, unknown>
      for (const [key, value] of Object.entries(schema)) {
        if (key === '$$id') continue
        expect(cleaned[key], `${String(schema.type)}.${key}`).toEqual(value)
      }
    }
  }, 300000)
})
