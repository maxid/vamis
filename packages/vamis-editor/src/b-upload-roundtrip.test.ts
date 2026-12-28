// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () =>
  (await import('./b-editor-code-highlight-fixtures')).bEditorCodeHighlightMock(),
)

const FILE_EVENTS = ['change', 'remove', 'success', 'fail', 'click', 'mouseenter', 'mouseleave']
const EXCEL_EVENTS = ['change', 'click', 'mouseenter', 'mouseleave']

function eventTarget(selector: string) {
  return (el: HTMLElement) => el.querySelector(`[data-editor-canvas] ${selector}`)?.closest('.vamis-node') || null
}

describe('B-Upload A/B and B->A->B fidelity', () => {
  it('input-file upgrades auto-collected inline, success event and keeps unknowns through A', async () => {
    const initial: SchemaObject = {
      type: 'input-file',
      id: 'upload-file-roundtrip-1',
      name: 'attachment',
      label: '附件',
      accept: '.pdf',
      receiver: '/api/upload/file',
      maxSize: 1024,
      btnLabel: '上传',
      inline: false,
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customUploadFileEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-FILE' }] },
      },
      unknownUploadFile: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownUploadFileEnum: 'legacy-file-value',
      themeCss: { unknownFileTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-file': { padding: '2px' } },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-file',
      initial,
      filter: { excludeProps: ['inline'], excludeEvents: ['success'] },
      bEventNames: FILE_EVENTS,
      bOnlyPropName: 'inline',
      bOnlyEventName: 'success',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'btnLabel', value: '重新上传', expectValue: '重新上传' },
      eventTarget: eventTarget('.vamis-file'),
    })
    expect(res.fullPropNames).toHaveLength(71)
    expect(res.aPropNames).not.toContain('inline')
    expect(res.aEvents).not.toContain('success')
    expect(res.b1Events).toEqual(FILE_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    const clean = cleanNodeSourceValue(res.managerB2.schema) as SchemaObject
    expect(clean.onEvent).toEqual(initial.onEvent)
    expect(clean.unknownUploadFile).toEqual(initial.unknownUploadFile)
    expect(clean.unknownUploadFileEnum).toBe('legacy-file-value')
    expect(clean.inline).toBe(false)
    expect(clean.themeCss).toEqual(initial.themeCss)
    expect(clean.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(clean.btnLabel).toBe('重新上传')
  }, 180000)

  it('input-image upgrades auto-collected inline, fail event and keeps unknowns through A', async () => {
    const initial: SchemaObject = {
      type: 'input-image',
      id: 'upload-image-roundtrip-1',
      name: 'photo',
      label: '图片',
      accept: 'image/*',
      receiver: '/api/upload',
      frameImage: '/frame.png',
      crop: { aspectRatio: 1 },
      inline: false,
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customUploadImageEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-IMAGE' }] },
      },
      unknownUploadImage: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownUploadImageEnum: 'legacy-image-value',
      themeCss: { unknownImageTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-image': { padding: '2px' } },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-image',
      initial,
      filter: { excludeProps: ['inline'], excludeEvents: ['fail'] },
      bEventNames: FILE_EVENTS,
      bOnlyPropName: 'inline',
      bOnlyEventName: 'fail',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'frameImage', value: '/new-frame.png', expectValue: '/new-frame.png' },
      eventTarget: eventTarget('.vamis-file'),
    })
    expect(res.fullPropNames).toHaveLength(77)
    expect(res.aPropNames).not.toContain('inline')
    expect(res.aEvents).not.toContain('fail')
    expect(res.b1Events).toEqual(FILE_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    const clean = cleanNodeSourceValue(res.managerB2.schema) as SchemaObject
    expect(clean.onEvent).toEqual(initial.onEvent)
    expect(clean.unknownUploadImage).toEqual(initial.unknownUploadImage)
    expect(clean.unknownUploadImageEnum).toBe('legacy-image-value')
    expect(clean.crop).toEqual(initial.crop)
    expect(clean.inline).toBe(false)
    expect(clean.themeCss).toEqual(initial.themeCss)
    expect(clean.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(clean.frameImage).toBe('/new-frame.png')
  }, 180000)

  it('input-excel upgrades auto-collected inline, parseMode array option and change event only in B', async () => {
    const initial: SchemaObject = {
      type: 'input-excel',
      id: 'upload-excel-roundtrip-1',
      name: 'excel',
      label: 'Excel',
      placeholder: '旧占位',
      parseMode: 'legacy-parse',
      value: [],
      inline: false,
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customUploadExcelEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-EXCEL' }] },
      },
      unknownUploadExcel: { zero: 0, empty: '', flag: false, nil: null, list: [1, 'two', null] },
      unknownUploadExcelEnum: 'legacy-excel-value',
      themeCss: { unknownExcelTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-excel': { padding: '2px' } },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-excel',
      initial,
      filter: { excludeProps: ['inline'], excludeEvents: ['change'], excludeOptionValues: { parseMode: ['array'] } },
      bEventNames: EXCEL_EVENTS,
      bOnlyPropName: 'inline',
      bOnlyEventName: 'change',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'placeholder', value: '新占位', expectValue: '新占位' },
      eventTarget: eventTarget('.vamis-excel-control'),
    })
    expect(res.fullPropNames).toHaveLength(46)
    expect(res.aPropNames).not.toContain('inline')
    expect(res.aEvents).not.toContain('change')
    expect(res.b1Events).toEqual(EXCEL_EVENTS)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b1StyleNames).toEqual(res.b2StyleNames)
    const clean = cleanNodeSourceValue(res.managerB2.schema) as SchemaObject
    expect(clean.onEvent).toEqual(initial.onEvent)
    expect(clean.unknownUploadExcel).toEqual(initial.unknownUploadExcel)
    expect(clean.unknownUploadExcelEnum).toBe('legacy-excel-value')
    expect(clean.parseMode).toBe('legacy-parse')
    expect(clean.inline).toBe(false)
    expect(clean.themeCss).toEqual(initial.themeCss)
    expect(clean.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(clean.placeholder).toBe('新占位')
    const parseMode = res.managerB2.getPluginProperties('input-excel')?.find((prop) => prop.name === 'parseMode')
    expect(parseMode?.options?.map((option) => option.value)).toEqual(['object', 'array'])
  }, 180000)
})
