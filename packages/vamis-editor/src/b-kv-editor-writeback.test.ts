// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import {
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
    else await assertWrite(item.name, () => clickSwitch(el, item.name), item.expect)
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

describe('B-KV real VamisEditor writeback, undo/redo and unknown fidelity', () => {
  it('input-kv: writes all own controls, keeps unknowns and readonly validations source', async () => {
    const initial: SchemaObject = {
      type: 'input-kv',
      id: 'input-kv-write-1',
      name: 'kv',
      label: '键值对',
      description: '旧说明',
      placeholder: '旧占位',
      value: { a: '1' },
      scaffold: { key: 'k', value: 'v' },
      addable: true,
      removable: true,
      draggable: true,
      minLength: 0,
      maxLength: 10,
      deleteApi: '/api/kv/delete',
      deleteConfirmText: '旧确认',
      addButtonText: '添加',
      addButtonClassName: 'old-add',
      draggableTip: '旧提示',
      itemClassName: 'old-item',
      itemsWrapperClassName: 'old-items',
      valueType: 'input-text',
      keyPlaceholder: '旧键',
      valuePlaceholder: '旧值',
      keySchema: { type: 'select', options: ['a'] },
      valueSchema: { type: 'input-number' },
      defaultValue: '1.0',
      autoParseJSON: true,
      validations: [{ rule: 'required', message: '必填' }],
      ...unknownSchema('Kv'),
      onEvent: { customKvEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-KV' }] } },
    }
    const { el, node, applyCase, assertWrite, assertEventsMenu } = await setupUnit(initial)
    await assertWrite('name', () => writeText(el, 'name', 'kv2'), 'kv2')
    await assertWrite('label', () => writeText(el, 'label', '键值对2'), '键值对2')
    await assertWrite('description', () => writeText(el, 'description', '新说明'), '新说明')
    await assertWrite('placeholder', () => writeText(el, 'placeholder', '新占位'), '新占位')
    const cases: FieldCase[] = [
      { kind: 'json', name: 'value', value: { a: '2', b: 3 }, expect: { a: '2', b: 3 } },
      { kind: 'json', name: 'scaffold', value: { key: 'n', value: 'v2' }, expect: { key: 'n', value: 'v2' } },
      { kind: 'switch', name: 'addable', expect: false },
      { kind: 'switch', name: 'removable', expect: false },
      { kind: 'switch', name: 'draggable', expect: false },
      { kind: 'text', name: 'minLength', value: '2', expect: 2 },
      { kind: 'text', name: 'maxLength', value: '5', expect: 5 },
      { kind: 'text', name: 'deleteApi', value: '/api/kv/delete2', expect: '/api/kv/delete2' },
      { kind: 'text', name: 'deleteConfirmText', value: '确定删除？', expect: '确定删除？' },
      { kind: 'text', name: 'addButtonText', value: '新增', expect: '新增' },
      { kind: 'text', name: 'addButtonClassName', value: 'new-add', expect: 'new-add' },
      { kind: 'text', name: 'draggableTip', value: '拖拽', expect: '拖拽' },
      { kind: 'text', name: 'itemClassName', value: 'new-item', expect: 'new-item' },
      { kind: 'text', name: 'itemsWrapperClassName', value: 'new-items', expect: 'new-items' },
      { kind: 'text', name: 'valueType', value: 'input-number', expect: 'input-number' },
      { kind: 'text', name: 'keyPlaceholder', value: '新键', expect: '新键' },
      { kind: 'text', name: 'valuePlaceholder', value: '新值', expect: '新值' },
      { kind: 'json', name: 'keySchema', value: { type: 'select', options: [{ label: 'A', value: 'a' }] }, expect: { type: 'select', options: [{ label: 'A', value: 'a' }] } },
      { kind: 'json', name: 'valueSchema', value: { type: 'textarea', placeholder: '输入' }, expect: { type: 'textarea', placeholder: '输入' } },
      { kind: 'text', name: 'defaultValue', value: '2.0', expect: '2.0' },
      { kind: 'switch', name: 'autoParseJSON', expect: false },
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
    expect(cleaned.unknownKv).toEqual(initial.unknownKv)
    expect(cleaned.unknownKvEnum).toBe('legacy-kv-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(cleaned.onEvent).toEqual(initial.onEvent)
    await assertEventsMenu()
  }, 300000)

  it('input-kvs: writes all own controls, keeps unknowns and readonly validations source', async () => {
    const initial: SchemaObject = {
      type: 'input-kvs',
      id: 'input-kvs-write-1',
      name: 'kvs',
      label: '键值对象',
      description: '旧说明',
      placeholder: '旧占位',
      value: { a: { primary: true } },
      scaffold: { _key: 'k' },
      addable: true,
      removable: true,
      draggable: true,
      minLength: 0,
      maxLength: 10,
      deleteApi: '/api/kvs/delete',
      deleteConfirmText: '旧确认',
      addButtonText: '新增字段',
      addButtonClassName: 'old-add',
      draggableTip: '旧提示',
      itemClassName: 'old-item',
      itemsWrapperClassName: 'old-items',
      keyItem: { label: '字段名', type: 'input-text' },
      valueItems: [{ type: 'switch', name: 'primary', label: '是否是主键' }],
      valueIsArray: false,
      multiLine: true,
      validations: [{ rule: 'required', message: '必填' }],
      ...unknownSchema('Kvs'),
      onEvent: { customKvsEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-KVS' }] } },
    }
    const { el, node, applyCase, assertWrite, assertEventsMenu } = await setupUnit(initial)
    await assertWrite('name', () => writeText(el, 'name', 'kvs2'), 'kvs2')
    await assertWrite('label', () => writeText(el, 'label', '键值对象2'), '键值对象2')
    await assertWrite('description', () => writeText(el, 'description', '新说明'), '新说明')
    await assertWrite('placeholder', () => writeText(el, 'placeholder', '新占位'), '新占位')
    const cases: FieldCase[] = [
      { kind: 'json', name: 'value', value: { a: { primary: false } }, expect: { a: { primary: false } } },
      { kind: 'json', name: 'scaffold', value: { _key: 'n' }, expect: { _key: 'n' } },
      { kind: 'switch', name: 'addable', expect: false },
      { kind: 'switch', name: 'removable', expect: false },
      { kind: 'switch', name: 'draggable', expect: false },
      { kind: 'text', name: 'minLength', value: '2', expect: 2 },
      { kind: 'text', name: 'maxLength', value: '5', expect: 5 },
      { kind: 'text', name: 'deleteApi', value: '/api/kvs/delete2', expect: '/api/kvs/delete2' },
      { kind: 'text', name: 'deleteConfirmText', value: '确定删除？', expect: '确定删除？' },
      { kind: 'text', name: 'addButtonText', value: '新增', expect: '新增' },
      { kind: 'text', name: 'addButtonClassName', value: 'new-add', expect: 'new-add' },
      { kind: 'text', name: 'draggableTip', value: '拖拽', expect: '拖拽' },
      { kind: 'text', name: 'itemClassName', value: 'new-item', expect: 'new-item' },
      { kind: 'text', name: 'itemsWrapperClassName', value: 'new-items', expect: 'new-items' },
      { kind: 'json', name: 'keyItem', value: { type: 'select', label: '键名', options: ['id', 'title'] }, expect: { type: 'select', label: '键名', options: ['id', 'title'] } },
      { kind: 'json', name: 'valueItems', value: [{ type: 'input-text', name: 'type' }, { type: 'switch', name: 'primary' }], expect: [{ type: 'input-text', name: 'type' }, { type: 'switch', name: 'primary' }] },
      { kind: 'switch', name: 'valueIsArray', expect: true },
      { kind: 'switch', name: 'multiLine', expect: false },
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
    expect(cleaned.unknownKvs).toEqual(initial.unknownKvs)
    expect(cleaned.unknownKvsEnum).toBe('legacy-kvs-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(cleaned.onEvent).toEqual(initial.onEvent)
    await assertEventsMenu()
  }, 300000)

  it('never writes defaultValue hints on open and preserves explicit falsy/empty values', async () => {
    const bareSchemas: SchemaObject[] = [
      { type: 'input-kv', id: 'input-kv-default-1' },
      { type: 'input-kvs', id: 'input-kvs-default-1' },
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
        type: 'input-kv',
        id: 'input-kv-falsy-1',
        name: '',
        addable: false,
        removable: false,
        draggable: false,
        autoParseJSON: false,
        minLength: 0,
        maxLength: 0,
        addButtonText: '',
        keyPlaceholder: '',
        defaultValue: 0,
        unknownKvEnum: 'legacy-kve-enum',
        themeCss: { unknownKvTheme: { color: 'navy' } },
        wrapperCustomStyle: { '.keep-kv': { padding: '1px' } },
        onEvent: { customKv: { actions: [{ actionType: 'toast', msg: 'KEEP-KV' }] } },
      },
      {
        type: 'input-kvs',
        id: 'input-kvs-falsy-1',
        name: '',
        addable: false,
        removable: false,
        draggable: false,
        multiLine: false,
        valueIsArray: false,
        minLength: 0,
        maxLength: 0,
        addButtonText: '',
        unknownKvsEnum: 'legacy-kvse-enum',
        themeCss: { unknownKvsTheme: { color: 'navy' } },
        wrapperCustomStyle: { '.keep-kvs': { padding: '1px' } },
        onEvent: { customKvs: { actions: [{ actionType: 'toast', msg: 'KEEP-KVS' }] } },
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
