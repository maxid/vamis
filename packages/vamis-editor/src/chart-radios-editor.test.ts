// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { setChartRuntimeLoader } from '../../vamis/src/renderers/chartRuntime'
import { fieldItems, fieldInput, flush, mountBl01Editor, setInputValue } from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const instances: any[] = []

afterEach(() => {
  setChartRuntimeLoader(mockLoader())
  instances.length = 0
})

function mockLoader() {
  return async () => {
    const init = (el: HTMLElement) => {
      const inst: any = {
        el,
        option: null,
        optionsHistory: [] as any[],
        handlers: {} as Record<string, unknown>,
        setOption(opt: any) { inst.option = opt; inst.optionsHistory.push(opt) },
        dispose() {},
        resize() {},
        on(ev: string, fn: unknown) { inst.handlers[ev] = fn },
        dispatchAction() {},
      }
      instances.push(inst)
      return inst
    }
    return { init, default: { init } } as never
  }
}

describe('B-Opt1 U6 chart-radios real VamisEditor writeback driving chart option', () => {
  it('edits chartValueField via panel -> schema -> canvas ECharts dataset dimensions with undo/redo and keeps config readonly', async () => {
    setChartRuntimeLoader(mockLoader())
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        actions: [],
        body: [
          {
            type: 'chart-radios',
            name: 'cr1',
            label: '图表标签',
            chartValueField: 'num',
            config: { color: ['#123456'], extraDeep: { keep: false, n: 0 } },
            options: [{ label: 'A', value: 'a', num: 10 }, { label: 'B', value: 'b', num: 20 }],
          },
        ],
      },
      { vamisEnv: { locale: 'zh-CN', notify: vi.fn() } },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    await vi.waitFor(() => expect(instances.length).toBeGreaterThan(0))
    const inst = instances[0]
    expect(inst.option.dataset.dimensions).toEqual(['label', 'num'])

    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject
    await setInputValue(fieldInput(el, 'chartValueField'), 'score')
    expect(node().chartValueField).toBe('score')
    await vi.waitFor(() => expect(inst.option.dataset.dimensions).toEqual(['label', 'score']))
    m.undo()
    await flush()
    expect(node().chartValueField).toBe('num')
    await vi.waitFor(() => expect(inst.option.dataset.dimensions).toEqual(['label', 'num']))
    m.redo()
    await flush()
    expect(node().chartValueField).toBe('score')
    await vi.waitFor(() => expect(inst.option.dataset.dimensions).toEqual(['label', 'score']))

    expect(fieldItems(el, 'showTooltipOnHighlight')).toHaveLength(1)
    const roCard = el.querySelectorAll('[data-contract-readonly][data-field-name="config"]')
    expect(roCard).toHaveLength(1)
    expect(cleanNodeSourceValue(node().config)).toEqual({ color: ['#123456'], extraDeep: { keep: false, n: 0 } })
  }, 90000)
})
