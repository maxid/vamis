// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

interface ChangeCap {
  value: unknown
  nameValue: unknown
  hasNative: boolean
  storeValue: unknown
}
const caps: ChangeCap[] = []
let preventChange = false

registerAction('locationMapProbe', (_action: unknown, ctx: unknown) => {
  const ev = (ctx as { event?: VamisEvent }).event
  const data = (ev?.data || {}) as Record<string, unknown>
  const form = (ctx as { form?: { getData?: () => Record<string, unknown> } }).form
  caps.push({
    value: data.value,
    nameValue: data.loc,
    hasNative: !!ev?.context?.nativeEvent,
    storeValue: form?.getData?.()?.loc,
  })
  if (preventChange) ev?.preventDefault()
})

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  caps.length = 0
  preventChange = false
  await nextTick()
  document.body.innerHTML = ''
  delete (window as unknown as { BMap?: unknown }).BMap
})

async function flush(times = 6) {
  for (let i = 0; i < times; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function mount(
  body: Record<string, unknown>[],
  env: Record<string, unknown> = { mobileUI: false },
  data?: Record<string, unknown>,
) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(
    host,
    { type: 'form', name: 'lpf', body },
    { data },
    { notify: () => {}, ...env } as Parameters<typeof embed>[3],
  )
  mounts.push(scoped)
  return { host, scoped }
}

function formVal(scoped: ReturnType<typeof embed>) {
  return (scoped.getComponentByName('lpf') as { getData?: () => Record<string, unknown> } | undefined)
    ?.getData?.()?.loc
}

class MockPoint {
  lng: number
  lat: number
  constructor(lng: number, lat: number) {
    this.lng = lng
    this.lat = lat
  }
}

const mockState = {
  maps: [] as MockMap[],
  geocoderCalls: [] as Array<{ lng: number; lat: number }>,
  convertCalls: [] as Array<{ from: number; to: number; lng: number; lat: number }>,
  autocompletes: [] as MockAutocomplete[],
  autocompletePois: [] as Array<Record<string, unknown>>,
  localSearches: [] as MockLocalSearch[],
  localPoi: null as Record<string, unknown> | null,
  geoControls: [] as MockGeolocationControl[],
  geoLocationCalls: 0,
  address: '北京市东城区测试路1号',
  city: '北京市',
  pois: [] as Array<Record<string, unknown>>,
}

function resetMockState() {
  mockState.maps.length = 0
  mockState.geocoderCalls.length = 0
  mockState.convertCalls.length = 0
  mockState.autocompletes.length = 0
  mockState.autocompletePois = []
  mockState.localSearches.length = 0
  mockState.localPoi = null
  mockState.geoControls.length = 0
  mockState.geoLocationCalls = 0
  mockState.address = '北京市东城区测试路1号'
  mockState.city = '北京市'
  mockState.pois = []
}

class MockMap {
  el: HTMLElement
  opts: Record<string, unknown>
  handlers: Record<string, Array<(event: unknown) => void>> = {}
  controls: unknown[] = []
  overlays: unknown[] = []
  center: { lng: number; lat: number; zoom?: number } | null = null
  pan: MockPoint | null = null
  constructor(el: HTMLElement, opts: Record<string, unknown>) {
    this.el = el
    this.opts = opts
    mockState.maps.push(this)
  }
  centerAndZoom(point: MockPoint, zoom: number) {
    this.center = { lng: point.lng, lat: point.lat, zoom }
  }
  addControl(control: unknown) {
    this.controls.push(control)
  }
  addEventListener(name: string, fn: (event: unknown) => void) {
    ;(this.handlers[name] ||= []).push(fn)
  }
  clearOverlays() {
    this.overlays = []
  }
  addOverlay(overlay: unknown) {
    this.overlays.push(overlay)
  }
  panTo(point: MockPoint) {
    this.pan = point
  }
  trigger(name: string, event: unknown) {
    for (const fn of this.handlers[name] || []) fn(event)
  }
}

class MockMarker {
  point: MockPoint
  constructor(point: MockPoint) {
    this.point = point
  }
}

class MockGeocoder {
  getLocation(point: MockPoint, cb: (result: unknown) => void) {
    mockState.geocoderCalls.push({ lng: point.lng, lat: point.lat })
    cb({
      address: mockState.address,
      addressComponents: { city: mockState.city },
      point: new MockPoint(point.lng, point.lat),
      surroundingPois: mockState.pois,
    })
  }
}

class MockConvertor {
  translate(
    points: MockPoint[],
    from: number,
    to: number,
    cb: (result: unknown) => void,
  ) {
    const source = points[0]
    mockState.convertCalls.push({ from, to, lng: source.lng, lat: source.lat })
    cb({
      status: 0,
      points: [new MockPoint(source.lng + 0.1, source.lat + 0.2)],
    })
  }
}

class MockNavigationControl {
  opts: Record<string, unknown> | undefined
  constructor(opts?: Record<string, unknown>) {
    this.opts = opts
  }
}

class MockGeolocationControl {
  handlers: Record<string, Array<(event: unknown) => void>> = {}
  constructor() {
    mockState.geoControls.push(this)
  }
  addEventListener(name: string, fn: (event: unknown) => void) {
    ;(this.handlers[name] ||= []).push(fn)
  }
  location() {
    mockState.geoLocationCalls += 1
  }
  trigger(name: string, event: unknown) {
    for (const fn of this.handlers[name] || []) fn(event)
  }
}

class MockAutocomplete {
  opts: {
    input: HTMLElement
    location: unknown
    onSearchComplete?: (result: unknown) => void
  }
  disposed = false
  constructor(opts: MockAutocomplete['opts']) {
    this.opts = opts
    mockState.autocompletes.push(this)
  }
  search() {
    const pois = mockState.autocompletePois
    this.opts.onSearchComplete?.({
      getNumPois: () => pois.length,
      getPoi: (index: number) => pois[index],
    })
  }
  dispose() {
    this.disposed = true
  }
}

class MockLocalSearch {
  map: MockMap
  opts: { onSearchComplete?: () => void }
  constructor(map: MockMap, opts: MockLocalSearch['opts']) {
    this.map = map
    this.opts = opts
    mockState.localSearches.push(this)
  }
  search() {
    this.opts.onSearchComplete?.()
  }
  getResults() {
    const poi = mockState.localPoi
    return { getPoi: (index: number) => (index === 0 ? poi : undefined) }
  }
  clearResults() {}
}

function installBMap() {
  resetMockState()
  ;(window as unknown as { BMap?: unknown }).BMap = {
    Map: MockMap,
    Point: MockPoint,
    Marker: MockMarker,
    Geocoder: MockGeocoder,
    Convertor: MockConvertor,
    NavigationControl: MockNavigationControl,
    GeolocationControl: MockGeolocationControl,
    Autocomplete: MockAutocomplete,
    LocalSearch: MockLocalSearch,
    BMAP_NAVIGATION_CONTROL_SMALL: 1,
  }
}

function pickerSchema(extra: Record<string, unknown> = {}) {
  return {
    type: 'location-picker',
    id: 'lpMain',
    name: 'loc',
    label: '地址',
    ak: 'test-ak',
    clearable: true,
    onEvent: { change: { actions: [{ actionType: 'locationMapProbe' }] } },
    ...extra,
  }
}

describe('LocationPicker map popup and selection parity', () => {
  it('loads map on open, selects via map click/result item, emits change with vendor, and blocks write when prevented', async () => {
    installBMap()
    mockState.pois = [
      { title: '附近地点', address: '测试路2号', city: '北京市', point: new MockPoint(116.42, 39.93) },
    ]
    const { host, scoped } = mount([pickerSchema()])
    await flush()
    expect(mockState.maps).toHaveLength(0)
    expect(host.querySelector('.vamis-location-picker__placeholder')?.textContent).toBe('请选择位置')

    ;(host.querySelector('.vamis-location-picker') as HTMLElement).click()
    await flush(8)
    expect(mockState.maps).toHaveLength(1)
    const overlay = document.querySelector('.vamis-overlay') as HTMLElement
    expect(overlay).toBeTruthy()
    expect(overlay.querySelector('.vamis-location-picker__popover')).toBeTruthy()
    expect(overlay.querySelector<HTMLInputElement>('.vamis-location-map-picker__search-input')?.placeholder).toBe('搜索地点')
    expect(mockState.maps[0].controls).toHaveLength(1)

    mockState.maps[0].trigger('click', { point: new MockPoint(116.41, 39.92) })
    await flush(8)
    expect(formVal(scoped)).toEqual({
      address: '北京市东城区测试路1号',
      lat: 39.92,
      lng: 116.41,
      city: '北京市',
      vendor: 'baidu',
    })
    expect(host.querySelector('.vamis-location-picker__value')?.textContent).toBe('北京市东城区测试路1号')
    const items = [...overlay.querySelectorAll<HTMLElement>('.vamis-location-map-picker__item')]
    expect(items).toHaveLength(2)
    expect(items[0].textContent).toContain('当前位置')
    expect(items[0].textContent).toContain('北京市东城区测试路1号')
    expect(items[1].textContent).toContain('附近地点')
    expect(items[0].classList.contains('is-active')).toBe(true)
    expect(caps).toHaveLength(1)
    expect(caps[0].hasNative).toBe(false)
    expect(caps[0].nameValue).toEqual({
      address: '北京市东城区测试路1号',
      lat: 39.92,
      lng: 116.41,
      city: '北京市',
      vendor: 'baidu',
    })

    items[1].click()
    await flush(6)
    expect(formVal(scoped)).toEqual({
      address: '测试路2号',
      lat: 39.93,
      lng: 116.42,
      city: '北京市',
      vendor: 'baidu',
    })
    expect(host.querySelector('.vamis-location-picker__value')?.textContent).toBe('测试路2号')
    expect(caps).toHaveLength(2)

    // preventDefault keeps form value while map result state still renders
    preventChange = true
    mockState.address = '阻止写入地址'
    mockState.maps[0].trigger('click', { point: new MockPoint(116.43, 39.94) })
    await flush(8)
    expect(formVal(scoped)).toEqual({
      address: '测试路2号',
      lat: 39.93,
      lng: 116.42,
      city: '北京市',
      vendor: 'baidu',
    })
    expect(host.querySelector('.vamis-location-picker__value')?.textContent).toBe('测试路2号')
    expect(overlay.querySelectorAll('.vamis-location-map-picker__item')).toHaveLength(2)
    expect(caps).toHaveLength(3)
    expect(caps[2].nameValue).toEqual({
      address: '阻止写入地址',
      lat: 39.94,
      lng: 116.43,
      city: '北京市',
      vendor: 'baidu',
    })
    preventChange = false

    // clear button stops bubbling (popup stays open) and emits empty string change
    ;(host.querySelector('.vamis-location-picker__clear') as HTMLElement).click()
    await flush(6)
    expect(formVal(scoped)).toBe('')
    expect(host.querySelector('.vamis-location-picker__placeholder')?.textContent).toBe('请选择位置')
    expect(overlay.querySelector('.vamis-location-picker__popover')).toBeTruthy()
    expect(caps).toHaveLength(4)
    expect(caps[3].value).toBe('')

    ;(host.querySelector('.vamis-location-picker') as HTMLElement).click()
    await flush(4)
    expect(document.querySelector('.vamis-overlay')).toBeNull()
  })

  it('searches via BMap Autocomplete and selects LocalSearch POI without overwriting vendor', async () => {
    installBMap()
    mockState.autocompletePois = [
      { province: '北京市', city: '北京市', district: '东城区', street: '东长安街', business: '天安门' },
      { province: '北京市', city: '北京市', district: '西城区', street: '', business: '西单' },
    ]
    mockState.localPoi = {
      title: '天安门广场',
      point: new MockPoint(116.397, 39.908),
    }
    mockState.address = '北京市东城区东长安街'
    const { host, scoped } = mount([pickerSchema()])
    await flush()
    ;(host.querySelector('.vamis-location-picker') as HTMLElement).click()
    await flush(8)
    const input = document.querySelector<HTMLInputElement>('.vamis-location-map-picker__search-input')!
    input.value = '天安门'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 300))
    await flush(6)
    const sugs = [...document.querySelectorAll<HTMLElement>('.vamis-location-map-picker__sug')]
    expect(sugs.map((item) => item.textContent?.trim())).toEqual([
      '北京市 北京市 东城区 东长安街 天安门',
      '北京市 北京市 西城区 西单',
    ])
    expect((document.querySelector('.vamis-location-map-picker__stage') as HTMLElement).style.display).toBe('none')
    sugs[0].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    await flush(8)
    expect(mockState.localSearches).toHaveLength(1)
    expect(formVal(scoped)).toEqual({
      address: '北京市东城区东长安街',
      lat: 39.908,
      lng: 116.397,
      city: '北京市',
      vendor: 'baidu',
    })
    expect(input.value).toBe('天安门广场')
    expect(document.querySelectorAll('.vamis-location-map-picker__sug')).toHaveLength(0)
  })

  it('converts gcj02 initial/selected coordinates through BMap.Convertor', async () => {
    installBMap()
    mockState.address = '转换地址'
    const { host, scoped } = mount([
      pickerSchema({
        coordinatesType: 'gcj02',
        value: { address: '初始', lng: 116.4, lat: 39.9 },
      }),
    ])
    await flush()
    ;(host.querySelector('.vamis-location-picker') as HTMLElement).click()
    await flush(8)
    expect(mockState.convertCalls[0]).toMatchObject({ from: 3, to: 5, lng: 116.4, lat: 39.9 })
    expect(mockState.maps[0].center).toMatchObject({ lng: 116.5, lat: 40.1, zoom: 15 })
    mockState.maps[0].trigger('click', { point: new MockPoint(116.5, 40.1) })
    await flush(8)
    const value = formVal(scoped) as Record<string, unknown>
    expect(value).toMatchObject({
      address: '转换地址',
      city: '北京市',
      vendor: 'baidu',
    })
    expect(value.lng).toBeCloseTo(116.6, 6)
    expect(value.lat).toBeCloseTo(40.3, 6)
    expect(mockState.convertCalls.some((call) => call.from === 5 && call.to === 3)).toBe(true)
  })

  it('supports autoSelectCurrentLoc, onlySelectCurrentLoc and hideViewControl', async () => {
    installBMap()
    const auto = mount([pickerSchema({ autoSelectCurrentLoc: true })])
    await flush()
    ;(auto.host.querySelector('.vamis-location-picker') as HTMLElement).click()
    await flush(8)
    expect(mockState.geoLocationCalls).toBe(1)
    mockState.address = '当前定位地址'
    mockState.geoControls[0].trigger('locationSuccess', { point: new MockPoint(116.41, 39.91) })
    await flush(8)
    expect(formVal(auto.scoped)).toEqual({
      address: '当前定位地址',
      lat: 39.91,
      lng: 116.41,
      city: '北京市',
      vendor: 'baidu',
    })
    auto.scoped.unmount()
    mounts.pop()
    document.body.innerHTML = ''
    installBMap()

    const only = mount([
      pickerSchema({ onlySelectCurrentLoc: true, hideViewControl: true, getLocationPlaceholder: '定位' }),
    ])
    await flush()
    expect(only.host.querySelector('.vamis-location-picker__placeholder')?.textContent).toBe('定位')
    ;(only.host.querySelector('.vamis-location-picker') as HTMLElement).click()
    await flush(8)
    expect(document.querySelector('.vamis-location-map-picker__search-input')).toBeNull()
    expect(mockState.maps[0].controls).toHaveLength(0)
    // onlySelectCurrentLoc blocks map click selection
    mockState.maps[0].trigger('click', { point: new MockPoint(116.5, 39.95) })
    await flush(6)
    expect(formVal(only.scoped)).toBeUndefined()
    expect(mockState.geocoderCalls).toHaveLength(0)
    // geolocation success renders only current location and requires clicking result
    mockState.address = '定位当前位置'
    mockState.geoControls[0].trigger('locationSuccess', { point: new MockPoint(116.42, 39.92) })
    await flush(8)
    expect(formVal(only.scoped)).toBeUndefined()
    const items = [...document.querySelectorAll<HTMLElement>('.vamis-location-map-picker__item')]
    expect(items).toHaveLength(1)
    expect(items[0].textContent).toContain('当前位置')
    items[0].click()
    await flush(8)
    expect(formVal(only.scoped)).toMatchObject({
      address: '定位当前位置',
      lng: 116.42,
      lat: 39.92,
      vendor: 'baidu',
    })
  })

  it('writes object value through documented button setValue action (componentId)', async () => {
    installBMap()
    const { host, scoped } = mount([
      pickerSchema({ id: 'setvalue_lp' }),
      {
        type: 'button',
        label: '赋值',
        onEvent: {
          click: {
            actions: [
              {
                actionType: 'setValue',
                componentId: 'setvalue_lp',
                args: {
                  value: {
                    address: '北京市西城区府右街131号',
                    lat: 39.916383659908185,
                    lng: 116.38854914523102,
                    city: '北京市',
                    vendor: 'baidu',
                  },
                },
              },
            ],
          },
        },
      },
    ])
    await flush(6)
    ;(host.querySelector('button') as HTMLButtonElement).click()
    await flush(6)
    expect(formVal(scoped)).toEqual({
      address: '北京市西城区府右街131号',
      lat: 39.916383659908185,
      lng: 116.38854914523102,
      city: '北京市',
      vendor: 'baidu',
    })
    expect(host.querySelector('.vamis-location-picker__value')?.textContent).toBe('北京市西城区府右街131号')
  })

  it('renders unsupported alert for non-baidu vendors without loading a map', async () => {
    installBMap()
    const { host } = mount([pickerSchema({ vendor: 'gaode', ak: 'gaode-ak' })])
    await flush()
    ;(host.querySelector('.vamis-location-picker') as HTMLElement).click()
    await flush(6)
    expect(mockState.maps).toHaveLength(0)
    const alert = document.querySelector('.vamis-location-picker__unsupported') as HTMLElement
    expect(alert).toBeTruthy()
    expect(alert.textContent?.trim()).toBe('gaode 地图控件不支持')
  })
})

