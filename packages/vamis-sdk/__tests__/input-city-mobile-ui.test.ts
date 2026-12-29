// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

interface CityChangeCap {
  value: unknown
  keys: string[]
  prevented: boolean
}

const cityCaps: CityChangeCap[] = []
let preventCityChange = false
registerAction('inputCityMobileProbe', (_action: unknown, ctx: unknown) => {
  const ev = (ctx as { event?: VamisEvent }).event
  const data = (ev?.data || {}) as Record<string, unknown>
  cityCaps.push({ value: data.value, keys: Object.keys(data), prevented: !!ev?.prevented })
  if (preventCityChange) ev?.preventDefault()
})

function mount(
  schema: unknown,
  env: Record<string, unknown> = {},
  data?: Record<string, unknown>,
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    schema,
    { data },
    { notify: () => {}, ...env } as Parameters<typeof embed>[3],
  )
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(times = 4) {
  for (let i = 0; i < times; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function formData(scoped: ReturnType<typeof embed>, name = 'cf') {
  return (scoped.getComponentByName(name) as { getData?: () => Record<string, unknown> } | undefined)
    ?.getData?.() || {}
}

function wheelItems(index: number) {
  const wheels = document.querySelectorAll('.vamis-city-area__columns .vamis-cal-wheel')
  return [...(wheels[index]?.querySelectorAll<HTMLElement>('.vamis-cal-wheel-item') || [])]
}

function clickWheel(index: number, label: string) {
  const el = wheelItems(index).find((item) => item.textContent?.trim() === label)
  expect(el).toBeTruthy()
  el!.click()
}

function onWheelLabels() {
  return [...document.querySelectorAll('.vamis-city-area__columns .vamis-cal-wheel')].map(
    (wheel) =>
      [...wheel.querySelectorAll<HTMLElement>('.vamis-cal-wheel-item')]
        .filter((item) => item.classList.contains('is-on'))
        .map((item) => item.textContent?.trim() || '')[0] || '',
  )
}

function mobileCity(schema: Record<string, unknown>) {
  return {
    type: 'form',
    name: 'cf',
    body: [
      { type: 'input-city', name: 'city', label: '城市', ...schema },
      { type: 'tpl', tpl: 'CITY=${city|json}' },
    ],
  }
}

describe('InputCity desktop completion parity', () => {
  it('applies itemClassName to the Select root (trigger + popover) instead of option items', async () => {
    const { host } = mount({
      type: 'form',
      body: { type: 'input-city', name: 'city', label: '城市', searchable: true, itemClassName: 'min-w-xs' },
    }, { mobileUI: false })
    await flush()
    const root = host.querySelector('.vamis-city-select') as HTMLElement
    expect(root.classList.contains('min-w-xs')).toBe(true)
    Object.defineProperty(root, 'offsetWidth', { configurable: true, get: () => 320 })
    ;(root.querySelector('.vamis-select__input') as HTMLElement).click()
    await flush()
    const popover = document.querySelector('.vamis-city-select__popover') as HTMLElement
    expect(popover.style.width).toBe('320px')
    const item = popover.querySelector('.vamis-select__item') as HTMLElement
    expect(item.classList.contains('min-w-xs')).toBe(false)
  })

  it('renders static display as province/city/district/street names instead of raw code', async () => {
    const { host } = mount({
      type: 'form',
      body: [
        { type: 'input-city', name: 'city', label: '城市', static: true, value: '110105' },
        { type: 'input-city', name: 'streetCity', label: '街道', static: true, delimiter: '|', value: { code: 330106, street: '文三路' } },
      ],
    }, { mobileUI: false })
    await flush(6)
    const texts = [...host.querySelectorAll('.vamis-form-static')].map((el) => el.textContent?.trim())
    expect(texts).toEqual(['北京市,北京市市辖区,朝阳区', '浙江省|杭州市|西湖区|文三路'])
  })

  it('supports built-in setValue via componentId through setData', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'cf',
      body: [
        { type: 'input-city', id: 'cityTarget', name: 'city', label: '城市', value: '110000' },
        {
          type: 'button',
          label: '赋值',
          onEvent: {
            click: { actions: [{ actionType: 'setValue', componentId: 'cityTarget', args: { value: '110100' } }] },
          },
        },
        { type: 'tpl', tpl: 'CITY=${city}' },
      ],
    }, { mobileUI: false })
    await flush()
    ;(host.querySelector('button') as HTMLButtonElement).click()
    await flush()
    expect(formData(scoped).city).toBe('110100')
    const selects = [...host.querySelectorAll('.vamis-city-select')].map((el) => el.textContent?.trim())
    expect(selects).toEqual(['北京市', '北京市市辖区', '请选择'])
  })
})

