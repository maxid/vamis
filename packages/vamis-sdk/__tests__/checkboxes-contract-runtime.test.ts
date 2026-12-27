// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const events: Array<{ tag: string; value: unknown; sameName: unknown; item?: unknown; native: boolean; itemsLen: number | null; selectedLen: number | null }> = []
let preventTag = ''

registerAction('bOpt1CbInspect', (action: unknown, ctx: unknown) => {
  const tag = String((action as { tag?: string }).tag || '')
  const ev = (ctx as { event?: VamisEvent }).event
  const data = (ev?.data || {}) as Record<string, unknown>
  events.push({
    tag,
    value: data.value,
    sameName: data.cb ?? data.cbArr ?? data.cbObj,
    item: data.item,
    native: !!ev?.context?.nativeEvent,
    itemsLen: Array.isArray(data.items) ? data.items.length : null,
    selectedLen: Array.isArray(data.selectedItems) ? data.selectedItems.length : null,
  })
  if (preventTag && preventTag === tag) ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  events.length = 0
  preventTag = ''
  extendLocale('en-US', { 'Checkboxes.selectAll': 'Select/Deselect All' })
  await nextTick()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown, locale = 'zh-CN', envExtra: Record<string, unknown> = {}) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale }, { locale, notify: () => {}, ...envExtra } as never)
  mounts.push(scoped)
  return { host, scoped }
}

