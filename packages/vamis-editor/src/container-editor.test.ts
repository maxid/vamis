// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import { CONTAINER_CONTRACT, CONTAINER_NON_PROPERTY_FIELDS, CONTAINER_PROPERTIES } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { cleanNodeSourceValue } from './node-source'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import {
  clickSwitch,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  openReadonlySourceAndParseYaml,
  setInputValue,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L01 CCP-002 Container real VamisEditor property writeback and complex body fidelity', () => {
  it('edits wrapperComponent via real input with tag/fallback/empty-string/undo and keeps body schema/array and null values unstringified with source entry', async () => {
    expect(CONTAINER_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(['wrapperComponent', 'body']))
    const propNames = new Set(CONTAINER_PROPERTIES.map((p) => p.name))
    for (const key of Object.keys(CONTAINER_NON_PROPERTY_FIELDS)) expect(propNames.has(key)).toBe(false)

    const bodyArray = [
      { type: 'tpl', tpl: '第一段', className: 'keep-child-cls' },
      { type: 'input-text', name: 'innerField', label: '内层标签' },
    ]
    const initial: SchemaObject = { type: 'container', id: 'c-box-1', body: bodyArray }
    const { el, manager } = await mountBl01Editor(initial)
    const m = manager()
    expect(m.canUndo).toBe(false)
    expect(JSON.stringify(cleanNodeSourceValue(m.schema))).toBe(JSON.stringify(initial))

    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="body"]')).toHaveLength(1)
    expect(fieldItems(el, 'body')).toHaveLength(0)
    expect(el.querySelector('[data-contract-readonly][data-field-name="body"]')!.textContent).not.toContain('第一段')

    const bodyBox = () => el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-container-body')!
    expect(bodyBox()).toBeTruthy()
    expect(bodyBox().textContent).toContain('第一段')

    await setInputValue(fieldInput(el, 'wrapperComponent'), 'section')
    expect(m.schema.wrapperComponent).toBe('section')
    expect(bodyBox().parentElement?.tagName.toLowerCase()).toBe('section')
    expect(m.canUndo).toBe(true)
    m.undo()
    await flush()
    expect('wrapperComponent' in m.schema).toBe(false)
    expect(bodyBox().parentElement?.tagName.toLowerCase()).toBe('div')
    m.redo()
    await flush()
    expect(m.schema.wrapperComponent).toBe('section')

    await setInputValue(fieldInput(el, 'wrapperComponent'), 'not-a-safe-tag')
    expect(m.schema.wrapperComponent).toBe('not-a-safe-tag')
    expect(bodyBox().parentElement?.tagName.toLowerCase()).toBe('div')
    m.undo()
    await flush()
    expect(m.schema.wrapperComponent).toBe('section')

    await setInputValue(fieldInput(el, 'wrapperComponent'), '')
    expect(m.schema.wrapperComponent).toBe('')
    expect('wrapperComponent' in m.schema).toBe(true)
    expect(bodyBox()).toBeTruthy()
    m.undo()
    await flush()
    expect(m.schema.wrapperComponent).toBe('section')
    expect(cleanNodeSourceValue(m.schema.body)).toEqual(bodyArray)

    const visSwitch = el.querySelector<HTMLInputElement>('.vamis-editor-right-panel .vamis-form-item[data-name="visible"] input.vamis-switch__input')
    expect(visSwitch).toBeTruthy()
    expect(visSwitch!.checked).toBe(true)
    await clickSwitch(el, 'visible')
    expect(m.schema.visible).toBe(false)
    m.undo()
    await flush()
    expect('visible' in m.schema).toBe(false)
    expect(JSON.stringify(cleanNodeSourceValue(m.schema.body))).toBe(JSON.stringify(bodyArray))

    const singleBody: SchemaObject = { type: 'tpl', tpl: '单对象内容' }
    const second = await mountBl01Editor({ type: 'container', wrapperComponent: null, body: singleBody })
    const m2 = second.manager()
    expect(m2.canUndo).toBe(false)
    expect(fieldItems(second.el, 'wrapperComponent')).toHaveLength(0)
    expect(second.el.querySelectorAll('[data-contract-readonly][data-field-name="wrapperComponent"]')).toHaveLength(1)
    expect(second.el.querySelectorAll('[data-contract-readonly][data-field-name="body"]')).toHaveLength(1)
    expect(m2.schema.wrapperComponent).toBeNull()
    expect(cleanNodeSourceValue(m2.schema.body)).toEqual(singleBody)

    const doc = await openReadonlySourceAndParseYaml(second.el, 'body')
    expect(doc.body).toEqual(singleBody)
    expect(typeof doc.body).toBe('object')
    expect(Array.isArray(doc.body)).toBe(false)
    expect(m2.canUndo).toBe(false)
    expect(m2.schema.wrapperComponent).toBeNull()
  }, 30000)

  it('migrates 3 host events from contract to menu/Manager with real toast once per user trigger, nativeEvent payload, host override and stable keys across locale switch', async () => {
    expect(CONTAINER_CONTRACT.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const resolved = resolveEditorEvents({ type: 'container', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('container')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolved.events![0].dataSchema).toEqual(CONTAINER_CONTRACT.events![0].dataSchema)
    expect(resolved.events![0].dataSchema).not.toBe(CONTAINER_CONTRACT.events![0].dataSchema)

    const menuZh = eventsForType('container', makeTranslator('zh-CN'))
    expect(menuZh.map((e) => [e.name, e.label])).toEqual([
      ['click', '点击'],
      ['mouseenter', '鼠标移入'],
      ['mouseleave', '鼠标移出'],
    ])
    expect(new Set(menuZh.map((e) => e.name)).size).toBe(3)
    const ctxZh = (menuZh[0].dataSchema as Array<{ properties: Record<string, { title?: string }> }>)[0].properties.context
    expect(ctxZh.title).toBe('上下文')
    const menuEn = eventsForType('container', makeTranslator('en-US'))
    expect(menuEn.map((e) => [e.name, e.label])).toEqual([
      ['click', 'Click'],
      ['mouseenter', 'Mouse enter'],
      ['mouseleave', 'Mouse leave'],
    ])
    const ctxEn = (menuEn[0].dataSchema as Array<{ properties: Record<string, { title?: string }> }>)[0].properties.context
    expect(ctxEn.title).toBe('Context')

    class HostEvtPlugin extends BasePlugin {
      rendererName = 'container'
      events = [{ eventName: 'hostOnlyContainerEvt', eventLabel: 'Host evt' }]
    }
    class EmptyEvtPlugin extends BasePlugin {
      rendererName = 'container'
      events: never[] = []
    }
    const plain = new EditorManager({ autoFocus: true }, { type: 'container' })
    expect(plain.getPluginEvents('container')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const hostCustom = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [HostEvtPlugin] }, { type: 'container' })
    expect(hostCustom.getPluginEvents('container')?.map((e) => e.eventName)).toEqual(['hostOnlyContainerEvt'])
    const hostEmpty = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [EmptyEvtPlugin] }, { type: 'container' })
    expect(hostEmpty.getPluginEvents('container')).toEqual([])

    const onEvent = {
      click: { actions: [{ actionType: 'toast', msg: 'click|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseenter: { actions: [{ actionType: 'toast', msg: 'mouseenter|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseleave: { actions: [{ actionType: 'toast', msg: 'mouseleave|${event.context.nativeEvent.type}|${event.type}' }] },
      bizCustomContainerEvt: { actions: [{ actionType: 'toast', msg: 'BIZ-KEEP' }] },
    }
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const { el, manager } = await mountBl01Editor({ type: 'container', id: 'c-ev-1', body: [{ type: 'tpl', tpl: '事件内容' }], onEvent }, { vamisEnv })
    const m = manager()
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
    const root = el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-container-body')!.closest<HTMLElement>('.vamis-node')!

    const steps = [
      { name: 'click', fire: () => root.click() },
      { name: 'mouseenter', fire: () => root.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true })) },
      { name: 'mouseleave', fire: () => root.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true })) },
    ]
    for (const step of steps) {
      const before = notify.mock.calls.length
      step.fire()
      await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(before), { timeout: 3000 })
      await new Promise((r) => setTimeout(r, 60))
      await flush()
      expect(notify.mock.calls.length, `${step.name} fires once`).toBe(before + 1)
      expect(String(notify.mock.calls.at(-1)?.[1] || '')).toBe(`${step.name}|${step.name}|${step.name}`)
      expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
      expect(m.canUndo).toBe(false)
    }

    vamisEnv.locale = 'en-US'
    await flush()
    expect(eventsForType('container', makeTranslator('en-US')).map((e) => e.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
    const beforeEn = notify.mock.calls.length
    root.click()
    await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(beforeEn), { timeout: 3000 })
    await flush()
    expect(notify.mock.calls.length).toBe(beforeEn + 1)
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
  }, 30000)
})
