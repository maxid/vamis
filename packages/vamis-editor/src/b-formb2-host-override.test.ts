// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import { EditorManager } from './manager'
import { resolveEditorProperties } from './property-contract'
import { BUILTIN_PLUGIN_EVENTS, eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorStyles } from './style-contract'
import { hasDedicatedPanel } from './panel-metadata'
import './builtins'

const TEN = [
  'formula',
  'input-array',
  'input-group',
  'input-repeat',
  'input-rating',
  'input-range',
  'input-verification-code',
  'input-signature',
  'input-sub-form',
  'input-formula',
]

describe('B-FormB2 host properties/events/styles override priority and legacy cleanup', () => {
  it('honors host explicit arrays and [] on both resolvers and EditorManager, and leaves legacy submit events untouched while crud is contract-backed', () => {
    const hostProps: ComponentPropertyContract[] = [
      { name: 'hostOnlyPropB2', labelKey: 'Host.propB2', valueType: 'string', edit: 'auto' },
    ]
    const hostEvents = [{ eventName: 'hostEvtB2', eventLabel: 'Host event B2' }]
    const hostStyles: ComponentStyleContract[] = [{ className: 'hostStyleB2', labelKey: 'Host.styleB2' }]

    for (const type of TEN) {
      expect(resolveEditorProperties({ type, getHostProperties: () => [] })).toMatchObject({ source: 'host', properties: [] })
      expect(resolveEditorProperties({ type, getHostProperties: () => hostProps }).properties.map((p) => p.name)).toEqual(['hostOnlyPropB2'])
      expect(resolveEditorEvents({ type, getHostEvents: () => [], includeGeneric: true })).toMatchObject({ source: 'host', events: [] })
      expect(resolveEditorEvents({ type, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map((e) => e.eventName)).toEqual(['hostEvtB2'])
      expect(resolveEditorStyles({ type, getHostStyles: () => [] })).toMatchObject({ source: 'host', styles: [] })
      expect(resolveEditorStyles({ type, getHostStyles: () => hostStyles }).styles.map((s) => s.className)).toEqual(['hostStyleB2'])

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
      expect(m.getPluginProperties(type)?.map((p) => p.name)).toEqual(['hostOnlyPropB2'])
      expect(m.getPluginEvents(type)?.map((e) => e.eventName)).toEqual(['hostEvtB2'])
      expect(m.getPluginStyles(type)?.map((s) => s.className)).toEqual(['hostStyleB2'])
      expect(m.getPropertyContractDiagnostics()).toEqual([])
      expect(m.getStyleContractDiagnostics()).toEqual([])
      expect(m.getEventContractDiagnostics()).toEqual([])

      expect(type in BUILTIN_PLUGIN_EVENTS).toBe(false)
      expect(eventsForType(type)).toBeDefined()
    }

    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolveEditorEvents({ type: 'crud', includeGeneric: false }).source).toBe('contract')
    expect(resolveEditorEvents({ type: 'crud', includeGeneric: false }).events?.length).toBeGreaterThan(0)
    expect(hasDedicatedPanel('slider-verify')).toBe(false)
  })
})
