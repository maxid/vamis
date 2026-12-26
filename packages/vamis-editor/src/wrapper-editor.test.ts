// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, registerLocale, registerLocalePack, type SchemaObject } from '@maxid-open/vamis-core'
import {
  WRAPPER_CONTRACT,
  WRAPPER_LOCALES,
  WRAPPER_NON_PROPERTY_FIELDS,
  WRAPPER_PROPERTIES,
  WRAPPER_STYLES,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { cleanNodeSourceValue } from './node-source'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import {
  chooseSelectOption,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  openReadonlySourceAndParseYaml,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L01 CCP-013 Wrapper real VamisEditor writeback and inner box style', () => {
  it('adds body readonly source card and writes size via real select to data-size and inner padding var with md default and none/unknown/size style fidelity', async () => {
    expect(WRAPPER_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(['size', 'body']))
    expect(WRAPPER_STYLES).toEqual([])
    const propNames = new Set(WRAPPER_PROPERTIES.map((p) => p.name))
    for (const key of Object.keys(WRAPPER_NON_PROPERTY_FIELDS)) expect(propNames.has(key)).toBe(false)
    expect(WRAPPER_PROPERTIES.find((p) => p.name === 'body')).toMatchObject({ valueType: 'schema', edit: 'custom' })

    const bodyArr = [{ type: 'tpl', tpl: '包裹内容甲' }, { type: 'tpl', tpl: '包裹内容乙' }]
    const { el, manager } = await mountBl01Editor({ type: 'wrapper', body: bodyArr, style: { borderRadius: '7px' } })
    const m = manager()
    expect(m.canUndo).toBe(false)
    expect('size' in m.schema).toBe(false)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="body"]')).toHaveLength(1)
    expect(fieldItems(el, 'body')).toHaveLength(0)

    const inner = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-wrapper]')!
    expect(inner()).toBeTruthy()
    expect(inner().getAttribute('data-size')).toBe('md')
    expect(inner().style.padding).toContain('gap-md')
    expect(inner().style.borderRadius).toBe('7px')
    expect(inner().textContent).toContain('包裹内容甲')

    const doc = await openReadonlySourceAndParseYaml(el, 'body')
    expect(doc.body).toEqual(bodyArr)
    expect(Array.isArray(doc.body)).toBe(true)
    expect(m.canUndo).toBe(false)

    await chooseSelectOption(el, 'size', '特大')
    expect(m.schema.size).toBe('xl')
    expect(inner().getAttribute('data-size')).toBe('xl')
    expect(inner().style.padding).toContain('gap-xl')
    m.undo()
    await flush()
    expect('size' in m.schema).toBe(false)
    expect(inner().getAttribute('data-size')).toBe('md')
    expect(inner().style.padding).toContain('gap-md')
    m.redo()
    await flush()
    expect(m.schema.size).toBe('xl')

    await chooseSelectOption(el, 'size', '无')
    expect(m.schema.size).toBe('none')
    expect(inner().getAttribute('data-size')).toBe('none')
    expect(inner().style.padding).toBe('')
    m.undo()
    await flush()
    expect(m.schema.size).toBe('xl')
    expect(inner().style.padding).toContain('gap-xl')
    expect(cleanNodeSourceValue(m.schema.body)).toEqual(bodyArr)

    const singleObj: SchemaObject = { type: 'tpl', tpl: '单对象包裹' }
    const second = await mountBl01Editor({ type: 'wrapper', body: singleObj, size: 'weird-size' })
    const m2 = second.manager()
    expect(fieldItems(second.el, 'size')).toHaveLength(1)
    expect(second.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-wrapper]')!.getAttribute('data-size')).toBe('md')
    expect(m2.schema.size).toBe('weird-size')
    expect(m2.schema.body).toBeTruthy()

    await chooseSelectOption(second.el, 'size', '小')
    expect(m2.schema.size).toBe('sm')
    expect(cleanNodeSourceValue(m2.schema.body)).toEqual(singleObj)
    m2.undo()
    await flush()
    expect(m2.schema.size).toBe('weird-size')

    const singleDoc = await openReadonlySourceAndParseYaml(second.el, 'body')
    expect(singleDoc.body).toEqual(singleObj)
    expect(Array.isArray(singleDoc.body)).toBe(false)
  }, 30000)

  it('migrates 3 wrapper host events from contract to menu/Manager with real single toast payload, host override and locale-stable keys', async () => {
    expect(WRAPPER_CONTRACT.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const resolved = resolveEditorEvents({ type: 'wrapper', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('wrapper')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolved.events![0].dataSchema).toEqual(WRAPPER_CONTRACT.events![0].dataSchema)
    expect(resolved.events![0].dataSchema).not.toBe(WRAPPER_CONTRACT.events![0].dataSchema)

    const menuZh = eventsForType('wrapper', makeTranslator('zh-CN'))
    expect(menuZh.map((e) => [e.name, e.label])).toEqual([
      ['click', '点击'],
      ['mouseenter', '鼠标移入'],
      ['mouseleave', '鼠标移出'],
    ])
    expect(new Set(menuZh.map((e) => e.name)).size).toBe(3)
    expect((menuZh[0].dataSchema as Array<{ properties: Record<string, { title?: string }> }>)[0].properties.context.title).toBe('上下文')
    expect(eventsForType('wrapper', makeTranslator('en-US')).map((e) => e.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])

    class WrapHostPlugin extends BasePlugin {
      rendererName = 'wrapper'
      events = [{ eventName: 'wrapHostOnlyEvt', eventLabel: 'Wrapper host event' }]
    }
    class WrapEmptyPlugin extends BasePlugin {
      rendererName = 'wrapper'
      events: never[] = []
    }
    const plain = new EditorManager({ autoFocus: true }, { type: 'wrapper' })
    expect(plain.getPluginEvents('wrapper')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(plain.getEventContractDiagnostics()).toEqual([])
    const hostCustom = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [WrapHostPlugin] }, { type: 'wrapper' })
    expect(hostCustom.getPluginEvents('wrapper')?.map((e) => e.eventName)).toEqual(['wrapHostOnlyEvt'])
    const hostEmpty = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [WrapEmptyPlugin] }, { type: 'wrapper' })
    expect(hostEmpty.getPluginEvents('wrapper')).toEqual([])

    const onEvent = {
      click: { actions: [{ actionType: 'toast', msg: 'W|click|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseenter: { actions: [{ actionType: 'toast', msg: 'W|mouseenter|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseleave: { actions: [{ actionType: 'toast', msg: 'W|mouseleave|${event.context.nativeEvent.type}|${event.type}' }] },
      bizWrapEvt: { actions: [{ actionType: 'toast', msg: 'BIZ-WRAP' }] },
    }
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const { el, manager } = await mountBl01Editor(
      { type: 'wrapper', id: 'w-ev-1', body: [{ type: 'tpl', tpl: '包裹事件内容' }], onEvent },
      { vamisEnv },
    )
    const m = manager()
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
    const hostNode = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-wrapper]')!.closest<HTMLElement>('.vamis-node')!

    const steps = [
      { name: 'click', fire: () => hostNode.click() },
      { name: 'mouseenter', fire: () => hostNode.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true })) },
      { name: 'mouseleave', fire: () => hostNode.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true })) },
    ]
    for (const step of steps) {
      const before = notify.mock.calls.length
      step.fire()
      await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(before), { timeout: 3000 })
      await new Promise((r) => setTimeout(r, 60))
      await flush()
      expect(notify.mock.calls.length, `${step.name} fires once`).toBe(before + 1)
      expect(String(notify.mock.calls.at(-1)?.[1] || '')).toBe(`W|${step.name}|${step.name}|${step.name}`)
      expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
      expect(m.canUndo).toBe(false)
    }

    vamisEnv.locale = 'en-US'
    await flush()
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
    const beforeEn = notify.mock.calls.length
    hostNode.click()
    await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(beforeEn), { timeout: 3000 })
    await flush()
    expect(notify.mock.calls.length).toBe(beforeEn + 1)
    expect(String(notify.mock.calls.at(-1)?.[1])).toBe('W|click|click|click')
  }, 30000)

  it('adds innerClassName string field with empty-string writeback, verifies disabled prop forwarding, empty styles and full zh/en plus dual-instance and host overrides', async () => {
    expect(WRAPPER_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(['innerClassName']))
    expect(WRAPPER_LOCALES['zh-CN']['Wrapper.property.innerClassName']).toBe('内部 CSS 类名')
    expect(WRAPPER_LOCALES['en-US']['Wrapper.property.innerClassName']).toBe('Inner class name')
    expect(WRAPPER_STYLES).toEqual([])
    expect(validateComponentContractLocales(WRAPPER_CONTRACT, WRAPPER_LOCALES)).toEqual([])
    expect(Object.keys(WRAPPER_LOCALES['zh-CN'])).toEqual(Object.keys(WRAPPER_LOCALES['en-US']))
    for (const key of Object.keys(WRAPPER_LOCALES['zh-CN'])) expect(key.startsWith('Wrapper.runtime.')).toBe(false)

    const body = [{ type: 'tpl', tpl: '内层业务文本' }]
    const vamisEnv1 = reactive({ locale: 'zh-CN' })
    const inst1 = await mountBl01Editor(
      { type: 'wrapper', size: 'xl', innerClassName: 'base-inner', body, onEvent: { click: { actions: [{ actionType: 'toast', msg: '业务' }] } } },
      { vamisEnv: vamisEnv1 },
    )
    const m1 = inst1.manager()
    const vamisEnv2 = reactive({ locale: 'en-US' })
    const inst2 = await mountBl01Editor({ type: 'wrapper', size: 'xl', body: [{ type: 'tpl', tpl: 'Wrap biz 2' }] }, { vamisEnv: vamisEnv2 })
    const m2 = inst2.manager()

    const inner = () => inst1.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-wrapper]')!
    expect(inner().classList.contains('base-inner')).toBe(true)
    expect(fieldItems(inst1.el, 'innerClassName')).toHaveLength(1)
    expect(fieldItems(inst1.el, 'innerClassName')[0].textContent).toContain('内部 CSS 类名')
    expect(fieldItems(inst2.el, 'innerClassName')[0].textContent).toContain('Inner class name')
    expect(fieldItems(inst1.el, 'size')[0].textContent).toContain('特大')
    expect(fieldItems(inst2.el, 'size')[0].textContent).toContain('Extra large')

    await setInputValue(fieldInput(inst1.el, 'innerClassName'), 'next-inner-cls')
    expect(m1.schema.innerClassName).toBe('next-inner-cls')
    expect(inner().classList.contains('next-inner-cls')).toBe(true)
    await setInputValue(fieldInput(inst1.el, 'innerClassName'), '')
    expect('innerClassName' in m1.schema).toBe(true)
    expect(m1.schema.innerClassName).toBe('')
    m1.undo()
    await flush()
    expect(m1.schema.innerClassName).toBe('next-inner-cls')
    await setInputValue(fieldInput(inst1.el, 'innerClassName'), 'final-inner')
    expect(m1.schema.innerClassName).toBe('final-inner')

    await switchRightTab(inst1.el, 'appearance')
    expect(inst1.el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(0)
    expect(m1.getPluginStyles('wrapper')).toEqual([])
    await switchRightTab(inst1.el, 'properties')

    vamisEnv1.locale = 'en-US'
    await flush()
    expect(fieldItems(inst1.el, 'innerClassName')[0].textContent).toContain('Inner class name')
    expect(fieldItems(inst1.el, 'size')[0].textContent).toContain('Extra large')
    expect(fieldItems(inst1.el, 'size')[0].textContent).toContain('Padding size')
    expect(fieldInput(inst1.el, 'innerClassName').value).toBe('final-inner')
    expect(inst1.el.querySelector('[data-contract-readonly][data-field-name="body"]')!.textContent).toContain('Wrapper body')

    await switchRightTab(inst1.el, 'events')
    const enMenu = await openEventMenuNamesAndLabels(inst1.el)
    expect(enMenu.map((i) => i.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(enMenu.map((i) => i.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])
    await switchRightTab(inst1.el, 'properties')

    expect(m1.schema.size).toBe('xl')
    expect(m1.schema.innerClassName).toBe('final-inner')
    expect(cleanNodeSourceValue(m1.schema.body)).toEqual(body)
    expect(Object.keys(cleanNodeSourceValue(m1.schema.onEvent) as Record<string, unknown>)).toEqual(['click'])
    expect(m1.canUndo).toBe(true)
    expect(inst1.el.querySelector('[data-editor-canvas]')!.textContent).toContain('内层业务文本')
    m1.undo()
    await flush()
    expect(m1.schema.innerClassName).toBe('next-inner-cls')
    m1.redo()
    await flush()
    expect(m1.schema.innerClassName).toBe('final-inner')
    expect(cleanNodeSourceValue(m2.schema.body)).toEqual([{ type: 'tpl', tpl: 'Wrap biz 2' }])

    vamisEnv2.locale = 'zh-CN'
    await flush()
    expect(fieldItems(inst2.el, 'innerClassName')[0].textContent).toContain('内部 CSS 类名')
    expect(fieldItems(inst1.el, 'innerClassName')[0].textContent).toContain('Inner class name')

    const disabledWrap = await mountBl01Editor({ type: 'wrapper', disabled: true, body: [{ type: 'input-text', name: 'wInnerDisabled', label: '内部输入' }] })
    const innerNative = disabledWrap.el.querySelector<HTMLInputElement>('[data-editor-canvas] input')
    expect(innerNative).toBeTruthy()
    expect(innerNative!.disabled).toBe(true)

    const hostOverride = await mountBl01Editor(
      { type: 'wrapper', body: [] },
      {
        vamisEnv: {
          locale: 'zh-CN',
          translate: (key: string, data?: Record<string, unknown>) =>
            key === 'Wrapper.property.innerClassName' ? '宿主内层类' : makeTranslator('zh-CN')(key, data),
        },
      },
    )
    expect(fieldItems(hostOverride.el, 'innerClassName')[0].textContent).toContain('宿主内层类')

    registerLocale('zh-CN', { 'BL01WrapPre.key': '宿主Wrap预设' })
    registerLocalePack({ 'zh-CN': { 'BL01WrapPre.key': '内建Wrap默认' } })
    expect(makeTranslator('zh-CN')('BL01WrapPre.key')).toBe('宿主Wrap预设')
    extendLocale('zh-CN', { 'Wrapper.property.wrap': '宿主临时wrap' })
    try {
      expect(makeTranslator('zh-CN')('Wrapper.property.wrap')).toBe('宿主临时wrap')
    } finally {
      extendLocale('zh-CN', { 'Wrapper.property.wrap': '包裹容器层' })
    }
    expect(makeTranslator('zh-CN')('Wrapper.notRealKey')).toBe('Wrapper.notRealKey')
  }, 30000)
})
