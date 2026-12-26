// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import { PANEL_CONTRACT, PANEL_NON_PROPERTY_FIELDS, PANEL_PROPERTIES } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { cleanNodeSourceValue } from './node-source'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  openReadonlySourceAndParseYaml,
  setInputValue,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L01 CCP-011 Panel real VamisEditor property writeback and complex region fidelity', () => {
  it('edits title template/empty-string, collapsible, affixFooter and subFormMode via real controls to canvas DOM and inner form class, keeps region schemas in readonly cards with YAML source, and preserves numeric/object title and always affixFooter', async () => {
    expect(PANEL_PROPERTIES.map((p) => p.name)).toEqual(
      expect.arrayContaining(['collapsible', 'affixFooter', 'subFormMode', 'title', 'header', 'body', 'footer', 'actions', 'subFormHorizontal']),
    )
    const propNames = new Set(PANEL_PROPERTIES.map((p) => p.name))
    for (const key of Object.keys(PANEL_NON_PROPERTY_FIELDS)) expect(propNames.has(key)).toBe(false)
    for (const name of ['header', 'body', 'footer', 'actions', 'subFormHorizontal']) {
      expect(PANEL_PROPERTIES.find((p) => p.name === name)?.edit, name).toBe('custom')
    }
    expect(PANEL_PROPERTIES.find((p) => p.name === 'title')).toMatchObject({ valueType: 'schema', edit: 'custom' })

    const body = [{ type: 'input-text', name: 'panelInner', label: '内层输入项' }]
    const footer = [{ type: 'tpl', tpl: '底部说明' }]
    const actions = ['确定']
    const { el, manager } = await mountBl01Editor({
      type: 'page',
      data: { user: '张三' },
      body: [{ type: 'panel', id: 'p-ed-1', title: '初始标题', body, footer, actions }],
    })
    const m = manager()
    const childId = String((m.schema.body as SchemaObject[])[0].$$id || '')
    m.setActiveId(childId)
    await flush()
    const pSchema = () => (m.schema.body as SchemaObject[])[0]
    expect(m.canUndo).toBe(false)
    const h3 = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-panel-title]')!
    const heading = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-panel-heading]')
    const footerWrap = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-panel-footer-wrap]')
    expect(h3().textContent).toBe('初始标题')
    expect(el.querySelector('[data-editor-canvas] [data-vamis-panel-actions]')!.textContent).toContain('确定')
    expect(el.querySelector('[data-editor-canvas] [data-vamis-panel-footer]')!.textContent).toContain('底部说明')

    for (const name of ['header', 'body', 'footer', 'actions', 'subFormHorizontal']) {
      expect(el.querySelectorAll(`[data-contract-readonly][data-field-name="${name}"]`), name).toHaveLength(1)
      expect(fieldItems(el, name)).toHaveLength(0)
    }
    expect(fieldItems(el, 'title')).toHaveLength(1)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="title"]')).toHaveLength(0)

    const doc = await openReadonlySourceAndParseYaml(el, 'body')
    expect(doc.body).toEqual(body)
    expect(Array.isArray(doc.body)).toBe(true)
    expect(m.canUndo).toBe(false)

    await setInputValue(fieldInput(el, 'title'), '新标题 ${user}')
    expect(pSchema().title).toBe('新标题 ${user}')
    expect(h3().textContent).toBe('新标题 张三')
    m.undo()
    await flush()
    expect(pSchema().title).toBe('初始标题')
    expect(h3().textContent).toBe('初始标题')
    m.redo()
    await flush()
    expect(pSchema().title).toBe('新标题 ${user}')

    await setInputValue(fieldInput(el, 'title'), '')
    expect('title' in pSchema()).toBe(true)
    expect(pSchema().title).toBe('')
    expect(heading()).toBeNull()
    m.undo()
    await flush()
    expect(pSchema().title).toBe('新标题 ${user}')
    expect(heading()).not.toBeNull()

    expect(el.querySelector('[data-vamis-panel-arrow-wrap]')).toBeNull()
    await clickSwitch(el, 'collapsible')
    expect(pSchema().collapsible).toBe(true)
    const arrowWrap = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-panel-arrow-wrap]')!
    expect(arrowWrap).toBeTruthy()
    expect(arrowWrap.getAttribute('aria-label')).toBe('折叠')
    m.undo()
    await flush()
    expect('collapsible' in pSchema()).toBe(false)
    expect(el.querySelector('[data-editor-canvas] [data-vamis-panel-arrow-wrap]')).toBeNull()

    const footerWrapBefore = footerWrap()!
    expect(footerWrapBefore.hasAttribute('data-affix')).toBe(false)
    await clickSwitch(el, 'affixFooter')
    expect(pSchema().affixFooter).toBe(true)
    expect(footerWrap()!.getAttribute('data-affix')).toBe('true')
    m.undo()
    await flush()
    expect('affixFooter' in pSchema()).toBe(false)
    expect(footerWrap()!.hasAttribute('data-affix')).toBe(false)

    const innerFormItem = () => el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-form-item')!
    expect(innerFormItem().classList.contains('vamis-form-item--normal')).toBe(true)
    await chooseSelectOption(el, 'subFormMode', '水平')
    expect(pSchema().subFormMode).toBe('horizontal')
    expect(innerFormItem().classList.contains('vamis-form-item--horizontal')).toBe(true)
    m.undo()
    await flush()
    expect('subFormMode' in pSchema()).toBe(false)
    expect(innerFormItem().classList.contains('vamis-form-item--normal')).toBe(true)

    expect(cleanNodeSourceValue(pSchema().body)).toEqual(body)
    expect(cleanNodeSourceValue(pSchema().footer)).toEqual(footer)
    expect(cleanNodeSourceValue(pSchema().actions)).toEqual(['确定'])

    const numEditor = await mountBl01Editor({ type: 'panel', title: 2026 as unknown as SchemaObject['title'], body: [] })
    const mNum = numEditor.manager()
    expect(fieldInput(numEditor.el, 'title').value).toBe('2026')
    await setInputValue(fieldInput(numEditor.el, 'title'), '2027')
    expect(mNum.schema.title).toBe(2027)
    expect(typeof mNum.schema.title).toBe('number')
    expect(numEditor.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-panel-title]')!.textContent).toBe('2027')
    mNum.undo()
    await flush()
    expect(mNum.schema.title).toBe(2026)

    const objTitle = { type: 'tpl', tpl: '对象标题文本' }
    const objEditor = await mountBl01Editor({ type: 'panel', title: objTitle, affixFooter: 'always', footer: ['保存'], body: '正文' })
    const mObj = objEditor.manager()
    expect(objEditor.el.querySelectorAll('[data-contract-readonly][data-field-name="title"]')).toHaveLength(1)
    expect(fieldItems(objEditor.el, 'title')).toHaveLength(0)
    expect(objEditor.el.querySelectorAll('[data-contract-readonly][data-field-name="affixFooter"]')).toHaveLength(1)
    expect(fieldItems(objEditor.el, 'affixFooter')).toHaveLength(0)
    expect(objEditor.el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-panel-footer-wrap]')!.getAttribute('data-affix')).toBe('true')
    expect(objEditor.el.querySelector('[data-editor-canvas] [data-vamis-panel-title]')!.textContent).toContain('对象标题文本')

    const titleDoc = await openReadonlySourceAndParseYaml(objEditor.el, 'title')
    expect(titleDoc.title).toEqual(objTitle)
    expect(typeof titleDoc.title).toBe('object')
    await clickSwitch(objEditor.el, 'collapsible')
    expect(mObj.schema.collapsible).toBe(true)
    expect(cleanNodeSourceValue(mObj.schema.title)).toEqual(objTitle)
    expect(mObj.schema.affixFooter).toBe('always')
    mObj.undo()
    await flush()
    expect('collapsible' in mObj.schema).toBe(false)
    expect(mObj.schema.affixFooter).toBe('always')
    expect(cleanNodeSourceValue(mObj.schema.title)).toEqual(objTitle)
  }, 30000)

  it('migrates 3 panel host events from contract with single real toast payload and host override, and verifies arrow collapse toggle plus core Panel.collapse locale switch', async () => {
    expect(PANEL_CONTRACT.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const resolved = resolveEditorEvents({ type: 'panel', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('panel')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolved.events![0].dataSchema).toEqual(PANEL_CONTRACT.events![0].dataSchema)
    expect(resolved.events![0].dataSchema).not.toBe(PANEL_CONTRACT.events![0].dataSchema)

    const menuZh = eventsForType('panel', makeTranslator('zh-CN'))
    expect(menuZh.map((e) => [e.name, e.label])).toEqual([
      ['click', '点击'],
      ['mouseenter', '鼠标移入'],
      ['mouseleave', '鼠标移出'],
    ])
    expect(new Set(menuZh.map((e) => e.name)).size).toBe(3)
    expect((menuZh[0].dataSchema as Array<{ properties: Record<string, { title?: string }> }>)[0].properties.context.title).toBe('上下文')
    expect(eventsForType('panel', makeTranslator('en-US')).map((e) => e.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])

    class PanelHostPlugin extends BasePlugin {
      rendererName = 'panel'
      events = [{ eventName: 'panelHostOnlyEvt', eventLabel: 'Panel host event' }]
    }
    class PanelEmptyPlugin extends BasePlugin {
      rendererName = 'panel'
      events: never[] = []
    }
    const plain = new EditorManager({ autoFocus: true }, { type: 'panel' })
    expect(plain.getPluginEvents('panel')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(plain.getEventContractDiagnostics()).toEqual([])
    const hostCustom = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [PanelHostPlugin] }, { type: 'panel' })
    expect(hostCustom.getPluginEvents('panel')?.map((e) => e.eventName)).toEqual(['panelHostOnlyEvt'])
    const hostEmpty = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [PanelEmptyPlugin] }, { type: 'panel' })
    expect(hostEmpty.getPluginEvents('panel')).toEqual([])

    const onEvent = {
      click: { actions: [{ actionType: 'toast', msg: 'PNL|click|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseenter: { actions: [{ actionType: 'toast', msg: 'PNL|mouseenter|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseleave: { actions: [{ actionType: 'toast', msg: 'PNL|mouseleave|${event.context.nativeEvent.type}|${event.type}' }] },
      bizPanelEvt: { actions: [{ actionType: 'toast', msg: 'BIZ-PNL' }] },
    }
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const { el, manager } = await mountBl01Editor(
      { type: 'panel', id: 'p-ev-1', title: '事件面板', collapsible: true, body: [{ type: 'tpl', tpl: 'Panel 事件体' }], onEvent },
      { vamisEnv },
    )
    const m = manager()
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
    const hostNode = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-panel]')!.closest<HTMLElement>('.vamis-node')!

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
      expect(String(notify.mock.calls.at(-1)?.[1] || '')).toBe(`PNL|${step.name}|${step.name}|${step.name}`)
      expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
      expect(m.canUndo).toBe(false)
    }

    const arrowWrap = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-panel-arrow-wrap]')!
    expect(arrowWrap.getAttribute('aria-label')).toBe('折叠')
    const beforeArrowClick = notify.mock.calls.length
    arrowWrap.click()
    await flush()
    await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(beforeArrowClick), { timeout: 3000 })
    await flush()
    expect(notify.mock.calls.length).toBe(beforeArrowClick + 1)
    expect(el.querySelector('[data-editor-canvas] [data-vamis-panel-body]')).toBeNull()
    expect(arrowWrap.getAttribute('aria-expanded')).toBe('false')
    expect(m.canUndo).toBe(false)

    arrowWrap.click()
    await flush()
    expect(el.querySelector('[data-editor-canvas] [data-vamis-panel-body]')).not.toBeNull()
    expect(m.canUndo).toBe(false)

    vamisEnv.locale = 'en-US'
    await flush()
    expect(arrowWrap.getAttribute('aria-label')).toBe('Collapse')
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
    const beforeEn = notify.mock.calls.length
    hostNode.click()
    await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(beforeEn), { timeout: 3000 })
    await flush()
    expect(notify.mock.calls.length).toBe(beforeEn + 1)
    expect(String(notify.mock.calls.at(-1)?.[1])).toBe('PNL|click|click|click')
  }, 30000)
})
