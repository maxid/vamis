// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const evs: Array<{ name: string; value: unknown; hasNative: boolean; storeVal: unknown }> = []
const preventTags = new Set<string>()

registerAction('bOpt2LocationInspect', (action: unknown, ctx: unknown) => {
  const name = String((action as { tag?: string }).tag || '')
  const c = ctx as { event?: VamisEvent; form?: { getData?: () => Record<string, unknown> } }
  const ev = c.event
  evs.push({
    name,
    value: ev?.data?.value,
    hasNative: !!ev?.context?.nativeEvent,
    storeVal: c.form?.getData?.()?.cityLoc,
  })
  if (preventTags.has(name)) ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  evs.length = 0
  preventTags.clear()
  await nextTick()
  document.body.innerHTML = ''
})

function mount(body: Record<string, unknown>, locale = 'zh-CN') {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, { type: 'form', name: 'lpf', actions: [], body }, undefined, { locale, notify: () => {} } as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(n = 6) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function formVal(scoped: ReturnType<typeof embed>) {
  return (scoped.getComponentByName('lpf') as { getData?: () => Record<string, unknown> } | undefined)?.getData?.()?.cityLoc
}

describe('B-Opt2 U7 location-picker contract runtime', () => {
  it('renders string/object values, UI clear change with stopPropagation vs root host click bubble and no map click write', async () => {
    const { host, scoped } = mount({
      type: 'location-picker',
      id: 'lpMain',
      name: 'cityLoc',
      value: '北京市朝阳区',
      clearable: true,
      onEvent: {
        change: { actions: [{ actionType: 'bOpt2LocationInspect', tag: 'change' }] },
        click: { actions: [{ actionType: 'bOpt2LocationInspect', tag: 'hostClick' }] },
      },
    })
    await flush()
    expect(host.querySelector('.vamis-location-picker__value')?.textContent).toBe('北京市朝阳区')

    // root click bubbles to host .vamis-node once without emitting change
    ;(host.querySelector('.vamis-location-picker') as HTMLElement).click()
    await flush(3)
    expect(evs.filter((e) => e.name === 'hostClick')).toHaveLength(1)
    expect(evs.filter((e) => e.name === 'change')).toHaveLength(0)

    ;(host.querySelector('.vamis-location-picker') as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
    await flush(3)
    expect(evs.filter((e) => e.name === 'change')).toHaveLength(0)

    preventTags.add('change')
    ;(host.querySelector('.vamis-location-picker__clear') as HTMLElement).click()
    await flush(4)
    expect(formVal(scoped)).toBe('北京市朝阳区')
    expect(host.querySelector('.vamis-location-picker__value')?.textContent).toBe('北京市朝阳区')
    expect(evs.filter((e) => e.name === 'change')).toHaveLength(1)
    expect(evs.find((e) => e.name === 'change')!.value).toBe('')
    expect(evs.find((e) => e.name === 'change')!.storeVal).toBe('北京市朝阳区')
    expect(evs.find((e) => e.name === 'change')!.hasNative).toBe(false)
    preventTags.clear()

    ;(host.querySelector('.vamis-location-picker__clear') as HTMLElement).click()
    await flush(4)
    expect(formVal(scoped)).toBe('')
    expect(host.querySelector('.vamis-location-picker__placeholder')).toBeTruthy()
    expect(evs.filter((e) => e.name === 'hostClick')).toHaveLength(1)

    const obj = { address: '杭州市西湖区', lng: 120.1, lat: 30.2 }
    const api = scoped.getComponentById('lpMain') as { doAction: (a: unknown) => void; getData: () => Record<string, unknown> }
    const chBefore = evs.filter((e) => e.name === 'change').length
    api.doAction({ actionType: 'setValue', args: { value: obj } })
    await flush(4)
    expect(formVal(scoped)).toEqual(obj)
    expect(host.querySelector('.vamis-location-picker__value')?.textContent).toBe('杭州市西湖区')
    expect(api.getData().cityLoc).toEqual(obj)
    api.doAction({ actionType: 'clear' })
    await flush(3)
    expect(formVal(scoped)).toBe('')
    expect(evs.filter((e) => e.name === 'change')).toHaveLength(chBefore)
  })

  it('uses resetValue for doAction reset and locks doAction when disabled', async () => {
    const { scoped } = mount({
      type: 'location-picker',
      id: 'lpReset',
      name: 'cityLoc',
      value: '初始地址',
      resetValue: { address: '重置地址' },
    })
    await flush()
    const api = scoped.getComponentById('lpReset') as { doAction: (a: unknown) => void }
    api.doAction({ actionType: 'reset' })
    await flush(4)
    expect(formVal(scoped)).toEqual({ address: '重置地址' })
    expect(evs.filter((e) => e.name === 'change')).toHaveLength(0)

    const dis = mount({ type: 'location-picker', id: 'lpDis', name: 'cityLoc', value: '锁定地址', disabled: true, clearable: true, resetValue: '别的' })
    await flush()
    expect(dis.host.querySelector('.vamis-location-picker__clear')).toBeNull()
    const dApi = dis.scoped.getComponentById('lpDis') as { doAction: (a: unknown) => void }
    dApi.doAction({ actionType: 'setValue', args: { value: '不应写入' } })
    dApi.doAction({ actionType: 'reset' })
    await flush(4)
    const dVal = (dis.scoped.getComponentByName('lpf') as { getData?: () => Record<string, unknown> }).getData?.()?.cityLoc
    expect(dVal).toBe('锁定地址')
  })

  it('falls back to Amis-aligned English location placeholders while keeping business placeholder verbatim', async () => {
    const a = mount({ type: 'location-picker', name: 'cityLoc' }, 'en-US')
    await flush()
    expect(a.host.querySelector('.vamis-location-picker__placeholder')?.textContent).toBe('Pick location')

    const b = mount({ type: 'location-picker', name: 'cityLoc', onlySelectCurrentLoc: true }, 'en-US')
    await flush()
    expect(b.host.querySelector('.vamis-location-picker__placeholder')?.textContent).toBe('Click to obtain location information')

    const c = mount({ type: 'location-picker', name: 'cityLoc', onlySelectCurrentLoc: true, getLocationPlaceholder: '业务自定义定位占位' }, 'en-US')
    await flush()
    expect(c.host.querySelector('.vamis-location-picker__placeholder')?.textContent).toBe('业务自定义定位占位')

    const zh = mount({ type: 'location-picker', name: 'cityLoc' }, 'zh-CN')
    await flush()
    expect(zh.host.querySelector('.vamis-location-picker__placeholder')?.textContent).toBe('请选择位置')
  })
})
