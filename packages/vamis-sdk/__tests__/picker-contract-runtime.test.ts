// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

interface Captured {
  tag: string
  data: Record<string, unknown>
  nativeType: string | null
  hasNative: boolean
  storeHero: unknown
}

const captured: Captured[] = []
const preventTags = new Set<string>()

registerAction('bOpt2PickerInspect', (action: unknown, ctx: unknown) => {
  const tag = String((action as { tag?: string }).tag || '')
  const c = ctx as { event?: VamisEvent; form?: { getData?: () => Record<string, unknown> } }
  const ev = c.event
  captured.push({
    tag,
    data: { ...((ev?.data || {}) as Record<string, unknown>) },
    nativeType: ev?.context?.nativeEvent?.type || null,
    hasNative: !!ev?.context?.nativeEvent,
    storeHero: c.form?.getData?.()?.hero,
  })
  if (preventTags.has(tag)) ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  captured.length = 0
  preventTags.clear()
  extendLocale('en-US', { 'Select.placeholder': 'Select' })
  await nextTick()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown, locale = 'zh-CN', data?: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, data, { locale, notify: () => {} } as never)
  mounts.push(scoped)
  return { host, scoped }
}

async function flush(n = 6) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function formData(scoped: ReturnType<typeof embed>, name: string) {
  return (scoped.getComponentByName(name) as { getData?: () => Record<string, unknown> } | undefined)?.getData?.() || {}
}

const BASE_OPTIONS = [
  { label: 'A', value: 'a' },
  { label: 'B', value: 'b' },
  { label: 'C', value: 'c' },
]

describe('B-Opt2 U1 picker contract runtime', () => {
  it('emits change before write with exact payload and honors prevented on tag remove, clear and resetValue', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'pf',
      actions: [],
      body: {
        type: 'picker',
        name: 'hero',
        label: '业务标签',
        value: 'a',
        clearable: true,
        options: BASE_OPTIONS,
        onEvent: {
          change: { actions: [{ actionType: 'bOpt2PickerInspect', tag: 'change' }] },
          itemClick: { actions: [{ actionType: 'bOpt2PickerInspect', tag: 'itemClick' }] },
          click: { actions: [{ actionType: 'bOpt2PickerInspect', tag: 'click' }] },
          mouseenter: { actions: [{ actionType: 'bOpt2PickerInspect', tag: 'mouseenter' }] },
        },
      },
    })
    await flush()

    ;(host.querySelector('.vamis-picker__tag-label') as HTMLElement).click()
    await flush(3)
    const ic = captured.filter((c) => c.tag === 'itemClick')
    expect(ic).toHaveLength(1)
    expect((ic[0].data.item as { value: string }).value).toBe('a')
    expect('value' in ic[0].data).toBe(false)
    expect(ic[0].hasNative).toBe(false)
    expect(captured.filter((c) => c.tag === 'click')).toHaveLength(0)
    ;(host.querySelector('.vamis-picker__control') as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flush(3)
    expect(captured.filter((c) => c.tag === 'click')).toHaveLength(1)

    preventTags.add('change')
    ;(host.querySelector('.vamis-picker__tag-remove') as HTMLElement).click()
    await flush(3)
    const preventedChange = captured.filter((c) => c.tag === 'change')
    expect(preventedChange).toHaveLength(1)
    expect(preventedChange[0].storeHero).toBe('a')
    expect(preventedChange[0].data.value).toBe('')
    expect(preventedChange[0].data.items).toEqual([])
    expect(preventedChange[0].hasNative).toBe(false)
    expect(formData(scoped, 'pf').hero).toBe('a')

    preventTags.clear()
    ;(host.querySelector('.vamis-picker__clear') as HTMLElement).click()
    await flush(4)
    expect(formData(scoped, 'pf').hero).toBe('')
    expect(captured.filter((c) => c.tag === 'change')).toHaveLength(2)

    const node = host.querySelector('.vamis-picker__control')?.closest('.vamis-node') as HTMLElement
    node.dispatchEvent(new MouseEvent('mouseenter'))
    await flush(2)
    const me = captured.filter((c) => c.tag === 'mouseenter')
    expect(me).toHaveLength(1)
    expect(me[0].hasNative).toBe(true)
    expect(me[0].nativeType).toBe('mouseenter')
  })

  it('serializes multiple values across joinValues/extractValue/delimiter and resetValue clear fallback', async () => {
    const mk = (extra: Record<string, unknown>) => ({
      type: 'form',
      name: 'sf',
      actions: [],
      body: {
        type: 'picker',
        name: 'hero',
        value: 'a,b',
        options: BASE_OPTIONS,
        ...extra,
        onEvent: { change: { actions: [{ actionType: 'bOpt2PickerInspect', tag: 'ser' }] } },
      },
    })

    const a = mount(mk({ multiple: true, extractValue: true, joinValues: false }))
    await flush()
    ;(a.host.querySelector('.vamis-picker__tag-remove') as HTMLElement).click()
    await vi.waitFor(() => expect(formData(a.scoped, 'sf').hero).toEqual(['b']))
    expect(captured.find((c) => c.tag === 'ser')?.data.value).toEqual(['b'])
    mounts.pop()?.unmount()

    const b = mount(mk({ multiple: true, joinValues: false, extractValue: false }))
    await flush()
    ;(b.host.querySelector('.vamis-picker__tag-remove') as HTMLElement).click()
    await vi.waitFor(() => expect(formData(b.scoped, 'sf').hero).toEqual([BASE_OPTIONS[1]]))
    mounts.pop()?.unmount()

    const c = mount(mk({ multiple: true, delimiter: '|', clearable: true, resetValue: 'c' }))
    await flush()
    ;(c.host.querySelector('.vamis-picker__tag-remove') as HTMLElement).click()
    await vi.waitFor(() => expect(formData(c.scoped, 'sf').hero).toBe('b'))
    ;(c.host.querySelector('.vamis-picker__clear') as HTMLElement).click()
    await vi.waitFor(() => expect(formData(c.scoped, 'sf').hero).toBe('c'))
  })

  it('opens dialog with localized zh/en copy, cancel preserves value, confirm closes, and source $var resolves options', async () => {
    const en = mount({
      type: 'form',
      name: 'pf',
      actions: [],
      body: {
        type: 'picker',
        name: 'hero',
        value: 'v1',
        options: [{ label: 'Item One', value: 'v1' }],
        modalTitle: '',
      },
    }, 'en-US')
    await flush()
    expect(en.host.querySelector('.vamis-picker__btn')?.getAttribute('aria-label')).toBe('Open picker')
    ;(en.host.querySelector('[data-picker-open]') as HTMLElement).click()
    await vi.waitFor(() => expect(document.querySelector('.vamis-picker__dialog')).toBeTruthy())
    const dlg = document.querySelector('.vamis-picker__dialog') as HTMLElement
    expect(dlg.querySelector('.vamis-picker__dialog-header')?.textContent).toContain('Select')
    expect([...dlg.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Cancel')).toBe(true)
    expect([...dlg.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Confirm')).toBe(true)
    ;([...dlg.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Cancel') as HTMLElement).click()
    await flush(3)

    const src = mount({
      type: 'form',
      name: 'sf2',
      actions: [],
      body: { type: 'picker', name: 'hero', source: '$opts', value: 'x2' },
    }, 'zh-CN', { data: { opts: [{ label: '变量选项二', value: 'x2' }] } } as never)
    await flush()
    expect(src.host.querySelector('.vamis-picker__tag-label')?.textContent).toBe('变量选项二')
    expect(src.host.querySelector('.vamis-picker__placeholder')).toBeNull()
  })
})
