import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import {
  chartApplyDataFilter,
  chartDataMapping,
  chartRecoverFunctionType,
  cloneChartConfig,
  parseChartConfig,
  prepareChartOption,
} from '../src/utils/chart'

const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(resolve(here, rel), 'utf8')

describe('chart config helpers (Amis Chart parity)', () => {
  it('maps nested ${} / $var config values without evaluating function strings', () => {
    const source = {
      title: { text: '销售 ${title}' },
      xAxis: { data: '$xAxis' },
      series: [{ type: 'line', data: '${line || []}', formatter: 'function (v) { return "$" + v }' }],
      legend: { formatter: (name: string) => name },
      color: ['#fff'],
    }
    const output = chartDataMapping(source, {
      title: '图表',
      xAxis: ['Mon', 'Tue'],
      line: [1, 2, 3],
    }) as any
    expect(output.title.text).toBe('销售 图表')
    expect(output.xAxis.data).toEqual(['Mon', 'Tue'])
    expect(output.series[0].data).toEqual([1, 2, 3])
    expect(output.series[0].formatter).toBe('function (v) { return "$" + v }')
    expect(typeof output.legend.formatter).toBe('function')
    expect(output.color).toEqual(['#fff'])
    // 不回写 schema
    expect((source.series[0] as any).data).toBe('${line || []}')
    expect((source.xAxis as any).data).toBe('$xAxis')
  })

  it('supports schema config strings and disables mapping on demand', () => {
    expect(parseChartConfig("{ series: [{ type: 'bar', data: [1, 2] }] }")).toEqual({
      series: [{ type: 'bar', data: [1, 2] }],
    })
    class Gradient {
      stops: unknown
      constructor(stops: unknown) {
        this.stops = stops
      }
    }
    const echarts = { graphic: { RadialGradient: Gradient } }
    const parsed = prepareChartOption(
      "{ backgroundColor: new echarts.graphic.RadialGradient(['#fff']), series: [{ type: 'scatter', symbolSize: function (data) { return data[2]; } }] }",
      {},
      { echarts },
    ) as any
    expect(parsed.backgroundColor).toBeInstanceOf(Gradient)
    expect(parsed.series[0].symbolSize([0, 0, 9])).toBe(9)
    const option = prepareChartOption(
      { series: [{ data: '${line}' }] },
      { line: [3, 4] },
      { disableDataMapping: true },
    ) as any
    expect(option.series[0].data).toBe('${line}')
  })

  it('recovers function strings for all Amis ECharts function keys and leaves plain strings', () => {
    const config: any = {
      legend: { formatter: 'function (name) { return "Legend " + name; }' },
      series: [
        {
          type: 'bar',
          label: { formatter: 'function (p) { return p.value; }' },
          data: [
            { value: 1, label: { formatter: 'plain' } },
            { value: 2, itemStyle: { color: 'function (p) { return "#f00"; }' } },
          ],
          animationDuration: 'function (idx) { return idx * 10; }',
        },
      ],
    }
    chartRecoverFunctionType(config)
    expect(config.legend.formatter('x')).toBe('Legend x')
    expect(config.series[0].label.formatter({ value: 5 })).toBe(5)
    expect(config.series[0].data[0].label.formatter).toBe('plain')
    expect(config.series[0].data[1].itemStyle.color).toBeTypeOf('function')
    expect(config.series[0].animationDuration(2)).toBe(20)
    // 相同代码字符串复用同一函数（Amis EVAL_CACHE）
    const second: any = { legend: { formatter: 'function (name) { return "Legend " + name; }' } }
    chartRecoverFunctionType(second)
    expect(second.legend.formatter).toBe(config.legend.formatter)
  })

  it('runs dataFilter with (config, echarts, data) before data mapping and falls back safely', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const echarts = { init: vi.fn() }
    const raw = { xAxis: { data: ['Mon'] }, series: [] as any[] }
    // 参数 (config, echarts, data) 与返回值
    const filtered = chartApplyDataFilter(
      cloneChartConfig(raw),
      echarts,
      { line: [1] },
      'config.series = [{ type: "line", data: data.line, chart: echarts.init() }]; return config;',
    ) as any
    expect(filtered.series[0].data).toEqual([1])
    expect(echarts.init).toHaveBeenCalledTimes(1)
    // Amis 动态处理配置示例：从 data 生成 series
    const dynamic = prepareChartOption(raw, { line: [5, 6], line2: [7] }, {
      echarts,
      dataFilter: `config.series = Object.keys(data).filter(function (k) { return k.indexOf('line') === 0 }).map(function (k) { return { data: data[k], type: 'line' } });`,
    }) as any
    expect(dynamic.series).toEqual([
      { data: [5, 6], type: 'line' },
      { data: [7], type: 'line' },
    ])
    expect(raw.series).toEqual([]) // 克隆隔离
    // prepare 路径：dataFilter 在 dataMapping 之前（此时还是原始模板字符串）
    const out = prepareChartOption(
      { series: [{ data: '${line}' }] },
      { line: [8, 9] },
      {
        echarts,
        dataFilter: `config.__saw = typeof config.series[0].data; config.series[0].data = data.line;`,
      },
    ) as any
    expect(out.series[0].data).toEqual([8, 9])
    expect(out.__saw).toBe('string')
    // falsy 返回值回退；异常仅 warn
    expect(chartApplyDataFilter(raw, echarts, {}, () => undefined)).toBe(raw)
    expect(chartApplyDataFilter(raw, echarts, {}, () => { throw new Error('boom') })).toBe(raw)
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('keeps Chart.vue wired to the consumed Amis fields and events', () => {
    const vue = read('../../vamis/src/renderers/Chart.vue')
    for (const token of [
      'mapURL',
      'mapName',
      'dataFilter',
      'initFetch',
      "instance.on?.('mouseover'",
      "instance.on?.('legendselectchanged'",
      "instance.on?.('finished'",
      'registerTheme',
      'registerMap',
      'isApiOutdated',
      'unMountOnHidden',
      'placeholder="..."',
    ]) {
      expect(vue).toContain(token)
    }
  })
})
