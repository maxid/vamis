// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import * as ns from '@maxid-open/vamis/contracts'
import { EditorManager } from './manager'
import { resolveEditorProperties } from './property-contract'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorStyles } from './style-contract'
import './builtins'

const UNITS: ReadonlyArray<{ type: string; events: readonly string[] }> = [
  { type: 'alert', events: ['click', 'mouseenter', 'mouseleave', 'close'] },
  { type: 'spinner', events: ['click', 'mouseenter', 'mouseleave'] },
  { type: 'avatar', events: ['click', 'mouseenter', 'mouseleave'] },
  { type: 'toast', events: [] },
  { type: 'badge', events: [] },
]

describe('B-Feed1 host properties/events/styles override priority and legacy fallback', () => {
  it('honors explicit host arrays and [] on resolver and EditorManager paths for all 5 canonicals', () => {
    const hostProps: ComponentPropertyContract[] = [
      { name: 'hostOnlyFeedProp', labelKey: 'Host.feedProp', valueType: 'string', edit: 'auto' },
    ]
    const hostEvents = [{ eventName: 'hostFeedEvent', eventLabel: 'Host feed event' }]
    const hostStyles: ComponentStyleContract[] = [{ className: 'hostFeedStyle', labelKey: 'Host.feedStyle' }]

    for (const unit of UNITS) {
      expect(resolveEditorProperties({ type: unit.type, getHostProperties: () => [] })).toMatchObject({
        source: 'host',
        properties: [],
      })
      expect(
        resolveEditorProperties({ type: unit.type, getHostProperties: () => hostProps }).properties.map((p) => p.name),
      ).toEqual(['hostOnlyFeedProp'])
      expect(resolveEditorEvents({ type: unit.type, getHostEvents: () => [], includeGeneric: true })).toMatchObject({
        source: 'host',
        events: [],
      })
      expect(
        resolveEditorEvents({ type: unit.type, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map(
          (event) => event.eventName,
        ),
      ).toEqual(['hostFeedEvent'])
      expect(resolveEditorStyles({ type: unit.type, getHostStyles: () => [] })).toMatchObject({
        source: 'host',
        styles: [],
      })
      expect(
        resolveEditorStyles({ type: unit.type, getHostStyles: () => hostStyles }).styles.map((style) => style.className),
      ).toEqual(['hostFeedStyle'])
      expect(resolveEditorProperties({ type: unit.type }).source).toBe('contract')
      expect(resolveEditorEvents({ type: unit.type, includeGeneric: true }).source).toBe('contract')
      expect(
        resolveEditorEvents({ type: unit.type, includeGeneric: true }).events?.map((event) => event.eventName),
      ).toEqual([...unit.events])
      expect(resolveEditorStyles({ type: unit.type }).source).toBe('contract')
      expect(resolveEditorStyles({ type: unit.type }).styles).toEqual([])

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
      expect(manager.getPluginProperties(unit.type)?.map((prop) => prop.name)).toEqual(['hostOnlyFeedProp'])
      expect(manager.getPluginEvents(unit.type)?.map((event) => event.eventName)).toEqual(['hostFeedEvent'])
      expect(manager.getPluginStyles(unit.type)?.map((style) => style.className)).toEqual(['hostFeedStyle'])
      expect(manager.getPropertyContractDiagnostics()).toEqual([])
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getEventContractDiagnostics()).toEqual([])
      expect(eventsForType(unit.type).map((event) => event.name)).toEqual([...unit.events])
    }
  })

  it('keeps submit/reset legacy fallback and other unmigrated components absent', () => {
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).source).toBe('generic')
    expect(ns.getComponentContract('condition-builder').status).toBe('absent')
    expect(ns.getComponentContract('crud2').status).toBe('absent')
    expect(ns.getComponentContract('condition-builder').status).toBe('absent')
  })
})