function click(el: Element | null) {
  if (!(el instanceof HTMLElement)) throw new Error('Expected clickable element')
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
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

describe('B-Opt1 U2 checkboxes contract runtime behavior', () => {
  it('supports joinValues serialization shapes, 0 option value, check-all, prevented, host click once, zero focus/blur and doAction', async () => {
    const opts = [
      { label: '甲', value: 'A' },
      { label: '乙', value: 'B' },
      { label: '零', value: 0 },
    ]
    const { host, scoped } = mount({
      type: 'form',
      name: 'cbf',
      actions: [],
      body: [
        {
          type: 'checkboxes',
          name: 'cb',
          label: '业务复选',
          checkAll: true,
          options: opts,
          onEvent: {
            change: { actions: [{ actionType: 'bOpt1CbInspect', tag: 'change' }] },
            focus: { actions: [{ actionType: 'bOpt1CbInspect', tag: 'focus' }] },
            blur: { actions: [{ actionType: 'bOpt1CbInspect', tag: 'blur' }] },
            click: { actions: [{ actionType: 'bOpt1CbInspect', tag: 'click' }] },
          },
        },
        { type: 'checkboxes', name: 'cbArr', joinValues: false, extractValue: true, options: opts },
        { type: 'checkboxes', name: 'cbObj', joinValues: false, extractValue: false, options: [{ label: '甲', value: 'A', extra: 1 }, { label: '乙', value: 'B' }] },
      ],
    })
    await flush()

    const roots = host.querySelectorAll('.vamis-checkboxes')
    const labels0 = [...roots[0].querySelectorAll<HTMLElement>('label.vamis-checkbox-option')].filter((l) => !l.textContent?.includes('全选/不选'))
    click(labels0[0])
    await vi.waitFor(() => expect(formData(scoped, 'cbf').cb).toBe('A'))
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(1)
    expect(events.filter((e) => e.tag === 'click')).toHaveLength(1)
    expect(events.find((e) => e.tag === 'click')?.native).toBe(true)
    expect(events.find((e) => e.tag === 'change')?.value).toBe('A')
    expect(events.some((e) => e.tag === 'focus' || e.tag === 'blur')).toBe(false)

    click(labels0[2])
    await vi.waitFor(() => expect(formData(scoped, 'cbf').cb).toBe('A,0'))

    preventTag = 'change'
    click(labels0[1])
    await vi.waitFor(() => expect(events.filter((e) => e.tag === 'change')).toHaveLength(3))
    await flush()
    expect(formData(scoped, 'cbf').cb).toBe('A,0')
    preventTag = ''

    const allLabel = [...roots[0].querySelectorAll('label.vamis-checkbox-option')].find((l) => l.textContent?.includes('全选/不选'))!
    click(allLabel)
    await vi.waitFor(() => expect(formData(scoped, 'cbf').cb).toBe('A,B,0'))
    click(allLabel)
    await vi.waitFor(() => expect(formData(scoped, 'cbf').cb).toBe(''))

    const arrLabels = roots[1].querySelectorAll('label.vamis-checkbox-option')
    click(arrLabels[0])
    click(arrLabels[2])
    await vi.waitFor(() => expect(formData(scoped, 'cbf').cbArr).toEqual(['A', 0]))

    click(roots[2].querySelectorAll('label.vamis-checkbox-option')[0])
    await vi.waitFor(() => expect(formData(scoped, 'cbf').cbObj).toEqual([{ label: '甲', value: 'A', extra: 1 }]))

    const api = (scoped.getComponentById?.('cb') || scoped.getComponentByName('cb')) as unknown as { doAction?: (a: unknown) => Promise<void> } | undefined
    expect(api).toBeTruthy()
    const beforeClear = events.filter((e) => e.tag === 'change').length
    await api?.doAction?.({ actionType: 'clear' })
    await flush(4)
    expect(formData(scoped, 'cbf').cb).toBe('')
    expect(events.filter((e) => e.tag === 'change').length).toBeGreaterThan(beforeClear)
    const beforeSet = events.filter((e) => e.tag === 'change').length
    await api?.doAction?.({ actionType: 'setValue', args: { value: 'B' } })
    await flush(4)
    expect(formData(scoped, 'cbf').cb).toBe('B')
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(beforeSet)
  })

  it('runs addConfirm on add dialog confirm with prevented blocking insertion and bilingual check-all/empty/add labels', async () => {
    const mk = () => ({
      type: 'form',
      name: 'addF',
      actions: [],
      body: [
        {
          type: 'checkboxes',
          name: 'cbAdd',
          creatable: true,
          checkAll: true,
          options: [{ label: 'A', value: 'A' }],
          onEvent: {
            change: { actions: [{ actionType: 'bOpt1CbInspect', tag: 'change' }] },
            addConfirm: { actions: [{ actionType: 'bOpt1CbInspect', tag: 'addConfirm' }] },
          },
        },
        { type: 'checkboxes', name: 'cbEmpty', options: [], checkAll: true },
      ],
    })
    const zh = mount(mk(), 'zh-CN')
    const en = mount(mk(), 'en-US')
    await flush()

    expect(zh.host.querySelector('.vamis-checkboxes__empty')?.textContent).toBe('暂无选项')
    expect(en.host.querySelector('.vamis-checkboxes__empty')?.textContent).toBe('No options')
    expect([...zh.host.querySelectorAll('label.vamis-checkbox-option')].some((l) => l.textContent?.includes('全选/不选'))).toBe(true)
    expect([...en.host.querySelectorAll('label.vamis-checkbox-option')].some((l) => l.textContent?.includes('Select/Deselect All'))).toBe(true)
    expect(zh.host.querySelector('.vamis-checkboxes-add-btn')?.textContent).toContain('新增选项')
    expect(en.host.querySelector('.vamis-checkboxes-add-btn')?.textContent).toContain('Add Option')

    en.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect([...en.host.querySelectorAll('label.vamis-checkbox-option')].some((l) => l.textContent?.includes('全选/不选'))).toBe(true)
    expect(en.host.querySelector('.vamis-checkboxes__empty')?.textContent).toBe('暂无选项')

    click(zh.host.querySelector('.vamis-checkboxes-add-btn'))
    await vi.waitFor(() => expect(document.querySelector('[data-slot="dialog-content"]')).toBeTruthy())
    const dialog = document.querySelector('[data-slot="dialog-content"]') as HTMLElement
    expect(dialog.textContent).toContain('新增选项')
    const input = dialog.querySelector('input') as HTMLInputElement
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '新选项')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(3)
    click([...dialog.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === '确认') || null)
    await vi.waitFor(() => expect(formData(zh.scoped, 'addF').cbAdd).toBe('新选项'))
    expect(events.filter((e) => e.tag === 'addConfirm')).toHaveLength(1)
    expect(events.find((e) => e.tag === 'addConfirm')?.item).toEqual({ label: '新选项', value: '新选项' })
    expect(zh.host.textContent).toContain('新选项')

    preventTag = 'addConfirm'
    click(zh.host.querySelector('.vamis-checkboxes-add-btn'))
    await vi.waitFor(() => expect([...document.querySelectorAll('[data-slot="dialog-content"]')].length).toBeGreaterThan(0))
    const dialog2 = [...document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]')].at(-1)!
    const input2 = dialog2.querySelector('input') as HTMLInputElement
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input2, '被阻止项')
    input2.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(3)
    click([...dialog2.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === '确认') || null)
    await vi.waitFor(() => expect(events.filter((e) => e.tag === 'addConfirm')).toHaveLength(2))
    preventTag = ''
    await flush()
    expect(zh.host.textContent).not.toContain('被阻止项')
    expect(formData(zh.scoped, 'addF').cbAdd).toBe('新选项')
  })

  it('honors host preset priority for Checkboxes.selectAll without overwriting on later registration', async () => {
    extendLocale('en-US', { 'Checkboxes.selectAll': 'HOST_CB_ALL' })
    const a = mount({ type: 'checkboxes', name: 'h1', checkAll: true, options: [{ label: 'A', value: 'a' }] }, 'en-US')
    const b = mount({ type: 'checkboxes', name: 'h2', checkAll: true, options: [{ label: 'A', value: 'a' }] }, 'en-US')
    await flush()
    for (const item of [a, b]) {
      expect([...item.host.querySelectorAll('label.vamis-checkbox-option')].some((l) => l.textContent?.includes('HOST_CB_ALL'))).toBe(true)
    }
  })
})
