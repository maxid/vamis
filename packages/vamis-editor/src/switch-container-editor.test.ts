// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import { SWITCH_CONTAINER_CONTRACT } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import { cleanNodeSourceValue } from './node-source'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import { flush, mountBl01Editor } from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L01 CCP-015 SwitchContainer events and first-match item runtime', () => {
  it('migrates 3 host events from contract with single real toast payload and host override, and renders only first visibleOn match item body with disabled prop forwarding', async () => {
    expect(SWITCH_CONTAINER_CONTRACT.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const resolved = resolveEditorEvents({ type: 'switch-container', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('switch-container')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolved.events![0].dataSchema).toEqual(SWITCH_CONTAINER_CONTRACT.events![0].dataSchema)
    expect(resolved.events![0].dataSchema).not.toBe(SWITCH_CONTAINER_CONTRACT.events![0].dataSchema)

    const menuZh = eventsForType('switch-container', makeTranslator('zh-CN'))
    expect(menuZh.map((e) => [e.name, e.label])).toEqual([
      ['click', '点击'],
      ['mouseenter', '鼠标移入'],
      ['mouseleave', '鼠标移出'],
    ])
    expect(new Set(menuZh.map((e) => e.name)).size).toBe(3)
    expect((menuZh[0].dataSchema as Array<{ properties: Record<string, { title?: string }> }>)[0].properties.context.title).toBe('上下文')
    expect(eventsForType('switch-container', makeTranslator('en-US')).map((e) => e.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])

    class ScHostPlugin extends BasePlugin {
      rendererName = 'switch-container'
      events = [{ eventName: 'scHostOnlyEvt', eventLabel: 'SC host event' }]
    }
    class ScEmptyPlugin extends BasePlugin {
      rendererName = 'switch-container'
      events: never[] = []
    }
    const plain = new EditorManager({ autoFocus: true }, { type: 'switch-container' })
    expect(plain.getPluginEvents('switch-container')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(plain.getEventContractDiagnostics()).toEqual([])
    const hostCustom = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [ScHostPlugin] }, { type: 'switch-container' })
    expect(hostCustom.getPluginEvents('switch-container')?.map((e) => e.eventName)).toEqual(['scHostOnlyEvt'])
    const hostEmpty = new EditorManager({ autoFocus: false, disableBultinPlugin: true, plugins: [ScEmptyPlugin] }, { type: 'switch-container' })
    expect(hostEmpty.getPluginEvents('switch-container')).toEqual([])

    const onEvent = {
      click: { actions: [{ actionType: 'toast', msg: 'S|click|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseenter: { actions: [{ actionType: 'toast', msg: 'S|mouseenter|${event.context.nativeEvent.type}|${event.type}' }] },
      mouseleave: { actions: [{ actionType: 'toast', msg: 'S|mouseleave|${event.context.nativeEvent.type}|${event.type}' }] },
      bizScEvt: { actions: [{ actionType: 'toast', msg: 'BIZ-SC' }] },
    }
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'page',
        data: { step: 2 },
        body: [
          {
            type: 'switch-container',
            id: 'sc-ev-1',
            disabled: true,
            items: [
              { title: '状态零', visibleOn: 'step === 1', body: [{ type: 'tpl', tpl: '第一状态不应显示' }] },
              { title: '状态一', visibleOn: 'step === 2', body: [{ type: 'input-text', name: 'scInput', label: '命中状态输入' }] },
              { title: '状态二', visibleOn: 'step === 2', body: [{ type: 'tpl', tpl: '同命中不应显示' }] },
            ],
            onEvent,
          },
        ],
      },
      { vamisEnv },
    )
    const m = manager()
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect(m.getPluginEvents('switch-container')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const scInner = el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-switch-container]')!
    expect(scInner).toBeTruthy()
    const bodyBox = scInner.querySelector<HTMLElement>('.vamis-switch-container__body')!
    expect(bodyBox.textContent).toContain('命中状态输入')
    expect(bodyBox.textContent).not.toContain('第一状态不应显示')
    expect(bodyBox.textContent).not.toContain('同命中不应显示')
    const innerInput = bodyBox.querySelector<HTMLInputElement>('input')!
    expect(innerInput.disabled).toBe(true)

    const hostNode = scInner.closest<HTMLElement>('.vamis-node')!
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
      expect(String(notify.mock.calls.at(-1)?.[1] || '')).toBe(`S|${step.name}|${step.name}|${step.name}`)
      expect(cleanNodeSourceValue((m.schema.body as SchemaObject[])[0].onEvent)).toEqual(onEvent)
      expect(m.canUndo).toBe(false)
    }

    vamisEnv.locale = 'en-US'
    await flush()
    expect(cleanNodeSourceValue((m.schema.body as SchemaObject[])[0].onEvent)).toEqual(onEvent)
    const beforeEn = notify.mock.calls.length
    hostNode.click()
    await vi.waitFor(() => expect(notify.mock.calls.length).toBeGreaterThan(beforeEn), { timeout: 3000 })
    await flush()
    expect(notify.mock.calls.length).toBe(beforeEn + 1)
    expect(String(notify.mock.calls.at(-1)?.[1])).toBe('S|click|click|click')
  }, 30000)
})
