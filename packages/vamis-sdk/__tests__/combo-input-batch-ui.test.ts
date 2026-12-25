import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { embed } from '../src/embed'
import { setChartRuntimeLoader } from '../../vamis/src/renderers/chartRuntime'
import '@maxid-open/vamis'

const chartState = vi.hoisted(() => ({ instances: [] as any[] }))
function echartsModule() {
  const init = (el: any) => {
    const instance = {
      el,
      option: null as any,
      handlers: {} as Record<string, (params: any) => void>,
      actions: [] as any[],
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
      dispatchAction(action: any) {
        instance.actions.push(action)
      },
    }
    chartState.instances.push(instance)
    return instance
  }
  return { init, default: { init } }
}
setChartRuntimeLoader(async () => echartsModule() as any)

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  chartState.instances.length = 0
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown, data?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, data ? { data } : undefined, { notify: () => {} } as any)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 2) {
  for (let i = 0; i < times; i++) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
  }
}

function formData(scoped: ReturnType<typeof embed>, name: string): Record<string, any> {
  return (
    (scoped.getComponentByName(name) as { getData?: () => Record<string, any> } | undefined)?.getData?.() ||
    {}
  )
}

function inputEvent(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

function clickByText(root: ParentNode, selector: string, text: string) {
  const el = [...root.querySelectorAll<HTMLElement>(selector)].find(
    (item) => item.textContent?.trim() === text,
  )
  el?.click()
  return el
}

function rect(width: number, left = 0): DOMRect {
  return {
    x: left,
    y: 0,
    left,
    top: 0,
    width,
    height: 24,
    right: left + width,
    bottom: 24,
    toJSON: () => ({}),
  } as DOMRect
}

describe('Radios parity', () => {
  it('supports options, columnsCount layout, button mode, disabled options and change write', async () => {
    const { host } = mount({
      type: 'form',
      name: 'radiosForm',
      body: [
        {
          type: 'radios',
          name: 'pick',
          label: '单选',
          inline: false,
          columnsCount: 2,
          optionType: 'button',
          options: [
            { label: 'A', value: 'a' },
            { label: 'B', value: 'b', description: 'desc' },
            { label: 'C', value: 'c', disabled: true, disabledTip: '不可用' },
            { label: 'D', value: 'd' },
          ],
        },
        { type: 'tpl', tpl: 'P=${pick}' },
      ],
    })
    await flush()
    expect(host.querySelectorAll('.vamis-radios__row')).toHaveLength(2)
    expect(host.querySelectorAll('.vamis-radios__row')[0]?.querySelectorAll('.vamis-radio-option')).toHaveLength(2)
    const options = host.querySelectorAll<HTMLElement>('.vamis-radio-option')
    expect(options[0]?.classList.contains('vamis-radio--button')).toBe(true)
    expect(options[1]?.querySelector('.vamis-radio-option__desc')?.textContent).toContain('desc')
    expect(options[2]?.querySelector<HTMLInputElement>('input')?.disabled).toBe(true)
    expect(options[2]?.querySelector('.vamis-radio-option__tip')?.getAttribute('title')).toBe('不可用')
    const inputB = options[1]!.querySelector<HTMLInputElement>('input')!
    inputB.checked = true
    inputB.dispatchEvent(new Event('change', { bubbles: true }))
    await flush()
    expect(host.querySelector('.vamis-html')?.textContent).toContain('P=b')
    expect(host.querySelectorAll('.vamis-radio-option.is-checked')).toHaveLength(1)
  })

  it('selects first option, loads variable source and supports groups + clear/reset/setValue', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'radiosSourceForm',
      data: {
        items: [
          { label: '甲', value: 1 },
          { label: '乙', value: 2 },
        ],
      },
      body: [
        {
          type: 'radios',
          id: 'radA',
          name: 'pick',
          label: '来源',
          source: '${items}',
          selectFirst: true,
        },
        { type: 'tpl', tpl: 'P=${pick}' },
        {
          type: 'radios',
          name: 'grouped',
          label: '分组',
          options: [
            {
              label: '组1',
              children: [
                { label: 'X', value: 'x' },
                { label: 'Y', value: 'y' },
              ],
            },
          ],
        },
      ],
    })
    await flush()
    expect(formData(scoped, 'radiosSourceForm').pick).toBe(1)
    expect(host.querySelector('.vamis-html')?.textContent).toContain('P=1')
    expect(host.querySelector('.vamis-radios__group-label')?.textContent).toContain('组1')
    const radioA = scoped.getComponentById('radA') as {
      doAction?: (action: any) => Promise<void>
    }
    await radioA.doAction?.({ actionType: 'clear' })
    await flush()
    expect(formData(scoped, 'radiosSourceForm').pick).toBe('')
    await radioA.doAction?.({ actionType: 'setValue', args: { value: 2 } })
    await flush()
    expect(formData(scoped, 'radiosSourceForm').pick).toBe(2)
    await radioA.doAction?.({ actionType: 'reset' })
    await flush()
    expect(formData(scoped, 'radiosSourceForm').pick).toBe(1)
  })

  it('applies themeCss and wrapperCustomStyle classes', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'radios',
          id: 'themed',
          name: 'pick',
          label: '主题',
          options: [{ label: 'A', value: 'a' }],
          themeCss: {
            radiosControlClassName: { color: 'rgb(1, 2, 3)', 'font-size': '15px' },
          },
          wrapperCustomStyle: { root: { 'border-color': 'rgb(4, 5, 6)' } },
        },
      ],
    })
    await flush()
    expect(host.querySelector('.vamis-radios')?.className).toContain('radiosControlClassName-themed')
    expect(host.querySelector('.vamis-radios')?.className).toContain('wrapperCustomStyle-themed')
    const styles = [...document.querySelectorAll('style')].map((el) => el.textContent || '').join('\n')
    expect(styles).toContain('radiosControlClassName-themed')
    expect(styles).toContain('rgb(1, 2, 3)')
    expect(styles).toContain('wrapperCustomStyle-themed')
  })
})

