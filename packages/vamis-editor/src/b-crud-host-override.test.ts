import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { EditorManager } from './manager'
import { resolveEditorProperties } from './property-contract'
import { BUILTIN_PLUGIN_EVENTS, eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorStyles } from './style-contract'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import './builtins'

describe('B-CRUD host properties/events/styles override priority', () => {
  it('honors host explicit arrays and [] on resolvers and Manager for crud', () => {
    const hostProps: ComponentPropertyContract[] = [
      { name: 'hostOnlyCrud', labelKey: 'Host.crudProp', valueType: 'string', edit: 'auto' },
    ]
    const hostEvents = [{ eventName: 'hostEvtCrud', eventLabel: 'Host event crud' }]
    const hostStyles: ComponentStyleContract[] = [{ className: 'hostStyleCrud', labelKey: 'Host.styleCrud' }]

    expect(getComponentContract('crud')).toMatchObject({ status: 'found', canonicalType: 'crud' })
    expect(hasDedicatedPanel('crud')).toBe(true)
    expect(resolveEditorProperties({ type: 'crud', getHostProperties: () => [] })).toMatchObject({
      source: 'host',
      properties: [],
    })
    expect(
      resolveEditorProperties({ type: 'crud', getHostProperties: () => hostProps }).properties.map((p) => p.name),
    ).toEqual(['hostOnlyCrud'])
    expect(resolveEditorEvents({ type: 'crud', getHostEvents: () => [], includeGeneric: true })).toMatchObject({
      source: 'host',
      events: [],
    })
    expect(
      resolveEditorEvents({ type: 'crud', getHostEvents: () => hostEvents, includeGeneric: true }).events?.map(
        (e) => e.eventName,
      ),
    ).toEqual(['hostEvtCrud'])
    expect(resolveEditorStyles({ type: 'crud', getHostStyles: () => [] })).toMatchObject({
      source: 'host',
      styles: [],
    })
    expect(resolveEditorStyles({ type: 'crud', getHostStyles: () => hostStyles }).styles.map((s) => s.className)).toEqual([
      'hostStyleCrud',
    ])

    const m = new EditorManager({ autoFocus: true }, { type: 'crud' })
    m.pluginProperties.crud = []
    m.pluginEvents.crud = []
    m.pluginStyles.crud = []
    expect(m.getPluginProperties('crud')).toEqual([])
    expect(m.getPluginEvents('crud')).toEqual([])
    expect(m.getPluginStyles('crud')).toEqual([])
    m.pluginProperties.crud = hostProps
    m.pluginEvents.crud = hostEvents as never
    m.pluginStyles.crud = hostStyles as never
    expect(m.getPluginProperties('crud')?.map((p) => p.name)).toEqual(['hostOnlyCrud'])
    expect(m.getPluginEvents('crud')?.map((e) => e.eventName)).toEqual(['hostEvtCrud'])
    expect(m.getPluginStyles('crud')?.map((s) => s.className)).toEqual(['hostStyleCrud'])
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect('crud' in BUILTIN_PLUGIN_EVENTS).toBe(false)
    expect('crud2' in BUILTIN_PLUGIN_EVENTS).toBe(false)

    // Non-target fallbacks remain intact.
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(eventsForType('submit').length).toBeGreaterThan(0)
    expect(getComponentContract('crud2').status).toBe('absent')
    expect(resolveEditorEvents({ type: 'crud2', includeGeneric: true }).source).toBe('generic')
    expect(buildPanelBody('cascader-select')).toBeUndefined()
  })
})
