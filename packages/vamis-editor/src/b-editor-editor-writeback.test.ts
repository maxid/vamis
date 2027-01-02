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

function textareaOf(el: HTMLElement, field: string): HTMLTextAreaElement {
  const item = fieldItems(el, field)[0]
  const textarea = item?.querySelector<HTMLTextAreaElement>('textarea')
  if (!textarea) throw new Error(`JSON field not found: ${field}`)
  return textarea
}

async function writeJson(el: HTMLElement, field: string, value: unknown) {
  await setTextareaValue(textareaOf(el, field), JSON.stringify(value))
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
    return { before, beforeNode, expectedNode }
  }

  const assertEventsMenu = async () => {
    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((item) => item.name), `${type} events`).toEqual(eventNames(type))
    expect(new Set(menu.map((item) => item.name)).size, `${type} duplicates`).toBe(menu.length)
    expect(menu.every((item) => item.label && !/^[A-Za-z]+\./.test(item.label)), `${type} labels`).toBe(true)
    await switchRightTab(el, 'properties')
  }

  return { el, m, node, initialClean, assertWrite, assertEventsMenu }
}

describe('B-Editor real VamisEditor writeback, undo/redo and readonly cards', () => {
  it('editor: writes all own controls, keeps unknowns and edits editorDidMount only via source', async () => {
    const initial: SchemaObject = {
      type: 'editor',
      id: 'editor-write-1',
      name: 'code',
      label: '代码',
      language: 'javascript',
      size: 'md',
      options: { lineNumbers: 'on', minimap: { enabled: false } },
      editorTheme: 'vs',
      allowFullscreen: false,
      hideButtons: false,
      intellisense: true,
      editorDidMount: 'editor.updateOptions({ lineNumbers: "off" })',
      value: 'const a = 1',
      resetValue: 'const a = 0',
      disabled: false,
      unknownEditor: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownEditorEnum: 'legacy-editor-value',
      themeCss: { unknownEditorTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-editor': { padding: '1px' } },
    }
    const { el, m, node, assertWrite, assertEventsMenu } = await setupUnit(initial)

    await assertWrite('value', () => setInputValue(fieldInput(el, 'value'), 'const b = 2'), 'const b = 2')
    await assertWrite('language', () => setInputValue(fieldInput(el, 'language'), 'typescript'), 'typescript')
    await assertWrite('editorTheme', () => chooseSelectOption(el, 'editorTheme', '深色'), 'vs-dark')
    await assertWrite('size', () => chooseSelectOption(el, 'size', '大'), 'lg')
    await assertWrite('allowFullscreen', () => clickSwitch(el, 'allowFullscreen'), true)
    await assertWrite('hideButtons', () => clickSwitch(el, 'hideButtons'), true)
    await assertWrite('intellisense', () => setInputValue(fieldInput(el, 'intellisense'), 'false'), false)
    await assertWrite('intellisense', () => setInputValue(fieldInput(el, 'intellisense'), 'schema'), 'schema')
    await assertWrite(
      'options',
      () => writeJson(el, 'options', { lineNumbers: 'off', minimap: { enabled: true }, fontSize: 14 }),
      { lineNumbers: 'off', minimap: { enabled: true }, fontSize: 14 },
    )
    await assertWrite('resetValue', () => setInputValue(fieldInput(el, 'resetValue'), 'const z = 0'), 'const z = 0')
    await assertWrite('placeholder', () => setInputValue(fieldInput(el, 'placeholder'), '请输入代码'), '请输入代码')
    await assertWrite('label', () => setInputValue(fieldInput(el, 'label'), '工具代码'), '工具代码')
    await assertWrite('disabled', () => clickSwitch(el, 'disabled'), true)
    await assertWrite('required', () => clickSwitch(el, 'required'), true)
    const cleaned = cleanNodeSourceValue(node()) as Record<string, unknown>
    expect(cleaned.unknownEditor).toEqual(initial.unknownEditor)
    expect(cleaned.unknownEditorEnum).toBe('legacy-editor-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(cleaned.editorDidMount).toBe(initial.editorDidMount)

    const readonly = el.querySelector<HTMLElement>('[data-contract-readonly][data-field-name="editorDidMount"]')
    expect(readonly).toBeTruthy()
    const sourceDoc = await openReadonlySourceAndParseYaml(el, 'editorDidMount')
    expect(sourceDoc.editorDidMount).toBe(initial.editorDidMount)
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    await assertEventsMenu()
  }, 180000)

  it('diff-editor: writes all own controls, keeps unknowns and has no placeholder/editorDidMount property', async () => {
    const initial: SchemaObject = {
      type: 'diff-editor',
      id: 'diff-write-1',
      name: 'diff',
      label: '对比',
      diffValue: 'left original',
      language: 'json',
      options: { renderSideBySide: true },
      editorTheme: 'vs',
      size: 'md',
      value: 'right modified',
      resetValue: 'right reset',
      unknownDiff: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownDiffEnum: 'legacy-diff-value',
      themeCss: { unknownDiffTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-diff': { padding: '1px' } },
    }
    const { el, node, assertWrite, assertEventsMenu } = await setupUnit(initial)
    expect(fieldItems(el, 'placeholder')).toHaveLength(0)
    expect(fieldItems(el, 'editorDidMount')).toHaveLength(0)
    expect(
      el.querySelectorAll('[data-contract-readonly][data-field-name="placeholder"], [data-contract-readonly][data-field-name="editorDidMount"]'),
    ).toHaveLength(0)

    await assertWrite('diffValue', () => setInputValue(fieldInput(el, 'diffValue'), 'new original'), 'new original')
    await assertWrite('language', () => setInputValue(fieldInput(el, 'language'), 'yaml'), 'yaml')
    await assertWrite('value', () => setInputValue(fieldInput(el, 'value'), 'new modified'), 'new modified')
    await assertWrite('editorTheme', () => chooseSelectOption(el, 'editorTheme', '深色'), 'vs-dark')
    await assertWrite('size', () => chooseSelectOption(el, 'size', '特大'), 'xl')
    await assertWrite('resetValue', () => setInputValue(fieldInput(el, 'resetValue'), 'new reset'), 'new reset')
    await assertWrite(
      'options',
      () => writeJson(el, 'options', { renderSideBySide: false, readOnly: false }),
      { renderSideBySide: false, readOnly: false },
    )
    await assertWrite('label', () => setInputValue(fieldInput(el, 'label'), '代码对比'), '代码对比')
    await assertWrite('disabled', () => clickSwitch(el, 'disabled'), true)
    const cleaned = cleanNodeSourceValue(node()) as Record<string, unknown>
    expect(cleaned.unknownDiff).toEqual(initial.unknownDiff)
    expect(cleaned.unknownDiffEnum).toBe('legacy-diff-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    await assertEventsMenu()
  }, 180000)

  it('input-rich-text: writes content/editor/upload controls and change + host mouse events', async () => {
    const initial: SchemaObject = {
      type: 'input-rich-text',
      id: 'rich-write-1',
      name: 'rich',
      label: '富文本',
      placeholder: '旧占位',
      value: '<p>旧内容</p>',
      vendor: 'tinymce',
      receiver: '/api/upload/image-old',
      videoReceiver: '/api/upload/video-old',
      fileReceiver: '/api/upload/file-old',
      fileField: 'file',
      borderMode: 'full',
      options: { height: 300 },
      buttons: ['bold', 'italic'],
      readOnly: false,
      disabled: false,
      unknownRich: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownRichEnum: 'legacy-rich-value',
      themeCss: { unknownRichTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-rich': { padding: '1px' } },
    }
    const { el, node, assertWrite, assertEventsMenu } = await setupUnit(initial)
    expect(fieldItems(el, 'saveAsUbb')).toHaveLength(0)
    for (const available of ['value', 'vendor', 'receiver', 'videoReceiver', 'fileReceiver', 'fileField', 'borderMode', 'options', 'buttons', 'readOnly']) {
      expect(fieldItems(el, available), available).toHaveLength(1)
    }

    await assertWrite('value', () => setInputValue(fieldInput(el, 'value'), '<p>新内容</p>'), '<p>新内容</p>')
    await assertWrite('placeholder', () => setInputValue(fieldInput(el, 'placeholder'), '新占位'), '新占位')
    await assertWrite('vendor', () => chooseSelectOption(el, 'vendor', 'Froala'), 'froala')
    await assertWrite('borderMode', () => chooseSelectOption(el, 'borderMode', '半边框'), 'half')
    await assertWrite('fileField', () => setInputValue(fieldInput(el, 'fileField'), 'upload'), 'upload')
    await assertWrite(
      'options',
      () => writeJson(el, 'options', { height: 260, menubar: false }),
      { height: 260, menubar: false },
    )
    await assertWrite('buttons', () => writeJson(el, 'buttons', ['bold', 'underline']), ['bold', 'underline'])
    await assertWrite('receiver', () => setInputValue(fieldInput(el, 'receiver'), '/api/upload/image-new'), '/api/upload/image-new')
    await assertWrite(
      'videoReceiver',
      () => setInputValue(fieldInput(el, 'videoReceiver'), '/api/upload/video-new'),
      '/api/upload/video-new',
    )
    await assertWrite(
      'fileReceiver',
      () => setInputValue(fieldInput(el, 'fileReceiver'), '/api/upload/file-new'),
      '/api/upload/file-new',
    )
    await assertWrite('readOnly', () => clickSwitch(el, 'readOnly'), true)
    await assertWrite('label', () => setInputValue(fieldInput(el, 'label'), '富文本标签'), '富文本标签')
    await assertWrite('disabled', () => clickSwitch(el, 'disabled'), true)
    await assertWrite('required', () => clickSwitch(el, 'required'), true)
    const cleaned = cleanNodeSourceValue(node()) as Record<string, unknown>
    expect(cleaned.unknownRich).toEqual(initial.unknownRich)
    expect(cleaned.unknownRichEnum).toBe('legacy-rich-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    await assertEventsMenu()
  }, 180000)
})