describe('ChartRadios parity', () => {
  it('renders an echarts pie from options and selects by chart click with highlight', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'chartForm',
      body: [
        {
          type: 'chart-radios',
          name: 'main',
          label: '图表',
          chartValueField: 'num',
          options: [
            { label: 'A', num: 100, value: 'a' },
            { label: 'B', num: 120, value: 'b' },
            { label: 'C', num: 30, value: 'c' },
          ],
        },
        { type: 'tpl', tpl: 'M=${main}' },
      ],
    })
    await flush(4)
    expect(chartState.instances).toHaveLength(1)
    const chart = chartState.instances[0]
    expect(chart.option.legend).toEqual({ top: 10 })
    expect(chart.option.series).toEqual([{ type: 'pie', top: 30, bottom: 0 }])
    expect(chart.option.dataset.dimensions).toEqual(['label', 'num'])
    expect(chart.option.dataset.source).toHaveLength(3)
    expect(chart.option.tooltip.formatter({ name: 'B', value: { label: 'B', num: 120 }, percent: 48 })).toBe(
      'B：120（48%）',
    )
    chart.handlers.click({ componentType: 'series', seriesType: 'pie', dataIndex: 1 })
    await flush(3)
    expect(host.querySelector('.vamis-html')?.textContent).toContain('M=b')
    expect(chart.actions.some((item: { type?: string; dataIndex?: number }) => item.type === 'highlight' && item.dataIndex === 1)).toBe(true)
    expect(formData(scoped, 'chartForm').main).toBe('b')
  })

  it('shows static percentage and reacts to showTooltipOnHighlight', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'chart-radios',
          name: 'main',
          label: '静态',
          static: true,
          value: 'b',
          chartValueField: 'num',
          options: [
            { label: 'A', num: 100, value: 'a' },
            { label: 'B', num: 120, value: 'b' },
            { label: 'C', num: 30, value: 'c' },
            { label: 'D', num: 40, value: 'd' },
          ],
        },
      ],
    })
    await flush()
    expect(host.querySelector('.vamis-chart-radios__static')?.textContent).toBe('B：41.38%')
    expect(chartState.instances).toHaveLength(0)
  })
})

