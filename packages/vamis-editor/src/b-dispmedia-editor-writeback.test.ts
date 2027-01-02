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
  openEventMenuNamesAndLabels,
  setInputValue,
  setTextareaValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { shouldRunFullUndoRedo } from './test-undo-sampler'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const HOST = ['click', 'mouseenter', 'mouseleave']

interface WriteCase {
  field: string
  run: (el: HTMLElement) => Promise<void>
  expected: unknown
}

const inputWrite = (field: string, value: string, expected: unknown = value): WriteCase => ({
  field,
  run: (el) => setInputValue(fieldInput(el, field), value),
  expected,
})

const numberWrite = (field: string, value: string, expected: number): WriteCase => ({
  field,
  run: (el) => setInputValue(fieldNumberInput(el, field), value),
  expected,
})

const jsonWrite = (field: string, text: string, expected: unknown): WriteCase => ({
  field,
  run: async (el) => {
    const item = fieldItems(el, field)[0]
    const textarea = item?.querySelector<HTMLTextAreaElement>('textarea')
    if (!textarea) throw new Error(`Textarea field not found: ${field}`)
    await setTextareaValue(textarea, text)
  },
  expected,
})

const switchWrite = (field: string, expected: boolean): WriteCase => ({
  field,
  run: (el) => clickSwitch(el, field),
  expected,
})

const selectWrite = (field: string, optionLabel: string, expected: unknown): WriteCase => ({
  field,
  run: (el) => chooseSelectOption(el, field, optionLabel),
  expected,
})

interface UnitCase {
  type: string
  label: string
  properties: number
  events: readonly string[]
  initial: SchemaObject
  readonlyFields?: readonly string[]
  writes: readonly WriteCase[]
}

