// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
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

interface UnitCase {
  type: string
  name: string
  properties: number
  events: readonly string[]
  initial: SchemaObject
  readonlyFields?: readonly string[]
  writes: readonly {
    field: string
    run: (el: HTMLElement) => Promise<void>
    expected: unknown
  }[]
}

async function setTextareaField(el: HTMLElement, name: string, value: string) {
  const item = fieldItems(el, name)[0]
  const textarea = item?.querySelector<HTMLTextAreaElement>('textarea')
  if (!textarea) throw new Error(`Textarea field not found: ${name}`)
  await setTextareaValue(textarea, value)
}

const CASES: readonly UnitCase[] = [
  {
    type: 'code',
    name: 'code_a',
    properties: 11,
    events: HOST,
    initial: {
      type: 'code',
      name: 'code_a',
      value: 'const a = 1',
      language: 'javascript',
      customLang: { name: 'my-dsl', tokens: [{ regex: 'x', name: 'kw' }] },
    },
    writes: [
      {
        field: 'language',
        run: async (el) => setInputValue(fieldInput(el, 'language'), 'typescript'),
        expected: 'typescript',
      },
      {
        field: 'maxHeight',
        run: async (el) => setInputValue(fieldInput(el, 'maxHeight'), '320'),
        expected: 320,
      },
      {
        field: 'customLang',
        run: async (el) =>
          setTextareaField(el, 'customLang', '{"name":"my-dsl-2","tokens":[{"regex":"let","name":"kw"}]}'),
        expected: { name: 'my-dsl-2', tokens: [{ regex: 'let', name: 'kw' }] },
      },
    ],
  },
  ...(['date', 'datetime', 'time', 'month'] as const).map((type) => ({
    type,
    name: `${type}_a`,
    properties: 9,
    events: HOST,
    initial: {
      type,
      name: `${type}_a`,
      value: type === 'time' ? '10:30' : type === 'month' ? '2026-12' : '2026-12-28',
      placeholder: '-',
    },
    writes: [
      {
        field: 'format',
        run: async (el: HTMLElement) =>
          setInputValue(fieldInput(el, 'format'), type === 'time' ? 'HH:mm:ss' : 'YYYY/MM/DD'),
        expected: type === 'time' ? 'HH:mm:ss' : 'YYYY/MM/DD',
      },
      {
        field: 'placeholder',
        run: async (el: HTMLElement) => setInputValue(fieldInput(el, 'placeholder'), 'EMPTY'),
        expected: 'EMPTY',
      },
      {
        field: 'fromNow',
        run: async (el: HTMLElement) => clickSwitch(el, 'fromNow'),
        expected: true,
      },
      {
        field: 'value',
        run: async (el: HTMLElement) => setInputValue(fieldInput(el, 'value'), '1700000000'),
        expected: 1700000000,
      },
    ],
  })),
  {
    type: 'tpl',
    name: 'tpl_a',
    properties: 17,
    events: HOST,
    initial: { type: 'tpl', name: 'tpl_a', tpl: 'Hello ${name}', showNativeTitle: false },
    readonlyFields: ['popOver'],
    writes: [
      {
        field: 'maxLine',
        run: async (el) => setInputValue(fieldNumberInput(el, 'maxLine'), '3'),
        expected: 3,
      },
      {
        field: 'showNativeTitle',
        run: async (el) => clickSwitch(el, 'showNativeTitle'),
        expected: true,
      },
      {
        field: 'badge',
        run: async (el) => setTextareaField(el, 'badge', '{"mode":"text","text":"9"}'),
        expected: { mode: 'text', text: '9' },
      },
    ],
  },
  {
    type: 'html',
    name: 'html_a',
    properties: 17,
    events: HOST,
    initial: { type: 'html', name: 'html_a', html: '<b>raw</b>' },
    readonlyFields: ['popOver'],
    writes: [
      {
        field: 'maxLine',
        run: async (el) => setInputValue(fieldNumberInput(el, 'maxLine'), '2'),
        expected: 2,
      },
    ],
  },
  {
    type: 'json',
    name: 'json_a',
    properties: 15,
    events: HOST,
    initial: { type: 'json', name: 'json_a', value: { a: 1 }, quotesOnKeys: true },
    writes: [
      {
        field: 'levelExpand',
        run: async (el) => setInputValue(fieldNumberInput(el, 'levelExpand'), '2'),
        expected: 2,
      },
      {
        field: 'quotesOnKeys',
        run: async (el) => clickSwitch(el, 'quotesOnKeys'),
        expected: false,
      },
      {
        field: 'mutable',
        run: async (el) => clickSwitch(el, 'mutable'),
        expected: true,
      },
      {
        field: 'ellipsisThreshold',
        run: async (el) => setInputValue(fieldInput(el, 'ellipsisThreshold'), 'false'),
        expected: false,
      },
      {
        field: 'virtualThreshold',
        run: async (el) => setInputValue(fieldInput(el, 'virtualThreshold'), '50'),
        expected: 50,
      },
      {
        field: 'searchPlaceholder',
        run: async (el) => setInputValue(fieldInput(el, 'searchPlaceholder'), 'Find'),
        expected: 'Find',
      },
      {
        field: 'value',
        run: async (el) => setTextareaField(el, 'value', '{"b":[1,2]}'),
        expected: { b: [1, 2] },
      },
    ],
  },
  {
    type: 'link',
    name: 'link_a',
    properties: 10,
    events: HOST,
    initial: { type: 'link', name: 'link_a', href: '/a', body: 'A', blank: true },
    writes: [
      {
        field: 'href',
        run: async (el) => setInputValue(fieldInput(el, 'href'), '/next'),
        expected: '/next',
      },
      {
        field: 'blank',
        run: async (el) => clickSwitch(el, 'blank'),
        expected: false,
      },
      {
        field: 'disabled',
        run: async (el) => clickSwitch(el, 'disabled'),
        expected: true,
      },
      {
        field: 'badge',
        run: async (el) => setTextareaField(el, 'badge', '{"mode":"text","text":"5"}'),
        expected: { mode: 'text', text: '5' },
      },
    ],
  },
  {
    type: 'mapping',
    name: 'mapping_a',
    properties: 10,
    events: HOST,
    initial: {
      type: 'mapping',
      name: 'mapping_a',
      map: { online: '在线' },
      valueField: 'value',
      itemSchema: { type: 'tpl', tpl: '${item}' },
    },
    readonlyFields: ['itemSchema'],
    writes: [
      {
        field: 'labelField',
        run: async (el) => setInputValue(fieldInput(el, 'labelField'), 'label'),
        expected: 'label',
      },
      {
        field: 'map',
        run: async (el) => setTextareaField(el, 'map', '{"online":"上线","offline":"离线"}'),
        expected: { online: '上线', offline: '离线' },
      },
      {
        field: 'valueField',
        run: async (el) => setInputValue(fieldInput(el, 'valueField'), 'id'),
        expected: 'id',
      },
      {
        field: 'placeholder',
        run: async (el) => setInputValue(fieldInput(el, 'placeholder'), 'MISS'),
        expected: 'MISS',
      },
    ],
  },
  {
    type: 'markdown',
    name: 'markdown_a',
    properties: 5,
    events: HOST,
    initial: { type: 'markdown', name: 'markdown_a', value: '# Hello' },
    writes: [
      {
        field: 'name',
        run: async (el) => setInputValue(fieldInput(el, 'name'), 'mdKey'),
        expected: 'mdKey',
      },
      {
        field: 'value',
        run: async (el) => setTextareaField(el, 'value', '# Changed\n\nbody'),
        expected: '# Changed\n\nbody',
      },
      {
        field: 'options',
        run: async (el) => setTextareaField(el, 'options', '{"html":true,"breaks":true}'),
        expected: { html: true, breaks: true },
      },
    ],
  },
  {
    type: 'remark',
    name: 'remark_a',
    properties: 23,
    events: HOST,
    initial: { type: 'remark', name: 'remark_a', content: 'tip', label: '说明', rootClose: true },
    writes: [
      {
        field: 'label',
        run: async (el) => setInputValue(fieldInput(el, 'label'), '提示说明'),
        expected: '提示说明',
      },
      {
        field: 'rootClose',
        run: async (el) => clickSwitch(el, 'rootClose'),
        expected: false,
      },
      {
        field: 'trigger',
        run: async (el) => setTextareaField(el, 'trigger', '["hover","click"]'),
        expected: ['hover', 'click'],
      },
    ],
  },
  {
    type: 'search-box',
    name: 'search_a',
    properties: 13,
    events: ['search', 'change', 'focus', 'blur', ...HOST],
    initial: { type: 'search-box', name: 'search_a', placeholder: '-', enhance: false },
    writes: [
      {
        field: 'placeholder',
        run: async (el) => setInputValue(fieldInput(el, 'placeholder'), '搜索字段'),
        expected: '搜索字段',
      },
      {
        field: 'enhance',
        run: async (el) => clickSwitch(el, 'enhance'),
        expected: true,
      },
      {
        field: 'history',
        run: async (el) => setTextareaField(el, 'history', '{"enable":true,"limit":3}'),
        expected: { enable: true, limit: 3 },
      },
      {
        field: 'value',
        run: async (el) => setInputValue(fieldInput(el, 'value'), 'abc'),
        expected: 'abc',
      },
    ],
  },
]