describe('LocationPicker static embed and mobile draft parity', () => {
  it('keeps plain static address through FormItem and embeds static map with staticSchema options', async () => {
    installBMap()
    const { host } = mount([
      {
        type: 'location-picker',
        name: 'plain',
        ak: 'test-ak',
        static: true,
        value: { address: '普通静态地址', lng: 116.3, lat: 39.9 },
      },
      {
        type: 'location-picker',
        name: 'embed',
        ak: 'test-ak',
        static: true,
        value: { address: '内嵌地址', lng: 116.36857981150743, lat: 39.91404014231763, zoom: 12 },
        staticSchema: {
          embed: true,
          showAddress: true,
          showGeoLoc: true,
          mapStyle: { height: 300, width: '80%' },
        },
      },
      {
        type: 'location-picker',
        name: 'embedNoAddress',
        ak: 'test-ak',
        static: true,
        value: { address: '隐藏地址', lng: 116.4, lat: 39.9 },
        staticSchema: { embed: true, showAddress: false },
      },
    ])
    await flush(8)
    const statics = [...host.querySelectorAll<HTMLElement>('.vamis-form-static')]
    expect(statics[0].textContent?.trim()).toBe('普通静态地址')
    const embed = host.querySelector<HTMLElement>('.vamis-location-picker__static-embed')
    expect(embed).toBeTruthy()
    expect(embed?.querySelector('.vamis-location-control__address')?.textContent?.trim()).toBe('内嵌地址')
    const mapEl = embed?.querySelector<HTMLElement>('.vamis-location-map-picker__map') as HTMLElement
    expect(mapEl.style.height).toBe('300px')
    expect(mapEl.style.width).toBe('80%')
    expect(embed?.querySelector('.vamis-location-map-picker__search')).toBeNull()
    expect(embed?.querySelector('.vamis-location-map-picker__result')).toBeNull()
    expect(mockState.maps).toHaveLength(2)
    expect(mockState.maps[0].center).toMatchObject({ lng: 116.36857981150743, lat: 39.91404014231763, zoom: 12 })
    expect(mockState.maps[0].overlays).toHaveLength(1)
    expect(mockState.maps[0].controls.length).toBeGreaterThanOrEqual(2)
    const noAddress = host.querySelectorAll<HTMLElement>('.vamis-location-picker__static-embed')[1]
    expect(noAddress?.querySelector('.vamis-location-control__address')).toBeNull()
    expect(noAddress?.querySelector('.vamis-location-map-picker__map')).toBeTruthy()
  })

  it('mobile popup uses draft selection, confirms through change, cancels discard, and shows unsupported vendor alert', async () => {
    installBMap()
    mockState.address = '移动选择地址'
    const { host, scoped } = mount([pickerSchema({ value: { address: '初始移动地址', lng: 116.4, lat: 39.9 } })], {
      mobileUI: true,
    })
    await flush(8)
    const root = host.querySelector<HTMLElement>('.vamis-location-picker')!
    expect(root.classList.contains('is-mobile')).toBe(true)
    root.click()
    await flush(8)
    const popup = document.querySelector<HTMLElement>('.vamis-popup')!
    expect(popup).toBeTruthy()
    expect(popup.style.height).toBe('460px')
    expect(popup.querySelector('.vamis-location-map-picker__map')).toBeTruthy()
    expect(popup.querySelector('.vamis-location-map-picker__search-input')).toBeTruthy()
    expect(mockState.maps).toHaveLength(1)

    mockState.maps[0].trigger('click', { point: new MockPoint(116.41, 39.91) })
    await flush(8)
    expect(formVal(scoped)).toEqual({ address: '初始移动地址', lng: 116.4, lat: 39.9 })
    expect(host.querySelector('.vamis-location-picker__value')?.textContent).toBe('初始移动地址')
    expect(caps).toHaveLength(0)
    ;(document.querySelector<HTMLButtonElement>('.vamis-popup__ok') as HTMLButtonElement).click()
    await flush(8)
    expect(formVal(scoped)).toEqual({
      address: '移动选择地址',
      lat: 39.91,
      lng: 116.41,
      city: '北京市',
      vendor: 'baidu',
    })
    expect(host.querySelector('.vamis-location-picker__value')?.textContent).toBe('移动选择地址')
    expect(caps).toHaveLength(1)
    caps.length = 0
    await new Promise((resolve) => setTimeout(resolve, 550))

    // reopen, choose another point, cancel discards draft
    root.click()
    await flush(8)
    mockState.address = '取消丢弃地址'
    mockState.maps[mockState.maps.length - 1].trigger('click', { point: new MockPoint(116.42, 39.92) })
    await flush(6)
    ;(document.querySelector<HTMLButtonElement>('.vamis-popup__cancel') as HTMLButtonElement).click()
    await flush(6)
    expect(formVal(scoped)).toMatchObject({ address: '移动选择地址', lng: 116.41, lat: 39.91 })
    expect(caps).toHaveLength(0)
    expect(host.querySelector('.vamis-location-picker__value')?.textContent).toBe('移动选择地址')

    const unsupported = mount([pickerSchema({ vendor: 'gaode' })], { mobileUI: true })
    await flush(4)
    ;(unsupported.host.querySelector('.vamis-location-picker') as HTMLElement).click()
    await flush(6)
    expect(document.querySelector('.vamis-popup .vamis-location-picker__unsupported')?.textContent?.trim()).toBe(
      'gaode 地图控件不支持',
    )
  })
})
