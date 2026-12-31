import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import {
  resetChartBmapLoaders,
  setChartBmapLoaders,
  setChartRuntimeLoader,
} from '../../vamis/src/renderers/chartRuntime'
import { VAMIS_CHART_THEME } from '../../vamis/src/renderers/chartTheme'
import '@maxid-open/vamis'

const chartState = vi.hoisted(() => ({
  instances: [] as any[],
  themes: [] as Array<{ name: string; theme: any }>,
  maps: [] as Array<{ name: string; geo: any }>,
  order: [] as string[],
}))

function createRuntime() {
  const runtime = {
    init(el: any, theme?: string) {
      chartState.order.push(`init:${theme ?? 'default'}`)
      const instance = {
        el,
        theme,
        option: null as any,
        handlers: {} as Record<string, (params: any) => void>,
        actions: [] as any[],
        disposed: false,
        loading: false,
        setOption(option: any) {
          instance.option = option
        },
        dispose() {
          instance.disposed = true
          chartState.order.push('dispose')
        },
        resize() {},
        on(event: string, handler: (params: any) => void) {
          instance.handlers[event] = handler
        },
        dispatchAction(action: any) {
          instance.actions.push(action)
        },
        showLoading() {
          instance.loading = true
        },
        hideLoading() {
          instance.loading = false
        },
      }
      chartState.instances.push(instance)
      return instance
    },
    registerTheme(name: string, theme: any) {
      chartState.themes.push({ name, theme })
      chartState.order.push(`theme:${name}`)
    },
    registerMap(name: string, geo: any) {
      chartState.maps.push({ name, geo })
      chartState.order.push(`map:${name}`)
    },
  }
  return runtime
}

setChartRuntimeLoader(async () => createRuntime() as any)

const mounts: Array<ReturnType<typeof embed>> = []

beforeEach(() => {
  chartState.instances.length = 0
  chartState.themes.length = 0
  chartState.maps.length = 0
  chartState.order.length = 0
  resetChartBmapLoaders()
})

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  document.documentElement.classList.remove('dark')
  delete (globalThis as any).__chartEvents
  delete (globalThis as any).__chartPrevented
  vi.restoreAllMocks()
})

function mount(
  schema: unknown,
  data?: Record<string, unknown>,
  env?: { fetcher?: (api: any, data?: any) => Promise<any>; notify?: (...args: any[]) => void; trusted?: boolean },
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const notify = env?.notify ?? vi.fn()
  const fetcher = env?.fetcher ?? (async () => ({ status: 0, data: {} }))
  const scoped = embed(
    host,
    schema,
    data ? { data } : undefined,
    { notify, fetcher, trusted: env?.trusted ?? true } as any,
  )
  mounts.push(scoped)
  return { host, scoped, notify }
}

async function flush(times = 3) {
  for (let i = 0; i < times; i++) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
  }
}

function urlOf(api: any): string {
  if (typeof api === 'string') return api
  return String(api?.url || '')
}