const CASES: readonly UnitCase[] = [
  {
    type: 'iframe',
    label: 'iframe_a',
    properties: 8,
    events: HOST,
    initial: {
      type: 'iframe',
      src: '/embed/old',
      width: 320,
      height: '240px',
      name: 'frameA',
      allow: 'camera',
      sandbox: 'allow-scripts',
      referrerpolicy: 'origin',
      frameBorder: 0,
    },
    writes: [
      inputWrite('src', '/embed/new'),
      inputWrite('width', '480', 480),
      inputWrite('height', '300px'),
      inputWrite('name', 'frameB'),
      inputWrite('allow', 'microphone'),
      inputWrite('sandbox', 'allow-same-origin'),
      selectWrite('referrerpolicy', '仅同源', 'same-origin'),
      numberWrite('frameBorder', '1', 1),
    ],
  },
  {
    type: 'image',
    label: 'image_a',
    properties: 35,
    events: HOST,
    initial: {
      type: 'image',
      src: '/img.png',
      url: '/url.png',
      value: '/value.png',
      name: 'imgName',
      title: '标题',
      imageCaption: '描述',
      caption: '旧描述',
      alt: 'alt',
      href: '/go',
      originalSrc: '/orig.png',
      enlargeAble: false,
      enlargeTitle: '放大标题',
      enlargeCaption: '放大描述',
      enlargeWithGallary: true,
      thumbMode: 'contain',
      thumbRatio: '1:1',
      imageMode: 'thumb',
      width: 120,
      height: '120px',
      defaultImage: '/def.png',
      placeholder: '占位',
      showToolbar: false,
      toolbarActions: [{ key: 'zoomIn' }],
      clickAction: { actionType: 'toast', msg: '点击' },
      maxScale: 200,
      minScale: 50,
      innerClassName: 'ic',
      imageClassName: 'imc',
      thumbClassName: 'tc',
      imageGallaryClassName: 'gc',
      htmlTarget: '_blank',
      blank: false,
      hoverMode: 'text-style-2',
      maskColor: '#000',
      fontStyle: { fontSize: '14px' },
    },
    readonlyFields: ['clickAction'],
    writes: [
      inputWrite('src', '/img2.png'),
      inputWrite('url', '/url2.png'),
      inputWrite('value', '/value2.png'),
      inputWrite('name', 'imgName2'),
      inputWrite('title', '新标题'),
      inputWrite('imageCaption', '新描述'),
      inputWrite('caption', '新描述别名'),
      inputWrite('alt', 'alt2'),
      inputWrite('href', '/go2'),
      inputWrite('originalSrc', '/orig2.png'),
      switchWrite('enlargeAble', true),
      inputWrite('enlargeTitle', '放大标题2'),
      inputWrite('enlargeCaption', '放大描述2'),
      switchWrite('enlargeWithGallary', false),
      selectWrite('thumbMode', '铺满裁剪', 'cover'),
      selectWrite('thumbRatio', '4:3', '4:3'),
      selectWrite('imageMode', '原图', 'original'),
      inputWrite('width', '240', 240),
      inputWrite('height', '180px'),
      inputWrite('defaultImage', '/def2.png'),
      inputWrite('placeholder', '占位2'),
      switchWrite('showToolbar', true),
      jsonWrite('toolbarActions', '[{"key":"zoomIn","label":"Z"}]', [{ key: 'zoomIn', label: 'Z' }]),
      inputWrite('maxScale', '250', 250),
      inputWrite('minScale', '40', 40),
      inputWrite('innerClassName', 'ic2'),
      inputWrite('imageClassName', 'imc2'),
      inputWrite('thumbClassName', 'tc2'),
      inputWrite('imageGallaryClassName', 'gc2'),
      inputWrite('htmlTarget', '_self'),
      switchWrite('blank', true),
      selectWrite('hoverMode', '悬停滑入', 'hover-slide'),
      inputWrite('maskColor', 'rgba(1,2,3,0.5)'),
      jsonWrite('fontStyle', '{"fontSize":"12px","color":"red"}', { fontSize: '12px', color: 'red' }),
    ],
  },
  {
    type: 'images',
    label: 'images_a',
    properties: 25,
    events: HOST,
    initial: {
      type: 'images',
      source: '$items',
      options: ['/a.png'],
      value: ['/b.png'],
      name: 'imgs',
      delimiter: '|',
      src: '${item.image}',
      originalSrc: '${item.src}',
      defaultImage: '/default.png',
      placeholder: 'empty',
      displayMode: 'thumb',
      fullThumbMode: 'cover',
      thumbMode: 'contain',
      thumbRatio: '1:1',
      sortType: 'sm-ss-sss-m',
      width: 800,
      height: '450',
      hoverMode: 'text-style-4',
      maskColor: '#000',
      fontStyle: { fontSize: '15px' },
      listClassName: 'lc',
      enlargeAble: false,
      enlargeWithGallary: true,
      showToolbar: false,
      toolbarActions: [],
      imageGallaryClassName: 'gc',
    },
    writes: [
      inputWrite('source', '${rows}'),
      jsonWrite('options', '["/c.png"]', ['/c.png']),
      jsonWrite('value', '["/d.png"]', ['/d.png']),
      inputWrite('name', 'imgs2'),
      inputWrite('delimiter', ';'),
      inputWrite('src', '${item.url}'),
      inputWrite('originalSrc', '${item.original}'),
      inputWrite('defaultImage', '/def2.png'),
      inputWrite('placeholder', 'empty2'),
      selectWrite('displayMode', '大图轮播', 'full'),
      selectWrite('fullThumbMode', '完整显示', 'contain'),
      selectWrite('thumbMode', '铺满裁剪', 'cover'),
      selectWrite('thumbRatio', '16:9', '16:9'),
      inputWrite('sortType', 'even-2-3'),
      inputWrite('width', '600', 600),
      inputWrite('height', '300px'),
      selectWrite('hoverMode', '悬停滑入', 'hover-slide'),
      inputWrite('maskColor', '#111'),
      jsonWrite('fontStyle', '{"fontSize":"16px"}', { fontSize: '16px' }),
      inputWrite('listClassName', 'lc2'),
      switchWrite('enlargeAble', true),
      switchWrite('enlargeWithGallary', false),
      switchWrite('showToolbar', true),
      jsonWrite('toolbarActions', '[{"key":"zoomIn"}]', [{ key: 'zoomIn' }]),
      inputWrite('imageGallaryClassName', 'gc2'),
    ],
  },
  {
    type: 'log',
    label: 'log_a',
    properties: 10,
    events: HOST,
    initial: {
      type: 'log',
      source: 'line one',
      placeholder: 'loading',
      encoding: 'utf-8',
      credentials: 'include',
      height: 500,
      rowHeight: 22,
      autoScroll: true,
      maxLength: 100,
      disableColor: false,
      operation: ['stop', 'restart', 'showLineNumber', 'clear', 'filter'],
    },
    writes: [
      inputWrite('source', 'line two'),
      inputWrite('placeholder', 'waiting'),
      inputWrite('encoding', 'gbk'),
      selectWrite('credentials', '省略凭据', 'omit'),
      numberWrite('height', '320', 320),
      numberWrite('rowHeight', '18', 18),
      switchWrite('autoScroll', false),
      numberWrite('maxLength', '200', 200),
      switchWrite('disableColor', true),
      jsonWrite('operation', '["stop","clear"]', ['stop', 'clear']),
    ],
  },
  {
    type: 'office-viewer',
    label: 'office_a',
    properties: 9,
    events: HOST,
    initial: {
      type: 'office-viewer',
      src: '/doc/old.docx',
      url: '/doc/alias-old.docx',
      name: 'docField',
      display: true,
      loading: false,
      enableVar: false,
      trackExpression: '${users}',
      wordOptions: { padding: '8px' },
      excelOptions: { height: 500 },
    },
    writes: [
      inputWrite('src', '/doc/new.docx'),
      inputWrite('url', '/doc/alias-new.docx'),
      inputWrite('name', 'docField2'),
      switchWrite('display', false),
      switchWrite('loading', true),
      switchWrite('enableVar', true),
      inputWrite('trackExpression', '${orders}'),
      jsonWrite('wordOptions', '{"padding":"4px"}', { padding: '4px' }),
      jsonWrite('excelOptions', '{"height":300}', { height: 300 }),
    ],
  },
  {
    type: 'pdf-viewer',
    label: 'pdf_a',
    properties: 6,
    events: HOST,
    initial: {
      type: 'pdf-viewer',
      src: '/pdf/old.pdf',
      url: '/pdf/alias-old.pdf',
      name: 'pdfField',
      width: 400,
      height: 300,
      background: '#fff',
    },
    writes: [
      inputWrite('src', '/pdf/new.pdf'),
      inputWrite('url', '/pdf/alias-new.pdf'),
      inputWrite('name', 'pdfField2'),
      numberWrite('width', '500', 500),
      numberWrite('height', '400', 400),
      inputWrite('background', '#f5f5f5'),
    ],
  },
  {
    type: 'video',
    label: 'video_a',
    properties: 19,
    events: ['play', 'pause', 'ended', ...HOST],
    initial: {
      type: 'video',
      src: 'raw:/v.mp4',
      poster: 'raw:/poster.png',
      videoType: 'video/x-flv',
      isLive: false,
      aspectRatio: 'auto',
      minVideoDuration: 10,
      jumpFrame: true,
      frames: { '00:10': '/f1.png' },
      columnsCount: 8,
      jumpBufferDuration: 0,
      stopOnNextFrame: false,
      framesClassName: 'fc',
      playerClassName: 'pc',
      rates: [1, 1.5],
      minPosterDimension: { width: 100, height: 80 },
      splitPoster: false,
      autoPlay: false,
      muted: false,
      loop: false,
    },
    writes: [
      inputWrite('src', '/v2.mp4'),
      inputWrite('poster', '/p2.png'),
      selectWrite('videoType', 'HLS 直播流', 'application/x-mpegURL'),
      switchWrite('isLive', true),
      selectWrite('aspectRatio', '4:3', '4:3'),
      numberWrite('minVideoDuration', '20', 20),
      switchWrite('jumpFrame', false),
      jsonWrite('frames', '{"00:20":"/f2.png"}', { '00:20': '/f2.png' }),
      numberWrite('columnsCount', '4', 4),
      numberWrite('jumpBufferDuration', '3', 3),
      switchWrite('stopOnNextFrame', true),
      inputWrite('framesClassName', 'fc2'),
      inputWrite('playerClassName', 'pc2'),
      jsonWrite('rates', '[1,2]', [1, 2]),
      jsonWrite('minPosterDimension', '{"width":200,"height":150}', { width: 200, height: 150 }),
      switchWrite('splitPoster', true),
      switchWrite('autoPlay', true),
      switchWrite('muted', true),
      switchWrite('loop', true),
    ],
  },
]

