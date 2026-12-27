// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Cap {
  tag: string
  value: unknown
  keys: string[]
  hasNative: boolean
  storeCity: unknown
}

const caps: Cap[] = []
const preventTags = new Set<string>()

registerAction('bOpt2CityInspect', (action: unknown, ctx: unknown) => {
  const tag = String((action as { tag?: string }).tag || '')
  const c = ctx as { event?: VamisEvent; form?: { getData?: () => Record<string, unknown> } }
  const ev = c.event
  const data = (ev?.data || {}) as Record<string, unknown>
  caps.push({
    tag,
    value: data.value,
    keys: Object.keys(data),
    hasNative: !!ev?.context?.nativeEvent,
    storeCity: c.form?.getData?.()?.cityVal,
  })
  if (preventTags.has(tag)) ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  caps.length = 0
  preventTags.clear()
  await nextTick()
  document.body.innerHTML = ''
})

function mount(schema: unknown, locale = 'zh-CN') {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, undefined, { locale, notify: () => {} } as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(n = 6) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function formData(scoped: ReturnType<typeof embed>) {
  return (scoped.getComponentByName('cf') as { getData?: () => Record<string, unknown> } | undefined)?.getData?.() || {}
}

async function pickCity(host: HTMLElement, index: number, label: string) {
  const trigger = host.querySelectorAll('.vamis-city-select .vamis-select__input')[index] as HTMLElement
  trigger.click()
  await vi.waitFor(() => {
    expect([...document.querySelectorAll('.vamis-city-select__popover .vamis-select__item')].some((el) => el.textContent?.trim() === label)).toBe(true)
  })
  const item = [...document.querySelectorAll<HTMLElement>('.vamis-city-select__popover .vamis-select__item')].find((el) => el.textContent?.trim() === label)!
  item.click()
  await flush(4)
}

describe('B-Opt2 U2 input-city contract runtime', () => {
  it('emits change with code value before store write, honors prevented, and emits no change on doAction', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'cf',
      actions: [],
      body: {
        type: 'input-city',
        id: 'icMain',
        name: 'cityVal',
        value: '',
        allowStreet: true,
        delimiter: '|',
        onEvent: {
          change: { actions: [{ actionType: 'bOpt2CityInspect', tag: 'change' }] },
          click: { actions: [{ actionType: 'bOpt2CityInspect', tag: 'click' }] },
        },
      },
    })
    await flush()
    await pickCity(host, 0, '浙江省')
    const changes = caps.filter((c) => c.tag === 'change')
    expect(changes).toHaveLength(1)
    const ch = changes[0]
    expect(ch.value).toBe('330000')
    expect(ch.storeCity ?? '').toBe('')
    expect(ch.hasNative).toBe(false)
    expect(formData(scoped).cityVal).toBe('330000')
    expect(ch.keys).toContain('cityVal')

    await pickCity(host, 1, '杭州市')
    expect(formData(scoped).cityVal).toBe('330100')

    preventTags.add('change')
    await pickCity(host, 2, '西湖区')
    expect(formData(scoped).cityVal).toBe('330100')

    preventTags.clear()
    const street = host.querySelector('.vamis-city-picker input') as HTMLInputElement
    expect(street).toBeTruthy()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(street, '文三路')
    street.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    street.dispatchEvent(new Event('blur'))
    await flush(4)
    expect(formData(scoped).cityVal).toBe('330106|文三路')

    const beforeDoActionCount = caps.filter((c) => c.tag === 'change').length
    const api = scoped.getComponentById('icMain') as { doAction?: (a: unknown) => void } | undefined
    expect(api?.doAction).toBeTruthy()
    api!.doAction!({ actionType: 'setValue', args: { value: '110000' } })
    await flush(3)
    expect(formData(scoped).cityVal).toBe('110000')
    api!.doAction!({ actionType: 'clear' })
    await flush(3)
    expect(formData(scoped).cityVal).toBe('')
    api!.doAction!({ actionType: 'setValue', args: { value: '330100' } })
    await flush(2)
    api!.doAction!({ actionType: 'reset' })
    await flush(3)
    expect(formData(scoped).cityVal).toBe('')
    expect(caps.filter((c) => c.tag === 'change')).toHaveLength(beforeDoActionCount)
  })

  it('emits full object value when extractValue is false and uses resetValue on doAction reset', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'cf',
      actions: [],
      body: {
        type: 'input-city',
        id: 'icObj',
        name: 'cityVal',
        extractValue: false,
        resetValue: '110000',
        onEvent: { change: { actions: [{ actionType: 'bOpt2CityInspect', tag: 'change' }] } },
      },
    })
    await flush()
    await pickCity(host, 0, '浙江省')
    const last = caps[caps.length - 1]
    expect(last.value).toMatchObject({
      code: 330000,
      provinceCode: 330000,
      province: '浙江省',
      cityCode: 0,
      districtCode: 0,
      street: '',
    })
    const api = scoped.getComponentById('icObj') as { doAction?: (a: unknown) => void }
    api.doAction!({ actionType: 'reset' })
    await flush(3)
    expect(formData(scoped).cityVal).toBe('110000')
  })

  it('localizes CitySelect placeholders, search prompt, empty state and street placeholder in en-US', async () => {
    const { host } = mount({
      type: 'input-city',
      name: 'cityVal',
      allowStreet: true,
      searchable: true,
      label: false,
    }, 'en-US')
    await flush()
    expect(host.querySelector('.vamis-city-select .vamis-select__placeholder')?.textContent).toBe('Select')
    await pickCity(host, 0, '浙江省')
    const streetInput = host.querySelector('.vamis-city-picker input') as HTMLInputElement
    expect(streetInput.getAttribute('placeholder')).not.toBe('请输入街道信息')
    expect(streetInput.getAttribute('placeholder')).toBe('Enter street address')

    ;(host.querySelector('.vamis-city-select .vamis-select__input') as HTMLElement).click()
    await flush(3)
    const search = document.querySelector('.vamis-city-select__popover .vamis-select__search-input') as HTMLInputElement
    expect(search.getAttribute('placeholder')).toBe('Search')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, 'zzz-no-match-999')
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(3)
    expect(document.querySelector('.vamis-city-select__popover .vamis-select__empty')?.textContent?.trim()).toBe('No results found')
  })
})
