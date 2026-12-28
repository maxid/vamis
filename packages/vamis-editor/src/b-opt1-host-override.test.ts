import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import { EditorManager } from './manager'
import { resolveEditorProperties } from './property-contract'
import { BUILTIN_PLUGIN_EVENTS, eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorStyles } from './style-contract'
import { hasDedicatedPanel, buildPanelBody } from './panel-metadata'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import './builtins'

const EIGHT = [
  'select',
  'checkboxes',
  'radios',
  'button-group-select',
  'list-select',
  'chart-radios',
  'input-tag',
  'matrix-checkboxes',
]

describe('B-Opt1 host properties/events/styles override priority and legacy fallback preservation', () => {
  it('honors host explicit arrays and [] on resolvers and Manager for all 8 canonicals plus multi-select inheritance', () => {
    const hostProps: ComponentPropertyContract[] = [
      { name: 'hostOnlyOpt1', labelKey: 'Host.opt1Prop', valueType: 'string', edit: 'auto' },
    ]
    const hostEvents = [{ eventName: 'hostEvtOpt1', eventLabel: 'Host event opt1' }]
    const hostStyles: ComponentStyleContract[] = [{ className: 'hostStyleOpt1', labelKey: 'Host.styleOpt1' }]

    for (const type of [...EIGHT, 'multi-select']) {
      expect(resolveEditorProperties({ type, getHostProperties: () => [] })).toMatchObject({ source: 'host', properties: [] })
      expect(resolveEditorProperties({ type, getHostProperties: () => hostProps }).properties.map((p) => p.name)).toEqual(['hostOnlyOpt1'])
      expect(resolveEditorEvents({ type, getHostEvents: () => [], includeGeneric: true })).toMatchObject({ source: 'host', events: [] })
      expect(resolveEditorEvents({ type, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map((e) => e.eventName)).toEqual(['hostEvtOpt1'])
      expect(resolveEditorStyles({ type, getHostStyles: () => [] })).toMatchObject({ source: 'host', styles: [] })
      expect(resolveEditorStyles({ type, getHostStyles: () => hostStyles }).styles.map((s) => s.className)).toEqual(['hostStyleOpt1'])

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
      expect(m.getPluginProperties(type)?.map((p) => p.name)).toEqual(['hostOnlyOpt1'])
      expect(m.getPluginEvents(type)?.map((e) => e.eventName)).toEqual(['hostEvtOpt1'])
      expect(m.getPluginStyles(type)?.map((s) => s.className)).toEqual(['hostStyleOpt1'])
      expect(m.getPropertyContractDiagnostics()).toEqual([])
      expect(m.getStyleContractDiagnostics()).toEqual([])
      expect(m.getEventContractDiagnostics()).toEqual([])

      expect(type in BUILTIN_PLUGIN_EVENTS).toBe(false)
    }

    // multi-select inherits canonical select host properties/events/styles when requested alias host entry absent
    const inhM = new EditorManager({ autoFocus: true }, { type: 'multi-select' })
    inhM.pluginProperties.select = hostProps
    inhM.pluginEvents.select = hostEvents as never
    expect(inhM.getPluginProperties('multi-select')?.map((p) => p.name)).toEqual(['hostOnlyOpt1'])
    expect(inhM.getPluginEvents('multi-select')?.map((e) => e.eventName)).toEqual(['hostEvtOpt1'])

    // legacy submit/reset, migrated crud/page contract and B-Opt2/B-Opt3 non-migration boundaries untouched
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolveEditorEvents({ type: 'crud', includeGeneric: false }).source).toBe('contract')
    expect(resolveEditorEvents({ type: 'crud', includeGeneric: false }).events?.length).toBeGreaterThan(0)
    expect(resolveEditorEvents({ type: 'page', includeGeneric: false }).source).toBe('contract')
    expect(eventsForType('submit').length).toBeGreaterThan(0)
    // B-Opt2/B-Opt3 migrated types are now found with dedicated panels (covered in their host-override tests);
    // only genuinely non-migrated types stay in this absent check.
    const nonMigratedDedicated: Record<string, boolean> = { crud2: false, 'cascader-select': false }
    for (const [t, ded] of Object.entries(nonMigratedDedicated)) {
      expect(hasDedicatedPanel(t), t).toBe(ded)
      expect(getComponentContract(t).status, t).toBe('absent')
      if (!ded) expect(buildPanelBody(t)).toBeUndefined()
    }
  })
})
