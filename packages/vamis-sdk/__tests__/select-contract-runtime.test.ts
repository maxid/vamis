// @vitest-environment happy-dom
import { createApp, h, nextTick, ref, type App } from 'vue'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, registerAction, type VamisEvent } from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import { VamisRoot } from '@maxid-open/vamis'

interface Captured {
  tag: string
  data: Record<string, unknown>
  keys: string[]
  hasNative: boolean
  nativeType?: string
}

const captures: Captured[] = []
let preventTag = ''

registerAction('bOpt1SelInspect', (action: unknown, ctx: unknown) => {
  const a = action as { tag?: string }
  const c = ctx as { event?: VamisEvent }
  const ev = c.event
  const data = (ev?.data || {}) as Record<string, unknown>
  captures.push({
    tag: String(a.tag || ''),
    data: { value: data.value, item: data.item, sameName: data.city ?? data.tags, itemsLen: Array.isArray(data.items) ? data.items.length : null, selectedItemsLen: Array.isArray(data.selectedItems) ? data.selectedItems.length : null, hasContextInData: 'context' in data, resultOk: data.result ? typeof data.result === 'object' : undefined },
    keys: Object.keys(data).filter((k) => !k.startsWith('__')).sort(),
    hasNative: !!ev?.context?.nativeEvent,
    nativeType: ev?.context?.nativeEvent?.type,
  })
  if (preventTag && preventTag === String(a.tag || '')) ev?.preventDefault()
})

const mounts: Array<ReturnType<typeof embed>> = []
const apps: App[] = []

