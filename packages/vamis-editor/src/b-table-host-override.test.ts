import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { EditorManager } from './manager'
import { resolveEditorProperties } from './property-contract'
import { BUILTIN_PLUGIN_EVENTS, eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorStyles } from './style-contract'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import './builtins'

const TYPES = ['table', 'table2', 'table-view'] as const

describe('B-TABLE host properties/events/styles override priority', () => {
  it('honors host explicit arrays and [] on resolvers and Manager for all 3 canonicals', () => {
    const hostProps: ComponentPropertyContract[] = [
      { name: 'hostOnlyTable', labelKey: 'Host.tableProp', valueType: 'string', edit: 'auto' },
    ]
    const hostEvents = [{ eventName: 'hostEvtTable', eventLabel: 'Host event table' }]
    const hostStyles: ComponentStyleContract[] = [{ className: 'hostStyleTable', labelKey: 'Host.styleTable' }]

    for (const type of TYPES) {
      expect(getComponentContract(type)).toMatchObject({ status: 'found', canonicalType: type })
      expect(hasDedicatedPanel(type)).toBe(true)

      expect(resolveEditorProperties({ type, getHostProperties: () => [] })).toMatchObject({
        source: 'host',
        properties: [],
      })
      expect(
        resolveEditorProperties({ type, getHostProperties: () => hostProps }).properties.map((p) => p.name),
      ).toEqual(['hostOnlyTable'])
      expect(resolveEditorEvents({ type, getHostEvents: () => [], includeGeneric: true })).toMatchObject({
        source: 'host',
        events: [],
      })
      expect(
        resolveEditorEvents({ type, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map(
          (e) => e.eventName,
        ),
      ).toEqual(['hostEvtTable'])
      expect(resolveEditorStyles({ type, getHostStyles: () => [] })).toMatchObject({
        source: 'host',
        styles: [],
      })
      expect(resolveEditorStyles({ type, getHostStyles: () => hostStyles }).styles.map((s) => s.className)).toEqual([
        'hostStyleTable',
      ])

      const m = new EditorManager({ autoFocus: true }, { type })
      m.pluginProperties[type] = []
      m.pluginEvents[type] = []
      m.pluginStyles[type] = []
      expect(m.getPluginProperties(type)).toEqual([])
      expect(m.getPluginEvents(type)).toEqual([])
      expect(m.getPluginStyles(type)).toEqual([])

      m.pluginProperties[type] = hostProps
      m.pluginEvents[type] = hostEvents as never
      m.pluginStyles[type] = hostStyles as never
      expect(m.getPluginProperties(type)?.map((p) => p.name)).toEqual(['hostOnlyTable'])
      expect(m.getPluginEvents(type)?.map((e) => e.eventName)).toEqual(['hostEvtTable'])
      expect(m.getPluginStyles(type)?.map((s) => s.className)).toEqual(['hostStyleTable'])
      expect(m.getPropertyContractDiagnostics()).toEqual([])
      expect(m.getStyleContractDiagnostics()).toEqual([])
      expect(m.getEventContractDiagnostics()).toEqual([])
      expect(type in BUILTIN_PLUGIN_EVENTS).toBe(false)
    }

    // Non-target fallbacks remain intact.
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'crud', includeGeneric: false }).source).toBe('contract')
    expect(eventsForType('submit').length).toBeGreaterThan(0)
    expect(getComponentContract('crud2').status).toBe('absent')
    expect(getComponentContract('condition-builder').status).toBe('absent')
    expect(buildPanelBody('cascader-select')).toBeUndefined()
  })
})