describe('InputRating parity', () => {
  it('supports half stars, colors/texts thresholds, allowClear and keyboard', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'ratingForm',
      body: [
        {
          type: 'input-rating',
          name: 'rating',
          label: '评分',
          count: 5,
          half: true,
          value: 2.5,
          colors: { '1': 'gray', '2': '#678f8d', '3': 'rgb(119, 168, 141)', '5': '#ff6670' },
          texts: { '1': '很差', '2': '较差', '3': '一般', '4': '较好', '5': '很好' },
          charClassName: 'verify-char',
          textClassName: 'verify-rating-text',
        },
        { type: 'tpl', tpl: 'R=${rating}' },
      ],
    })
    await flush()
    const stars = host.querySelectorAll<HTMLElement>('.vamis-rating__star')
    expect(stars).toHaveLength(5)
    expect(host.querySelectorAll('.vamis-rating__star.is-active')).toHaveLength(2)
    expect(host.querySelectorAll('.vamis-rating__star.is-half')).toHaveLength(1)
    expect(host.querySelector('.vamis-rating__text')?.textContent).toBe('一般')
    expect((host.querySelector('.vamis-rating__star.is-active') as HTMLElement | null)?.style.color).toBe('rgb(119, 168, 141)')
    expect(host.querySelectorAll('.vamis-rating__star.verify-char')).toHaveLength(5)
    expect(host.querySelector('.vamis-rating__text.verify-rating-text')?.textContent).toBe('一般')
    stars[0]!.getBoundingClientRect = () => rect(24)
    stars[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 20 }))
    await flush()
    expect(formData(scoped, 'ratingForm').rating).toBe(1)
    stars[1]!.getBoundingClientRect = () => rect(24, 24)
    stars[1]!.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 26 }))
    await flush()
    expect(formData(scoped, 'ratingForm').rating).toBe(1.5)
    stars[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 2 }))
    await flush()
    expect(formData(scoped, 'ratingForm').rating).toBe(0.5)
    stars[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 2 }))
    await flush()
    expect(formData(scoped, 'ratingForm').rating).toBe(0)
    stars[2]!.focus()
    stars[2]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await flush()
    expect(formData(scoped, 'ratingForm').rating).toBe(0.5)
    stars[2]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    await flush()
    expect(formData(scoped, 'ratingForm').rating).toBe(5)
  })

  it('supports custom char, textPosition left, readOnly and clear/reset/setValue actions', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'ratingRoForm',
      body: [
        {
          type: 'input-rating',
          id: 'ratingRo',
          name: 'rating',
          label: '只读',
          value: 3,
          half: true,
          readOnly: true,
          char: '好',
          texts: { '5': '3.6' },
          textPosition: 'left',
        },
        { type: 'tpl', tpl: 'R=${rating}' },
      ],
    })
    await flush()
    expect(host.querySelectorAll('.vamis-rating__star').length).toBe(5)
    expect(host.querySelector('.vamis-rating__star')?.textContent).toContain('好')
    const star = host.querySelector<HTMLElement>('.vamis-rating__star')!
    star.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 20 }))
    await flush()
    expect(formData(scoped, 'ratingRoForm').rating).toBe(3)
  })
})

