// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { extendLocale, makeTranslator, registerLocale, registerLocalePack, type SchemaObject } from '@maxid-open/vamis-core'
import {
  HBOX_CONTRACT,
  HBOX_LOCALES,
  HBOX_NON_PROPERTY_FIELDS,
  HBOX_PROPERTIES,
  HBOX_STYLES,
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

describe('B-L01 CCP-008 HBox real VamisEditor writeback and nested column boundaries', () => {
  it('writes gap/align selects to data attrs with dynamic xs default not written, keeps column width/valign/style/columnClassName nested and complex/null fields unstringified with YAML source', async () => {
    expect(HBOX_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(['gap', 'align', 'columns', 'body', 'subFormHorizontal']))
    expect(HBOX_STYLES).toEqual([])
    const propNames = new Set(HBOX_PROPERTIES.map((p) => p.name))
    for (const key of Object.keys(HBOX_NON_PROPERTY_FIELDS)) expect(propNames.has(key)).toBe(false)
    expect(HBOX_PROPERTIES.find((p) => p.name === 'columns')).toMatchObject({ valueType: 'array', edit: 'custom' })
    expect(HBOX_PROPERTIES.find((p) => p.name === 'body')).toMatchObject({ valueType: 'schema', edit: 'custom' })
    expect(HBOX_PROPERTIES.find((p) => p.name === 'subFormHorizontal')).toMatchObject({ valueType: 'object', edit: 'custom' })

    const columns = [
      {
        width: 120,
        height: '60px',
        columnClassName: 'hb-col-a',
        valign: 'middle',
        style: { opacity: '0.8' },
        body: [{ type: 'tpl', tpl: 'HBox列A' }],
      },
      { body: [{ type: 'tpl', tpl: 'HBox列B' }] },
    ]
    const subFormHorizontal = { label: { width: 100 }, input: { width: 200 } }
    const { el, manager } = await mountBl01Editor({ type: 'hbox', columns, body: null as unknown as SchemaObject['body'], subFormHorizontal })
    const m = manager()
    expect(m.canUndo).toBe(false)
    expect('gap' in m.schema).toBe(false)
    expect('align' in m.schema).toBe(false)

    const root = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-hbox]')!
    expect(root()).toBeTruthy()
    expect(root().getAttribute('data-gap')).toBe('xs')
    expect(root().hasAttribute('data-align')).toBe(false)

    const colEls = el.querySelectorAll<HTMLElement>('[data-editor-canvas] [data-vamis-hbox] > [data-hbox-col]')
    expect(colEls).toHaveLength(2)
    expect(colEls[0].getAttribute('data-hbox-width')).toBe('custom')
    expect(parseFloat(colEls[0].style.width)).toBe(120)
    expect(parseFloat(colEls[0].style.height)).toBe(60)
    expect(colEls[0].getAttribute('data-hbox-valign')).toBe('middle')
    expect(colEls[0].classList.contains('hb-col-a')).toBe(true)
    expect(colEls[0].style.opacity).toBe('0.8')
    expect(colEls[0].textContent).toContain('HBox列A')

    for (const name of ['columns', 'body', 'subFormHorizontal']) {
      expect(el.querySelectorAll(`[data-contract-readonly][data-field-name="${name}"]`)).toHaveLength(1)
      expect(fieldItems(el, name)).toHaveLength(0)
    }

    const colDoc = await openReadonlySourceAndParseYaml(el, 'columns')
    expect(colDoc.columns).toEqual(columns)
    expect(Array.isArray(colDoc.columns)).toBe(true)
    const subDoc = await openReadonlySourceAndParseYaml(el, 'subFormHorizontal')
    expect(subDoc.subFormHorizontal).toEqual(subFormHorizontal)
    expect(typeof subDoc.subFormHorizontal).toBe('object')
    expect(m.canUndo).toBe(false)

    await chooseSelectOption(el, 'gap', '大')
    expect(m.schema.gap).toBe('lg')
    expect(root().getAttribute('data-gap')).toBe('lg')
    m.undo()
    await flush()
    expect('gap' in m.schema).toBe(false)
    expect(root().getAttribute('data-gap')).toBe('xs')
    m.redo()
    await flush()
    expect(m.schema.gap).toBe('lg')

    await chooseSelectOption(el, 'align', '两端对齐')
    expect(m.schema.align).toBe('between')
    expect(root().getAttribute('data-align')).toBe('between')
    m.undo()
    await flush()
    expect('align' in m.schema).toBe(false)
    expect(root().hasAttribute('data-align')).toBe(false)
    expect(m.schema.gap).toBe('lg')
    expect(m.schema.body).toBeNull()
    expect(cleanNodeSourceValue(m.schema.subFormHorizontal)).toEqual(subFormHorizontal)
    expect(cleanNodeSourceValue(m.schema.columns)).toEqual(columns)

    const bodyFallback = await mountBl01Editor({
      type: 'hbox',
      body: [{ width: 'auto', body: [{ type: 'tpl', tpl: 'body回退列' }] }],
    })
    const bfCols = bodyFallback.el.querySelectorAll<HTMLElement>('[data-editor-canvas] [data-vamis-hbox] > [data-hbox-col]')
    expect(bfCols).toHaveLength(1)
    expect(bfCols[0].getAttribute('data-hbox-width')).toBe('auto')
    expect(bfCols[0].textContent).toContain('body回退列')

    const emptyCols = await mountBl01Editor({ type: 'hbox', columns: [], body: [{ type: 'tpl', tpl: '不应渲染的body' }] })
    expect(emptyCols.el.querySelectorAll('[data-editor-canvas] [data-vamis-hbox] > [data-hbox-col]')).toHaveLength(0)
    await chooseSelectOption(emptyCols.el, 'gap', '中')
    expect(emptyCols.manager().schema.gap).toBe('md')
    expect(cleanNodeSourceValue(emptyCols.manager().schema.columns)).toEqual([])
  }, 30000)

  it('migrates 3 hbox host events from contract to menu/Manager and fires real triggers once with nativeEvent payload, host override and locale-stable event keys', async () => {
    expect(HBOX_CONTRACT.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const resolved = resolveEditorEvents({ type: 'hbox', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('hbox')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolved.events![0].dataSchema).toEqual(HBOX_CONTRACT.events![0].dataSchema)
    expect(resolved.events![0].dataSchema).not.toBe(HBOX_CONTRACT.events![0].dataSchema)

    const menuZh = eventsForType('hbox', makeTranslator('zh-CN'))
    expect(menuZh.map((e) => [e.name, e.label])).toEqual([
      ['click', '点击'],
      ['mouseenter', '鼠标移入'],
      ['mouseleave', '鼠标移出'],
    ])
    expect(new Set(menuZh.map((e) => e.name)).size).toBe(3)
    expect((menuZh[0].dataSchema as Array<{ properties: Record<string, { title?: string }> }>)[0].properties.context.title).toBe('上下文')
    expect(eventsForType('hbox', makeTranslator('en-US')).map((e) => e.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])

    class HBoxHostPlugin extends BasePlugin {
      rendererName = 'hbox'
      events = [{ eventName: 'hboxHostOnlyEvt', eventLabel: 'HBox host event' }]
    }
    class HBoxEmptyPlugin extends BasePlugin {
      rendererName = 'hbox'
      events: never[] = []
    }
    const plain = new EditorManager({ autoFocus: true }, { type: 'hbox' })
    expect(plain.getPluginEvents('hbox')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(plain.getEventContractDiagnostics()).toEqual([])
    const hostCustom = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [HBoxHostPlugin] }, { type: 'hbox' })
    expect(hostCustom.getPluginEvents('hbox')?.map((e) => e.eventName)).toEqual(['hboxHostOnlyEvt'])
    const hostEmpty = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [HBoxEmptyPlugin] }, { type: 'hbox' })
    expect(hostEmpty.getPluginEvents('hbox')).toEqual([])

    const onEvent = {
      click: { actions: [{ actionType: 'toast', msg: 'H|click|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseenter: { actions: [{ actionType: 'toast', msg: 'H|mouseenter|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseleave: { actions: [{ actionType: 'toast', msg: 'H|mouseleave|${event.context.nativeEvent.type}|${event.type}' }] },
      bizHBoxEvt: { actions: [{ actionType: 'toast', msg: 'BIZ-HBOX' }] },
    }
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const { el, manager } = await mountBl01Editor(
      { type: 'hbox', id: 'hb-ev-1', columns: [{ body: [{ type: 'tpl', tpl: 'HBox 事件内容' }] }], onEvent },
      { vamisEnv },
    )
    const m = manager()
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
    const hostNode = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-hbox]')!.closest<HTMLElement>('.vamis-node')!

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
      expect(String(notify.mock.calls.at(-1)?.[1] || '')).toBe(`H|${step.name}|${step.name}|${step.name}`)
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
    expect(String(notify.mock.calls.at(-1)?.[1])).toBe('H|click|click|click')
  }, 30000)

  it('adds subFormMode select with inherit empty-string option driving inner FormItem layout class, keeps styles empty and switches all labels/options/events on one and dual instances with host overrides', async () => {
    expect(HBOX_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(['subFormMode']))
    expect(HBOX_STYLES).toEqual([])
    expect(HBOX_LOCALES['zh-CN']['HBox.property.subFormMode']).toBe('子表单展示模式')
    expect(HBOX_LOCALES['en-US']['HBox.property.subFormMode']).toBe('Sub-form mode')
    expect(validateComponentContractLocales(HBOX_CONTRACT, HBOX_LOCALES)).toEqual([])
    expect(Object.keys(HBOX_LOCALES['zh-CN'])).toEqual(Object.keys(HBOX_LOCALES['en-US']))
    for (const key of Object.keys(HBOX_LOCALES['zh-CN'])) expect(key.startsWith('HBox.runtime.')).toBe(false)
    const subProp = HBOX_PROPERTIES.find((p) => p.name === 'subFormMode')!
    expect(subProp.options?.map((o) => o.value)).toEqual(['', 'normal', 'inline', 'horizontal'])
    expect(subProp.defaultValue).toBeUndefined()

    const columns = [{ body: [{ type: 'input-text', name: 'innerF', label: '内层字段' }] }]
    const vamisEnv1 = reactive({ locale: 'zh-CN' })
    const inst1 = await mountBl01Editor(
      { type: 'hbox', columns, subFormMode: 'inline', onEvent: { click: { actions: [{ actionType: 'toast', msg: '业务' }] } } },
      { vamisEnv: vamisEnv1 },
    )
    const m1 = inst1.manager()
    const vamisEnv2 = reactive({ locale: 'en-US' })
    const inst2 = await mountBl01Editor({ type: 'hbox', subFormMode: '', columns: [{ body: [{ type: 'tpl', tpl: 'Biz 2' }] }] }, { vamisEnv: vamisEnv2 })
    const m2 = inst2.manager()
    expect(m2.schema.subFormMode).toBe('')

    const innerItem = () => inst1.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-form-item')!
    expect(m1.schema.subFormMode).toBe('inline')
    expect(m1.canUndo).toBe(false)
    expect(innerItem().classList.contains('vamis-form-item--inline')).toBe(true)
    expect(fieldItems(inst1.el, 'subFormMode')).toHaveLength(1)
    expect(fieldItems(inst1.el, 'subFormMode')[0].textContent).toContain('子表单展示模式')
    expect(fieldItems(inst2.el, 'subFormMode')[0].textContent).toContain('Sub-form mode')

    await chooseSelectOption(inst1.el, 'subFormMode', '水平')
    expect(m1.schema.subFormMode).toBe('horizontal')
    expect(innerItem().classList.contains('vamis-form-item--horizontal')).toBe(true)
    m1.undo()
    await flush()
    expect(m1.schema.subFormMode).toBe('inline')
    expect(innerItem().classList.contains('vamis-form-item--inline')).toBe(true)

    await chooseSelectOption(inst1.el, 'subFormMode', '继承')
    expect('subFormMode' in m1.schema).toBe(false)
    expect(m1.schema.subFormMode).toBeUndefined()
    expect(innerItem().classList.contains('vamis-form-item--normal')).toBe(true)
    m1.undo()
    await flush()
    expect(m1.schema.subFormMode).toBe('inline')

    await switchRightTab(inst1.el, 'appearance')
    expect(inst1.el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(0)
    expect(m1.getPluginStyles('hbox')).toEqual([])
    await setInputValue(fieldInput(inst1.el, 'className'), 'hb-class-slot')
    expect(m1.schema.className).toBe('hb-class-slot')
    m1.undo()
    await flush()
    expect('className' in m1.schema).toBe(false)

    await switchRightTab(inst1.el, 'properties')
    vamisEnv1.locale = 'en-US'
    await flush()
    expect(fieldItems(inst1.el, 'subFormMode')[0].textContent).toContain('Sub-form mode')
    expect(fieldItems(inst1.el, 'subFormMode')[0].textContent).toContain('Inline')
    expect(fieldItems(inst1.el, 'gap')[0].textContent).toContain('Gap')
    expect(fieldItems(inst1.el, 'subFormMode')[0].querySelector('.vamis-select__input')?.textContent).not.toContain('内联')

    await switchRightTab(inst1.el, 'events')
    const enMenu = await openEventMenuNamesAndLabels(inst1.el)
    expect(enMenu.map((i) => i.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(enMenu.map((i) => i.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])
    await switchRightTab(inst1.el, 'properties')

    expect(m1.schema.subFormMode).toBe('inline')
    expect(cleanNodeSourceValue(m1.schema.columns)).toEqual(columns)
    expect(Object.keys(cleanNodeSourceValue(m1.schema.onEvent) as Record<string, unknown>)).toEqual(['click'])
    expect(m1.canUndo).toBe(false)
    await chooseSelectOption(inst1.el, 'subFormMode', 'Normal')
    expect(m1.schema.subFormMode).toBe('normal')
    expect(m1.canUndo).toBe(true)
    m1.undo()
    await flush()
    expect(m1.schema.subFormMode).toBe('inline')
    m1.redo()
    await flush()
    expect(m1.schema.subFormMode).toBe('normal')
    expect(m1.schema.subFormMode).toBe('normal')
    expect(cleanNodeSourceValue(m2.schema.columns)).toEqual([{ body: [{ type: 'tpl', tpl: 'Biz 2' }] }])

    vamisEnv2.locale = 'zh-CN'
    await flush()
    await chooseSelectOption(inst2.el, 'gap', '大')
    expect(m2.schema.subFormMode).toBe('')
    m2.undo()
    await flush()
    expect(m2.schema.subFormMode).toBe('')
    expect(fieldItems(inst2.el, 'subFormMode')[0].textContent).toContain('子表单展示模式')
    expect(fieldItems(inst1.el, 'subFormMode')[0].textContent).toContain('Sub-form mode')

    const hostOverride = await mountBl01Editor(
      { type: 'hbox', columns: [] },
      {
        vamisEnv: {
          locale: 'zh-CN',
          translate: (key: string, data?: Record<string, unknown>) =>
            key === 'HBox.property.subFormMode' ? '宿主模式键' : makeTranslator('zh-CN')(key, data),
        },
      },
    )
    expect(fieldItems(hostOverride.el, 'subFormMode')[0].textContent).toContain('宿主模式键')

    registerLocale('zh-CN', { 'BL01HBoxPre.key': '宿主HBox预设' })
    registerLocalePack({ 'zh-CN': { 'BL01HBoxPre.key': '内建HBox默认' } })
    expect(makeTranslator('zh-CN')('BL01HBoxPre.key')).toBe('宿主HBox预设')
    extendLocale('zh-CN', { 'HBox.property.valign': '宿主临时valign' })
    try {
      expect(makeTranslator('zh-CN')('HBox.property.valign')).toBe('宿主临时valign')
    } finally {
      extendLocale('zh-CN', { 'HBox.property.valign': '垂直对齐' })
    }
    expect(makeTranslator('zh-CN')('HBox.notRealKey')).toBe('HBox.notRealKey')
  }, 30000)
})
