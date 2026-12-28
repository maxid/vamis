import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { EditorManager } from './manager'
import { resolveEditorProperties } from './property-contract'
import { BUILTIN_PLUGIN_EVENTS, eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorStyles } from './style-contract'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import './builtins'

const TARGETS = ['editor', 'diff-editor', 'input-rich-text'] as const
const HOST = ['click', 'mouseenter', 'mouseleave']

describe('B-Editor host properties/events/styles override priority', () => {
  it('honors host explicit arrays and [] on resolvers and Manager for all three types', () => {
    const hostProps: ComponentPropertyContract[] = [
      { name: 'hostOnlyEditorField', labelKey: 'Host.editorProp', valueType: 'string', edit: 'auto' },
    ]
    const hostEvents = [{ eventName: 'hostEvtEditor', eventLabel: 'Host event editor' }]
    const hostStyles: ComponentStyleContract[] = [{ className: 'hostStyleEditor', labelKey: 'Host.styleEditor' }]

    for (const type of TARGETS) {
      expect(getComponentContract(type), type).toMatchObject({ status: 'found', canonicalType: type })
      expect(hasDedicatedPanel(type), type).toBe(true)
      expect(resolveEditorProperties({ type, getHostProperties: () => [] })).toMatchObject({
        source: 'host',
        properties: [],
      })
      expect(
        resolveEditorProperties({ type, getHostProperties: () => hostProps }).properties.map((prop) => prop.name),
        type,
      ).toEqual(['hostOnlyEditorField'])
      expect(resolveEditorEvents({ type, getHostEvents: () => [], includeGeneric: true })).toMatchObject({
        source: 'host',
        events: [],
      })
      expect(
        resolveEditorEvents({ type, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map(
          (event) => event.eventName,
        ),
        type,
      ).toEqual(['hostEvtEditor'])
      expect(resolveEditorStyles({ type, getHostStyles: () => [] })).toMatchObject({
        source: 'host',
        styles: [],
      })
      expect(resolveEditorStyles({ type, getHostStyles: () => hostStyles }).styles.map((s) => s.className), type).toEqual([
        'hostStyleEditor',
      ])

      const m = new EditorManager({ autoFocus: true }, { type })
      m.pluginProperties[type] = []
      m.pluginEvents[type] = []
      m.pluginStyles[type] = []
      expect(m.getPluginProperties(type), type).toEqual([])
      expect(m.getPluginEvents(type), type).toEqual([])
      expect(m.getPluginStyles(type), type).toEqual([])
      m.pluginProperties[type] = hostProps
      m.pluginEvents[type] = hostEvents as never
      m.pluginStyles[type] = hostStyles as never
      expect(m.getPluginProperties(type)?.map((prop) => prop.name), type).toEqual(['hostOnlyEditorField'])
      expect(m.getPluginEvents(type)?.map((event) => event.eventName), type).toEqual(['hostEvtEditor'])
      expect(m.getPluginStyles(type)?.map((s) => s.className), type).toEqual(['hostStyleEditor'])
      expect(m.getPropertyContractDiagnostics(), type).toEqual([])
      expect(m.getStyleContractDiagnostics(), type).toEqual([])
      expect(m.getEventContractDiagnostics(), type).toEqual([])
      expect(type in BUILTIN_PLUGIN_EVENTS, type).toBe(false)
    }

    // Non-target fallbacks remain intact.
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(eventsForType('submit').length).toBeGreaterThan(0)
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).source).toBe('generic')
    expect(getComponentContract('crud2').status).toBe('absent')
    expect(resolveEditorEvents({ type: 'crud2', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'json-editor', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'json-editor', includeGeneric: true }).events?.map((e) => e.eventName)).toEqual(
      HOST,
    )
    expect(getComponentContract('crud')).toMatchObject({ status: 'found', canonicalType: 'crud' })
    expect(buildPanelBody('cascader-select')).toBeUndefined()
  })
})
