// @vitest-environment happy-dom
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const events: Array<{ tag: string; value: unknown; storeAtDispatch: unknown; native: boolean; selectedLen: number | null }> = []
let preventTag = ''
let registryRef: Array<Record<string, any>> | undefined

registerAction('bOpt1InputTagInspect', (action: unknown, ctx: unknown) => {
  const tag = String((action as { tag?: string }).tag || '')
  const c = ctx as { event?: VamisEvent; form?: { getData?: () => Record<string, unknown> } }
  const ev = c.event
  const reg = (c as { scoped?: { registry?: Array<Record<string, any>> } }).scoped?.registry
  if (reg) registryRef = reg
  const data = (ev?.data || {}) as Record<string, unknown>
  events.push({
    tag,
    value: data.value,
    storeAtDispatch: c.form?.getData?.()?.it ?? c.form?.getData?.()?.itArr,
    native: !!ev?.context?.nativeEvent,
    selectedLen: Array.isArray(data.selectedItems) ? data.selectedItems.length : null,
  })
  if (preventTag && preventTag === tag) ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounts.length) mounts.pop()?.unmount()
  events.length = 0
  preventTag = ''
  registryRef = undefined
  extendLocale('en-US', { 'Tag.placeholder': 'No tag yet' })
  await nextTick()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount(schema: unknown, locale = 'zh-CN') {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, { locale }, { locale, notify: () => {} } as never)
  mounts.push(scoped)
  return { host, scoped }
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

function setInput(input: HTMLInputElement, text: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('B-Opt1 U7 input-tag contract runtime behavior', () => {
  it('supports keyboard/batch/max/valueField/suggestion add, blur-before-change order, chip-stop click and prevented/doAction/setData semantics', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'tf',
      actions: [],
      body: [
        {
          type: 'input-tag',
          id: 'tagMain',
          name: 'it',
          label: '标签业务标题',
          clearable: true,
          enableBatchAdd: true,
          separator: ';',
          max: 4,
          value: 'seed',
          options: [{ label: '预设甲', code: 'pa' }, { label: '预设乙', code: 'pb' }],
          valueField: 'code',
          labelField: 'label',
          onEvent: {
            change: { actions: [{ actionType: 'bOpt1InputTagInspect', tag: 'change' }] },
            focus: { actions: [{ actionType: 'bOpt1InputTagInspect', tag: 'focus' }] },
            blur: { actions: [{ actionType: 'bOpt1InputTagInspect', tag: 'blur' }] },
            click: { actions: [{ actionType: 'bOpt1InputTagInspect', tag: 'click' }] },
          },
        },
        { type: 'input-tag', name: 'itArr', joinValues: false, extractValue: true },
      ],
    })
    await flush()
    const root = host.querySelector('.vamis-input-tag') as HTMLElement
    const input = root.querySelector('.vamis-input-tag__input') as HTMLInputElement
    expect(input.value).toBe('')

    input.focus()
    await vi.waitFor(() => expect(events.some((e) => e.tag === 'focus')).toBe(true))
    setInput(input, 't1;t2')
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(formData(scoped, 'tf').it).toBe('seed,t1,t2'))
    expect(events.filter((e) => e.tag === 'change')).toHaveLength(1)

    // max 4 blocks the 5th tag
    setInput(input, 't3;overflow')
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(input.value).toBe(''))
    await flush()
    expect(formData(scoped, 'tf').it).toBe('seed,t1,t2')
    setInput(input, 't3')
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(formData(scoped, 'tf').it).toBe('seed,t1,t2,t3'))
    expect((formData(scoped, 'tf').it as string).split(',').length).toBe(4)

    // valueField extraction from suggestion option
    input.focus()
    await flush(4)
    const sug = [...document.querySelectorAll('.vamis-input-tag__option')].find((b) => b.textContent?.includes('预设甲'))
    // input-tag root-local popover: query inside host
    const localSug = [...root.querySelectorAll<HTMLElement>('.vamis-input-tag__option')].find((b) => b.textContent?.includes('预设甲'))
    void sug
    expect(localSug).toBeTruthy()
    // already 4 tags at max -> suggestion disabled or click ignored; remove one chip first
    clickChipClose(root, 0)
    await vi.waitFor(() => expect(formData(scoped, 'tf').it).toBe('t1,t2,t3'))
    input.focus()
    await flush(4)
    const localSug2 = [...root.querySelectorAll<HTMLElement>('.vamis-input-tag__option')].find((b) => b.textContent?.includes('预设甲'))!
    localSug2.click()
    await vi.waitFor(() => expect(formData(scoped, 'tf').it).toBe('t1,t2,t3,pa'))

    // chip close has @click.stop: change increments, host click does not
    const clickBefore = events.filter((e) => e.tag === 'click').length
    clickChipClose(root, 0)
    await vi.waitFor(() => expect(formData(scoped, 'tf').it).toBe('t2,t3,pa'))
    expect(events.filter((e) => e.tag === 'click')).toHaveLength(clickBefore)

    // clear button writes '' and also stops host click
    const clearBtn = root.querySelector<HTMLElement>('.vamis-input-tag__clear')!
    expect(clearBtn.getAttribute('aria-label')).toBe('清空')
    clearBtn.click()
    await vi.waitFor(() => expect(formData(scoped, 'tf').it).toBe(''))
    expect(events.filter((e) => e.tag === 'click')).toHaveLength(clickBefore)

    // blur merges draft: blur dispatched before change
    const textInput = root.querySelector('.vamis-input-tag__input') as HTMLInputElement
    textInput.focus()
    await flush(3)
    events.length = 0
    setInput(textInput, 'blurDraft')
    textInput.blur()
    await vi.waitFor(() => expect(formData(scoped, 'tf').it).toBe('blurDraft'))
    await flush(3)
    expect(events.map((e) => e.tag)).toEqual(['blur', 'change'])
    expect(events[0].value).toBe('blurDraft')
    expect(events[0].storeAtDispatch).toBe('')

    // Dual scoped registration: useOptionsControl api (no type) precedes InputTag scopedApi (type: input-tag)
    const resolvedById = scoped.getComponentById('tagMain') as Record<string, any>
    const tagApi = registryRef?.find((item) => item.type === 'input-tag') as Record<string, any> | undefined
    expect(tagApi).toBeTruthy()
    expect(tagApi).not.toBe(resolvedById)
    expect((resolvedById as { doAction?: unknown }).doAction).toBeTruthy()

    // InputTag scopedApi doAction clear writes '' (not resetValue), respects change prevented
    preventTag = 'change'
    await tagApi!.doAction({ actionType: 'clear' })
    await flush(4)
    preventTag = ''
    expect(formData(scoped, 'tf').it).toBe('blurDraft')

    await tagApi!.doAction({ actionType: 'setValue', args: { value: 'm,n' } })
    await flush(4)
    expect(formData(scoped, 'tf').it).toBe('m,n')
    await tagApi!.doAction({ actionType: 'clear' })
    await flush(4)
    expect(formData(scoped, 'tf').it).toBe('')
    await tagApi!.doAction({ actionType: 'setValue', value: 'topLevel' })
    await flush(4)
    expect(formData(scoped, 'tf').it).toBe('topLevel')
    tagApi!.setData({ value: 'rawA,rawB' })
    await flush(4)
    expect(formData(scoped, 'tf').it).toBe('rawA,rawB')
    await tagApi!.doAction({ actionType: 'reset' })
    await flush(4)
    expect(formData(scoped, 'tf').it).toBe('seed')

    // Real user actionType clear/reset via runComponentAction resolves through getComponentById (first registered api)
    await (scoped as unknown as { doAction: (a: unknown) => Promise<void> }).doAction({ actionType: 'clear', componentId: 'tagMain' })
    await flush(4)
    expect(formData(scoped, 'tf').it).toBe('')

    // joinValues:false + extractValue:true array serialization
    const arrInput = host.querySelectorAll<HTMLInputElement>('.vamis-input-tag__input')[1]
    setInput(arrInput, 'x,y')
    arrInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(formData(scoped, 'tf').itArr).toEqual(['x', 'y']))
  })

  it('localizes Tag.placeholder, Tag.tip, remove/clear aria and optionsTip with host preset and business text untouched', async () => {
    const mk = (placeholder?: string) => ({
      type: 'form',
      actions: [],
      body: [
        { type: 'input-tag', name: 'p1', clearable: true, value: 'keep', options: [{ label: '业务标签项', value: 'b' }], ...(placeholder ? { placeholder } : {}) },
        { type: 'input-tag', name: 'p2', dropdown: false, options: [{ label: '静态建议项', value: 's' }] },
      ],
    })
    const inputOf = (hostEl: HTMLElement, field: string) =>
      hostEl.querySelector<HTMLInputElement>(`.vamis-form-item[data-name="${field}"] .vamis-input-tag__input`)!
    const zh = mount(mk(), 'zh-CN')
    const en = mount(mk(), 'en-US')
    await flush()

    expect(inputOf(zh.host, 'p2').getAttribute('placeholder')).toBe('请输入/选择标签')
    expect(inputOf(en.host, 'p2').getAttribute('placeholder')).toBe('No tag yet')
    expect(zh.host.querySelector('.vamis-input-tag__sug-tip')?.textContent).toBe('最近使用的标签')
    expect(en.host.querySelector('.vamis-input-tag__sug-tip')?.textContent).toBe('Recently used tag')
    expect(zh.host.querySelector('.vamis-select__chip-close')?.getAttribute('aria-label')).toBe('移除')
    expect(en.host.querySelector('.vamis-select__chip-close')?.getAttribute('aria-label')).toBe('Remove')
    expect(en.host.querySelector('.vamis-input-tag__clear')?.getAttribute('aria-label')).toBe('Clear')
    expect(en.host.querySelector('.vamis-input-tag__sug-item')?.textContent?.trim()).toBe('静态建议项')

    en.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    expect(inputOf(en.host, 'p2').getAttribute('placeholder')).toBe('请输入/选择标签')
    expect(en.host.querySelector('.vamis-input-tag__sug-tip')?.textContent).toBe('最近使用的标签')
    en.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect(inputOf(en.host, 'p2').getAttribute('placeholder')).toBe('No tag yet')
    expect(inputOf(en.host, 'p2').getAttribute('placeholder')).toBe(en.host.querySelector<HTMLInputElement>('.vamis-form-item[data-name="p2"] input')!.placeholder)

    const custom = mount(mk('业务自定义占位'), 'en-US')
    const customTip = mount({
      type: 'input-tag',
      dropdown: false,
      options: [{ label: 'A', value: 'a' }],
      optionsTip: '业务建议提示',
    }, 'en-US')
    await flush()
    expect(customTip.host.querySelectorAll<HTMLInputElement>('.vamis-input-tag__input')[0].getAttribute('placeholder')).not.toBe('业务自定义占位')
    const customPh = mount({ type: 'input-tag', name: 'pCustomPh', placeholder: '业务自定义占位' }, 'en-US')
    await flush()
    expect(customPh.host.querySelector<HTMLInputElement>('.vamis-input-tag__input')?.getAttribute('placeholder')).toBe('业务自定义占位')
    expect(customTip.host.querySelector('.vamis-input-tag__sug-tip')?.textContent).toBe('业务建议提示')

    extendLocale('en-US', { 'Tag.placeholder': 'HOST_TAG_PH' })
    const preset = mount({ type: 'input-tag', name: 'p9' }, 'en-US')
    await flush()
    expect(preset.host.querySelector<HTMLInputElement>('.vamis-input-tag__input')?.getAttribute('placeholder')).toBe('HOST_TAG_PH')
  })
})

function clickChipClose(root: HTMLElement, index: number) {
  const btn = root.querySelectorAll<HTMLElement>('.vamis-select__chip-close')[index]
  btn?.click()
}