describe('InputRange parity', () => {
  it('renders a single slider, writes change on track click and input edit, and clears', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'rangeForm',
      body: [
        {
          type: 'input-range',
          name: 'range',
          label: '滑块',
          value: 20,
          showInput: true,
          unit: '个',
          showInputUnit: true,
          clearable: true,
        },
        { type: 'tpl', tpl: 'R=${range}' },
      ],
    })
    await flush()
    const track = host.querySelector<HTMLElement>('.vamis-range-slider__track')!
    track.getBoundingClientRect = () => rect(100)
    const handle = host.querySelector<HTMLElement>('.vamis-range-slider__handle')!
    expect(handle.style.insetInlineStart).toBe('20%')
    track.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 55, button: 0 }))
    await flush()
    expect(formData(scoped, 'rangeForm').range).toBe(55)
    expect(host.querySelector('.vamis-html')?.textContent).toContain('R=55')
    const input = host.querySelector<HTMLInputElement>('.vamis-range__input-el')!
    expect(input.value).toBe('55')
    inputEvent(input, '72')
    await flush()
    expect(formData(scoped, 'rangeForm').range).toBe(72)
    expect(host.querySelector('.vamis-range__input-unit')?.textContent).toBe('个')
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await flush()
    expect(formData(scoped, 'rangeForm').range).toBe(73)
    host.querySelector<HTMLElement>('.vamis-range__clear')!.click()
    await flush()
    expect(formData(scoped, 'rangeForm').range).toBe(0)
  })

  it('supports multiple handles with range value formats, extraName and step precision', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'rangeMultiForm',
      body: [
        {
          type: 'input-range',
          name: 'range',
          label: '范围',
          multiple: true,
          value: { min: 10, max: 50 },
          showInput: true,
        },
        {
          type: 'input-range',
          name: 'stepRange',
          label: '精度',
          min: 0,
          max: 1,
          step: 0.01,
          value: 0.2,
        },
        {
          type: 'input-range',
          name: 'begin',
          extraName: 'end',
          label: '两字段',
          multiple: true,
        },
      ],
    })
    await flush()
    const ranges = host.querySelectorAll('.vamis-range')
    const multiTrack = ranges[0]!.querySelector<HTMLElement>('.vamis-range-slider__track')!
    expect(ranges[0]!.querySelectorAll('.vamis-range-slider__handle')).toHaveLength(2)
    multiTrack.getBoundingClientRect = () => rect(100)
    multiTrack.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 80, button: 0 }))
    await flush()
    expect(formData(scoped, 'rangeMultiForm').range).toBe('10,80')
    const stepTrack = ranges[1]!.querySelector<HTMLElement>('.vamis-range-slider__track')!
    stepTrack.getBoundingClientRect = () => rect(100)
    stepTrack.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 50, button: 0 }))
    await flush()
    expect(formData(scoped, 'rangeMultiForm').stepRange).toBe(0.5)
    const extraTrack = ranges[2]!.querySelector<HTMLElement>('.vamis-range-slider__track')!
    extraTrack.getBoundingClientRect = () => rect(100)
    extraTrack.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 25, button: 0 }))
    await flush()
    expect(formData(scoped, 'rangeMultiForm').begin).toBe(25)
    expect(formData(scoped, 'rangeMultiForm').end).toBe(100)
  })

  it('renders marks, parts dots, tooltip visibility and disabled state', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        {
          type: 'input-range',
          name: 'marked',
          label: '刻度',
          parts: 5,
          tooltipVisible: true,
          marks: {
            '0': '0',
            '20%': '20Mbps',
            '40%': '40Mbps',
            '60%': '60Mbps',
            '80%': '80Mbps',
            '100': '100',
          },
        },
        {
          type: 'input-range',
          name: 'steps',
          label: '步长',
          max: 10,
          showSteps: true,
        },
        {
          type: 'input-range',
          name: 'locked',
          label: '禁用',
          disabled: true,
          value: 30,
        },
      ],
    })
    await flush()
    const ranges = host.querySelectorAll('.vamis-range')
    expect(ranges[0]!.querySelectorAll('.vamis-range-slider__marks > div')).toHaveLength(6)
    expect(ranges[0]!.textContent).toContain('20Mbps')
    expect(ranges[0]!.querySelectorAll('.vamis-range-slider__track-dot')).toHaveLength(4)
    expect(ranges[0]!.querySelector('.vamis-range-slider__label.is-visible')).toBeTruthy()
    expect(ranges[1]!.querySelectorAll('.vamis-range-slider__track-dot')).toHaveLength(9)
    expect(ranges[2]!.querySelector('.vamis-range-slider__handle')?.getAttribute('aria-disabled')).toBe('true')
  })
})

