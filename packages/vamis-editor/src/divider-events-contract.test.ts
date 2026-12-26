import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import { makeTranslator } from '@maxid-open/vamis-core'
import { DIVIDER_CONTRACT } from '@maxid-open/vamis/contracts'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import { BasePlugin } from './plugin'
import './builtins'

registerRenderer({ type: 'divider', name: 'Divider', component: { name: 'DividerEventStub' } })

describe('P-DIV Divider events contract resolution', () => {
  it('resolves divider events from contract (never generic fallback) with unique menu items, localized labels and dataSchema', () => {
    const resolved = resolveEditorEvents({ type: 'divider', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.canonicalType).toBe('divider')
    expect(resolved.diagnostics).toEqual([])
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolved.events?.[0]).toMatchObject({
      eventLabel: 'Divider.event.click',
      description: 'Divider.event.click.description',
      defaultShow: true,
    })

    const menuZh = eventsForType('divider', makeTranslator('zh-CN'))
    expect(menuZh.map((e) => [e.name, e.label])).toEqual([
      ['click', '点击'],
      ['mouseenter', '鼠标移入'],
      ['mouseleave', '鼠标移出'],
    ])
    expect(new Set(menuZh.map((e) => e.name)).size).toBe(3)
    expect(resolved.events![0].dataSchema).toEqual(DIVIDER_CONTRACT.events![0].dataSchema)
    const dsZh = Array.isArray(menuZh[0].dataSchema) ? menuZh[0].dataSchema : []
    const contextProp = (dsZh[0] as { properties: Record<string, { title?: string; properties?: Record<string, { title?: string }> }> }).properties.context
    expect(contextProp.title).toBe('上下文')
    expect(contextProp.properties?.nativeEvent.title).toBe('鼠标事件对象')

    const menuEn = eventsForType('divider', makeTranslator('en-US'))
    expect(menuEn.map((e) => [e.name, e.label])).toEqual([
      ['click', 'Click'],
      ['mouseenter', 'Mouse enter'],
      ['mouseleave', 'Mouse leave'],
    ])
    const dsEn = Array.isArray(menuEn[0].dataSchema) ? menuEn[0].dataSchema : []
    expect((dsEn[0] as { properties: Record<string, { title?: string }> }).properties.context.title).toBe('Context')
  })

  it('keeps Manager.getPluginEvents on contract source and respects host explicit events or [] override', () => {
    class DividerHostEventPlugin extends BasePlugin {
      rendererName = 'divider'
      events = [{ eventName: 'hostOnlyDividerEvt', eventLabel: 'Host divider event' }]
    }
    class DividerEmptyEventsPlugin extends BasePlugin {
      rendererName = 'divider'
      events: never[] = []
    }

    const plain = new EditorManager({ autoFocus: true }, { type: 'divider' })
    expect(plain.getPluginEvents('divider')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(plain.getEventContractDiagnostics()).toEqual([])
    expect(resolveEditorEvents({ type: 'divider', includeGeneric: false }).source).toBe('contract')

    const host = new EditorManager(
      { autoFocus: false, disableBultinPlugin: true, plugins: [DividerHostEventPlugin] },
      { type: 'divider' },
    )
    expect(host.getPluginEvents('divider')?.map((e) => e.eventName)).toEqual(['hostOnlyDividerEvt'])

    const hostEmpty = new EditorManager(
      { autoFocus: false, disableBultinPlugin: true, plugins: [DividerEmptyEventsPlugin] },
      { type: 'divider' },
    )
    expect(hostEmpty.getPluginEvents('divider')).toEqual([])
    expect(eventsForType('divider').map((e) => e.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
  })

  it('generalizes only canonical self keys so submit/reset action aliases keep baseline generic fallbacks', () => {
    for (const type of ['submit', 'reset']) {
      const resolved = resolveEditorEvents({ type, includeGeneric: true })
      expect(resolved.source).not.toBe('contract')
      expect(['legacy', 'generic']).toContain(resolved.source)
      expect(resolved.canonicalType).toBeUndefined()
    }
    expect(eventsForType('reset')[0]).toEqual({ name: 'click', label: '点击', description: '点击时触发' })
  })
})
