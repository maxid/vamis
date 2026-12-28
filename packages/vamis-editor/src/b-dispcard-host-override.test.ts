// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import * as ns from '@maxid-open/vamis/contracts'
import { EditorManager } from './manager'
import { resolveEditorProperties } from './property-contract'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorStyles } from './style-contract'
import './builtins'

const HOST = ['click', 'mouseenter', 'mouseleave']
const UNITS: ReadonlyArray<{ type: string; events: readonly string[]; styles: readonly string[] }> = [
  { type: 'card', events: HOST, styles: [] },
  { type: 'cards', events: ['selected', 'selectedChange', 'rowClick', 'orderChange', 'quickEditSubmit', ...HOST], styles: ['baseControlClassName'] },
  { type: 'carousel', events: ['change', ...HOST], styles: [] },
  { type: 'each', events: HOST, styles: ['baseControlClassName'] },
  { type: 'grid-nav', events: HOST, styles: [] },
  { type: 'list', events: ['itemClick', ...HOST], styles: [] },
]

describe('B-DispCard host properties/events/styles override priority and legacy fallback', () => {
  it('honors explicit host arrays and [] on resolver and EditorManager paths for all 6 canonicals', () => {
    const hostProps: ComponentPropertyContract[] = [
      { name: 'hostOnlyCardProp', labelKey: 'Host.cardProp', valueType: 'string', edit: 'auto' },
    ]
    const hostEvents = [{ eventName: 'hostCardEvent', eventLabel: 'Host card event' }]
    const hostStyles: ComponentStyleContract[] = [{ className: 'hostCardStyle', labelKey: 'Host.cardStyle' }]

    for (const unit of UNITS) {
      expect(resolveEditorProperties({ type: unit.type, getHostProperties: () => [] })).toMatchObject({
        source: 'host',
        properties: [],
      })
      expect(
        resolveEditorProperties({ type: unit.type, getHostProperties: () => hostProps }).properties.map((p) => p.name),
      ).toEqual(['hostOnlyCardProp'])
      expect(resolveEditorEvents({ type: unit.type, getHostEvents: () => [], includeGeneric: true })).toMatchObject({
        source: 'host',
        events: [],
      })
      expect(
        resolveEditorEvents({ type: unit.type, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map(
          (event) => event.eventName,
        ),
      ).toEqual(['hostCardEvent'])
      expect(resolveEditorStyles({ type: unit.type, getHostStyles: () => [] })).toMatchObject({
        source: 'host',
        styles: [],
      })
      expect(
        resolveEditorStyles({ type: unit.type, getHostStyles: () => hostStyles }).styles.map((style) => style.className),
      ).toEqual(['hostCardStyle'])
      expect(resolveEditorProperties({ type: unit.type }).source).toBe('contract')
      expect(resolveEditorEvents({ type: unit.type, includeGeneric: true }).source).toBe('contract')
      expect(
        resolveEditorEvents({ type: unit.type, includeGeneric: true }).events?.map((event) => event.eventName),
      ).toEqual([...unit.events])
      expect(resolveEditorStyles({ type: unit.type })).toMatchObject({
        source: 'contract',
        styles: expect.any(Array),
      })
      expect(resolveEditorStyles({ type: unit.type }).styles?.map((style) => style.className || '')).toEqual(
        [...unit.styles],
      )

      const manager = new EditorManager({ autoFocus: true }, { type: unit.type })
      manager.pluginProperties[unit.type] = []
      manager.pluginEvents[unit.type] = []
      manager.pluginStyles[unit.type] = []
      expect(manager.getPluginProperties(unit.type)).toEqual([])
      expect(manager.getPluginEvents(unit.type)).toEqual([])
      expect(manager.getPluginStyles(unit.type)).toEqual([])
      manager.pluginProperties[unit.type] = hostProps
      manager.pluginEvents[unit.type] = hostEvents as never
      manager.pluginStyles[unit.type] = hostStyles as never
      expect(manager.getPluginProperties(unit.type)?.map((prop) => prop.name)).toEqual(['hostOnlyCardProp'])
      expect(manager.getPluginEvents(unit.type)?.map((event) => event.eventName)).toEqual(['hostCardEvent'])
      expect(manager.getPluginStyles(unit.type)?.map((style) => style.className)).toEqual(['hostCardStyle'])
      expect(manager.getPropertyContractDiagnostics()).toEqual([])
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getEventContractDiagnostics()).toEqual([])
      expect(eventsForType(unit.type).map((event) => event.name)).toEqual([...unit.events])
    }
  })

  it('keeps submit/reset legacy fallback and other unmigrated components absent', () => {
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).events?.map((event) => event.eventName)).toEqual(HOST)
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).events?.map((event) => event.eventName)).toEqual(HOST)
    expect(ns.getComponentContract('condition-builder').status).toBe('absent')
    expect(ns.getComponentContract('crud2').status).toBe('absent')
    expect(ns.getComponentContract('card2').status).toBe('absent')
  })
})
