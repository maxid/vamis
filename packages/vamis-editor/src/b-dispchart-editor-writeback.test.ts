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
    type: 'calendar',
    label: 'calendar_a',
    properties: 9,
    events: ['change', 'click', 'mouseenter', 'mouseleave'],
    initial: {
      type: 'calendar',
      value: '2026-12-28',
      name: 'calendar_a',
      schedules: [{ startTime: '2026-12-28', content: '会议' }],
      scheduleAction: { actionType: 'dialog' },
      largeMode: false,
      todayActiveStyle: { color: 'red' },
    },
    readonlyFields: ['scheduleAction'],
    writes: [
      {
        field: 'value',
        run: async (el) => setInputValue(fieldInput(el, 'value'), '2026-12-29'),
        expected: '2026-12-29',
      },
      {
        field: 'name',
        run: async (el) => setInputValue(fieldInput(el, 'name'), 'calendar_b'),
        expected: 'calendar_b',
      },
      {
        field: 'format',
        run: async (el) => setInputValue(fieldInput(el, 'format'), 'YYYY-MM-DD'),
        expected: 'YYYY-MM-DD',
      },
      {
        field: 'valueFormat',
        run: async (el) => setInputValue(fieldInput(el, 'valueFormat'), 'X'),
        expected: 'X',
      },
      {
        field: 'schedules',
        run: async (el) =>
          setTextareaField(el, 'schedules', '[{"startTime":"2026-12-30","content":"评审"}]'),
        expected: [{ startTime: '2026-12-30', content: '评审' }],
      },
      {
        field: 'scheduleClassNames',
        run: async (el) => setTextareaField(el, 'scheduleClassNames', '["bg-danger","bg-info"]'),
        expected: ['bg-danger', 'bg-info'],
      },
      {
        field: 'todayActiveStyle',
        run: async (el) => setTextareaField(el, 'todayActiveStyle', '{"color":"rgb(1, 2, 3)"}'),
        expected: { color: 'rgb(1, 2, 3)' },
      },
      {
        field: 'largeMode',
        run: async (el) => clickSwitch(el, 'largeMode'),
        expected: true,
      },
    ],
  },
  {
    type: 'chart',
    label: 'chart_a',
    properties: 19,
    events: ['init', 'click', 'mouseover', 'legendselectchanged', 'finished'],
    initial: {
      type: 'chart',
      name: 'chart_a',
      config: { series: [{ type: 'line', data: [1, 2] }] },
      dataFilter: 'ctx',
      width: '100%',
      height: '300px',
      interval: 3000,
      initFetch: true,
      chartTheme: { color: ['#111'] },
      data: { a: 1 },
      clickAction: { actionType: 'toast', args: { msg: 'hi' } },
    },
    readonlyFields: ['clickAction'],
    writes: [
      {
        field: 'config',
        run: async (el) => setTextareaField(el, 'config', '{"series":[{"type":"bar","data":[3,4]}]}'),
        expected: { series: [{ type: 'bar', data: [3, 4] }] },
      },
      {
        field: 'chart',
        run: async (el) => setTextareaField(el, 'chart', '{"title":{"text":"T"}}'),
        expected: { title: { text: 'T' } },
      },
      {
        field: 'source',
        run: async (el) => setTextareaField(el, 'source', '"${chartSource}"'),
        expected: '${chartSource}',
      },
      {
        field: 'dataFilter',
        run: async (el) => setInputValue(fieldInput(el, 'dataFilter'), 'config => config'),
        expected: 'config => config',
      },
      {
        field: 'width',
        run: async (el) => setInputValue(fieldInput(el, 'width'), '480px'),
        expected: '480px',
      },
      {
        field: 'height',
        run: async (el) => setInputValue(fieldInput(el, 'height'), '240px'),
        expected: '240px',
      },
      {
        field: 'interval',
        run: async (el) => setInputValue(fieldNumberInput(el, 'interval'), '5000'),
        expected: 5000,
      },
      {
        field: 'initFetch',
        run: async (el) => clickSwitch(el, 'initFetch'),
        expected: false,
      },
      {
        field: 'replaceChartOption',
        run: async (el) => clickSwitch(el, 'replaceChartOption'),
        expected: true,
      },
      {
        field: 'trackExpression',
        run: async (el) => setInputValue(fieldInput(el, 'trackExpression'), 'ctx.track'),
        expected: 'ctx.track',
      },
      {
        field: 'chartTheme',
        run: async (el) => setTextareaField(el, 'chartTheme', '{"color":["#abc"]}'),
        expected: { color: ['#abc'] },
      },
      {
        field: 'data',
        run: async (el) => setTextareaField(el, 'data', '{"seriesData":[1,2]}'),
        expected: { seriesData: [1, 2] },
      },
      {
        field: 'mapURL',
        run: async (el) => setTextareaField(el, 'mapURL', '{"url":"/geo.json"}'),
        expected: { url: '/geo.json' },
      },
      {
        field: 'mapName',
        run: async (el) => setInputValue(fieldInput(el, 'mapName'), 'china'),
        expected: 'china',
      },
      {
        field: 'disableDataMapping',
        run: async (el) => clickSwitch(el, 'disableDataMapping'),
        expected: true,
      },
      {
        field: 'unMountOnHidden',
        run: async (el) => clickSwitch(el, 'unMountOnHidden'),
        expected: true,
      },
      {
        field: 'name',
        run: async (el) => setInputValue(fieldInput(el, 'name'), 'chart_b'),
        expected: 'chart_b',
      },
    ],
  },
  {
    type: 'steps',
    label: 'steps_a',
    properties: 15,
    events: HOST,
    initial: {
      type: 'steps',
      steps: [{ title: '第一步' }],
      value: 1,
      status: 'process',
      mode: 'horizontal',
      progressDot: false,
      name: 'steps_a',
      iconClassName: 'icon-a',
    },
    writes: [
      {
        field: 'steps',
        run: async (el) => setTextareaField(el, 'steps', '[{"title":"A"},{"title":"B"}]'),
        expected: [{ title: 'A' }, { title: 'B' }],
      },
      {
        field: 'options',
        run: async (el) => setTextareaField(el, 'options', '[{"title":"C"}]'),
        expected: [{ title: 'C' }],
      },
      {
        field: 'source',
        run: async (el) => setTextareaField(el, 'source', '"/api/steps"'),
        expected: '/api/steps',
      },
      {
        field: 'name',
        run: async (el) => setInputValue(fieldInput(el, 'name'), 'steps_b'),
        expected: 'steps_b',
      },
      {
        field: 'value',
        run: async (el) => setInputValue(fieldInput(el, 'value'), '2'),
        expected: 2,
      },
      {
        field: 'status',
        run: async (el) => setInputValue(fieldInput(el, 'status'), '{"1":"finish","2":"error"}'),
        expected: { 1: 'finish', 2: 'error' },
      },
      {
        field: 'status',
        run: async (el) => setInputValue(fieldInput(el, 'status'), 'finish'),
        expected: 'finish',
      },
      {
        field: 'mode',
        run: async (el) => chooseSelectOption(el, 'mode', '垂直'),
        expected: 'vertical',
      },
      {
        field: 'labelPlacement',
        run: async (el) => chooseSelectOption(el, 'labelPlacement', '垂直'),
        expected: 'vertical',
      },
      {
        field: 'progressDot',
        run: async (el) => clickSwitch(el, 'progressDot'),
        expected: true,
      },
      {
        field: 'iconPosition',
        run: async (el) => clickSwitch(el, 'iconPosition'),
        expected: true,
      },
      {
        field: 'mobileUI',
        run: async (el) => clickSwitch(el, 'mobileUI'),
        expected: true,
      },
      {
        field: 'iconClassName',
        run: async (el) => setInputValue(fieldInput(el, 'iconClassName'), 'icon-b'),
        expected: 'icon-b',
      },
      {
        field: 'titleClassName',
        run: async (el) => setInputValue(fieldInput(el, 'titleClassName'), 'title-b'),
        expected: 'title-b',
      },
      {
        field: 'subTitleClassName',
        run: async (el) => setInputValue(fieldInput(el, 'subTitleClassName'), 'sub-b'),
        expected: 'sub-b',
      },
      {
        field: 'descriptionClassName',
        run: async (el) => setInputValue(fieldInput(el, 'descriptionClassName'), 'desc-b'),
        expected: 'desc-b',
      },
    ],
  },
  {
    type: 'property',
    label: 'property_a',
    properties: 9,
    events: HOST,
    initial: {
      type: 'property',
      title: '基本信息',
      column: 3,
      mode: 'table',
      separator: ': ',
      items: [{ label: '名称', content: '值' }],
      labelStyle: { color: 'blue' },
    },
    writes: [
      {
        field: 'title',
        run: async (el) => setInputValue(fieldInput(el, 'title'), '详细信息'),
        expected: '详细信息',
      },
      {
        field: 'column',
        run: async (el) => setInputValue(fieldNumberInput(el, 'column'), '2'),
        expected: 2,
      },
      {
        field: 'mode',
        run: async (el) => chooseSelectOption(el, 'mode', '简洁'),
        expected: 'simple',
      },
      {
        field: 'separator',
        run: async (el) => setInputValue(fieldInput(el, 'separator'), '：'),
        expected: '：',
      },
      {
        field: 'items',
        run: async (el) => setTextareaField(el, 'items', '[{"label":"A","content":"B"}]'),
        expected: [{ label: 'A', content: 'B' }],
      },
      {
        field: 'source',
        run: async (el) => setTextareaField(el, 'source', '[{"label":"C","content":"D"}]'),
        expected: [{ label: 'C', content: 'D' }],
      },
      {
        field: 'labelStyle',
        run: async (el) => setTextareaField(el, 'labelStyle', '{"color":"red"}'),
        expected: { color: 'red' },
      },
      {
        field: 'contentStyle',
        run: async (el) => setTextareaField(el, 'contentStyle', '{"fontWeight":"bold"}'),
        expected: { fontWeight: 'bold' },
      },
      {
        field: 'titleStyle',
        run: async (el) => setTextareaField(el, 'titleStyle', '{"textAlign":"center"}'),
        expected: { textAlign: 'center' },
      },
    ],
  },
  {
    type: 'sparkline',
    label: 'sparkline_a',
    properties: 7,
    events: HOST,
    initial: {
      type: 'sparkline',
      value: [1, 2, 3],
      name: 'spark_a',
      width: 100,
      height: 50,
      clickAction: { actionType: 'toast' },
    },
    readonlyFields: ['clickAction'],
    writes: [
      {
        field: 'value',
        run: async (el) => setTextareaField(el, 'value', '[3,2,1]'),
        expected: [3, 2, 1],
      },
      {
        field: 'name',
        run: async (el) => setInputValue(fieldInput(el, 'name'), 'spark_b'),
        expected: 'spark_b',
      },
      {
        field: 'source',
        run: async (el) => setInputValue(fieldInput(el, 'source'), '${sparkData}'),
        expected: '${sparkData}',
      },
      {
        field: 'width',
        run: async (el) => setInputValue(fieldNumberInput(el, 'width'), '120'),
        expected: 120,
      },
      {
        field: 'height',
        run: async (el) => setInputValue(fieldNumberInput(el, 'height'), '80'),
        expected: 80,
      },
      {
        field: 'placeholder',
        run: async (el) => setInputValue(fieldInput(el, 'placeholder'), '暂无趋势'),
        expected: '暂无趋势',
      },
    ],
  },
  {
    type: 'timeline',
    label: 'timeline_a',
    properties: 15,
    events: HOST,
    initial: {
      type: 'timeline',
      items: [{ time: '2026-12-28', title: '节点一' }],
      direction: 'vertical',
      reverse: false,
      itemClassName: 'item-a',
      itemTitleSchema: { type: 'tpl', tpl: '${title}' },
      cardSchema: { type: 'tpl', tpl: '${title}' },
    },
    readonlyFields: ['itemTitleSchema', 'cardSchema'],
    writes: [
      {
        field: 'items',
        run: async (el) => setTextareaField(el, 'items', '[{"time":"2026-12-29","title":"节点二"}]'),
        expected: [{ time: '2026-12-29', title: '节点二' }],
      },
      {
        field: 'source',
        run: async (el) => setTextareaField(el, 'source', '"/api/timeline"'),
        expected: '/api/timeline',
      },
      {
        field: 'reverse',
        run: async (el) => clickSwitch(el, 'reverse'),
        expected: true,
      },
      {
        field: 'direction',
        run: async (el) => chooseSelectOption(el, 'direction', '水平'),
        expected: 'horizontal',
      },
      {
        field: 'mode',
        run: async (el) => chooseSelectOption(el, 'mode', '上方'),
        expected: 'top',
      },
      {
        field: 'itemKeyName',
        run: async (el) => setInputValue(fieldInput(el, 'itemKeyName'), 'entry'),
        expected: 'entry',
      },
      {
        field: 'indexKeyName',
        run: async (el) => setInputValue(fieldInput(el, 'indexKeyName'), 'idx'),
        expected: 'idx',
      },
      {
        field: 'name',
        run: async (el) => setInputValue(fieldInput(el, 'name'), 'timeline_b'),
        expected: 'timeline_b',
      },
      {
        field: 'itemClassName',
        run: async (el) => setInputValue(fieldInput(el, 'itemClassName'), 'item-b'),
        expected: 'item-b',
      },
      {
        field: 'timeClassName',
        run: async (el) => setInputValue(fieldInput(el, 'timeClassName'), 'time-b'),
        expected: 'time-b',
      },
      {
        field: 'titleClassName',
        run: async (el) => setInputValue(fieldInput(el, 'titleClassName'), 'title-b'),
        expected: 'title-b',
      },
      {
        field: 'detailClassName',
        run: async (el) => setInputValue(fieldInput(el, 'detailClassName'), 'detail-b'),
        expected: 'detail-b',
      },
      {
        field: 'iconClassName',
        run: async (el) => setInputValue(fieldInput(el, 'iconClassName'), 'icon-b'),
        expected: 'icon-b',
      },
    ],
  },
  {
    type: 'shape',
    label: 'shape_a',
    properties: 9,
    events: ['click'],
    initial: {
      type: 'shape',
      shapeType: 'square',
      width: 200,
      height: 200,
      color: '#ff0000',
      stroke: '#000000',
      strokeWidth: 2,
      strokeType: 'line',
    },
    writes: [
      {
        field: 'shapeType',
        run: async (el) => setInputValue(fieldInput(el, 'shapeType'), 'triangle'),
        expected: 'triangle',
      },
      {
        field: 'paths',
        run: async (el) => setTextareaField(el, 'paths', '["M0,0 L200,0 L0,200 Z"]'),
        expected: ['M0,0 L200,0 L0,200 Z'],
      },
      {
        field: 'radius',
        run: async (el) => setInputValue(fieldInput(el, 'radius'), '12'),
        expected: 12,
      },
      {
        field: 'width',
        run: async (el) => setInputValue(fieldNumberInput(el, 'width'), '150'),
        expected: 150,
      },
      {
        field: 'height',
        run: async (el) => setInputValue(fieldNumberInput(el, 'height'), '120'),
        expected: 120,
      },
      {
        field: 'color',
        run: async (el) => setInputValue(fieldInput(el, 'color'), '#00ff00'),
        expected: '#00ff00',
      },
      {
        field: 'stroke',
        run: async (el) => setInputValue(fieldInput(el, 'stroke'), '#123456'),
        expected: '#123456',
      },
      {
        field: 'strokeWidth',
        run: async (el) => setInputValue(fieldNumberInput(el, 'strokeWidth'), '4'),
        expected: 4,
      },
      {
        field: 'strokeType',
        run: async (el) => chooseSelectOption(el, 'strokeType', '虚线'),
        expected: 'dash',
      },
    ],
  },
  {
    type: 'slider',
    label: 'slider_a',
    properties: 6,
    events: ['leftShow', 'leftHide', 'rightShow', 'rightHide', ...HOST],
    initial: {
      type: 'slider',
      body: [{ type: 'tpl', tpl: 'body' }],
      left: [{ type: 'tpl', tpl: 'left' }],
      right: [{ type: 'tpl', tpl: 'right' }],
      bodyWidth: '60%',
      canSwitch: true,
    },
    readonlyFields: ['body', 'left', 'right'],
    writes: [
      {
        field: 'bodyWidth',
        run: async (el) => setInputValue(fieldInput(el, 'bodyWidth'), '50%'),
        expected: '50%',
      },
      {
        field: 'canSwitch',
        run: async (el) => clickSwitch(el, 'canSwitch'),
        expected: false,
      },
      {
        field: 'mobileUI',
        run: async (el) => clickSwitch(el, 'mobileUI'),
        expected: true,
      },
    ],
  },
]

describe('B-DispChart real VamisEditor writeback, undo/redo, readonly cards and diagnostics', () => {
  it('writes real controls for all 8 canonicals with exact undo/redo', async () => {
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