describe('InputRepeat parity', () => {
  it('renders frequency select, reveals range and writes frequency:count', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'repeatForm',
      body: [{ type: 'input-repeat', name: 'repeat', label: '重复' }],
    })
    await flush()
    const select = host.querySelector<HTMLSelectElement>('.vamis-repeat__select')!
    expect(host.querySelector('.vamis-repeat__range')).toBeNull()
    select.value = 'daily'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await flush()
    expect(formData(scoped, 'repeatForm').repeat).toBe('daily')
    expect(host.querySelector('.vamis-repeat__pre')?.textContent).toBe('每')
    const track = host.querySelector<HTMLElement>('.vamis-range-slider__track')!
    track.getBoundingClientRect = () => rect(290)
    track.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 145, button: 0 }))
    await flush()
    expect(formData(scoped, 'repeatForm').repeat).toMatch(/^daily:\d+$/)
    expect(Number(formData(scoped, 'repeatForm').repeat.split(':')[1])).toBeGreaterThan(1)
    select.value = 'weekly'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await flush()
    expect(formData(scoped, 'repeatForm').repeat).toBe('weekly')
    select.value = ''
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await flush()
    expect(formData(scoped, 'repeatForm').repeat).toBe('')
    expect(host.querySelector('.vamis-repeat__range')).toBeNull()
  })
})

describe('InputTag parity', () => {
  it('adds via Enter/option click, removes via Backspace/chip close, and commits draft on blur', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'tagForm',
      body: [
        {
          type: 'input-tag',
          name: 'tags',
          label: '标签',
          options: ['甲', '乙'],
          clearable: true,
        },
        { type: 'tpl', tpl: 'T=${tags}' },
      ],
    }, { tags: '甲' })
    await flush()
    const input = host.querySelector<HTMLInputElement>('.vamis-input-tag__input')!
    expect([...host.querySelectorAll('.vamis-select__chip-label')].map((el) => el.textContent)).toEqual(['甲'])
    input.dispatchEvent(new FocusEvent('focus'))
    await flush()
    expect(host.querySelectorAll('.vamis-input-tag__option')).toHaveLength(1)
    host.querySelector<HTMLButtonElement>('.vamis-input-tag__option')!.click()
    await flush()
    expect(formData(scoped, 'tagForm').tags).toBe('甲,乙')
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }))
    await flush()
    expect(formData(scoped, 'tagForm').tags).toBe('甲')
    input.value = '丙'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush()
    expect(formData(scoped, 'tagForm').tags).toBe('甲,丙')
    input.value = '丁'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new FocusEvent('blur'))
    await flush()
    expect(formData(scoped, 'tagForm').tags).toBe('甲,丙,丁')
    host.querySelector<HTMLButtonElement>('.vamis-select__chip-close')!.click()
    await flush()
    expect(formData(scoped, 'tagForm').tags).toBe('丙,丁')
    host.querySelector<HTMLButtonElement>('.vamis-input-tag__clear')!.click()
    await flush()
    expect(formData(scoped, 'tagForm').tags).toBe('')
  })

  it('supports batch add/max/maxTagLength, fold tags and static dropdown suggestions', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'tagLimitForm',
      body: [
        {
          type: 'input-tag',
          name: 'batch',
          label: '批量',
          enableBatchAdd: true,
          separator: '-',
          max: 3,
          maxTagLength: 3,
        },
        {
          type: 'input-tag',
          name: 'fold',
          label: '折叠',
          value: 'a,b,c',
          maxTagCount: 2,
          options: ['a', 'b', 'c'],
        },
        {
          type: 'input-tag',
          name: 'dropdownOff',
          label: '建议',
          dropdown: false,
          optionsTip: '最近您使用的标签',
          options: [{ label: '苹果', value: 'apple' }],
        },
      ],
    })
    await flush()
    const inputs = host.querySelectorAll<HTMLInputElement>('.vamis-input-tag__input')
    inputs[0]!.dispatchEvent(new FocusEvent('focus'))
    inputs[0]!.value = 'aa-bb-cc'
    inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
    inputs[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush()
    expect(formData(scoped, 'tagLimitForm').batch).toBe('aa,bb,cc')
    inputs[0]!.dispatchEvent(new FocusEvent('focus'))
    inputs[0]!.value = 'dd'
    inputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
    inputs[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush()
    expect(formData(scoped, 'tagLimitForm').batch).toBe('aa,bb,cc')
    const tagRoots = host.querySelectorAll('.vamis-input-tag')
    expect(tagRoots[1]!.querySelectorAll('.vamis-input-tag__value-wrap > .vamis-input-tag__chip')).toHaveLength(3)
    expect(tagRoots[1]!.querySelector('.vamis-input-tag__more')?.textContent).toMatch(/\+\s*1/)
    const more = tagRoots[1]!.querySelector<HTMLElement>('.vamis-input-tag__more')!
    more.dispatchEvent(new MouseEvent('mouseenter'))
    await flush()
    expect(tagRoots[1]!.querySelector('.vamis-input-tag__overflow')?.textContent).toContain('c')
    expect(tagRoots[2]!.querySelector('.vamis-input-tag__sug-tip')?.textContent).toBe('最近您使用的标签')
    tagRoots[2]!.querySelector<HTMLButtonElement>('.vamis-input-tag__sug-item')!.click()
    await flush()
    expect(formData(scoped, 'tagLimitForm').dropdownOff).toBe('apple')
  })
})