describe('B-DispText real VamisEditor writeback, undo/redo, readonly cards and diagnostics', () => {
  it('writes real controls for all 9 units (12 canonicals + html alias) with exact undo/redo', async () => {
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

      const assertWrite = async (
        field: string,
        run: () => Promise<void>,
        expected: unknown,
      ) => {
        const before = cleanNodeSourceValue(m.schema)
        const beforeNode = cleanNodeSourceValue(node()) as Record<string, unknown>
        await run()
        expect(node()[field], `${unit.type}.${field}`).toEqual(expected)
        const after = cleanNodeSourceValue(m.schema)
        expect(after).not.toEqual(before)
        const afterNode = cleanNodeSourceValue(node()) as Record<string, unknown>
        for (const key of Object.keys(afterNode)) {
          if (key !== field) expect(afterNode[key], `${unit.type} non-target ${key}`).toEqual(beforeNode[key])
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
        await assertWrite(write.field, () => write.run(el), write.expected)
      }

      await switchRightTab(el, 'events')
      const menu = await openEventMenuNamesAndLabels(el)
      expect(menu.map((item) => item.name), `${unit.type} events`).toEqual([...unit.events])
      expect(menu.every((item) => item.label && !item.label.startsWith(unit.type))).toBe(true)
      await switchRightTab(el, 'properties')
    }
  }, 240000)
})
