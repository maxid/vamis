import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import { EditorManager } from './manager'
import { resolveEditorProperties } from './property-contract'
import { BUILTIN_PLUGIN_EVENTS, eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorStyles } from './style-contract'
import { hasDedicatedPanel, buildPanelBody } from './panel-metadata'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import './builtins'

const SEVEN = [
  'picker',
  'input-city',
  'input-tree',
  'tree-select',
  'nested-select',
  'chained-select',
  'location-picker',
]

describe('B-Opt2 host properties/events/styles override priority and untouched boundaries', () => {
  it('honors host explicit arrays and [] on resolvers and Manager for all 7 canonicals', () => {
    const hostProps: ComponentPropertyContract[] = [
      { name: 'hostOnlyOpt2', labelKey: 'Host.opt2Prop', valueType: 'string', edit: 'auto' },
    ]
    const hostEvents = [{ eventName: 'hostEvtOpt2', eventLabel: 'Host event opt2' }]
    const hostStyles: ComponentStyleContract[] = [{ className: 'hostStyleOpt2', labelKey: 'Host.styleOpt2' }]

    for (const type of SEVEN) {
      expect(getComponentContract(type)).toMatchObject({ status: 'found', canonicalType: type })
      expect(hasDedicatedPanel(type)).toBe(true)

      expect(resolveEditorProperties({ type, getHostProperties: () => [] })).toMatchObject({ source: 'host', properties: [] })
      expect(resolveEditorProperties({ type, getHostProperties: () => hostProps }).properties.map((p) => p.name)).toEqual(['hostOnlyOpt2'])
      expect(resolveEditorEvents({ type, getHostEvents: () => [], includeGeneric: true })).toMatchObject({ source: 'host', events: [] })
      expect(resolveEditorEvents({ type, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map((e) => e.eventName)).toEqual(['hostEvtOpt2'])
      expect(resolveEditorStyles({ type, getHostStyles: () => [] })).toMatchObject({ source: 'host', styles: [] })
      expect(resolveEditorStyles({ type, getHostStyles: () => hostStyles }).styles.map((s) => s.className)).toEqual(['hostStyleOpt2'])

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
      expect(m.getPluginProperties(type)?.map((p) => p.name)).toEqual(['hostOnlyOpt2'])
      expect(m.getPluginEvents(type)?.map((e) => e.eventName)).toEqual(['hostEvtOpt2'])
      expect(m.getPluginStyles(type)?.map((s) => s.className)).toEqual(['hostStyleOpt2'])
      expect(m.getPropertyContractDiagnostics()).toEqual([])
      expect(m.getStyleContractDiagnostics()).toEqual([])
      expect(m.getEventContractDiagnostics()).toEqual([])

      expect(type in BUILTIN_PLUGIN_EVENTS).toBe(false)
    }

    // legacy fallback and non-migrated cascader-select unchanged
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolveEditorEvents({ type: 'crud', includeGeneric: false }).source).toBe('contract')
    expect(resolveEditorEvents({ type: 'page', includeGeneric: false }).source).toBe('contract')
    expect(eventsForType('submit').length).toBeGreaterThan(0)
    expect(resolveEditorEvents({ type: 'cascader-select', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'cascader-select', includeGeneric: false }).source).toBe('none')
    expect(buildPanelBody('cascader-select')).toBeUndefined()
    expect(getComponentContract('crud2').status).toBe('absent')
  })
})
