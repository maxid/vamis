// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import {
  resetChartRuntimeLoader,
  setChartRuntimeLoader,
} from '../../vamis/src/renderers/chartRuntime'
import '@maxid-open/vamis'

interface Captured {
  type: string
  native?: string
  data: Record<string, unknown>
  hasEcharts?: boolean
}

const rows: Captured[] = []

registerAction('bDispChartCapture', (_action, ctx) => {
  const event = ctx.event as VamisEvent
  rows.push({
    type: event.type,
    native: event.context.nativeEvent?.type,
    data: { ...(event.data || {}) },
    hasEcharts: !!(event.data && typeof event.data === 'object' && 'echarts' in event.data),
  })
})

registerAction('bDispChartPrevent', (_action, ctx) => {
  ctx.event?.preventDefault()
})

const chartState = vi.hoisted(() => ({
  instances: [] as any[],
}))

setChartRuntimeLoader(async () => {
  return {
    init() {
      const instance = {
        option: null as any,
        handlers: {} as Record<string, (params: any) => void>,
        disposed: false,
        setOption(option: any) {
          instance.option = option
        },
        dispose() {
          instance.disposed = true
        },
        resize() {},
        on(event: string, handler: (params: any) => void) {
          instance.handlers[event] = handler
        },
        dispatchAction() {},
        showLoading() {},
        hideLoading() {},
      }
      chartState.instances.push(instance)
      return instance
    },
    registerTheme() {},
    registerMap() {},
  } as any
})

afterAll(() => {
  resetChartRuntimeLoader()
})

const mounts: Array<{ scoped: ReturnType<typeof embed>; host: HTMLElement }> = []

beforeEach(() => {
  chartState.instances.length = 0
  rows.length = 0
})

afterEach(async () => {
  while (mounts.length) {
    const item = mounts.pop()!
    item.scoped.unmount()
    item.host.remove()
  }
  rows.length = 0
  localStorage.clear()
  await nextTick()
  document.body.innerHTML = ''
})

async function flush(rounds = 8) {
  for (let i = 0; i < rounds; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  schema: Record<string, unknown>,
  options: { data?: Record<string, unknown>; locale?: string; env?: Record<string, unknown> } = {},
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema as never,
    {
      ...(options.data ? { data: options.data } : {}),
      ...(options.locale ? { locale: options.locale } : {}),
    },
    { notify: () => {}, ...(options.env || {}) },
  )
  const item = { scoped, host }
  mounts.push(item)
  return item
}

const HOST = ['click', 'mouseenter', 'mouseleave']
const EVENT_ACTIONS = (names: string[]) =>
  Object.fromEntries(names.map((name) => [name, { actions: [{ actionType: 'bDispChartCapture' }] }]))

