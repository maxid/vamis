// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import { FLEX_CONTRACT, FLEX_NON_PROPERTY_FIELDS, FLEX_PROPERTIES } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { cleanNodeSourceValue } from './node-source'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import {
  chooseSelectOption,
  fieldItems,
  flush,
  mountBl01Editor,
  openReadonlySourceAndParseYaml,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

function flexInnerRoot(el: HTMLElement): HTMLElement {
  const node = el.querySelector<HTMLElement>('[data-editor-canvas] div[style*="flex-direction"]')
  if (!node) throw new Error('Flex inner root with flex-direction style not found')
  return node
}

describe('B-L01 CCP-005 Flex real VamisEditor property and complex schema fidelity', () => {
  it('writes direction/justify via real selects without prewriting core defaults, keeps items/body/mobile complex schemas in readonly cards with YAML source and verifies mobile matchMedia merge and null/unknown preservation', async () => {
    expect(FLEX_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(['direction', 'justify', 'alignItems', 'items', 'body', 'mobile']))
    const propNames = new Set(FLEX_PROPERTIES.map((p) => p.name))
    for (const key of Object.keys(FLEX_NON_PROPERTY_FIELDS)) expect(propNames.has(key)).toBe(false)
    expect(FLEX_PROPERTIES.find((p) => p.name === 'items')).toMatchObject({ valueType: 'array', edit: 'custom' })
    expect(FLEX_PROPERTIES.find((p) => p.name === 'body')).toMatchObject({ valueType: 'schema', edit: 'custom' })
    expect(FLEX_PROPERTIES.find((p) => p.name === 'mobile')).toMatchObject({ valueType: 'object', edit: 'custom' })

    const items = [{ type: 'tpl', tpl: 'Flex 第一项', className: 'flex-child-cls' }, { type: 'button', label: '动作甲' }]
    const { el, manager } = await mountBl01Editor({ type: 'flex', items })
    const m = manager()
    expect(m.canUndo).toBe(false)
    expect('direction' in m.schema).toBe(false)
    expect('justify' in m.schema).toBe(false)

    for (const name of ['items', 'body', 'mobile']) {
      expect(el.querySelectorAll(`[data-contract-readonly][data-field-name="${name}"]`)).toHaveLength(1)
      expect(fieldItems(el, name)).toHaveLength(0)
    }

    const doc = await openReadonlySourceAndParseYaml(el, 'items')
    expect(doc.items).toEqual(items)
    expect(Array.isArray(doc.items)).toBe(true)
    expect(m.canUndo).toBe(false)

    const flexRoot = () => flexInnerRoot(el)
    expect(flexRoot().style.flexDirection).toBe('row')

    await chooseSelectOption(el, 'direction', '纵向')
    expect(m.schema.direction).toBe('column')
    expect(flexRoot().style.flexDirection).toBe('column')
    m.undo()
    await flush()
    expect('direction' in m.schema).toBe(false)
    expect(flexRoot().style.flexDirection).toBe('row')
    m.redo()
    await flush()
    expect(m.schema.direction).toBe('column')
    expect(flexRoot().style.flexDirection).toBe('column')

    await chooseSelectOption(el, 'justify', '两端对齐')
    expect(m.schema.justify).toBe('space-between')
    expect(flexRoot().style.justifyContent).toBe('space-between')
    m.undo()
    await flush()
    expect('justify' in m.schema).toBe(false)
    expect(flexRoot().style.justifyContent).toBe('center')
    m.redo()
    await flush()
    expect(m.schema.justify).toBe('space-between')
    expect(cleanNodeSourceValue(m.schema.items)).toEqual(items)

    const originalMatchMedia = window.matchMedia
    window.matchMedia = ((query: string) => ({
      matches: query === '(max-width: 767px)',
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent() { return false },
    })) as unknown as typeof window.matchMedia
    try {
      const second = await mountBl01Editor({
        type: 'flex',
        direction: 'column',
        justify: 'legacy-justify',
        items: null,
        body: { type: 'tpl', tpl: '移动覆盖体' },
        mobile: { direction: 'row-reverse' },
      })
      const m2 = second.manager()
      expect(flexInnerRoot(second.el).style.flexDirection).toBe('row-reverse')
      expect(m2.schema.direction).toBe('column')
      expect(m2.schema.justify).toBe('legacy-justify')
      expect(m2.schema.items).toBeNull()
      expect(fieldItems(second.el, 'items')).toHaveLength(0)
      expect(second.el.querySelectorAll('[data-contract-readonly][data-field-name="items"]')).toHaveLength(1)
      expect(second.el.querySelector('[data-contract-readonly][data-field-name="mobile"]')).toBeTruthy()

      await chooseSelectOption(second.el, 'direction', '横向')
      expect(m2.schema.direction).toBe('row')
      expect(m2.schema.justify).toBe('legacy-justify')
      expect(m2.schema.items).toBeNull()
      expect(cleanNodeSourceValue(m2.schema.body)).toEqual({ type: 'tpl', tpl: '移动覆盖体' })
      expect(cleanNodeSourceValue(m2.schema.mobile)).toEqual({ direction: 'row-reverse' })
      expect(flexInnerRoot(second.el).textContent).toContain('子节点集合')
      expect(m2.schema.items).toBeNull()
      m2.undo()
      await flush()
      expect(m2.schema.direction).toBe('column')
      expect(m2.schema.justify).toBe('legacy-justify')
      expect(m2.schema.items).toBeNull()
    } finally {
      window.matchMedia = originalMatchMedia
    }
  }, 30000)

  it('resolves 3 flex events from contract on menu/Manager and fires each real DOM trigger once with nativeEvent payload while honoring host override and locale switch', async () => {
    expect(FLEX_CONTRACT.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const resolved = resolveEditorEvents({ type: 'flex', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('flex')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolved.events![0].dataSchema).toEqual(FLEX_CONTRACT.events![0].dataSchema)
    expect(resolved.events![0].dataSchema).not.toBe(FLEX_CONTRACT.events![0].dataSchema)

    const menuZh = eventsForType('flex', makeTranslator('zh-CN'))
    expect(menuZh.map((e) => [e.name, e.label])).toEqual([
      ['click', '点击'],
      ['mouseenter', '鼠标移入'],
      ['mouseleave', '鼠标移出'],
    ])
    expect(new Set(menuZh.map((e) => e.name)).size).toBe(3)
    const ctxZh = (menuZh[0].dataSchema as Array<{ properties: Record<string, { title?: string }> }>)[0].properties.context
    expect(ctxZh.title).toBe('上下文')
    expect(eventsForType('flex', makeTranslator('en-US')).map((e) => e.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])

    class FlexHostPlugin extends BasePlugin {
      rendererName = 'flex'
      events = [{ eventName: 'flexHostOnlyEvt', eventLabel: 'Flex host event' }]
    }
    class FlexEmptyPlugin extends BasePlugin {
      rendererName = 'flex'
      events: never[] = []
    }
    const plain = new EditorManager({ autoFocus: true }, { type: 'flex' })
    expect(plain.getPluginEvents('flex')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(plain.getEventContractDiagnostics()).toEqual([])
    const hostCustom = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [FlexHostPlugin] }, { type: 'flex' })
    expect(hostCustom.getPluginEvents('flex')?.map((e) => e.eventName)).toEqual(['flexHostOnlyEvt'])
    const hostEmpty = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [FlexEmptyPlugin] }, { type: 'flex' })
    expect(hostEmpty.getPluginEvents('flex')).toEqual([])

    const onEvent = {
      click: { actions: [{ actionType: 'toast', msg: 'F|click|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseenter: { actions: [{ actionType: 'toast', msg: 'F|mouseenter|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseleave: { actions: [{ actionType: 'toast', msg: 'F|mouseleave|${event.context.nativeEvent.type}|${event.type}' }] },
      bizFlexEvt: { actions: [{ actionType: 'toast', msg: 'BIZ-FLEX' }] },
    }
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const { el, manager } = await mountBl01Editor(
      { type: 'flex', id: 'f-ev-1', items: [{ type: 'tpl', tpl: 'Flex 事件内容' }], onEvent },
      { vamisEnv },
    )
    const m = manager()
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect(cleanNodeSourceValue(m.schema.onEvent)).toEqual(onEvent)
    const hostNode = flexInnerRoot(el).closest<HTMLElement>('.vamis-node')!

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
      expect(String(notify.mock.calls.at(-1)?.[1] || '')).toBe(`F|${step.name}|${step.name}|${step.name}`)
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
    expect(String(notify.mock.calls.at(-1)?.[1])).toBe('F|click|click|click')
  }, 30000)
})