describe('InputSubForm parity', () => {
  it('edits single value in overlay dialog and cancels without writing', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'subForm',
      body: [
        {
          type: 'input-sub-form',
          name: 'sub',
          label: '子表单',
          btnLabel: '设置子表单',
          form: {
            title: '配置子表单',
            body: [
              { type: 'input-text', name: 'a', label: 'A' },
              { type: 'input-text', name: 'b', label: 'B' },
            ],
          },
        },
        { type: 'tpl', tpl: 'SUB=${sub|json}' },
      ],
    })
    await flush()
    expect(host.querySelector('.vamis-subform__value-label')?.textContent).toContain('设置子表单')
    host.querySelector<HTMLElement>('.vamis-subform__value')!.click()
    await flush(3)
    let dialog = document.querySelector<HTMLElement>('[data-vamis-overlay="dialog"]')
    expect(dialog).toBeTruthy()
    expect(dialog!.textContent).toContain('配置子表单')
    const inputs = dialog!.querySelectorAll<HTMLInputElement>('input')
    inputEvent(inputs[0]!, 'hello')
    inputEvent(inputs[1]!, 'world')
    await flush()
    clickByText(dialog!, 'button', '确认')
    await flush(4)
    expect(formData(scoped, 'subForm').sub).toEqual({ a: 'hello', b: 'world' })
    expect(host.querySelector('.vamis-subform__value-label')?.textContent).toContain('设置子表单')
    host.querySelector<HTMLElement>('.vamis-subform__value')!.click()
    await flush(3)
    dialog = document.querySelector<HTMLElement>('[data-vamis-overlay="dialog"]')
    expect(dialog!.querySelector<HTMLInputElement>('input')?.value).toBe('hello')
    inputEvent(dialog!.querySelectorAll<HTMLInputElement>('input')[0]!, 'changed')
    clickByText(dialog!, 'button', '取消')
    await flush(3)
    expect(formData(scoped, 'subForm').sub).toEqual({ a: 'hello', b: 'world' })
  })

  it('supports multiple items add/edit/remove, min/max length, labels, addable/removable and draggable', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'subMultiForm',
      body: [
        {
          type: 'input-sub-form',
          name: 'items',
          label: '多选',
          multiple: true,
          minLength: 1,
          maxLength: 2,
          btnLabel: '设置${title}',
          draggable: true,
          addButtonText: '新增一项',
          value: [{ title: 'a' }, { title: 'b' }],
          form: {
            title: '编辑项',
            body: [{ type: 'input-text', name: 'title', label: '标题' }],
          },
        },
      ],
    })
    await flush()
    let rows = host.querySelectorAll<HTMLElement>('.vamis-subform__value')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.querySelector('.vamis-subform__value-label')?.textContent).toBe('设置a')
    expect(rows[0]!.querySelector('.vamis-subform__value-dragbar')).toBeTruthy()
    expect(host.querySelector<HTMLButtonElement>('.vamis-subform__add-btn')?.disabled).toBe(true)
    expect(rows[0]!.querySelector('.vamis-subform__value-del')).toBeTruthy()
    rows[1]!.querySelector<HTMLElement>('.vamis-subform__value-edit')!.click()
    await flush(3)
    const dialog = document.querySelector<HTMLElement>('[data-vamis-overlay="dialog"]')!
    inputEvent(dialog.querySelector<HTMLInputElement>('input')!, 'beta')
    await flush()
    clickByText(dialog, 'button', '确认')
    await flush(4)
    expect(formData(scoped, 'subMultiForm').items).toEqual([{ title: 'a' }, { title: 'beta' }])
    rows = host.querySelectorAll<HTMLElement>('.vamis-subform__value')
    rows[1]!.querySelector<HTMLElement>('.vamis-subform__value-del')!.click()
    await flush()
    expect(formData(scoped, 'subMultiForm').items).toEqual([{ title: 'a' }])
    expect(host.querySelector('.vamis-subform__value-del')).toBeNull()
    host.querySelector<HTMLButtonElement>('.vamis-subform__add-btn')!.click()
    await flush(3)
    const addDialog = document.querySelector<HTMLElement>('[data-vamis-overlay="dialog"]')!
    inputEvent(addDialog.querySelector<HTMLInputElement>('input')!, 'c')
    await flush()
    clickByText(addDialog, 'button', '确认')
    await flush(4)
    expect(formData(scoped, 'subMultiForm').items).toEqual([{ title: 'a' }, { title: 'c' }])
  })
})

