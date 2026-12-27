// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { resetChartRuntimeLoader, setChartRuntimeLoader } from '../../vamis/src/renderers/chartRuntime'
import '@maxid-open/vamis'

const chartState = vi.hoisted(() => ({ instances: [] as any[] }))

function echartsModule() {
  const init = (el: any) => {
    const instance: any = {
      el,
      option: null,
      handlers: {} as Record<string, (params: any) => void>,
      actions: [] as any[],
      disposed: false,
      setOption(option: any) { instance.option = option },
      dispose() { instance.disposed = true },
      resize() {},
      on(event: string, handler: (params: any) => void) { instance.handlers[event] = handler },
      dispatchAction(action: any) { instance.actions.push(action) },
    }
    chartState.instances.push(instance)
    return instance
  }
  return { init, default: { init } }
}

const events: Array<{ value: unknown; native: boolean; selectedLen: number | null }> = []
let blockChange = false

registerAction('bOpt1ChartRadiosInspect', (_action: unknown, ctx: unknown) => {
  const ev = (ctx as { event?: VamisEvent }).event
  const data = (ev?.data || {}) as Record<string, unknown>
  events.push({
    value: data.value,
    native: !!ev?.context?.nativeEvent,
    selectedLen: Array.isArray(data.selectedItems) ? data.selectedItems.length : null,
  })
  if (blockChange) ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  resetChartRuntimeLoader()
  chartState.instances.length = 0
  events.length = 0
  blockChange = false
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown, locale = 'zh-CN') {
  setChartRuntimeLoader(async () => echartsModule() as never)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale }, { locale, notify: () => {} } as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function formData(scoped: ReturnType<typeof embed>, name: string) {
  return (scoped.getComponentByName(name) as { getData?: () => Record<string, unknown> } | undefined)?.getData?.() || {}
}

const OPTS = [
  { label: '业务甲', value: 'a', num: 100 },
  { label: 'B项', value: 'b', num: 200 },
  { label: '禁用项', value: 'c', num: 100, disabled: true },
]

describe('B-Opt1 U6 chart-radios contract runtime behavior', () => {
  it('handles ECharts series click selection, ignores legend/bar/disabled/locked, honors prevented and clearable, doAction and static text', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'crForm',
      actions: [],
      body: [
        {
          type: 'chart-radios',
          id: 'crMain',
          name: 'picked',
          label: '业务饼图',
          chartValueField: 'num',
          clearable: true,
          showTooltipOnHighlight: true,
          options: OPTS,
          onEvent: { change: { actions: [{ actionType: 'bOpt1ChartRadiosInspect' }] } },
        },
        {
          type: 'chart-radios',
          name: 'staticCr',
          static: true,
          value: 'a',
          chartValueField: 'num',
          options: OPTS,
        },
      ],
    }, 'en-US')
    await flush()
    await vi.waitFor(() => expect(chartState.instances.length).toBe(1))
    const chart = chartState.instances[0]
    expect(chart.option.dataset.dimensions).toEqual(['label', 'num'])

    chart.handlers.click({ componentType: 'series', seriesType: 'pie', dataIndex: 1 })
    await vi.waitFor(() => expect(formData(scoped, 'crForm').picked).toBe('b'))
    await flush(3)
    expect(events).toHaveLength(1)
    expect(events[0].value).toBe('b')
    expect(events[0].native).toBe(false)
    expect(events[0].selectedLen).toBe(1)
    expect(chart.actions.some((a: any) => a.type === 'highlight' && a.dataIndex === 1)).toBe(true)
    expect(chart.actions.some((a: any) => a.type === 'showTip' && a.dataIndex === 1)).toBe(true)

    chart.handlers.click({ componentType: 'legend', dataIndex: 0 })
    chart.handlers.click({ componentType: 'series', seriesType: 'bar', dataIndex: 0 })
    chart.handlers.click({ componentType: 'series', seriesType: 'pie', dataIndex: 2 })
    await flush(4)
    expect(events).toHaveLength(1)
    expect(formData(scoped, 'crForm').picked).toBe('b')

    blockChange = true
    chart.handlers.click({ componentType: 'series', seriesType: 'pie', dataIndex: 0 })
    await vi.waitFor(() => expect(events).toHaveLength(2))
    await flush()
    blockChange = false
    expect(formData(scoped, 'crForm').picked).toBe('b')

    chart.handlers.click({ componentType: 'series', seriesType: 'pie', dataIndex: 1 })
    await vi.waitFor(() => expect(formData(scoped, 'crForm').picked).toBe(''))
    expect(events.at(-1)?.value).toBe('')

    const api = (scoped.getComponentById('crMain') || scoped.getComponentByName('crMain')) as unknown as { doAction?: (a: unknown) => Promise<void> }
    const changeCountBefore = events.length
    await api.doAction?.({ actionType: 'setValue', args: { value: 'a' } })
    await flush(4)
    expect(formData(scoped, 'crForm').picked).toBe('a')
    expect(events).toHaveLength(changeCountBefore)

    expect(host.querySelector('.vamis-chart-radios__static')?.textContent).toBe('业务甲：25.00%')
    expect(host.querySelector('.vamis-form-item__label-text')?.textContent).toBe('业务饼图')

    blockChange = true
    chart.handlers.click({ componentType: 'series', seriesType: 'pie', dataIndex: 0 })
    await flush(3)
    expect(formData(scoped, 'crForm').picked).toBe('a')
    blockChange = false
    void host
  })

  it('honors readOnly lock on pie click without writing or dispatching change', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'roForm',
      actions: [],
      body: { type: 'chart-radios', name: 'roPick', readOnly: true, options: OPTS, onEvent: { change: { actions: [{ actionType: 'bOpt1ChartRadiosInspect' }] } } },
    })
    await flush()
    await vi.waitFor(() => expect(chartState.instances.length).toBe(1))
    chartState.instances[0].handlers.click({ componentType: 'series', seriesType: 'pie', dataIndex: 0 })
    await flush(4)
    expect(events).toHaveLength(0)
    expect(formData(scoped, 'roForm').roPick).toBeUndefined()
    expect(host.querySelector('.vamis-chart-radios.is-disabled')).toBeTruthy()
  })
})