describe('InputCity mobile CityArea parity', () => {
  it('opens default Beijing wheel, cascades province changes, confirms code and cancels without committing', async () => {
    cityCaps.length = 0
    preventCityChange = false
    const { host, scoped } = mount(
      mobileCity({
        onEvent: { change: { actions: [{ actionType: 'inputCityMobileProbe' }] } },
      }),
      { mobileUI: true },
    )
    await flush()
    expect(host.querySelector('.vamis-city-area')).toBeTruthy()
    expect(host.querySelector('.vamis-city-picker')).toBeNull()
    const trigger = host.querySelector('.vamis-city-area__trigger') as HTMLButtonElement
    expect(trigger.textContent?.trim()).toBe('请选择')

    trigger.click()
    await flush()
    expect(document.querySelectorAll('.vamis-city-area__columns .vamis-cal-wheel')).toHaveLength(3)
    expect(onWheelLabels()).toEqual(['北京市', '北京市市辖区', '东城区'])

    clickWheel(0, '广东省')
    await flush()
    expect(onWheelLabels()).toEqual(['广东省', '广州市', '广州市市辖区'])

    ;(document.querySelector('.vamis-popup__ok') as HTMLButtonElement).click()
    await flush(6)
    expect(formData(scoped).city).toBe('440101')
    expect(host.querySelector('.vamis-city-area__trigger')?.textContent?.trim()).toBe(
      '广东省,广州市,广州市市辖区',
    )
    expect(cityCaps).toHaveLength(1)
    expect(cityCaps[0].value).toBe('440101')
    expect(cityCaps[0].keys).toContain('city')

    // 再次打开改选浙江省后取消：值、显示与后续事件都不变
    trigger.click()
    await flush()
    clickWheel(0, '浙江省')
    await flush()
    expect(onWheelLabels()).toEqual(['浙江省', '杭州市', '杭州市市辖区'])
    ;(document.querySelector('.vamis-popup__cancel') as HTMLButtonElement).click()
    await flush()
    expect(formData(scoped).city).toBe('440101')
    expect(host.querySelector('.vamis-city-area__trigger')?.textContent?.trim()).toBe(
      '广东省,广州市,广州市市辖区',
    )
    expect(cityCaps).toHaveLength(1)
  })

  it('confirms the default 110101 value when opened from empty and blocks store write when change is prevented', async () => {
    const first = mount(mobileCity({}), { mobileUI: true })
    await flush()
    ;(first.host.querySelector('.vamis-city-area__trigger') as HTMLButtonElement).click()
    await flush()
    ;(document.querySelector('.vamis-popup__ok') as HTMLButtonElement).click()
    await flush(6)
    expect(formData(first.scoped).city).toBe('110101')
    expect(first.host.querySelector('.vamis-city-area__trigger')?.textContent?.trim()).toBe(
      '北京市,北京市市辖区,东城区',
    )
    first.scoped.unmount()
    document.body.innerHTML = ''

    cityCaps.length = 0
    preventCityChange = true
    const second = mount(
      mobileCity({
        onEvent: { change: { actions: [{ actionType: 'inputCityMobileProbe' }] } },
      }),
      { mobileUI: true },
    )
    await flush()
    ;(second.host.querySelector('.vamis-city-area__trigger') as HTMLButtonElement).click()
    await flush()
    clickWheel(0, '广东省')
    await flush()
    ;(document.querySelector('.vamis-popup__ok') as HTMLButtonElement).click()
    await flush(6)
    expect(cityCaps).toHaveLength(1)
    expect(formData(second.scoped).city ?? '').toBe('')
    preventCityChange = false
  })

  it('honors allowCity / allowDistrict column counts and extractValue false object shape', async () => {
    const provinceOnly = mount(
      mobileCity({ allowCity: false, allowDistrict: false }),
      { mobileUI: true },
    )
    await flush()
    ;(provinceOnly.host.querySelector('.vamis-city-area__trigger') as HTMLButtonElement).click()
    await flush()
    expect(document.querySelectorAll('.vamis-city-area__columns .vamis-cal-wheel')).toHaveLength(1)
    clickWheel(0, '浙江省')
    await flush()
    ;(document.querySelector('.vamis-popup__ok') as HTMLButtonElement).click()
    await flush(6)
    expect(formData(provinceOnly.scoped).city).toBe('330000')
    expect(provinceOnly.host.querySelector('.vamis-city-area__trigger')?.textContent?.trim()).toBe('浙江省')
    provinceOnly.scoped.unmount()
    document.body.innerHTML = ''

    const cityOnly = mount(
      mobileCity({ allowDistrict: false }),
      { mobileUI: true },
    )
    await flush()
    ;(cityOnly.host.querySelector('.vamis-city-area__trigger') as HTMLButtonElement).click()
    await flush()
    expect(document.querySelectorAll('.vamis-city-area__columns .vamis-cal-wheel')).toHaveLength(2)
    clickWheel(0, '浙江省')
    await flush()
    expect(onWheelLabels()).toEqual(['浙江省', '杭州市'])
    ;(document.querySelector('.vamis-popup__ok') as HTMLButtonElement).click()
    await flush(6)
    expect(formData(cityOnly.scoped).city).toBe('330100')
    cityOnly.scoped.unmount()
    document.body.innerHTML = ''

    const objectValue = mount(
      mobileCity({ extractValue: false }),
      { mobileUI: true },
    )
    await flush()
    ;(objectValue.host.querySelector('.vamis-city-area__trigger') as HTMLButtonElement).click()
    await flush()
    clickWheel(0, '广东省')
    await flush()
    ;(document.querySelector('.vamis-popup__ok') as HTMLButtonElement).click()
    await flush(6)
    expect(formData(objectValue.scoped).city).toMatchObject({
      code: 440101,
      provinceCode: 440000,
      province: '广东省',
      cityCode: 440100,
      city: '广州市',
      districtCode: 440101,
      district: '广州市市辖区',
      street: '',
    })
  })

  it('shows editable street input on mobile and appends street after code on blur', async () => {
    const { host, scoped } = mount(mobileCity({ allowStreet: true, value: '330106' }), { mobileUI: true })
    await flush()
    const street = host.querySelector('.vamis-city-area__street') as HTMLInputElement
    expect(street).toBeTruthy()
    expect(street.getAttribute('placeholder')).toBe('请输入街道信息')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(street, '文三路')
    street.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    street.dispatchEvent(new Event('blur'))
    await flush(4)
    expect(formData(scoped).city).toBe('330106,文三路')
  })
})
