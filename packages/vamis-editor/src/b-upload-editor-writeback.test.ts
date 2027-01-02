// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  fieldItems,
  fieldNumberInput,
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

async function writeText(el: HTMLElement, field: string, value: string) {
  await setInputValue(fieldInput(el, field), value)
}

async function writeNumber(el: HTMLElement, field: string, value: number) {
  await setInputValue(fieldNumberInput(el, field), String(value))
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

const unknownSchema = (prefix: string) => ({
  [`unknown${prefix}`]: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
  [`unknown${prefix}Enum`]: `legacy-${prefix.toLowerCase()}-value`,
  themeCss: { [`unknown${prefix}Theme`]: { color: 'navy' } },
  wrapperCustomStyle: { [`.keep-${prefix.toLowerCase()}`]: { padding: '1px' } },
})

describe('B-Upload real VamisEditor writeback, undo/redo and unknown fidelity', () => {
  it('input-file: writes all own controls, keeps unknowns and readonly validations source', async () => {
    const initial: SchemaObject = {
      type: 'input-file',
      id: 'upload-file-write-1',
      name: 'attachment',
      label: '附件',
      description: '旧说明',
      value: 'https://old.example/a.txt',
      resetValue: '',
      accept: '.pdf',
      capture: 'user',
      multiple: false,
      maxLength: 3,
      maxSize: 1024,
      asBase64: false,
      asBlob: false,
      autoUpload: false,
      hideUploadButton: true,
      receiver: '/api/upload/old',
      initAutoFill: false,
      invalidTypeMessage: '旧类型提示',
      invalidSizeMessage: '旧大小提示',
      extractValue: false,
      joinValues: true,
      delimiter: ',',
      fileField: 'file',
      nameField: 'name',
      valueField: 'value',
      urlField: 'url',
      useChunk: 'auto',
      chunkSize: 512,
      concurrency: 2,
      startChunkApi: '/api/start',
      chunkApi: '/api/chunk',
      finishChunkApi: '/api/finish',
      btnLabel: '上传',
      drag: true,
      btnClassName: 'old-btn',
      btnUploadClassName: 'old-up',
      downloadUrl: '/dl',
      templateUrl: '/tpl',
      documentation: '说明',
      documentLink: '/doc',
      validations: [{ rule: 'required', message: '必填' }],
      ...unknownSchema('UploadFile'),
      onEvent: { customUploadFileEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-FILE' }] } },
    }
    const { el, node, assertWrite, assertEventsMenu } = await setupUnit(initial)
    for (const unavailable of [
      'placeholder',
      'btnUploadText',
      'uploadBtnText',
      'crop',
      'limit',
      'frameImage',
      'fixedSize',
      'fixedSizeClassName',
      'draggable',
      'draggableTip',
      'imageClassName',
      'dropCrop',
      'initCrop',
      'cropFormat',
      'cropQuality',
      'reCropable',
    ]) {
      expect(panelFieldCount(el, unavailable), unavailable).toBe(0)
    }

    await assertWrite('name', () => writeText(el, 'name', 'files'), 'files')
    await assertWrite('label', () => writeText(el, 'label', '上传附件'), '上传附件')
    await assertWrite('description', () => writeText(el, 'description', '新说明'), '新说明')
    await assertWrite('value', () => writeText(el, 'value', 'https://new.example/b.txt'), 'https://new.example/b.txt')
    await assertWrite('resetValue', () => writeText(el, 'resetValue', 'fallback-value'), 'fallback-value')
    await assertWrite('accept', () => writeText(el, 'accept', '.png,.jpg'), '.png,.jpg')
    await assertWrite('capture', () => writeText(el, 'capture', 'environment'), 'environment')
    await assertWrite('multiple', () => clickSwitch(el, 'multiple'), true)
    await assertWrite('maxLength', () => writeNumber(el, 'maxLength', 5), 5)
    await assertWrite('maxSize', () => writeNumber(el, 'maxSize', 2048), 2048)
    await assertWrite('asBase64', () => clickSwitch(el, 'asBase64'), true)
    await assertWrite('asBlob', () => clickSwitch(el, 'asBlob'), true)
    await assertWrite('autoUpload', () => clickSwitch(el, 'autoUpload'), true)
    await assertWrite('hideUploadButton', () => clickSwitch(el, 'hideUploadButton'), false)
    await assertWrite('receiver', () => writeText(el, 'receiver', '/api/upload/new'), '/api/upload/new')
    await assertWrite('initAutoFill', () => clickSwitch(el, 'initAutoFill'), true)
    await assertWrite('invalidTypeMessage', () => writeText(el, 'invalidTypeMessage', '新类型提示'), '新类型提示')
    await assertWrite('invalidSizeMessage', () => writeText(el, 'invalidSizeMessage', '新大小提示'), '新大小提示')
    await assertWrite('extractValue', () => clickSwitch(el, 'extractValue'), true)
    await assertWrite('joinValues', () => clickSwitch(el, 'joinValues'), false)
    await assertWrite('delimiter', () => writeText(el, 'delimiter', '|'), '|')
    await assertWrite('fileField', () => writeText(el, 'fileField', 'uploadFile'), 'uploadFile')
    await assertWrite('nameField', () => writeText(el, 'nameField', 'fileName'), 'fileName')
    await assertWrite('valueField', () => writeText(el, 'valueField', 'fileValue'), 'fileValue')
    await assertWrite('urlField', () => writeText(el, 'urlField', 'fileUrl'), 'fileUrl')
    await assertWrite('useChunk', () => writeText(el, 'useChunk', 'true'), true)
    await assertWrite('useChunk', () => writeText(el, 'useChunk', 'false'), false)
    await assertWrite('chunkSize', () => writeNumber(el, 'chunkSize', 1024), 1024)
    await assertWrite('concurrency', () => writeNumber(el, 'concurrency', 4), 4)
    await assertWrite('startChunkApi', () => writeText(el, 'startChunkApi', '/api/start2'), '/api/start2')
    await assertWrite('chunkApi', () => writeText(el, 'chunkApi', '/api/chunk2'), '/api/chunk2')
    await assertWrite('finishChunkApi', () => writeText(el, 'finishChunkApi', '/api/finish2'), '/api/finish2')
    await assertWrite('btnLabel', () => writeText(el, 'btnLabel', '选择文件'), '选择文件')
    await assertWrite('drag', () => clickSwitch(el, 'drag'), false)
    await assertWrite('btnClassName', () => writeText(el, 'btnClassName', 'new-btn'), 'new-btn')
    await assertWrite('btnUploadClassName', () => writeText(el, 'btnUploadClassName', 'new-up'), 'new-up')
    await assertWrite('downloadUrl', () => writeText(el, 'downloadUrl', '/download'), '/download')
    await assertWrite('templateUrl', () => writeText(el, 'templateUrl', '/template'), '/template')
    await assertWrite('documentation', () => writeText(el, 'documentation', '新说明'), '新说明')
    await assertWrite('documentLink', () => writeText(el, 'documentLink', '/docs'), '/docs')
    await assertWrite('required', () => clickSwitch(el, 'required'), true)
    await assertWrite('disabled', () => clickSwitch(el, 'disabled'), true)
    await assertWrite('visible', () => clickSwitch(el, 'visible'), false)

    const readonly = el.querySelector<HTMLElement>('[data-contract-readonly][data-field-name="validations"]')
    expect(readonly).toBeTruthy()
    const sourceDoc = await openReadonlySourceAndParseYaml(el, 'validations')
    expect(sourceDoc.validations).toEqual([{ rule: 'required', message: '必填' }])
    const cleaned = cleanNodeSourceValue(node()) as Record<string, unknown>
    expect(cleaned.unknownUploadFile).toEqual(initial.unknownUploadFile)
    expect(cleaned.unknownUploadFileEnum).toBe('legacy-uploadfile-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(cleaned.onEvent).toEqual(initial.onEvent)
    await assertEventsMenu()
  }, 240000)

  it('input-image: writes shared and image-only controls, json objects stay objects', async () => {
    const initial: SchemaObject = {
      type: 'input-image',
      id: 'upload-image-write-1',
      name: 'photo',
      label: '图片',
      value: 'https://old.example/a.png',
      resetValue: '',
      accept: 'image/png',
      capture: 'user',
      multiple: false,
      maxLength: 4,
      maxSize: 1024,
      asBase64: false,
      asBlob: false,
      autoUpload: false,
      hideUploadButton: true,
      receiver: '/api/upload/image-old',
      initAutoFill: false,
      invalidTypeMessage: '旧类型提示',
      invalidSizeMessage: '旧大小提示',
      extractValue: false,
      joinValues: true,
      delimiter: ',',
      fileField: 'file',
      nameField: 'name',
      valueField: 'value',
      urlField: 'url',
      useChunk: 'auto',
      chunkSize: 512,
      concurrency: 2,
      startChunkApi: '/api/start',
      chunkApi: '/api/chunk',
      finishChunkApi: '/api/finish',
      uploadBtnText: '旧图片上传',
      limit: { minWidth: 10 },
      frameImage: '/frame.png',
      fixedSize: false,
      fixedSizeClassName: 'old-fixed',
      draggable: false,
      draggableTip: '旧提示',
      imageClassName: 'old-img',
      crop: true,
      dropCrop: true,
      initCrop: false,
      cropFormat: 'image/png',
      cropQuality: 0.8,
      reCropable: true,
      ...unknownSchema('UploadImage'),
      onEvent: { customUploadImageEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-IMAGE' }] } },
    }
    const { el, node, assertWrite, assertEventsMenu } = await setupUnit(initial)
    for (const unavailable of [
      'placeholder',
      'btnLabel',
      'drag',
      'btnClassName',
      'btnUploadClassName',
      'downloadUrl',
      'templateUrl',
      'documentation',
      'documentLink',
    ]) {
      expect(panelFieldCount(el, unavailable), unavailable).toBe(0)
    }

    await assertWrite('name', () => writeText(el, 'name', 'gallery'), 'gallery')
    await assertWrite('label', () => writeText(el, 'label', '图片上传'), '图片上传')
    await assertWrite('value', () => writeText(el, 'value', 'https://new.example/b.png'), 'https://new.example/b.png')
    await assertWrite('resetValue', () => writeText(el, 'resetValue', 'reset.png'), 'reset.png')
    await assertWrite('accept', () => writeText(el, 'accept', 'image/*'), 'image/*')
    await assertWrite('capture', () => writeText(el, 'capture', 'environment'), 'environment')
    await assertWrite('multiple', () => clickSwitch(el, 'multiple'), true)
    await assertWrite('maxLength', () => writeNumber(el, 'maxLength', 6), 6)
    await assertWrite('maxSize', () => writeNumber(el, 'maxSize', 2048), 2048)
    await assertWrite('asBase64', () => clickSwitch(el, 'asBase64'), true)
    await assertWrite('asBlob', () => clickSwitch(el, 'asBlob'), true)
    await assertWrite('autoUpload', () => clickSwitch(el, 'autoUpload'), true)
    await assertWrite('hideUploadButton', () => clickSwitch(el, 'hideUploadButton'), false)
    await assertWrite('receiver', () => writeText(el, 'receiver', '/api/upload/image-new'), '/api/upload/image-new')
    await assertWrite('initAutoFill', () => clickSwitch(el, 'initAutoFill'), true)
    await assertWrite('invalidTypeMessage', () => writeText(el, 'invalidTypeMessage', '新类型提示'), '新类型提示')
    await assertWrite('invalidSizeMessage', () => writeText(el, 'invalidSizeMessage', '新大小提示'), '新大小提示')
    await assertWrite('extractValue', () => clickSwitch(el, 'extractValue'), true)
    await assertWrite('joinValues', () => clickSwitch(el, 'joinValues'), false)
    await assertWrite('delimiter', () => writeText(el, 'delimiter', '|'), '|')
    await assertWrite('fileField', () => writeText(el, 'fileField', 'uploadFile'), 'uploadFile')
    await assertWrite('nameField', () => writeText(el, 'nameField', 'fileName'), 'fileName')
    await assertWrite('valueField', () => writeText(el, 'valueField', 'fileValue'), 'fileValue')
    await assertWrite('urlField', () => writeText(el, 'urlField', 'fileUrl'), 'fileUrl')
    await assertWrite('useChunk', () => writeText(el, 'useChunk', 'true'), true)
    await assertWrite('chunkSize', () => writeNumber(el, 'chunkSize', 1024), 1024)
    await assertWrite('concurrency', () => writeNumber(el, 'concurrency', 4), 4)
    await assertWrite('startChunkApi', () => writeText(el, 'startChunkApi', '/api/start2'), '/api/start2')
    await assertWrite('chunkApi', () => writeText(el, 'chunkApi', '/api/chunk2'), '/api/chunk2')
    await assertWrite('finishChunkApi', () => writeText(el, 'finishChunkApi', '/api/finish2'), '/api/finish2')
    await assertWrite(
      'uploadBtnText',
      () => writeJson(el, 'uploadBtnText', { type: 'tpl', tpl: '新上传' }),
      { type: 'tpl', tpl: '新上传' },
    )
    await assertWrite(
      'limit',
      () => writeJson(el, 'limit', { width: 200, height: 100, aspectRatio: 2 }),
      { width: 200, height: 100, aspectRatio: 2 },
    )
    await assertWrite('frameImage', () => writeText(el, 'frameImage', '/new-frame.png'), '/new-frame.png')
    await assertWrite('fixedSize', () => clickSwitch(el, 'fixedSize'), true)
    await assertWrite('fixedSizeClassName', () => writeText(el, 'fixedSizeClassName', 'new-fixed'), 'new-fixed')
    await assertWrite('draggable', () => clickSwitch(el, 'draggable'), true)
    await assertWrite('draggableTip', () => writeText(el, 'draggableTip', '新提示'), '新提示')
    await assertWrite('imageClassName', () => writeText(el, 'imageClassName', 'new-img'), 'new-img')
    await assertWrite(
      'crop',
      () => writeJson(el, 'crop', { aspectRatio: 1.5, rotatable: false }),
      { aspectRatio: 1.5, rotatable: false },
    )
    await assertWrite('dropCrop', () => clickSwitch(el, 'dropCrop'), false)
    await assertWrite('initCrop', () => clickSwitch(el, 'initCrop'), true)
    await assertWrite('cropFormat', () => writeText(el, 'cropFormat', 'image/jpeg'), 'image/jpeg')
    await assertWrite('cropQuality', () => writeNumber(el, 'cropQuality', 0.9), 0.9)
    await assertWrite('reCropable', () => clickSwitch(el, 'reCropable'), false)
    await assertWrite('required', () => clickSwitch(el, 'required'), true)
    await assertWrite('disabled', () => clickSwitch(el, 'disabled'), true)
    await assertWrite('visible', () => clickSwitch(el, 'visible'), false)

    const cleaned = cleanNodeSourceValue(node()) as Record<string, unknown>
    expect(cleaned.unknownUploadImage).toEqual(initial.unknownUploadImage)
    expect(cleaned.unknownUploadImageEnum).toBe('legacy-uploadimage-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(cleaned.onEvent).toEqual(initial.onEvent)
    await assertEventsMenu()
  }, 240000)

  it('input-excel: writes all own controls, keeps unknowns and readonly validations source', async () => {
    const initial: SchemaObject = {
      type: 'input-excel',
      id: 'upload-excel-write-1',
      name: 'sheet',
      label: 'Excel',
      description: '旧说明',
      placeholder: '旧占位',
      value: 'old-value',
      resetValue: 'old-reset',
      allSheets: false,
      parseMode: 'object',
      includeEmpty: true,
      plainText: true,
      parseImage: false,
      imageDataURI: true,
      maxLength: 2,
      multiple: false,
      validations: [{ rule: 'required', message: '必填' }],
      ...unknownSchema('UploadExcel'),
      onEvent: { customUploadExcelEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-EXCEL' }] } },
    }
    const { el, node, assertWrite, assertEventsMenu } = await setupUnit(initial)
    await assertWrite('name', () => writeText(el, 'name', 'workbook'), 'workbook')
    await assertWrite('label', () => writeText(el, 'label', '上传 Excel'), '上传 Excel')
    await assertWrite('description', () => writeText(el, 'description', '新说明'), '新说明')
    await assertWrite('placeholder', () => writeText(el, 'placeholder', '新占位'), '新占位')
    await assertWrite('value', () => writeText(el, 'value', 'new-value'), 'new-value')
    await assertWrite('resetValue', () => writeText(el, 'resetValue', 'new-reset'), 'new-reset')
    await assertWrite('allSheets', () => clickSwitch(el, 'allSheets'), true)
    await assertWrite('parseMode', () => chooseSelectOption(el, 'parseMode', '二维数组'), 'array')
    await assertWrite('includeEmpty', () => clickSwitch(el, 'includeEmpty'), false)
    await assertWrite('plainText', () => clickSwitch(el, 'plainText'), false)
    await assertWrite('parseImage', () => clickSwitch(el, 'parseImage'), true)
    await assertWrite('imageDataURI', () => clickSwitch(el, 'imageDataURI'), false)
    await assertWrite('maxLength', () => writeNumber(el, 'maxLength', 5), 5)
    await assertWrite('multiple', () => clickSwitch(el, 'multiple'), true)
    await assertWrite('required', () => clickSwitch(el, 'required'), true)
    await assertWrite('disabled', () => clickSwitch(el, 'disabled'), true)
    await assertWrite('visible', () => clickSwitch(el, 'visible'), false)

    const readonly = el.querySelector<HTMLElement>('[data-contract-readonly][data-field-name="validations"]')
    expect(readonly).toBeTruthy()
    const sourceDoc = await openReadonlySourceAndParseYaml(el, 'validations')
    expect(sourceDoc.validations).toEqual([{ rule: 'required', message: '必填' }])
    const cleaned = cleanNodeSourceValue(node()) as Record<string, unknown>
    expect(cleaned.unknownUploadExcel).toEqual(initial.unknownUploadExcel)
    expect(cleaned.unknownUploadExcelEnum).toBe('legacy-uploadexcel-value')
    expect(cleaned.themeCss).toEqual(initial.themeCss)
    expect(cleaned.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(cleaned.onEvent).toEqual(initial.onEvent)
    await assertEventsMenu()
  }, 240000)

  it('never writes defaultValue hints on open and preserves explicit falsy/empty values', async () => {
    const bareSchemas: SchemaObject[] = [
      { type: 'input-file', id: 'upload-file-default-1' },
      { type: 'input-image', id: 'upload-image-default-1' },
      { type: 'input-excel', id: 'upload-excel-default-1' },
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
        type: 'input-file',
        id: 'upload-file-falsy-1',
        name: '',
        multiple: false,
        maxLength: 0,
        maxSize: 0,
        autoUpload: false,
        initAutoFill: false,
        joinValues: false,
        asBase64: false,
        asBlob: false,
        extractValue: false,
        useChunk: false,
        downloadUrl: false,
        accept: '',
        unknownUploadFileEnum: 'legacy-file-enum',
        themeCss: { unknownFileTheme: { color: 'navy' } },
        wrapperCustomStyle: { '.keep-file': { padding: '1px' } },
        onEvent: { customFile: { actions: [{ actionType: 'toast', msg: 'KEEP-FILE' }] } },
      },
      {
        type: 'input-image',
        id: 'upload-image-falsy-1',
        autoUpload: false,
        hideUploadButton: false,
        dropCrop: false,
        reCropable: false,
        draggable: false,
        fixedSize: false,
        crop: false,
        maxSize: 0,
        maxLength: 0,
        unknownUploadImageEnum: 'legacy-image-enum',
        themeCss: { unknownImageTheme: { color: 'navy' } },
        wrapperCustomStyle: { '.keep-image': { padding: '1px' } },
        onEvent: { customImage: { actions: [{ actionType: 'toast', msg: 'KEEP-IMAGE' }] } },
      },
      {
        type: 'input-excel',
        id: 'upload-excel-falsy-1',
        includeEmpty: false,
        plainText: false,
        imageDataURI: false,
        multiple: false,
        maxLength: 0,
        value: '',
        resetValue: '',
        unknownUploadExcelEnum: 'legacy-excel-enum',
        themeCss: { unknownExcelTheme: { color: 'navy' } },
        wrapperCustomStyle: { '.keep-excel': { padding: '1px' } },
        onEvent: { customExcel: { actions: [{ actionType: 'toast', msg: 'KEEP-EXCEL' }] } },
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
  }, 240000)
})
