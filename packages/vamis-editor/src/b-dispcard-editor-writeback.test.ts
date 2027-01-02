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
    type: 'card',
    label: 'card_a',
    properties: 33,
    events: HOST,
    initial: {
      type: 'card',
      header: { title: 'Header' },
      title: '卡片',
      subTitle: '副标题',
      description: '描述',
      desc: '旧描述',
      avatar: '/avatar.png',
      avatarText: '卡',
      highlight: false,
      href: '/detail',
      blank: true,
      body: { type: 'tpl', tpl: '正文' },
      media: { type: 'image', url: '/a.png' },
      mediaPosition: 'left',
      actions: [{ type: 'button', label: 'A' }],
      actionsCount: 2,
      toolbar: [{ type: 'button', label: 'T' }],
      itemAction: { actionType: 'toast', msg: 'hi' },
      secondary: '次要',
      bodyClassName: 'b1',
      footerClassName: 'b2',
      secondaryClassName: 'b3',
      headerClassName: 'b4',
      titleClassName: 'b5',
      subTitleClassName: 'b6',
      descriptionClassName: 'b7',
      imageClassName: 'b8',
      dragging: false,
      selectable: false,
      checkable: true,
      selected: false,
      hideCheckToggler: false,
      useCardLabel: true,
      checkOnItemClick: false,
    },
    readonlyFields: ['itemAction'],
    writes: [
      jsonWrite('header', '{"title":"Header2"}', { title: 'Header2' }),
      inputWrite('title', '新标题'),
      inputWrite('subTitle', '新副标题'),
      inputWrite('description', '新描述'),
      inputWrite('desc', '新desc'),
      inputWrite('avatar', '/avatar2.png'),
      inputWrite('avatarText', '卡2'),
      inputWrite('highlight', 'true', true),
      inputWrite('href', '/detail2'),
      switchWrite('blank', false),
      jsonWrite('body', '[{"type":"tpl","tpl":"正文2"}]', [{ type: 'tpl', tpl: '正文2' }]),
      jsonWrite('media', '{"type":"video","url":"/v.mp4"}', { type: 'video', url: '/v.mp4' }),
      selectWrite('mediaPosition', '右侧', 'right'),
      jsonWrite('actions', '[{"type":"button","label":"B"}]', [{ type: 'button', label: 'B' }]),
      numberWrite('actionsCount', '5', 5),
      jsonWrite('toolbar', '[{"type":"button","label":"TB"}]', [{ type: 'button', label: 'TB' }]),
      inputWrite('secondary', '次要2'),
      inputWrite('bodyClassName', 'b9'),
      inputWrite('footerClassName', 'b10'),
      inputWrite('secondaryClassName', 'b11'),
      inputWrite('headerClassName', 'b12'),
      inputWrite('titleClassName', 'b13'),
      inputWrite('subTitleClassName', 'b14'),
      inputWrite('descriptionClassName', 'b15'),
      inputWrite('imageClassName', 'b16'),
      switchWrite('dragging', true),
      switchWrite('selectable', true),
      switchWrite('checkable', false),
      switchWrite('selected', true),
      switchWrite('hideCheckToggler', true),
      switchWrite('useCardLabel', false),
      switchWrite('checkOnItemClick', true),
    ],
  },
  {
    type: 'cards',
    label: 'cards_a',
    properties: 17,
    events: ['selected', 'selectedChange', 'rowClick', 'orderChange', 'quickEditSubmit', ...HOST],
    initial: {
      type: 'cards',
      card: { header: { title: '${name}' } },
      source: '$items',
      placeholder: '暂无数据',
      title: '列表',
      header: [{ type: 'tpl', tpl: 'H' }],
      footer: [{ type: 'tpl', tpl: 'F' }],
      headerClassName: 'hc',
      footerClassName: 'fc',
      itemClassName: 'ic',
      columnsCount: 2,
      masonryLayout: false,
      selectable: false,
      multiple: true,
      checkOnItemClick: false,
      hideCheckToggler: false,
      checkAll: true,
      hideQuickSaveBtn: false,
    },
    writes: [
      jsonWrite('card', '{"header":{"title":"Item2"}}', { header: { title: 'Item2' } }),
      jsonWrite('source', '"${rows}"', '${rows}'),
      inputWrite('placeholder', '空数据'),
      inputWrite('title', '列表2'),
      jsonWrite('header', '[{"type":"tpl","tpl":"H2"}]', [{ type: 'tpl', tpl: 'H2' }]),
      jsonWrite('footer', '[{"type":"tpl","tpl":"F2"}]', [{ type: 'tpl', tpl: 'F2' }]),
      inputWrite('headerClassName', 'hc2'),
      inputWrite('footerClassName', 'fc2'),
      inputWrite('itemClassName', 'ic2'),
      numberWrite('columnsCount', '3', 3),
      switchWrite('masonryLayout', true),
      switchWrite('selectable', true),
      switchWrite('multiple', false),
      switchWrite('checkOnItemClick', true),
      switchWrite('hideCheckToggler', true),
      switchWrite('checkAll', false),
      switchWrite('hideQuickSaveBtn', true),
    ],
  },
  {
    type: 'carousel',
    label: 'carousel_a',
    properties: 20,
    events: ['change', ...HOST],
    initial: {
      type: 'carousel',
      options: [{ image: '/a.png' }],
      value: [{ image: '/b.png' }],
      name: 'slides',
      itemSchema: { type: 'tpl', tpl: '${item}' },
      auto: true,
      interval: 5000,
      duration: 500,
      width: '100%',
      height: '200px',
      controls: ['dots', 'arrows'],
      controlsTheme: 'light',
      animation: 'fade',
      thumbMode: 'contain',
      alwaysShowArrow: false,
      mouseEvent: false,
      loop: true,
      direction: 'horizontal',
      icons: { prev: { type: 'tpl', tpl: '<' } },
      multiple: { count: 2 },
      placeholder: '-',
    },
    readonlyFields: ['itemSchema'],
    writes: [
      jsonWrite('options', '[{"image":"/c.png"}]', [{ image: '/c.png' }]),
      jsonWrite('value', '[{"image":"/d.png"}]', [{ image: '/d.png' }]),
      inputWrite('name', 'slides2'),
      switchWrite('auto', false),
      inputWrite('interval', '3000', 3000),
      inputWrite('duration', '600', 600),
      inputWrite('width', '320px'),
      inputWrite('height', '240px'),
      jsonWrite('controls', '["arrows"]', ['arrows']),
      selectWrite('controlsTheme', '深色', 'dark'),
      selectWrite('animation', '滑动', 'slide'),
      selectWrite('thumbMode', '铺满裁剪', 'cover'),
      switchWrite('alwaysShowArrow', true),
      switchWrite('mouseEvent', true),
      switchWrite('loop', false),
      selectWrite('direction', '垂直', 'vertical'),
      jsonWrite('icons', '{"next":{"type":"tpl","tpl":">"}}', { next: { type: 'tpl', tpl: '>' } }),
      jsonWrite('multiple', '{"count":3}', { count: 3 }),
      inputWrite('placeholder', '暂无'),
    ],
  },
  {
    type: 'each',
    label: 'each_a',
    properties: 9,
    events: HOST,
    initial: {
      type: 'each',
      value: [{ name: 'a' }],
      source: '${items}',
      name: 'loop',
      items: { type: 'tpl', tpl: '${item.name}' },
      body: { type: 'tpl', tpl: '${item.name}' },
      placeholder: '空',
      itemKeyName: 'item',
      indexKeyName: 'index',
      maxLength: 5,
    },
    writes: [
      jsonWrite('value', '[{"name":"b"}]', [{ name: 'b' }]),
      jsonWrite('source', '"${rows}"', '${rows}'),
      inputWrite('name', 'loop2'),
      jsonWrite('items', '{"type":"tpl","tpl":"${item.title}"}', { type: 'tpl', tpl: '${item.title}' }),
      jsonWrite('body', '{"type":"tpl","tpl":"${item.title}"}', { type: 'tpl', tpl: '${item.title}' }),
      inputWrite('placeholder', '空2'),
      inputWrite('itemKeyName', 'entry'),
      inputWrite('indexKeyName', 'idx'),
      inputWrite('maxLength', '3', 3),
    ],
  },
  {
    type: 'grid-nav',
    label: 'grid-nav_a',
    properties: 14,
    events: HOST,
    initial: {
      type: 'grid-nav',
      options: [{ icon: '/a.png', text: 'A' }],
      value: [{ icon: '/b.png', text: 'B' }],
      name: 'tiles',
      source: '${items}',
      columnNum: 4,
      square: false,
      center: true,
      border: true,
      reverse: false,
      direction: 'vertical',
      gutter: 8,
      iconRatio: 60,
      itemClassName: 'gn-item',
      contentClassName: 'gn-content',
    },
    writes: [
      jsonWrite('options', '[{"icon":"/c.png","text":"C"}]', [{ icon: '/c.png', text: 'C' }]),
      jsonWrite('value', '[{"icon":"/d.png","text":"D"}]', [{ icon: '/d.png', text: 'D' }]),
      inputWrite('name', 'tiles2'),
      inputWrite('source', '${list}'),
      numberWrite('columnNum', '3', 3),
      switchWrite('square', true),
      switchWrite('center', false),
      switchWrite('border', false),
      switchWrite('reverse', true),
      selectWrite('direction', '水平', 'horizontal'),
      inputWrite('gutter', '12', 12),
      numberWrite('iconRatio', '50', 50),
      inputWrite('itemClassName', 'gn-item2'),
      inputWrite('contentClassName', 'gn-content2'),
    ],
  },
  {
    type: 'list',
    label: 'list_a',
    properties: 20,
    events: ['itemClick', ...HOST],
    initial: {
      type: 'list',
      title: '列表',
      source: '$items',
      value: [{ name: 'a' }],
      name: 'rows',
      maxLength: 10,
      listItem: { title: '${name}' },
      placeholder: '暂无数据',
      header: [{ type: 'tpl', tpl: 'H' }],
      footer: [{ type: 'tpl', tpl: 'F' }],
      headerClassName: 'lhc',
      footerClassName: 'lfc',
      itemClassName: 'lic',
      innerClassName: 'lin',
      itemAction: { actionType: 'toast', msg: 'row' },
      showIndexBar: false,
      indexField: 'title',
      indexBarOffset: 0,
      selectable: false,
      multiple: true,
      checkOnItemClick: false,
    },
    readonlyFields: ['itemAction'],
    writes: [
      inputWrite('title', '列表2'),
      jsonWrite('source', '"${rows}"', '${rows}'),
      jsonWrite('value', '[{"name":"b"}]', [{ name: 'b' }]),
      inputWrite('name', 'rows2'),
      inputWrite('maxLength', '5', 5),
      jsonWrite('listItem', '{"title":"${title}"}', { title: '${title}' }),
      inputWrite('placeholder', '空列表'),
      jsonWrite('header', '[{"type":"tpl","tpl":"H2"}]', [{ type: 'tpl', tpl: 'H2' }]),
      jsonWrite('footer', '[{"type":"tpl","tpl":"F2"}]', [{ type: 'tpl', tpl: 'F2' }]),
      inputWrite('headerClassName', 'lhc2'),
      inputWrite('footerClassName', 'lfc2'),
      inputWrite('itemClassName', 'lic2'),
      inputWrite('innerClassName', 'lin2'),
      switchWrite('showIndexBar', true),
      inputWrite('indexField', 'name'),
      numberWrite('indexBarOffset', '12', 12),
      switchWrite('selectable', true),
      switchWrite('multiple', false),
      switchWrite('checkOnItemClick', true),
    ],
  },
]

describe('B-DispCard real VamisEditor writeback, undo/redo, readonly cards and diagnostics', () => {
  it('writes real controls for all 6 canonicals with exact undo/redo', async () => {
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
  }, 600000)
})
