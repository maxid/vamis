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
const TAG_EVENTS = ['click', 'mouseenter', 'mouseleave', 'close']

interface UnitCase {
  type: string
  label: string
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
    type: 'color',
    label: 'color_a',
    properties: 4,
    events: HOST,
    initial: { type: 'color', name: 'color_a', value: '#ff0000', defaultColor: '#000000' },
    writes: [
      {
        field: 'value',
        run: async (el) => setInputValue(fieldInput(el, 'value'), '#00ff00'),
        expected: '#00ff00',
      },
      {
        field: 'defaultColor',
        run: async (el) => setInputValue(fieldInput(el, 'defaultColor'), '#ffffff'),
        expected: '#ffffff',
      },
      {
        field: 'showValue',
        run: async (el) => clickSwitch(el, 'showValue'),
        expected: false,
      },
    ],
  },
  {
    type: 'number',
    label: 'number_a',
    properties: 9,
    events: HOST,
    initial: {
      type: 'number',
      name: 'number_a',
      value: 1234.5,
      precision: 2,
      kilobitSeparator: true,
    },
    writes: [
      {
        field: 'precision',
        run: async (el) => setInputValue(fieldNumberInput(el, 'precision'), '3'),
        expected: 3,
      },
      {
        field: 'prefix',
        run: async (el) => setInputValue(fieldInput(el, 'prefix'), '¥'),
        expected: '¥',
      },
      {
        field: 'percent',
        run: async (el) => setInputValue(fieldInput(el, 'percent'), '2'),
        expected: 2,
      },
      {
        field: 'percent',
        run: async (el) => setInputValue(fieldInput(el, 'percent'), 'true'),
        expected: true,
      },
      {
        field: 'unitOptions',
        run: async (el) => setTextareaField(el, 'unitOptions', '["kg","g"]'),
        expected: ['kg', 'g'],
      },
      {
        field: 'kilobitSeparator',
        run: async (el) => clickSwitch(el, 'kilobitSeparator'),
        expected: false,
      },
      {
        field: 'value',
        run: async (el) => setInputValue(fieldInput(el, 'value'), '42.5'),
        expected: 42.5,
      },
    ],
  },
  {
    type: 'icon',
    label: 'icon_a',
    properties: 4,
    events: HOST,
    initial: { type: 'icon', icon: 'fa fa-check' },
    writes: [
      {
        field: 'icon',
        run: async (el) => setInputValue(fieldInput(el, 'icon'), 'plus'),
        expected: 'plus',
      },
      {
        field: 'vendor',
        run: async (el) => setInputValue(fieldInput(el, 'vendor'), 'iconfont'),
        expected: 'iconfont',
      },
      {
        field: 'iconContent',
        run: async (el) => setInputValue(fieldInput(el, 'iconContent'), 'my-icon'),
        expected: 'my-icon',
      },
      {
        field: 'badge',
        run: async (el) => setTextareaField(el, 'badge', '{"mode":"text","text":"5"}'),
        expected: { mode: 'text', text: '5' },
      },
    ],
  },
  {
    type: 'icon',
    label: 'icon_object',
    properties: 4,
    events: HOST,
    initial: { type: 'icon', name: 'icon_object', icon: { type: 'icon', icon: 'plus' }, vendor: 'fa' },
    readonlyFields: ['icon'],
    writes: [
      {
        field: 'vendor',
        run: async (el) => setInputValue(fieldInput(el, 'vendor'), 'iconfont'),
        expected: 'iconfont',
      },
      {
        field: 'iconContent',
        run: async (el) => setInputValue(fieldInput(el, 'iconContent'), 'object-icon'),
        expected: 'object-icon',
      },
    ],
  },
  {
    type: 'progress',
    label: 'progress_a',
    properties: 15,
    events: HOST,
    initial: { type: 'progress', name: 'progress_a', value: 60, mode: 'line', showLabel: true, animate: true },
    writes: [
      {
        field: 'value',
        run: async (el) => setInputValue(fieldInput(el, 'value'), '75'),
        expected: 75,
      },
      {
        field: 'mode',
        run: async (el) => chooseSelectOption(el, 'mode', '环形'),
        expected: 'circle',
      },
      {
        field: 'map',
        run: async (el) => setTextareaField(el, 'map', '["#ff0000","#00ff00"]'),
        expected: ['#ff0000', '#00ff00'],
      },
      {
        field: 'threshold',
        run: async (el) => setTextareaField(el, 'threshold', '[{"value":"50","color":"red"}]'),
        expected: [{ value: '50', color: 'red' }],
      },
      {
        field: 'showThresholdText',
        run: async (el) => clickSwitch(el, 'showThresholdText'),
        expected: true,
      },
      {
        field: 'progressClassName',
        run: async (el) => setInputValue(fieldInput(el, 'progressClassName'), 'my-progress'),
        expected: 'my-progress',
      },
    ],
  },
  {
    type: 'qrcode',
    label: 'qrcode_a',
    properties: 18,
    events: HOST,
    initial: { type: 'qrcode', name: 'qrcode_a', value: 'hello', codeSize: 128 },
    writes: [
      {
        field: 'value',
        run: async (el) => setTextareaField(el, 'value', 'https://vamis.example/qr'),
        expected: 'https://vamis.example/qr',
      },
      {
        field: 'codeSize',
        run: async (el) => setInputValue(fieldNumberInput(el, 'codeSize'), '256'),
        expected: 256,
      },
      {
        field: 'level',
        run: async (el) => chooseSelectOption(el, 'level', '高 (H)'),
        expected: 'H',
      },
      {
        field: 'mode',
        run: async (el) => chooseSelectOption(el, 'mode', 'SVG'),
        expected: 'svg',
      },
      {
        field: 'imageSettings',
        run: async (el) => setTextareaField(el, 'imageSettings', '{"src":"/logo.png","width":32}'),
        expected: { src: '/logo.png', width: 32 },
      },
      {
        field: 'eyeType',
        run: async (el) => chooseSelectOption(el, 'eyeType', '圆形'),
        expected: 'circle',
      },
    ],
  },
  {
    type: 'qr-code',
    label: 'qr_alias',
    properties: 18,
    events: HOST,
    initial: { type: 'qr-code', name: 'qr_alias', value: 'alias' },
    writes: [
      {
        field: 'value',
        run: async (el) => setTextareaField(el, 'value', 'alias-content'),
        expected: 'alias-content',
      },
      {
        field: 'name',
        run: async (el) => setInputValue(fieldInput(el, 'name'), 'qr_renamed'),
        expected: 'qr_renamed',
      },
      {
        field: 'level',
        run: async (el) => chooseSelectOption(el, 'level', '中 (M)'),
        expected: 'M',
      },
    ],
  },
  {
    type: 'barcode',
    label: 'barcode_a',
    properties: 4,
    events: HOST,
    initial: { type: 'barcode', name: 'barcode_a', value: '12345' },
    writes: [
      {
        field: 'value',
        run: async (el) => setInputValue(fieldInput(el, 'value'), 'ABC-123'),
        expected: 'ABC-123',
      },
      {
        field: 'name',
        run: async (el) => setInputValue(fieldInput(el, 'name'), 'barcode_renamed'),
        expected: 'barcode_renamed',
      },
      {
        field: 'options',
        run: async (el) => setTextareaField(el, 'options', '{"format":"CODE39","width":3}'),
        expected: { format: 'CODE39', width: 3 },
      },
    ],
  },
  {
    type: 'status',
    label: 'status_a',
    properties: 7,
    events: HOST,
    initial: { type: 'status', name: 'status_a', value: 'success' },
    writes: [
      {
        field: 'value',
        run: async (el) => setInputValue(fieldInput(el, 'value'), 'true'),
        expected: true,
      },
      {
        field: 'placeholder',
        run: async (el) => setInputValue(fieldInput(el, 'placeholder'), 'N/A'),
        expected: 'N/A',
      },
      {
        field: 'map',
        run: async (el) => setTextareaField(el, 'map', '{"success":"svg-success"}'),
        expected: { success: 'svg-success' },
      },
      {
        field: 'labelMap',
        run: async (el) => setTextareaField(el, 'labelMap', '{"success":"完成"}'),
        expected: { success: '完成' },
      },
      {
        field: 'source',
        run: async (el) =>
          setTextareaField(
            el,
            'source',
            '{"success":{"label":"完成","icon":"svg-success","color":"#00aa00","className":"ok"}}',
          ),
        expected: {
          success: { label: '完成', icon: 'svg-success', color: '#00aa00', className: 'ok' },
        },
      },
      {
        field: 'data',
        run: async (el) => setTextareaField(el, 'data', '{"status":"offline"}'),
        expected: { status: 'offline' },
      },
    ],
  },
  {
    type: 'tag',
    label: 'tag_a',
    properties: 11,
    events: TAG_EVENTS,
    initial: { type: 'tag', label: '标签', displayMode: 'normal' },
    writes: [
      {
        field: 'label',
        run: async (el) => setInputValue(fieldInput(el, 'label'), '新标签'),
        expected: '新标签',
      },
      {
        field: 'value',
        run: async (el) => setInputValue(fieldInput(el, 'value'), 'tag-value'),
        expected: 'tag-value',
      },
      {
        field: 'displayMode',
        run: async (el) => chooseSelectOption(el, 'displayMode', '线性'),
        expected: 'rounded',
      },
      {
        field: 'color',
        run: async (el) => setInputValue(fieldInput(el, 'color'), '#123456'),
        expected: '#123456',
      },
      {
        field: 'icon',
        run: async (el) => setInputValue(fieldInput(el, 'icon'), 'fa fa-check'),
        expected: 'fa fa-check',
      },
      {
        field: 'closeIcon',
        run: async (el) => setInputValue(fieldInput(el, 'closeIcon'), 'fa fa-times'),
        expected: 'fa fa-times',
      },
      {
        field: 'closable',
        run: async (el) => clickSwitch(el, 'closable'),
        expected: true,
      },
      {
        field: 'checkable',
        run: async (el) => clickSwitch(el, 'checkable'),
        expected: true,
      },
      {
        field: 'checked',
        run: async (el) => clickSwitch(el, 'checked'),
        expected: true,
      },
      {
        field: 'disabled',
        run: async (el) => clickSwitch(el, 'disabled'),
        expected: true,
      },
    ],
  },
]

describe('B-DispBadge real VamisEditor writeback, undo/redo, readonly cards and diagnostics', () => {
  it('writes real controls for all 8 canonicals + qr-code alias with exact undo/redo', async () => {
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

      const assertWrite = async (field: string, run: () => Promise<void>, expected: unknown) => {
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
  }, 300000)
})