describe('B-DispMedia real VamisEditor writeback, undo/redo, readonly cards and diagnostics', () => {
  it('writes real controls for all 7 canonicals with exact undo/redo', async () => {
    const body = CASES.map((unit) => JSON.parse(JSON.stringify(unit.initial)) as SchemaObject)
    const initialBody = JSON.parse(JSON.stringify(body)) as SchemaObject[]
    const { el, manager } = await mountBl01Editor({ type: 'form', actions: [], body })
    const m = manager()

    for (let i = 0; i < CASES.length; i += 1) {
      const unit = CASES[i]
      const node = () => (m.schema.body as SchemaObject[])[i]
      m.setActiveId(String(node().$$id || ''))
      await flush(6)
      await switchRightTab(el, 'properties')

      expect(m.getPluginProperties(unit.type)?.map((prop) => prop.name), unit.type).toHaveLength(unit.properties)
      expect(m.getPropertyContractDiagnostics()).toEqual([])
      expect(m.getStyleContractDiagnostics()).toEqual([])
      expect(m.getEventContractDiagnostics()).toEqual([])
      expect(cleanNodeSourceValue(m.schema)).toEqual(
        cleanNodeSourceValue({ type: 'form', actions: [], body: initialBody }) as never,
      )
      for (const field of unit.readonlyFields || []) {
        expect(
          el.querySelectorAll(`[data-contract-readonly][data-field-name="${field}"]`),
          `${unit.type} readonly ${field}`,
        ).toHaveLength(1)
      }

      const assertWrite = async (write: WriteCase) => {
        const before = cleanNodeSourceValue(m.schema)
        const beforeNode = cleanNodeSourceValue(node()) as Record<string, unknown>
        await write.run(el)
        expect(node()[write.field], `${unit.type}.${write.field}`).toEqual(write.expected)
        const after = cleanNodeSourceValue(m.schema)
        expect(after).not.toEqual(before)
        const afterNode = cleanNodeSourceValue(node()) as Record<string, unknown>
        for (const key of Object.keys(afterNode)) {
          if (key !== write.field) expect(afterNode[key], `${unit.type} non-target ${key}`).toEqual(beforeNode[key])
        }
        if (shouldRunFullUndoRedo(m)) {
          m.undo()
          await flush(6)
          expect(cleanNodeSourceValue(m.schema)).toEqual(before)
          m.redo()
          await flush(6)
          expect(cleanNodeSourceValue(m.schema)).toEqual(after)
          m.undo()
          await flush(6)
          expect(cleanNodeSourceValue(m.schema)).toEqual(before)
        } else {
          m.undo()
          await flush(6)
          expect(cleanNodeSourceValue(m.schema)).toEqual(before)
        }
      }

      for (const write of unit.writes) {
        await assertWrite(write)
      }

      await switchRightTab(el, 'events')
      const menu = await openEventMenuNamesAndLabels(el)
      expect(menu.map((item) => item.name), `${unit.type} events`).toEqual([...unit.events])
      expect(menu.every((item) => item.label && !item.label.startsWith(unit.type))).toBe(true)
      await switchRightTab(el, 'properties')
    }
  }, 900000)
})
