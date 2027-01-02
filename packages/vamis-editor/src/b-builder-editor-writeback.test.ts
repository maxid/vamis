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

describe('B-Builder real VamisEditor writeback, undo/redo and unknown fidelity', () => {
  it('condition-builder: writes all own controls and base representatives, keeps unknowns and readonly validations source', async () => {
    const initial: SchemaObject = {
      type: 'condition-builder',
      id: 'condition-builder-write-1',
      name: 'conditions',
      label: '组合条件',
      description: '旧说明',
      value: {
        conjunction: 'and',
        children: [{ left: { type: 'field', field: 'text' }, op: 'equal', right: 'old' }],
      },
      fields: [
        { label: '文本', type: 'text', name: 'text' },
        { label: '数字', type: 'number', name: 'number' },
      ],
      formula: { mixedMode: true, variables: [{ label: '价格', value: 'price' }] },
      showNot: false,
      addBtnVisibleOn: 'depth < 2',
      addGroupBtnVisibleOn: 'breadth < 3',
      resetValue: { conjunction: 'and', children: [] },
      validations: [{ rule: 'required', message: '必填' }],
      ...unknownSchema('Cb'),
      onEvent: { customCbEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-CB' }] } },
    }
    const { el, node, applyCase, assertWrite, assertEventsMenu } = await setupUnit(initial)
    await assertWrite('name', () => writeText(el, 'name', 'conditions2'), 'conditions2')
    await assertWrite('label', () => writeText(el, 'label', '组合条件2'), '组合条件2')
    await assertWrite('description', () => writeText(el, 'description', '新说明'), '新说明')
    const cases: FieldCase[] = [
      {
        kind: 'json',
        name: 'value',
        value: { conjunction: 'or', children: [{ left: { type: 'field', field: 'number' }, op: 'greater', right: 3 }] },
        expect: { conjunction: 'or', children: [{ left: { type: 'field', field: 'number' }, op: 'greater', right: 3 }] },
      },
      {
        kind: 'json',
        name: 'fields',
        value: [
          { label: '数字', type: 'number', name: 'number' },
          { label: '分组', children: [{ label: '选项', type: 'select', name: 'select', options: [{ label: 'A', value: 'a' }] }] },
        ],
        expect: [
          { label: '数字', type: 'number', name: 'number' },
          { label: '分组', children: [{ label: '选项', type: 'select', name: 'select', options: [{ label: 'A', value: 'a' }] }] },
        ],
      },
      {
        kind: 'json',
        name: 'formula',
        value: { mixedMode: false, evalMode: false, variables: [{ label: '数量', value: 'qty' }] },
        expect: { mixedMode: false, evalMode: false, variables: [{ label: '数量', value: 'qty' }] },
      },
      { kind: 'switch', name: 'showNot', expect: true },
      { kind: 'text', name: 'addBtnVisibleOn', value: 'depth < 1', expect: 'depth < 1' },
      { kind: 'text', name: 'addGroupBtnVisibleOn', value: 'breadth < 1', expect: 'breadth < 1' },
      {
        kind: 'json',
        name: 'resetValue',
        value: { conjunction: 'or', children: [{ left: { type: 'field', field: 'text' }, op: 'is_empty', right: '' }] },
        expect: { conjunction: 'or', children: [{ left: { type: 'field', field: 'text' }, op: 'is_empty', right: '' }] },
      },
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
    expect(cleaned.unknownCb).toEqual(initial.unknownCb)
    expect(cleaned.unknownCbEnum).toBe('legacy-cb-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(cleaned.onEvent).toEqual(initial.onEvent)
    await assertEventsMenu()
  }, 300000)

  it('json-schema: writes all own controls and base representatives, keeps unknowns and readonly validations source', async () => {
    const initial: SchemaObject = {
      type: 'json-schema',
      id: 'json-schema-write-1',
      name: 'payload',
      label: '字段值',
      description: '旧说明',
      value: { id: 1 },
      schema: {
        type: 'object',
        properties: {
          id: { type: 'number', title: 'ID' },
          name: { type: 'string', title: '名称' },
        },
      },
      validations: [{ rule: 'required', message: '必填' }],
      ...unknownSchema('Js'),
      onEvent: { customJsEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-JS' }] } },
    }
    const { el, node, applyCase, assertWrite, assertEventsMenu } = await setupUnit(initial)
    await assertWrite('name', () => writeText(el, 'name', 'payload2'), 'payload2')
    await assertWrite('label', () => writeText(el, 'label', '字段值2'), '字段值2')
    await assertWrite('description', () => writeText(el, 'description', '新说明'), '新说明')
    const cases: FieldCase[] = [
      {
        kind: 'json',
        name: 'value',
        value: { id: 2, name: 'A', enabled: false },
        expect: { id: 2, name: 'A', enabled: false },
      },
      {
        kind: 'json',
        name: 'schema',
        value: {
          type: 'object',
          required: ['id'],
          additionalProperties: false,
          properties: {
            id: { type: 'number', title: 'ID' },
            tags: { type: 'array', title: '标签', items: { type: 'string' }, minContains: 1 },
            nested: { type: 'object', title: '嵌套', properties: { flag: { type: 'boolean' } } },
          },
        },
        expect: {
          type: 'object',
          required: ['id'],
          additionalProperties: false,
          properties: {
            id: { type: 'number', title: 'ID' },
            tags: { type: 'array', title: '标签', items: { type: 'string' }, minContains: 1 },
            nested: { type: 'object', title: '嵌套', properties: { flag: { type: 'boolean' } } },
          },
        },
      },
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
    expect(cleaned.unknownJs).toEqual(initial.unknownJs)
    expect(cleaned.unknownJsEnum).toBe('legacy-js-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(cleaned.onEvent).toEqual(initial.onEvent)
    await assertEventsMenu()
  }, 300000)

  it('json-schema-editor: writes all own controls and base representatives, keeps unknowns and readonly validations source', async () => {
    const initial: SchemaObject = {
      type: 'json-schema-editor',
      id: 'json-schema-editor-write-1',
      name: 'schema',
      label: '字段类型',
      description: '旧说明',
      value: { type: 'object', properties: { id: { type: 'number', title: 'ID' } } },
      definitions: { user: { type: 'object', title: '用户', properties: { name: { type: 'string', title: '名称' } } } },
      rootTypeMutable: false,
      showRootInfo: false,
      disabledTypes: ['null', 'boolean'],
      validations: [{ rule: 'required', message: '必填' }],
      ...unknownSchema('Jse'),
      onEvent: { customJseEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-JSE' }] } },
    }
    const { el, node, applyCase, assertWrite, assertEventsMenu } = await setupUnit(initial)
    await assertWrite('name', () => writeText(el, 'name', 'schema2'), 'schema2')
    await assertWrite('label', () => writeText(el, 'label', '字段类型2'), '字段类型2')
    await assertWrite('description', () => writeText(el, 'description', '新说明'), '新说明')
    const cases: FieldCase[] = [
      {
        kind: 'json',
        name: 'value',
        value: { type: 'object', required: ['id'], properties: { id: { type: 'number', title: 'ID' } } },
        expect: { type: 'object', required: ['id'], properties: { id: { type: 'number', title: 'ID' } } },
      },
      {
        kind: 'json',
        name: 'definitions',
        value: {
          user: { type: 'object', title: '用户', properties: { name: { type: 'string', title: '名称' } } },
          tags: { type: 'array', title: '标签', items: { type: 'string' } },
        },
        expect: {
          user: { type: 'object', title: '用户', properties: { name: { type: 'string', title: '名称' } } },
          tags: { type: 'array', title: '标签', items: { type: 'string' } },
        },
      },
      { kind: 'switch', name: 'rootTypeMutable', expect: true },
      { kind: 'switch', name: 'showRootInfo', expect: true },
      { kind: 'json', name: 'disabledTypes', value: ['null', 'object'], expect: ['null', 'object'] },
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
    expect(cleaned.unknownJse).toEqual(initial.unknownJse)
    expect(cleaned.unknownJseEnum).toBe('legacy-jse-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(cleaned.onEvent).toEqual(initial.onEvent)
    await assertEventsMenu()
  }, 300000)

  it('never writes defaultValue hints on open and preserves explicit falsy/empty values', async () => {
    const bareSchemas: SchemaObject[] = [
      { type: 'condition-builder', id: 'condition-builder-default-1' },
      { type: 'json-schema', id: 'json-schema-default-1' },
      { type: 'json-schema-editor', id: 'json-schema-editor-default-1' },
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
        type: 'condition-builder',
        id: 'condition-builder-falsy-1',
        name: '',
        labelAlign: 'legacy-cb-align',
        showNot: false,
        value: {},
        fields: [],
        formula: {},
        resetValue: {},
        addBtnVisibleOn: '',
        addGroupBtnVisibleOn: '',
        unknownCbEnum: 'legacy-cbe-enum',
        themeCss: { unknownCbTheme: { color: 'navy' } },
        wrapperCustomStyle: { '.keep-cb': { padding: '1px' } },
        onEvent: { customCb: { actions: [{ actionType: 'toast', msg: 'KEEP-CB' }] } },
      },
      {
        type: 'json-schema',
        id: 'json-schema-falsy-1',
        name: '',
        labelAlign: 'legacy-js-align',
        value: {},
        schema: { type: 'object', properties: {} },
        unknownJsEnum: 'legacy-jse-enum-js',
        themeCss: { unknownJsTheme: { color: 'navy' } },
        wrapperCustomStyle: { '.keep-js': { padding: '1px' } },
        onEvent: { customJs: { actions: [{ actionType: 'toast', msg: 'KEEP-JS' }] } },
      },
      {
        type: 'json-schema-editor',
        id: 'json-schema-editor-falsy-1',
        name: '',
        labelAlign: 'legacy-jse-align',
        value: {},
        definitions: {},
        rootTypeMutable: false,
        showRootInfo: false,
        disabledTypes: [],
        unknownJseEnum: 'legacy-jsee-enum',
        themeCss: { unknownJseTheme: { color: 'navy' } },
        wrapperCustomStyle: { '.keep-jse': { padding: '1px' } },
        onEvent: { customJse: { actions: [{ actionType: 'toast', msg: 'KEEP-JSE' }] } },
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