afterEach(async () => {
  while (apps.length) apps.pop()?.unmount()
  while (mounts.length) mounts.pop()?.unmount()
  captures.length = 0
  preventTag = ''
  extendLocale('en-US', { 'Select.runtime.noResultsText': 'No results found', 'Select.checkAll': 'Check all' })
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
  el.click()
}

async function flush(n = 8) {
  for (let i = 0; i < n; i += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function optionItem(label: string) {
  return [...document.querySelectorAll('.vamis-select__item')].find(
    (item) => (item.querySelector('.vamis-select__item-label')?.textContent || '').trim() === label,
  ) || null
}

function formData(scoped: ReturnType<typeof embed>, formName: string) {
  return (scoped.getComponentByName(formName) as { getData?: () => Record<string, unknown> } | undefined)?.getData?.() || {}
}

const BASE_OPTS = [
  { label: '北京', value: 'bj' },
  { label: '上海', value: 'sh' },
  { label: '零值', value: 0 },
]

describe('B-Opt1 U1 select contract runtime behavior', () => {
  it('dispatches change/focus/blur once with contract dataSchema keys, honors prevented, 0 values and doAction setValue/clear semantics', async () => {
    const { host, scoped } = mount({
      type: 'form',
      name: 'sf',
      actions: [],
      body: {
        type: 'select',
        id: 'selMain',
        name: 'city',
        label: '业务城市',
        options: BASE_OPTS,
        onEvent: {
          change: { actions: [{ actionType: 'bOpt1SelInspect', tag: 'change' }] },
          focus: { actions: [{ actionType: 'bOpt1SelInspect', tag: 'focus' }] },
          blur: { actions: [{ actionType: 'bOpt1SelInspect', tag: 'blur' }] },
        },
      },
    })
    await flush()
    click(host.querySelector('.vamis-select__input'))
    await vi.waitFor(() => expect(captures.some((c) => c.tag === 'focus')).toBe(true))
    click(optionItem('上海'))
    await vi.waitFor(() => expect(formData(scoped, 'sf').city).toBe('sh'))
    await flush()

    const seq = captures.map((c) => c.tag)
    expect(seq).toEqual(['focus', 'change', 'blur'])
    for (const entry of captures) {
      expect(entry.hasNative).toBe(false)
      expect(entry.data.hasContextInData).toBe(false)
      for (const k of ['value', 'options', 'items', 'selectedItems', 'city']) expect(entry.keys).toContain(k)
      expect(entry.keys).not.toContain('item')
    }
    expect(captures[1].data.value).toBe('sh')
    expect(captures[1].data.sameName).toBe('sh')
    expect(captures[1].data.itemsLen).toBe(3)
    expect(captures[1].data.selectedItemsLen).toBe(1)
    expect(captures[2].data.value).toBe('sh')

    preventTag = 'change'
    click(host.querySelector('.vamis-select__input'))
    await vi.waitFor(() => expect(captures.filter((c) => c.tag === 'focus')).toHaveLength(2))
    click(optionItem('北京'))
    await vi.waitFor(() => expect(captures.filter((c) => c.tag === 'change')).toHaveLength(2))
    await flush()
    expect(formData(scoped, 'sf').city).toBe('sh')
    preventTag = ''

    click(host.querySelector('.vamis-select__input'))
    await vi.waitFor(() => expect(optionItem('零值')).toBeTruthy())
    click(optionItem('零值'))
    await vi.waitFor(() => expect(formData(scoped, 'sf').city).toBe(0))
    expect(typeof formData(scoped, 'sf').city).toBe('number')

    const api = (scoped.getComponentByName('selMain') || scoped.getComponentById?.('selMain')) as { doAction?: (a: unknown) => Promise<void> }
    expect(api).toBeTruthy()
    const changeBefore = captures.filter((c) => c.tag === 'change').length
    await api.doAction?.({ actionType: 'setValue', args: { value: false } })
    await flush(4)
    expect(formData(scoped, 'sf').city).toBe(false)
    expect(captures.filter((c) => c.tag === 'change')).toHaveLength(changeBefore)

    await api.doAction?.({ actionType: 'clear' })
    await vi.waitFor(() => expect(formData(scoped, 'sf').city).toBe(''))
    expect(captures.filter((c) => c.tag === 'change')).toHaveLength(changeBefore + 1)
  })

  it('verifies addConfirm/editConfirm/deleteConfirm payload vs value semantics, multi-select alias values and deferLoadFinished payload', async () => {
    const fetcher = vi.fn(async (api: unknown) => {
      const url = String(typeof api === 'string' ? api : (api as { url?: string })?.url || '')
      if (url.includes('defer')) return { status: 0, data: { options: [{ label: '曹操', value: 'cc' }] } }
      return { status: 0, data: {} }
    })
    const { host, scoped } = mount({
      type: 'form',
      name: 'cf',
      actions: [],
      body: [
        {
          type: 'select',
          id: 'selCud',
          name: 'choice',
          value: 'a',
          creatable: true,
          editable: true,
          removable: true,
          deleteConfirmText: '',
          options: [{ label: 'A', value: 'a', meta: 'keep' }, { label: 'B', value: 'b' }],
          onEvent: {
            addConfirm: { actions: [{ actionType: 'bOpt1SelInspect', tag: 'addConfirm' }] },
            editConfirm: { actions: [{ actionType: 'bOpt1SelInspect', tag: 'editConfirm' }] },
            deleteConfirm: { actions: [{ actionType: 'bOpt1SelInspect', tag: 'deleteConfirm' }] },
          },
        },
        {
          type: 'multi-select',
          name: 'tags',
          options: BASE_OPTS.slice(0, 2),
          onEvent: { change: { actions: [{ actionType: 'bOpt1SelInspect', tag: 'msChange' }] } },
        },
        {
          type: 'select',
          id: 'selTree',
          name: 'hero',
          selectMode: 'tree',
          deferApi: '/api/defer',
          options: [{ label: '战士', value: 'war', defer: true }],
          onEvent: { deferLoadFinished: { actions: [{ actionType: 'bOpt1SelInspect', tag: 'deferLoadFinished' }] } },
        },
      ],
    }, 'zh-CN', { fetcher })
    await flush()

    const selects = host.querySelectorAll('.vamis-select__input')
    click(selects[0])
    await vi.waitFor(() => expect(optionItem('A')).toBeTruthy())
    click([...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === '新增选项') || null)
    await vi.waitFor(() => expect(document.querySelector('[data-slot="dialog-content"]')).toBeTruthy())
    const addInput = document.querySelector('[data-slot="dialog-content"] input') as HTMLInputElement
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(addInput, 'Demo')
    addInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    click([...document.querySelectorAll('[data-slot="dialog-content"] button')].find((b) => (b.textContent || '').trim() === '确认') || null)
    await vi.waitFor(() => expect(captures.some((c) => c.tag === 'addConfirm')).toBe(true))
    const addCap = captures.find((c) => c.tag === 'addConfirm')!
    expect(addCap.data.item).toEqual({ label: 'Demo', value: 'Demo' })
    expect(addCap.data.value).toBe('a')
    expect(addCap.data.selectedItemsLen).toBeNull()
    expect(addCap.data.itemsLen).toBe(2)

    preventTag = 'addConfirm'
    click(host.querySelectorAll('.vamis-select__input')[0])
    await vi.waitFor(() => expect(optionItem('Demo')).toBeTruthy())
    click([...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === '新增选项') || null)
    await vi.waitFor(() => expect(document.querySelectorAll('[data-slot="dialog-content"]').length > 0).toBe(true))
    const addInput2 = [...document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]')].at(-1)!.querySelector('input') as HTMLInputElement
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(addInput2, 'Blocked')
    addInput2.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    click([...document.querySelectorAll('[data-slot="dialog-content"] button')].filter((b) => (b.textContent || '').trim() === '确认').at(-1) || null)
    await vi.waitFor(() => expect(captures.filter((c) => c.tag === 'addConfirm')).toHaveLength(2))
    preventTag = ''
    await flush()

    click(host.querySelectorAll('.vamis-select__input')[0])
    await vi.waitFor(() => expect(optionItem('A')?.querySelector('[aria-label="编辑"]')).toBeTruthy())
    expect(optionItem('Blocked')).toBeNull()
    click(optionItem('A')?.querySelector('[aria-label="编辑"]') || null)
    await vi.waitFor(() => expect(document.querySelector('[data-slot="dialog-content"]')).toBeTruthy())
    const editBox = [...document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]')].at(-1)!
    const editInput = editBox.querySelector('input') as HTMLInputElement
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(editInput, 'A2')
    editInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flush(2)
    click([...editBox.querySelectorAll('button')].find((b) => (b.textContent || '').trim() === '确认') || null)
    await vi.waitFor(() => expect(captures.some((c) => c.tag === 'editConfirm')).toBe(true))
    expect(captures.find((c) => c.tag === 'editConfirm')!.data.item).toEqual({ label: 'A2', value: 'a' })

    click(host.querySelectorAll('.vamis-select__input')[0])
    await vi.waitFor(() => expect(optionItem('B')?.querySelector('[aria-label="删除"]')).toBeTruthy())
    click(optionItem('B')?.querySelector('[aria-label="删除"]') || null)
    await vi.waitFor(() => expect(captures.some((c) => c.tag === 'deleteConfirm')).toBe(true))
    expect(captures.find((c) => c.tag === 'deleteConfirm')!.data.item).toMatchObject({ label: 'B', value: 'b' })

    click(host.querySelectorAll('.vamis-select__input')[1])
    await vi.waitFor(() => expect(document.querySelectorAll('.vamis-select.is-opened').length).toBeGreaterThan(0))
    const itemsB = [...document.querySelectorAll('.vamis-select__item')].filter((n) => n.textContent?.includes('北京'))
    click(itemsB.at(-1) || null)
    click([...document.querySelectorAll('.vamis-select__item')].filter((n) => n.textContent?.includes('上海')).at(-1) || null)
    await vi.waitFor(() => expect(formData(scoped, 'cf').tags).toBe('bj,sh'))

    click(host.querySelectorAll('.vamis-select__input')[2])
    await vi.waitFor(() => expect(document.querySelector('.vamis-tree__arrow')).toBeTruthy())
    click(document.querySelector('.vamis-tree__arrow'))
    await vi.waitFor(() => expect(captures.some((c) => c.tag === 'deferLoadFinished')).toBe(true))
    const deferCap = captures.find((c) => c.tag === 'deferLoadFinished')!
    expect(deferCap.keys).toEqual(expect.arrayContaining(['items', 'result', 'value']))
    expect(deferCap.data.itemsLen).toBe(1)
    void selects
  }, 60000)

  function visibleTexts(selector: string): string[] {
    return [...document.querySelectorAll<HTMLElement>(selector)]
      .filter((el) => !el.closest('[style*="visibility: hidden"]'))
      .map((el) => (el.textContent || '').trim())
  }

  async function readOpenMenuTexts(hostEl: HTMLElement, inputIdx: number) {
    const input = hostEl.querySelectorAll<HTMLElement>('.vamis-select__input')[inputIdx]
    if (hostEl.querySelectorAll('.vamis-select.is-opened').length === 0) {
      click(input)
      await flush(4)
    }
    expect(hostEl.querySelectorAll('.vamis-select.is-opened').length).toBe(1)
    const checkAllTexts = visibleTexts('.vamis-select__checkall')
    const summaryTexts = visibleTexts('.vamis-select__values-summary')
    const emptyTexts = visibleTexts('.vamis-select__empty')
    return { checkAllTexts, summaryTexts, emptyTexts }
  }

  it('localizes Select default checkAll, noResults and values summary reactively with host override and business text untouched', async () => {
    extendLocale('en-US', { 'Select.checkAll': 'HOST_CHECK_ALL' })
    const schema = {
      type: 'form',
      actions: [],
      body: [
        { type: 'select', name: 'm1', label: '业务多选', multiple: true, checkAll: true, valuesNoWrap: true, value: 'bj,sh', options: BASE_OPTS },
        { type: 'select', name: 'm2', label: '业务空选', options: [], placeholder: '业务占位' },
        { type: 'select', name: 'm3', checkAllLabel: '业务全选', noResultsText: '业务无结果', multiple: true, checkAll: true, options: [] },
      ],
    }
    const zh = mount(schema, 'zh-CN')
    const en = mount(schema, 'en-US')
    await flush()

    const closeAnyOpen = async (hostEl: HTMLElement) => {
      const opened = hostEl.querySelectorAll<HTMLElement>('.vamis-select.is-opened .vamis-select__input')
      for (const input of opened) click(input)
      await flush(3)
      expect(hostEl.querySelectorAll('.vamis-select.is-opened')).toHaveLength(0)
    }

    const zhM1 = await readOpenMenuTexts(zh.host, 0)
    expect(zhM1.checkAllTexts).toContain('全选')
    expect(zhM1.summaryTexts).toContain('已选择(2)')
    await closeAnyOpen(zh.host)
    expect((await readOpenMenuTexts(zh.host, 1)).emptyTexts).toContain('未找到任何结果')
    await closeAnyOpen(zh.host)

    const enM1 = await readOpenMenuTexts(en.host, 0)
    expect(enM1.checkAllTexts).toContain('HOST_CHECK_ALL')
    expect(enM1.summaryTexts).toContain('Selected (2)')
    await closeAnyOpen(en.host)
    expect((await readOpenMenuTexts(en.host, 1)).emptyTexts).toContain('No results found')
    await closeAnyOpen(en.host)
    expect(en.host.querySelector('.vamis-form-item__label-text')?.textContent).toContain('业务多选')

    extendLocale('en-US', { 'Select.runtime.noResultsText': 'LATE_HOST_NO_RESULTS' })
    const lateMount = mount(schema, 'en-US')
    await flush()
    expect((await readOpenMenuTexts(lateMount.host, 1)).emptyTexts).toContain('LATE_HOST_NO_RESULTS')
    await closeAnyOpen(lateMount.host)
    expect((await readOpenMenuTexts(lateMount.host, 0)).checkAllTexts).toContain('HOST_CHECK_ALL')
    await closeAnyOpen(lateMount.host)

    const enM3 = await readOpenMenuTexts(en.host, 2)
    expect(enM3.checkAllTexts).toContain('业务全选')
    expect(enM3.emptyTexts).toContain('业务无结果')
    await closeAnyOpen(en.host)

    en.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    const enBackZh = await readOpenMenuTexts(en.host, 0)
    expect(enBackZh.checkAllTexts).toContain('全选')
    expect(enBackZh.summaryTexts).toContain('已选择(2)')
    await closeAnyOpen(en.host)

    en.scoped.updateProps({ locale: 'en-US' })
    await flush()
    expect((await readOpenMenuTexts(en.host, 0)).checkAllTexts).toContain('HOST_CHECK_ALL')
    await closeAnyOpen(en.host)
    expect((await readOpenMenuTexts(zh.host, 0)).checkAllTexts).toContain('全选')
    await closeAnyOpen(zh.host)

    const localeRef = ref('en-US')
    const el = document.createElement('div')
    document.body.appendChild(el)
    const app = createApp({
      render: () => h(VamisRoot as never, {
        schema: { type: 'form', actions: [], body: { type: 'select', name: 'm9', options: [], multiple: true, checkAll: true } },
        locale: localeRef.value,
        translate: (str: string, data?: Record<string, unknown>) => (str === 'Select.runtime.noResultsText' ? 'PROP_NO_RESULTS' : makeTranslator(localeRef.value)(str, data)),
      }),
    })
    app.use(createPinia())
    app.mount(el)
    apps.push(app)
    await flush()
    const customT = { host: el }
    expect((await readOpenMenuTexts(customT.host, 0)).emptyTexts).toContain('PROP_NO_RESULTS')
    await closeAnyOpen(customT.host)
    localeRef.value = 'zh-CN'
    await flush()
    expect((await readOpenMenuTexts(customT.host, 0)).emptyTexts).toContain('PROP_NO_RESULTS')
  })
})
