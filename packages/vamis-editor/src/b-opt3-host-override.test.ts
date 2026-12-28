import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { EditorManager } from './manager'
import { resolveEditorProperties } from './property-contract'
import { BUILTIN_PLUGIN_EVENTS, eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorStyles } from './style-contract'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import './builtins'

const FOUR = ['transfer', 'transfer-picker', 'tabs-transfer', 'tabs-transfer-picker']

describe('B-Opt3 host properties/events/styles override priority and non-target fallbacks', () => {
  it('honors host explicit arrays and [] on resolvers and Manager for all 4 canonicals and keeps legacy fallback', () => {
    const hostProps: ComponentPropertyContract[] = [{ name: 'hostOnlyOpt3', labelKey: 'Host.opt3Prop', valueType: 'string', edit: 'auto' }]
    const hostEvents = [{ eventName: 'hostEvtOpt3', eventLabel: 'Host event opt3' }]
    const hostStyles: ComponentStyleContract[] = [{ className: 'hostStyleOpt3', labelKey: 'Host.styleOpt3' }]

    for (const type of FOUR) {
      expect(getComponentContract(type)).toMatchObject({ status: 'found', canonicalType: type })
      expect(hasDedicatedPanel(type)).toBe(true)

      expect(resolveEditorProperties({ type, getHostProperties: () => [] })).toMatchObject({ source: 'host', properties: [] })
      expect(resolveEditorProperties({ type, getHostProperties: () => hostProps }).properties.map((p) => p.name)).toEqual(['hostOnlyOpt3'])
      expect(resolveEditorEvents({ type, getHostEvents: () => [], includeGeneric: true })).toMatchObject({ source: 'host', events: [] })
      expect(resolveEditorEvents({ type, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map((e) => e.eventName)).toEqual(['hostEvtOpt3'])
      expect(resolveEditorStyles({ type, getHostStyles: () => [] })).toMatchObject({ source: 'host', styles: [] })
      expect(resolveEditorStyles({ type, getHostStyles: () => hostStyles }).styles.map((s) => s.className)).toEqual(['hostStyleOpt3'])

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
      expect(m.getPluginProperties(type)?.map((p) => p.name)).toEqual(['hostOnlyOpt3'])
      expect(m.getPluginEvents(type)?.map((e) => e.eventName)).toEqual(['hostEvtOpt3'])
      expect(m.getPluginStyles(type)?.map((s) => s.className)).toEqual(['hostStyleOpt3'])
      expect(m.getPropertyContractDiagnostics()).toEqual([])
      expect(m.getStyleContractDiagnostics()).toEqual([])
      expect(m.getEventContractDiagnostics()).toEqual([])
      expect(type in BUILTIN_PLUGIN_EVENTS).toBe(false)
    }

    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolveEditorEvents({ type: 'crud', includeGeneric: false }).source).toBe('contract')
    expect(resolveEditorEvents({ type: 'page', includeGeneric: false }).source).toBe('contract')
    expect(eventsForType('submit').length).toBeGreaterThan(0)
    expect(getComponentContract('crud2').status).toBe('absent')
    expect(getComponentContract('condition-builder').status).toBe('absent')
    expect(getComponentContract('cascader-select').status).toBe('absent')
    expect(buildPanelBody('cascader-select')).toBeUndefined()
  })
})