describe('Chart parity (Amis 6.13.0 Chart.tsx)', () => {
  it('renders config with data mapping, recovered functions, cxd theme and Amis 300px box', async () => {
    const { host } = mount(
      {
        type: 'chart',
        id: 'chart-basic',
        config: {
          xAxis: { type: 'category', data: ['A', 'B', 'C'] },
          yAxis: { type: 'value' },
          legend: { formatter: 'function (name) { return "Legend " + name; }' },
          series: [{ name: 'line', type: 'line', data: '${line || []}' }],
        },
      },
      { line: [1, 2, 3] },
    )
    await flush()
    expect(chartState.instances).toHaveLength(1)
    const inst = chartState.instances[0]
    expect(inst.option.series[0].data).toEqual([1, 2, 3])
    expect(inst.option.legend.formatter).toBeTypeOf('function')
    expect(inst.option.legend.formatter('line')).toBe('Legend line')
    expect(inst.theme).toBe('vamis-cxd')
    const theme = chartState.themes.find((item) => item.name === 'vamis-cxd')
    expect(theme?.theme).toEqual(VAMIS_CHART_THEME)
    const root = host.querySelector('.vamis-chart') as HTMLElement
    expect(root).toBeTruthy()
    expect(root.style.width).toBe('100%')
    expect(root.style.height).toBe('300px')
    expect(root.querySelector('.vamis-chart__content')).toBeTruthy()
  })

  it('keeps dark theme on ECharts default; custom chartTheme and themeCss/wrapperCustomStyle apply', async () => {
    document.documentElement.classList.add('dark')
    mount({ type: 'chart', config: { series: [{ type: 'bar', data: [1, 2] }] } })
    await flush()
    expect(chartState.instances[0].theme).toBeUndefined()
    expect(chartState.themes).toHaveLength(0)
    while (mounts.length) mounts.pop()?.unmount()
    document.documentElement.classList.remove('dark')
    await flush()

    const customTheme = { color: ['#123456'] }
    const { host } = mount(
      {
        type: 'chart',
        id: 'theme-chart',
        height: 420,
        chartTheme: customTheme,
        themeCss: { baseControlClassName: { color: 'rgb(1, 2, 3)' } },
        wrapperCustomStyle: { root: { marginTop: '5px' } },
        config: { series: [{ type: 'bar', data: [3] }] },
      },
    )
    await flush()
    const inst = chartState.instances.at(-1)
    expect(inst.theme).toBe('custom')
    expect(chartState.themes.find((item) => item.name === 'custom')?.theme).toEqual(customTheme)
    const root = host.querySelector('.vamis-chart') as HTMLElement
    expect(root.style.height).toBe('420px')
    expect(root.classList.contains('baseControlClassName-theme-chart')).toBe(true)
    expect(root.classList.contains('wrapperCustomStyle-theme-chart')).toBe(true)
    const css = [...document.querySelectorAll('style')].map((node) => node.textContent).join('\n')
    expect(css).toContain('baseControlClassName-theme-chart')
    expect(css).toContain('wrapperCustomStyle-theme-chart')
  })

  it('applies dataFilter(config, echarts, data) before mapping, sanitized data and no schema mutation', async () => {
    const schema: any = {
      type: 'chart',
      config: {
        xAxis: { type: 'category', data: ['Mon', 'Tue', 'Wed'] },
        yAxis: { type: 'value' },
      },
      dataFilter:
        'config.series = []; Object.keys(data).forEach(function(key){ if (key.indexOf("line") === 0) config.series.push({ data: data[key], type: "line", color: echarts && typeof echarts.init === "function" ? "#111" : "#fff" }); });',
    }
    const { host } = mount(schema, { line: [5, 6], line2: [7, 8] })
    await flush()
    const inst = chartState.instances[0]
    expect(inst.option.series).toHaveLength(2)
    expect(inst.option.series[0]).toMatchObject({ data: [5, 6], type: 'line', color: '#111' })
    expect(inst.option.series[1]).toMatchObject({ data: [7, 8], type: 'line' })
    expect(schema.config.series).toBeUndefined()
    expect(host.querySelector('.vamis-chart__content')).toBeTruthy()

    // dataFilter 抛错只 console.warn，仍渲染原 config
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fallback = mount({
      type: 'chart',
      config: { series: [{ type: 'bar', data: [1] }] },
      dataFilter: 'throw new Error("boom")',
    })
    await flush()
    expect(chartState.instances.at(-1).option.series).toEqual([{ type: 'bar', data: [1] }])
    expect(warn).toHaveBeenCalled()
    expect(fallback.host.querySelector('.vamis-chart')).toBeTruthy()
  })

  it('respects initFetch=false, initFetch default, API config merge, full API option and init preventDefault', async () => {
    const dynamicFetcher = vi.fn(async (api: any) => {
      const url = urlOf(api)
      if (url.includes('/chartData')) return { status: 0, data: { line: [9, 8, 7] } }
      return {
        status: 0,
        data: {
          xAxis: { type: 'category', data: ['A', 'B'] },
          yAxis: { type: 'value' },
          series: [{ type: 'bar', data: [3, 4] }],
        },
      }
    })
    const config = {
      xAxis: { type: 'category', data: ['Mon', 'Tue', 'Wed'] },
      yAxis: { type: 'value' },
      series: [{ type: 'line', data: '${line || []}' }],
    }
    // 默认 initFetch：拉 api，返回数据无 series → 与 config 合并映射
    mount({ type: 'chart', api: '/api/mock2/chart/chartData', config }, undefined, { fetcher: dynamicFetcher })
    await flush()
    expect(dynamicFetcher).toHaveBeenCalledTimes(1)
    expect(urlOf(dynamicFetcher.mock.calls[0][0])).toBe('/api/mock2/chart/chartData')
    expect(chartState.instances[0].option.series[0].data).toEqual([9, 8, 7])
    expect(chartState.instances[0].option.xAxis.data).toEqual(['Mon', 'Tue', 'Wed'])
    while (mounts.length) mounts.pop()?.unmount()
    await flush()

    // initFetch: false 不请求
    const skippedFetcher = vi.fn(async () => ({ status: 0, data: {} }))
    mount(
      {
        type: 'chart',
        api: '/api/mock2/chart/chart',
        initFetch: false,
        config: { series: [{ type: 'bar', data: [1] }] },
      },
      undefined,
      { fetcher: skippedFetcher },
    )
    await flush()
    expect(skippedFetcher).not.toHaveBeenCalled()
    expect(chartState.instances.at(-1).option.series[0].data).toEqual([1])
    while (mounts.length) mounts.pop()?.unmount()
    await flush()

    // api 直接返回完整 option
    mount({ type: 'chart', api: '/api/mock2/chart/chart' }, undefined, { fetcher: dynamicFetcher })
    await flush()
    expect(chartState.instances.at(-1).option.series[0].data).toEqual([3, 4])
    while (mounts.length) mounts.pop()?.unmount()
    await flush()

    // init 事件 preventDefault：阻止初始 api 拉取，但 config 仍渲染
    const preventedFetcher = vi.fn(async () => ({ status: 0, data: { line: [1] } }))
    const notify = vi.fn()
    mount(
      {
        type: 'chart',
        api: '/api/mock2/chart/chartData',
        config: { series: [{ type: 'line', data: '${line || []}' }] },
        onEvent: { init: { actions: [{ actionType: 'toast', msg: 'init', preventDefault: true }] } },
      },
      undefined,
      { fetcher: preventedFetcher, notify },
    )
    await flush()
    expect(preventedFetcher).not.toHaveBeenCalled()
    expect(chartState.instances.at(-1).option.series[0].data).toEqual([])
  })

  it('dispatches mouseover / legendselectchanged / click / finished with Amis event payloads', async () => {
    const events: any[] = []
    ;(globalThis as any).__chartEvents = events
    const { scoped } = mount(
      {
        type: 'chart',
        id: 'event-chart',
        config: { series: [{ type: 'line', data: [1, 2] }] },
        onEvent: {
          mouseover: {
            actions: [
              {
                actionType: 'custom',
                script:
                  'globalThis.__chartEvents.push({ type: "mouseover", value: event.data.value, name: event.data.name, extra: event.data.extra, selected: event.data.selected, dataKey: event.data.foo })',
              },
            ],
          },
          legendselectchanged: {
            actions: [
              {
                actionType: 'custom',
                script: 'globalThis.__chartEvents.push({ type: "legendselectchanged", data: Object.assign({}, event.data) })',
              },
            ],
          },
          finished: {
            actions: [
              {
                actionType: 'custom',
                script:
                  'globalThis.__chartEvents.push({ type: "finished", hasEcharts: !!event.data.echarts, keys: Object.keys(event.data) })',
              },
            ],
          },
          click: {
            actions: [
              {
                actionType: 'custom',
                script: 'globalThis.__chartEvents.push({ type: "click", value: event.data.value, extra: event.data.extra })',
              },
            ],
          },
        },
        clickAction: {
          actionType: 'custom',
          script: 'globalThis.__chartEvents.push({ type: "clickAction", value: context.data.value, extra: context.data.extra })',
        },
      },
      { foo: 'bar' },
      { trusted: true },
    )
    await flush()
    const inst = chartState.instances[0]
    inst.handlers.mouseover({
      componentType: 'series',
      seriesType: 'line',
      seriesIndex: 0,
      seriesName: 'line',
      name: 'Mon',
      dataIndex: 1,
      data: { value: 2 },
      dataType: '',
      value: 42,
      color: '#f00',
      extra: 'ignored-mouseover',
      selected: { line: true },
    })
    inst.handlers.legendselectchanged({ name: 'line', selected: { line: false }, extra: 'ignored-legend' })
    inst.handlers.click({
      componentType: 'series',
      seriesType: 'line',
      seriesIndex: 0,
      seriesName: 'line',
      name: 'Tue',
      dataIndex: 1,
      data: { value: 2 },
      dataType: '',
      value: 99,
      color: '#f00',
      extra: 'full-click-param',
    })
    inst.handlers.finished()
    await flush(4)
    const mouseover = events.find((item) => item.type === 'mouseover')
    expect(mouseover).toEqual({
      type: 'mouseover',
      value: 42,
      name: 'Mon',
      extra: undefined,
      selected: undefined,
      dataKey: 'bar',
    })
    const legend = events.find((item) => item.type === 'legendselectchanged')
    expect(legend.data).toMatchObject({ foo: 'bar', name: 'line', selected: { line: false } })
    expect(legend.data.extra).toBeUndefined()
    const click = events.find((item) => item.type === 'click')
    expect(click).toEqual({ type: 'click', value: 99, extra: undefined })
    const clickAction = events.find((item) => item.type === 'clickAction')
    expect(clickAction).toEqual({ type: 'clickAction', value: 99, extra: 'full-click-param' })
    const finished = events.find((item) => item.type === 'finished')
    expect(finished.hasEcharts).toBe(true)
    expect(finished.keys).toContain('foo')
    expect(finished.keys).not.toContain('echarts')
    expect((scoped.getComponentById('event-chart') as any)?.getData?.()).toMatchObject({ foo: 'bar' })
  })

  it('click onEvent preventDefault stops clickAction', async () => {
    const calls: any[] = []
    ;(globalThis as any).__chartPrevented = calls
    mount(
      {
        type: 'chart',
        config: { series: [{ type: 'bar', data: [1] }] },
        onEvent: {
          click: {
            actions: [{ actionType: 'custom', script: 'globalThis.__chartPrevented.push("blocked")', preventDefault: true }],
          },
        },
        clickAction: {
          actionType: 'custom',
          script: 'globalThis.__chartPrevented.push("clickAction")',
        },
      },
      undefined,
      { trusted: true },
    )
    await flush()
    chartState.instances[0].handlers.click({ componentType: 'series', value: 1 })
    await flush()
    expect(calls).toEqual(['blocked'])
  })

  it('loads mapURL + mapName (pure variable) into registerMap before init and re-registers on tracked URL change', async () => {
    const geo = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: 'HK' }, geometry: null }] }
    const fetcher = vi.fn(async (api: any) => {
      const url = urlOf(api)
      if (url.includes('/api/map/')) return geo
      return { status: 0, data: {} }
    })
    const { scoped } = mount(
      {
        type: 'chart',
        mapURL: '/api/map/HK?region=${region}',
        mapName: '${region}',
        config: { series: [{ type: 'map', map: 'HK', data: [] }] },
      },
      { region: 'HK' },
      { fetcher },
    )
    await flush()
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(chartState.maps).toEqual([{ name: 'HK', geo }])
    expect(chartState.order.indexOf('map:HK')).toBeLessThan(chartState.order.indexOf('init:vamis-cxd'))

    scoped.updateProps({ data: { region: 'MO' } })
    await flush(4)
    expect(chartState.maps.at(-1)).toEqual({ name: 'MO', geo })
    expect(chartState.instances.at(-1).option.series[0].map).toBe('HK')
  })

  it('supports setValue/reload/highlight-style component actions against chart local data', async () => {
    let apiLine = [1, 2, 3]
    const fetcher = vi.fn(async (_api?: unknown, _data?: { xAxis?: unknown }) => ({ status: 0, data: { line: apiLine } }))
    const { scoped } = mount(
      {
        type: 'chart',
        id: 'chart02',
        api: '/api/mock2/chart/chartData',
        config: {
          xAxis: { type: 'category', data: '${xAxis}' },
          yAxis: { type: 'value' },
          series: [{ type: 'line', data: '${line || []}' }],
        },
      },
      { xAxis: ['Mon', 'Tue', 'Wed'] },
      { fetcher },
    )
    await flush()
    expect(chartState.instances[0].option.xAxis.data).toEqual(['Mon', 'Tue', 'Wed'])
    expect(chartState.instances[0].option.series[0].data).toEqual([1, 2, 3])

    await scoped.doAction({ actionType: 'setValue', componentId: 'chart02', args: { value: { line: [98, 41, 51] } } })
    await flush()
    expect(chartState.instances[0].option.series[0].data).toEqual([98, 41, 51])
    expect((scoped.getComponentById('chart02') as any).getData()).toMatchObject({
      line: [98, 41, 51],
      xAxis: ['Mon', 'Tue', 'Wed'],
    })

    apiLine = [7, 7, 7]
    await scoped.doAction({ actionType: 'reload', componentId: 'chart02' })
    await flush()
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(chartState.instances[0].option.series[0].data).toEqual([7, 7, 7])

    await scoped.doAction({
      actionType: 'reload',
      componentId: 'chart02',
      data: { xAxis: ['周一', '周二', '周三'] },
    })
    await flush()
    expect(chartState.instances[0].option.xAxis.data).toEqual(['周一', '周二', '周三'])
    const payload = fetcher.mock.calls.at(-1)?.[1]
    expect(payload?.xAxis).toEqual(['周一', '周二', '周三'])

    await scoped.doAction({
      actionType: 'showTip',
      componentId: 'chart02',
      args: { type: 'showTip', seriesIndex: 0, name: '', dataIndex: 2 },
    })
    await flush()
    expect(chartState.instances[0].actions.at(-1)).toMatchObject({
      type: 'showTip',
      seriesIndex: 0,
      name: '',
      dataIndex: 2,
    })
  })

  it('re-renders config when trackExpression result changes and follows source variable changes', async () => {
    const { scoped } = mount(
      {
        type: 'chart',
        config: {
          xAxis: { type: 'category', data: ['Mon', 'Tue'] },
          series: [{ type: 'line', data: '${line}' }],
        },
        trackExpression: '${line|json}',
      },
      { line: [1, 2] },
    )
    await flush()
    expect(chartState.instances[0].option.series[0].data).toEqual([1, 2])
    scoped.updateProps({ data: { line: [9, 9] } })
    await flush(4)
    expect(chartState.instances[0].option.series[0].data).toEqual([9, 9])

    while (mounts.length) mounts.pop()?.unmount()
    await flush()
    const source = mount(
      { type: 'chart', source: '${chartOption}' },
      { chartOption: { series: [{ type: 'bar', data: [1] }] } },
    )
    await flush()
    expect(chartState.instances.at(-1).option.series[0].data).toEqual([1])
    source.scoped.updateProps({ data: { chartOption: { series: [{ type: 'bar', data: [2, 3] }] } } })
    await flush(4)
    expect(chartState.instances.at(-1).option.series[0].data).toEqual([2, 3])
  })

  it('loads the bmap extension and Baidu script before init when loadBaiduMap is set', async () => {
    const calls: string[] = []
    setChartBmapLoaders({
      extension: async () => {
        calls.push('bmap')
      },
      baiduMap: async (ak) => {
        calls.push(`ak:${ak}`)
      },
    })
    mount({
      type: 'chart',
      loadBaiduMap: true,
      ak: 'demo-ak',
      config: { bmap: { center: [116.414, 39.915], zoom: 14, roam: true } },
    })
    await flush()
    expect(calls).toEqual(['bmap', 'ak:demo-ak'])
    expect(chartState.instances).toHaveLength(1)
    expect(chartState.order.indexOf('init:vamis-cxd')).toBeGreaterThan(-1)
    expect(chartState.instances[0].option.bmap.zoom).toBe(14)
  })

  it('resolves baidu map ak from data mapping and skips loading when ak is empty', async () => {
    const calls: string[] = []
    setChartBmapLoaders({
      extension: async () => {
        calls.push('bmap')
      },
      baiduMap: async (ak) => {
        calls.push(`ak:${ak}`)
      },
    })
    const config = { bmap: { center: [116.414, 39.915], zoom: 14, roam: true } }
    mount({ type: 'chart', loadBaiduMap: true, ak: '${baiduAk}', config }, {})
    await flush()
    expect(calls).toEqual([])
    expect(chartState.instances).toHaveLength(0)

    mount({ type: 'chart', loadBaiduMap: true, ak: '  ${baiduAk}  ', config }, { baiduAk: 'resolved-ak' })
    await flush()
    expect(calls).toEqual(['bmap', 'ak:resolved-ak'])
    expect(chartState.instances).toHaveLength(1)
    expect(chartState.instances[0].option.bmap.zoom).toBe(14)
  })

  it('doc baidu map example loads only after non-empty ak is confirmed', async () => {
    const calls: string[] = []
    setChartBmapLoaders({
      extension: async () => {
        calls.push('bmap')
      },
      baiduMap: async (ak) => {
        calls.push(`ak:${ak}`)
      },
    })
    const { host } = mount({
      type: 'page',
      body: {
        type: 'container',
        body: [
          {
            type: 'input-text',
            name: 'akInput',
            label: '百度地图 AK',
            placeholder: '请输入百度地图 AK',
            clearable: true,
            trimContents: true,
            addOn: {
              type: 'button',
              label: '加载地图',
              level: 'primary',
              onEvent: {
                click: {
                  actions: [{ actionType: 'setValue', args: { value: { ak: '${akInput}' } } }],
                },
              },
            },
          },
          {
            type: 'tpl',
            tpl: '尚未加载地图',
            hiddenOn: '${ak}',
          },
          {
            type: 'chart',
            loadBaiduMap: true,
            ak: '${ak}',
            visibleOn: '${ak}',
            config: { bmap: { center: [116.414, 39.915], zoom: 14, roam: true } },
          },
        ],
      },
    })
    await flush()
    expect(host.textContent).toContain('尚未加载地图')
    expect(calls).toEqual([])
    expect(chartState.instances).toHaveLength(0)

    const input = host.querySelector('input')!
    const loadButton = Array.from(host.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('加载地图'),
    )!
    input.value = 'partial'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(calls).toEqual([])
    expect(chartState.instances).toHaveLength(0)

    input.value = 'full-demo-ak'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(calls).toEqual([])
    loadButton.click()
    await flush(6)
    expect(calls).toEqual(['bmap', 'ak:full-demo-ak'])
    expect(chartState.instances).toHaveLength(1)
    expect(host.textContent).not.toContain('尚未加载地图')

    input.value = '   '
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    loadButton.click()
    await flush(6)
    expect(calls).toEqual(['bmap', 'ak:full-demo-ak'])
    expect(chartState.instances[0].disposed).toBe(true)
    expect(host.textContent).toContain('尚未加载地图')
  })

  it('does not load Baidu Map when loadBaiduMap is absent', async () => {
    const calls: string[] = []
    setChartBmapLoaders({
      extension: async () => {
        calls.push('bmap')
      },
      baiduMap: async () => {
        calls.push('baidu')
      },
    })
    mount({ type: 'chart', config: { series: [{ type: 'bar', data: [1] }] } })
    await flush()
    expect(calls).toEqual([])
    expect(chartState.instances).toHaveLength(1)
  })
})