describe('B-DispChart runtime contract events, values and interactions', () => {
  it('dispatches calendar change/click/mouseenter/mouseleave once with truthful payload and supports clear/setValue actions', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'calendar',
          id: 'cal-svc',
          value: '2026-12-28',
          name: 'date',
          valueFormat: 'YYYY-MM-DD',
          schedules: [{ startTime: '2026-12-15', content: '评审', className: '' }],
          scheduleClassNames: ['bg-danger'],
          onEvent: EVENT_ACTIONS(['change', 'click', 'mouseenter', 'mouseleave']),
        },
        {
          type: 'button',
          label: '设置日期',
          onEvent: {
            click: {
              actions: [{ componentId: 'cal-svc', actionType: 'setValue', args: { value: '2026-12-31' } }],
            },
          },
        },
        {
          type: 'button',
          label: '清空日期',
          onEvent: {
            click: { actions: [{ componentId: 'cal-svc', actionType: 'clear' }] },
          },
        },
        {
          type: 'button',
          label: '重置日期',
          onEvent: {
            click: { actions: [{ componentId: 'cal-svc', actionType: 'reset' }] },
          },
        },
      ],
    })
    await flush()

    const cal = host.querySelector<HTMLElement>('.vamis-cal')!
    expect(cal).toBeTruthy()
    const dayCells = Array.from(host.querySelectorAll<HTMLElement>('.vamis-cal tbody td'))
    expect(dayCells).toHaveLength(42)
    const scheduleDot = host.querySelector('.vamis-cal-dot')
    expect(scheduleDot?.classList.contains('bg-danger')).toBe(true)

    const targetDay = dayCells.find((cell) => cell.querySelector('.vamis-cal-day')?.textContent?.trim() === '14')!
    targetDay.dispatchEvent(new MouseEvent('mouseenter'))
    targetDay.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['mouseenter', 'mouseleave'])
    expect(rows.map((row) => row.native)).toEqual(['mouseenter', 'mouseleave'])
    expect(rows.every((row) => row.data.value === '2026-12-14')).toBe(true)
    expect(rows.every((row) => row.data.date === '2026-12-14')).toBe(true)

    rows.length = 0
    targetDay.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['change', 'click'])
    expect(rows[0].native).toBeUndefined()
    expect(rows[1].native).toBe('click')
    expect(rows.every((row) => row.data.value === '2026-12-14' && row.data.date === '2026-12-14')).toBe(true)

    rows.length = 0
    const active = () => host.querySelector('.vamis-cal tbody td.is-active')
    const buttons = Array.from(host.querySelectorAll<HTMLButtonElement>('button[data-slot="button"]'))
    expect(buttons).toHaveLength(3)
    buttons[0].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(
      Array.from(host.querySelectorAll<HTMLElement>('.vamis-cal tbody td.is-active')).some(
        (cell) => cell.querySelector('.vamis-cal-day')?.textContent?.trim() === '31',
      ),
    ).toBe(true)
    buttons[1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(active()).toBeNull()
    buttons[2].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(
      Array.from(host.querySelectorAll<HTMLElement>('.vamis-cal tbody td.is-active')).some(
        (cell) => cell.querySelector('.vamis-cal-day')?.textContent?.trim() === '28',
      ),
    ).toBe(true)
    // Actions operate through scoped API and do not emit change/click themselves.
    expect(rows).toEqual([])
  })

  it('renders calendar largeMode schedule lanes and today style without changing event payloads', async () => {
    const { host } = mount({
      type: 'calendar',
      value: '2026-12-28',
      largeMode: true,
      schedules: [
        { startTime: '2026-12-28', endTime: '2026-12-29', content: '里程碑' },
        { startTime: '2026-12-28', content: '评审' },
      ],
      todayActiveStyle: { color: 'rgb(1, 2, 3)' },
    })
    await flush()
    const chips = Array.from(host.querySelectorAll<HTMLElement>('.vamis-cal-chip-text')).map((node) => node.textContent?.trim())
    expect(chips).toContain('里程碑')
    expect(chips).toContain('评审')
    expect(host.querySelector('.vamis-cal.is-large')).toBeTruthy()
  })

  it('dispatches chart init/click/mouseover/legendselectchanged/finished with real ECharts payload and no host click duplicate', async () => {
    rows.length = 0
    const { host } = mount({
      type: 'chart',
      id: 'chart-rt',
      data: { line: [1, 2, 3] },
      config: { xAxis: { type: 'category', data: ['A', 'B'] }, yAxis: {}, series: [{ type: 'line', data: '${line || []}' }] },
      onEvent: EVENT_ACTIONS(['init', 'click', 'mouseover', 'legendselectchanged', 'finished']),
    })
    await flush(20)
    expect(chartState.instances).toHaveLength(1)
    const inst = chartState.instances[0]
    expect(rows.map((row) => row.type)).toEqual(['init'])
    expect(rows[0].data.line).toEqual([1, 2, 3])

    rows.length = 0
    inst.handlers.click({
      componentType: 'series',
      seriesType: 'line',
      seriesIndex: 0,
      seriesName: 'Series',
      name: 'A',
      dataIndex: 0,
      data: 1,
      dataType: 'number',
      value: 1,
      color: 'rgb(1, 2, 3)',
      ignoredExtra: 'skip',
    })
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['click'])
    expect(rows[0].native).toBeUndefined()
    expect(rows[0].data).toMatchObject({
      line: [1, 2, 3],
      componentType: 'series',
      seriesType: 'line',
      seriesIndex: 0,
      seriesName: 'Series',
      name: 'A',
      dataIndex: 0,
      data: 1,
      dataType: 'number',
      value: 1,
      color: 'rgb(1, 2, 3)',
    })
    expect(rows[0].data.ignoredExtra).toBeUndefined()

    // Host wrapper click is suppressed for chart (SELF_CLICK_TYPES) so onEvent.click remains once.
    rows.length = 0
    const node = host.querySelector<HTMLElement>('.vamis-node')!
    node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows).toEqual([])

    rows.length = 0
    inst.handlers.mouseover({
      componentType: 'series',
      seriesType: 'line',
      seriesIndex: 0,
      seriesName: 'Series',
      name: 'B',
      dataIndex: 1,
      data: 2,
      dataType: 'number',
      value: 2,
      color: 'rgb(4, 5, 6)',
    })
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['mouseover'])
    expect(rows[0].data.value).toBe(2)
    expect(rows[0].data.componentType).toBe('series')

    rows.length = 0
    inst.handlers.legendselectchanged({ name: 'Series', selected: { Series: false } })
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['legendselectchanged'])
    expect(rows[0].data.name).toBe('Series')
    expect(rows[0].data.selected).toEqual({ Series: false })

    rows.length = 0
    inst.handlers.finished()
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['finished'])
    expect(rows[0].hasEcharts).toBe(true)
  })

  it('dispatches chart click events even when config is provided and keeps source/config mapping behavior', async () => {
    rows.length = 0
    const { host } = mount(
      {
        type: 'chart',
        source: '${option}',
        onEvent: EVENT_ACTIONS(['click']),
      },
      { data: { option: { series: [{ type: 'bar', data: [1, 2] }] } } },
    )
    await flush(20)
    expect(chartState.instances).toHaveLength(1)
    expect(chartState.instances[0].option.series[0].data).toEqual([1, 2])
    const root = host.querySelector<HTMLElement>('.vamis-chart')!
    root.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows).toEqual([])
    chartState.instances[0].handlers.click({ value: 1, componentType: 'series' })
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['click'])
  })

  it('renders steps values/status/mode and dispatches host mouse events once', async () => {
    rows.length = 0
    const { host } = mount(
      {
      type: 'page',
      body: [
        {
          type: 'steps',
          name: 'step',
          value: 1,
          status: 'process',
          steps: [
            { title: '填写', subTitle: '必填', description: '说明' },
            { title: '确认', icon: 'check' },
            { title: '完成' },
          ],
          iconClassName: 'icon-x',
          titleClassName: 'title-x',
          subTitleClassName: 'sub-x',
          descriptionClassName: 'desc-x',
          onEvent: EVENT_ACTIONS(HOST),
        },
      ],
    })
    await flush()
    const steps = host.querySelector<HTMLElement>('.vamis-steps')!
    expect(steps.classList.contains('vamis-steps--horizontal')).toBe(true)
    const items = Array.from(host.querySelectorAll<HTMLElement>('.vamis-steps__item'))
    expect(items).toHaveLength(3)
    expect(items[0].classList.contains('is-finish')).toBe(true)
    expect(items[1].classList.contains('is-process')).toBe(true)
    expect(items[2].classList.contains('is-wait')).toBe(true)
    expect(host.querySelector('.vamis-steps__title .title-x')?.textContent).toContain('填写')
    expect(host.querySelector('.vamis-steps__sub-title.sub-x')?.textContent).toContain('必填')
    expect(host.querySelector('.vamis-steps__description .desc-x')?.textContent).toContain('说明')
    expect(host.querySelector('.vamis-steps__icon.icon-x')).toBeTruthy()

    const node = steps.closest('.vamis-node')!
    node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    node.dispatchEvent(new MouseEvent('mouseenter'))
    node.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(HOST)
    expect(rows.map((row) => row.native)).toEqual(HOST)
  })

  it('renders property table/simple modes, items/source fallback and host mouse events', async () => {
    rows.length = 0
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'property',
          title: '基本信息',
          column: 2,
          mode: 'table',
          items: [
            { label: '名称', content: 'Vamis', span: 1 },
            { label: '状态', content: '可用', span: 1 },
          ],
          labelStyle: { color: 'rgb(1, 2, 3)' },
          titleStyle: { fontWeight: 'bold' },
          onEvent: EVENT_ACTIONS(HOST),
        },
        {
          type: 'property',
          mode: 'simple',
          separator: '：',
          source: '${propertyItems}',
        },
      ],
      },
      { data: { propertyItems: [{ label: '甲', content: '乙' }] } },
    )
    await flush()
    const tables = Array.from(host.querySelectorAll<HTMLElement>('.vamis-property'))
    expect(tables).toHaveLength(2)
    expect(tables[0].classList.contains('vamis-property--table')).toBe(true)
    expect(tables[0].querySelector('th')?.textContent).toContain('基本信息')
    expect(tables[0].querySelector('th')?.getAttribute('style') || '').toContain('bold')
    const labels = Array.from(tables[0].querySelectorAll('th')).slice(1)
    expect(labels[0].getAttribute('style') || '').toContain('rgb(1, 2, 3)')
    expect(tables[0].querySelectorAll('tbody tr')).toHaveLength(1)
    expect(tables[1].classList.contains('vamis-property--simple')).toBe(true)
    expect(tables[1].textContent).toContain('甲：乙')

    const node = tables[0].closest('.vamis-node')!
    node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    node.dispatchEvent(new MouseEvent('mouseenter'))
    node.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(HOST)
    expect(rows.map((row) => row.native)).toEqual(HOST)
  })

  it('renders sparkline svg/placeholder and dispatches click once with nativeEvent while honoring clickAction prevent', async () => {
    rows.length = 0
    const notify = vi.fn()
    const { host } = mount(
      {
        type: 'page',
        body: [
          {
            type: 'sparkline',
            value: [1, 2, 3],
            width: 120,
            height: 40,
            onEvent: EVENT_ACTIONS(['click', 'mouseenter', 'mouseleave']),
            clickAction: { actionType: 'toast', args: { msg: 'SPARK_ACTION' } },
          },
          { type: 'sparkline', value: [], placeholder: '暂无数据' },
        ],
      },
      { env: { notify } },
    )
    await flush()
    const spark = host.querySelector<HTMLElement>('.vamis-sparkline')!
    expect(spark.querySelector('svg')?.getAttribute('width')).toBe('120')
    expect(spark.querySelector('svg')?.getAttribute('height')).toBe('40')
    expect(host.textContent).toContain('暂无数据')

    spark.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['click'])
    expect(rows[0].native).toBe('click')
    expect(notify.mock.calls.some((call) => String(call[1]).includes('SPARK_ACTION'))).toBe(true)

    rows.length = 0
    notify.mockClear()
    const prevent = mount({
      type: 'sparkline',
      value: [1, 2],
      onEvent: {
        click: {
          actions: [{ actionType: 'bDispChartCapture' }, { actionType: 'bDispChartPrevent' }],
        },
      },
      clickAction: { actionType: 'toast', args: { msg: 'SHOULD_NOT_RUN' } },
    }, { env: { notify } })
    await flush()
    prevent.host.querySelector<HTMLElement>('.vamis-sparkline')!.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    )
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['click'])
    expect(notify.mock.calls.some((call) => String(call[1]).includes('SHOULD_NOT_RUN'))).toBe(false)

    rows.length = 0
    const firstNode = host.querySelector<HTMLElement>('.vamis-sparkline')!.closest('.vamis-node')!
    firstNode.dispatchEvent(new MouseEvent('mouseenter'))
    firstNode.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['mouseenter', 'mouseleave'])
    expect(rows.map((row) => row.native)).toEqual(['mouseenter', 'mouseleave'])
  })

  it('renders timeline items/source, direction/mode and host mouse events', async () => {
    rows.length = 0
    const { host } = mount(
      {
      type: 'page',
      body: [
        {
          type: 'timeline',
          items: [
            { time: '2026-12-28', title: '节点一', detail: '详情一' },
            { time: '2026-12-29', title: '节点二', icon: 'check', color: 'danger' },
          ],
          direction: 'vertical',
          mode: 'right',
          itemClassName: 'item-x',
          timeClassName: 'time-x',
          titleClassName: 'title-x',
          detailClassName: 'detail-x',
          iconClassName: 'icon-x',
          onEvent: EVENT_ACTIONS(HOST),
        },
        {
          type: 'timeline',
          direction: 'horizontal',
          mode: 'alternate',
          reverse: false,
          source: '${timelineMap}',
        },
      ],
      },
      { data: { timelineMap: { '2026-01-01': '开始', '2026-01-02': '结束' } } },
    )
    await flush()
    const timelines = Array.from(host.querySelectorAll<HTMLElement>('.vamis-timeline'))
    expect(timelines).toHaveLength(2)
    expect(timelines[0].classList.contains('vamis-timeline--vertical')).toBe(true)
    expect(timelines[0].classList.contains('vamis-timeline--right')).toBe(true)
    const items = Array.from(timelines[0].querySelectorAll<HTMLElement>('.vamis-timeline__item'))
    expect(items).toHaveLength(2)
    expect(items[0].classList.contains('item-x')).toBe(true)
    expect(timelines[0].querySelector('.vamis-timeline__time.time-x')?.textContent).toContain('2026-12-28')
    expect(timelines[0].querySelector('.vamis-timeline__title.title-x')?.textContent).toContain('节点一')
    expect(timelines[0].querySelector('.vamis-timeline__detail-visible.detail-x')?.textContent).toContain('详情一')
    expect(timelines[0].querySelector('.vamis-timeline__icon.icon-x')).toBeTruthy()
    expect(timelines[1].classList.contains('vamis-timeline--horizontal')).toBe(true)
    expect(timelines[1].textContent).toContain('开始')
    expect(timelines[1].textContent).toContain('结束')

    const node = timelines[0].closest('.vamis-node')!
    node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    node.dispatchEvent(new MouseEvent('mouseenter'))
    node.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(HOST)
    expect(rows.map((row) => row.native)).toEqual(HOST)
  })

  it('renders shape geometry/stroke/fill and dispatches click once with nativeEvent', async () => {
    rows.length = 0
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'shape',
          shapeType: 'square',
          width: 150,
          height: 120,
          radius: 3,
          stroke: '#123456',
          strokeWidth: 2,
          strokeType: 'dash',
          color: '#00ff00',
          onEvent: EVENT_ACTIONS(['click']),
        },
        {
          type: 'shape',
          shapeType: 'custom',
          paths: ['M0,0 L100,0 L100,100 Z'],
        },
      ],
    })
    await flush()
    const shapes = Array.from(host.querySelectorAll<HTMLElement>('.vamis-shape'))
    expect(shapes).toHaveLength(2)
    expect(shapes[0].getAttribute('style') || '').toContain('width: 150px')
    expect(shapes[0].getAttribute('style') || '').toContain('height: 120px')
    const svg = shapes[0].querySelector('svg')!
    expect(svg.getAttribute('fill')).toBe('#00ff00')
    const path = svg.querySelector('path')!
    expect(path.getAttribute('stroke')).toBe('#123456')
    expect(path.getAttribute('stroke-width')).toBe('2')
    expect(path.getAttribute('stroke-dasharray')).toBe('4,2')
    expect(shapes[1].querySelectorAll('path')).toHaveLength(1)
    expect(shapes[1].querySelector('path')!.getAttribute('d')).toContain('M0,0')

    shapes[0].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['click'])
    expect(rows[0].native).toBe('click')
  })

  it('renders slider content and dispatches left/right show/hide plus host mouse events once', async () => {
    rows.length = 0
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'slider',
          bodyWidth: '60%',
          mobileUI: true,
          canSwitch: true,
          body: [{ type: 'tpl', tpl: '主体' }],
          left: [{ type: 'tpl', tpl: '左侧' }],
          right: [{ type: 'tpl', tpl: '右侧' }],
          onEvent: EVENT_ACTIONS([
            'leftShow', 'leftHide', 'rightShow', 'rightHide',
            'click', 'mouseenter', 'mouseleave',
          ]),
        },
      ],
    })
    await flush()
    const root = host.querySelector<HTMLElement>('.vamis-slider')!
    expect(root).toBeTruthy()
    expect(root.textContent).toContain('主体')
    expect(root.textContent).toContain('左侧')
    expect(root.textContent).toContain('右侧')
    const body = root.querySelector<HTMLElement>('.vamis-slider__body')!
    const drag = async (from: number, to: number) => {
      body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: from }))
      body.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: to }))
      document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: to }))
      await flush()
    }
    await drag(100, 200)
    expect(rows.map((row) => row.type)).toEqual(['leftShow'])
    document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['leftShow', 'leftHide'])
    await drag(200, 100)
    expect(rows.map((row) => row.type)).toEqual(['leftShow', 'leftHide', 'rightShow'])
    document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['leftShow', 'leftHide', 'rightShow', 'rightHide'])
    body.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await flush()
    expect(rows.map((row) => row.type)).toEqual([
      'leftShow', 'leftHide', 'rightShow', 'rightHide', 'click',
    ])

    rows.length = 0
    const node = root.closest('.vamis-node')!
    node.dispatchEvent(new MouseEvent('mouseenter'))
    node.dispatchEvent(new MouseEvent('mouseleave'))
    await flush()
    expect(rows.map((row) => row.type)).toEqual(['mouseenter', 'mouseleave'])
    expect(rows.map((row) => row.native)).toEqual(['mouseenter', 'mouseleave'])
  })

  it('applies chart baseControlClassName style and ignores unknown themeCss on all other types', async () => {
    const { host } = mount({
      type: 'page',
      body: [
        {
          type: 'chart',
          id: 'chart-style',
          config: { series: [] },
          themeCss: {
            baseControlClassName: { default: { background: 'rgb(1, 2, 3)' } },
            unknownChartTheme: { color: 'red' },
          },
          wrapperCustomStyle: { root: { padding: '7px' }, '.keep-unknown': { color: 'blue' } },
        },
        {
          type: 'slider',
          id: 'slider-style',
          body: [{ type: 'tpl', tpl: 'x' }],
          themeCss: { baseControlClassName: { default: { background: 'red' } } },
          wrapperCustomStyle: { '.fake-slider': { color: 'red' } },
        },
      ],
    })
    await flush(20)
    const chartRoot = host.querySelector<HTMLElement>('.vamis-chart')!
    expect(chartRoot.classList.contains('baseControlClassName-chart-style')).toBe(true)
    const styleText = Array.from(document.querySelectorAll('style'))
      .map((node) => node.textContent || '')
      .join('\n')
    expect(styleText).toContain('baseControlClassName-chart-style')
    expect(styleText).toContain('background: rgb(1, 2, 3)')
    expect(styleText).toContain('padding: 7px')
    expect(styleText).not.toContain('unknownChartTheme')
    expect(styleText).not.toContain('fake-slider')
    expect(styleText).not.toContain('baseControlClassName-slider-style')
  })
})