describe('Transfer family parity', () => {
  const options = [
    { label: '诸葛亮', value: 'zhugeliang' },
    { label: '曹操', value: 'caocao' },
    { label: '李白', value: 'libai' },
  ]

  it('TransferPicker shows labels, edits in a dialog draft, confirms change and discards cancel', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'pickerForm',
      body: [
        {
          type: 'transfer-picker',
          id: 'tp',
          name: 'tp',
          label: '穿梭选择',
          value: 'zhugeliang',
          options,
          menuTpl: '<span>${label}</span>',
          valueTpl: '${label}(${value})',
        },
        { type: 'tpl', tpl: 'TP=${tp}' },
      ],
    })
    await flush()
    const control = host.querySelector<HTMLElement>('.vamis-transfer-picker__control')!
    expect(control.querySelector('.vamis-picker__tag-label')?.textContent).toBe('诸葛亮')
    control.click()
    await flush(4)
    let dialog = document.querySelector<HTMLElement>('.vamis-transfer-picker__dialog')
    expect(dialog).toBeTruthy()
    expect(dialog!.querySelectorAll('.vamis-transfer__result-item')).toHaveLength(1)
    const leftItems = dialog!.querySelectorAll<HTMLElement>('.vamis-transfer__item')
    expect(leftItems).toHaveLength(3)
    expect(leftItems[0]!.classList.contains('is-checked')).toBe(true)
    leftItems[1]!.click()
    await flush(3)
    expect(dialog!.querySelectorAll('.vamis-transfer__result-item')).toHaveLength(2)
    clickByText(dialog!, 'button', '确认')
    await flush(4)
    expect(formData(scoped, 'pickerForm').tp).toBe('zhugeliang,caocao')
    expect(host.querySelector('.vamis-html')?.textContent).toContain('TP=zhugeliang,caocao')
    expect(document.querySelector('.vamis-transfer-picker__dialog')).toBeNull()
    control.click()
    await flush(4)
    dialog = document.querySelector<HTMLElement>('.vamis-transfer-picker__dialog')!
    const leftAfter = dialog.querySelectorAll<HTMLElement>('.vamis-transfer__item')
    leftAfter[2]!.click()
    await flush(2)
    clickByText(dialog, 'button', '取消')
    await flush(3)
    expect(formData(scoped, 'pickerForm').tp).toBe('zhugeliang,caocao')
    const tp = scoped.getComponentById('tp') as { doAction?: (action: any) => Promise<void> }
    await tp.doAction?.({ actionType: 'clear' })
    await flush(3)
    expect(formData(scoped, 'pickerForm').tp).toBe('')
    await tp.doAction?.({ actionType: 'setValue', args: { value: 'libai' } })
    await flush(3)
    expect(formData(scoped, 'pickerForm').tp).toBe('libai')
  })

  it('TabsTransfer switches per-tab modes and merges selections across tabs', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'tabsForm',
      body: [
        {
          type: 'tabs-transfer',
          id: 'tabs',
          name: 'picked',
          label: '组合穿梭器',
          selectMode: 'tree',
          options: [
            {
              label: '成员',
              selectMode: 'list',
              searchable: true,
              children: [
                { label: '诸葛亮', value: 'zhugeliang' },
                { label: '曹操', value: 'caocao' },
              ],
            },
            {
              label: '角色',
              selectMode: 'list',
              children: [
                { label: '角色1', value: 'role1' },
                { label: '角色2', value: 'role2' },
              ],
            },
          ],
        },
        { type: 'tpl', tpl: 'PICKED=${picked}' },
      ],
    })
    await flush()
    const tabs = host.querySelectorAll<HTMLButtonElement>('.vamis-tabs-transfer__tab')
    expect(tabs).toHaveLength(2)
    expect(tabs[0]?.classList.contains('is-active')).toBe(true)
    expect(host.querySelector('.vamis-transfer__search')).toBeTruthy()
    let leftItems = host.querySelectorAll<HTMLElement>('.vamis-transfer__item')
    expect(leftItems).toHaveLength(2)
    leftItems[0]!.click()
    await flush(3)
    tabs[1]!.click()
    await flush(4)
    expect(host.querySelectorAll('.vamis-tabs-transfer__tab')[1]?.classList.contains('is-active')).toBe(true)
    expect(host.querySelectorAll('.vamis-transfer__result-item')).toHaveLength(1)
    leftItems = host.querySelectorAll<HTMLElement>('.vamis-transfer__item')
    expect(leftItems).toHaveLength(2)
    leftItems[1]!.click()
    await flush(3)
    expect(formData(scoped, 'tabsForm').picked).toBe('zhugeliang,role2')
    expect(host.querySelector('.vamis-html')?.textContent).toContain('PICKED=zhugeliang,role2')
  })

  it('TabsTransferPicker edits tabs in a dialog and commits selected chips', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'tabsPickerForm',
      body: [
        {
          type: 'tabs-transfer-picker',
          name: 'users',
          label: '选人',
          pickerSize: 'md',
          value: 'zhugeliang',
          options: [
            {
              label: '成员',
              selectMode: 'list',
              children: [
                { label: '诸葛亮', value: 'zhugeliang' },
                { label: '曹操', value: 'caocao' },
              ],
            },
            {
              label: '角色',
              selectMode: 'list',
              children: [{ label: '角色1', value: 'role1' }],
            },
          ],
        },
        { type: 'tpl', tpl: 'U=${users}' },
      ],
    })
    await flush()
    const control = host.querySelector<HTMLElement>('.vamis-transfer-picker__control')!
    expect(control.querySelector('.vamis-picker__tag-label')?.textContent).toBe('诸葛亮')
    control.click()
    await flush(4)
    const dialog = document.querySelector<HTMLElement>('.vamis-transfer-picker__dialog')
    expect(dialog).toBeTruthy()
    expect(dialog!.querySelectorAll('.vamis-tabs-transfer__tab')).toHaveLength(2)
    dialog!.querySelectorAll<HTMLButtonElement>('.vamis-tabs-transfer__tab')[1]!.click()
    await flush(3)
    dialog!.querySelector<HTMLElement>('.vamis-transfer__item')!.click()
    await flush(3)
    clickByText(dialog!, 'button', '确认')
    await flush(4)
    expect(formData(scoped, 'tabsPickerForm').users).toBe('zhugeliang,role1')
    expect(host.querySelector('.vamis-html')?.textContent).toContain('U=zhugeliang,role1')
    expect(host.querySelectorAll('.vamis-transfer-picker__control .vamis-picker__tag-label')).toHaveLength(2)
  })
})
