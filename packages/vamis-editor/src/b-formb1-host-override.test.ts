// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import { EditorManager } from './manager'
import { resolveEditorProperties } from './property-contract'
import { resolveEditorEvents } from './event-actions'
import { resolveEditorStyles } from './style-contract'
import './builtins'

const NINE = ['checkbox', 'input-color', 'hidden', 'uuid', 'input-number', 'radio', 'switch', 'static', 'textarea']

describe('B-FormB1 host properties/events/styles override priority', () => {
  it('honors host explicit arrays and [] over contracts on both resolver and EditorManager paths for all 9 types', () => {
    const hostProps: ComponentPropertyContract[] = [
      { name: 'hostOnlyField', labelKey: 'Host.prop', valueType: 'string', edit: 'auto' },
    ]
    const hostEvents = [{ eventName: 'hostOnlyEvent', eventLabel: 'Host event' }]
    const hostStyles: ComponentStyleContract[] = [
      { className: 'hostOnlyClass', labelKey: 'Host.style' },
    ]

    for (const type of NINE) {
      expect(resolveEditorProperties({ type, getHostProperties: () => [] })).toMatchObject({ source: 'host', properties: [] })
      expect(resolveEditorProperties({ type, getHostProperties: () => hostProps }).properties.map((p) => p.name)).toEqual(['hostOnlyField'])
      expect(resolveEditorEvents({ type, getHostEvents: () => [], includeGeneric: true })).toMatchObject({ source: 'host', events: [] })
      expect(resolveEditorEvents({ type, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map((e) => e.eventName)).toEqual(['hostOnlyEvent'])
      expect(resolveEditorStyles({ type, getHostStyles: () => [] })).toMatchObject({ source: 'host', styles: [] })
      expect(resolveEditorStyles({ type, getHostStyles: () => hostStyles }).styles.map((s) => s.className)).toEqual(['hostOnlyClass'])

      const m = new EditorManager({ autoFocus: true }, { type })
      m.pluginProperties[type] = []
      m.pluginEvents[type] = []
      m.pluginStyles[type] = []
      expect(m.getPluginProperties(type)).toEqual([])
      expect(m.getPluginEvents(type)).toEqual([])
      expect(m.getPluginStyles(type)).toEqual([])

      m.pluginProperties[type] = hostProps
      m.pluginEvents[type] = [{ eventName: 'hostOnlyEvent', eventLabel: 'Host event' } as never]
      m.pluginStyles[type] = hostStyles as never
      expect(m.getPluginProperties(type)?.map((p) => p.name)).toEqual(['hostOnlyField'])
      expect(m.getPluginEvents(type)?.map((e) => e.eventName)).toEqual(['hostOnlyEvent'])
      expect(m.getPluginStyles(type)?.map((s) => s.className)).toEqual(['hostOnlyClass'])
      expect(m.getPropertyContractDiagnostics()).toEqual([])
      expect(m.getStyleContractDiagnostics()).toEqual([])
      expect(m.getEventContractDiagnostics()).toEqual([])
    }
  })
})
