// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import * as ns from '@maxid-open/vamis/contracts'
import { EditorManager } from './manager'
import { resolveEditorProperties } from './property-contract'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorStyles } from './style-contract'
import './builtins'

const SIX = [
  'input-date-range',
  'input-datetime-range',
  'input-month-range',
  'input-quarter-range',
  'input-time-range',
  'input-year-range',
]

describe('B-Date2 host properties/events/styles override priority and legacy fallback', () => {
  it('honors host explicit arrays and [] on both resolver and EditorManager paths for all 6 types', () => {
    const hostProps: ComponentPropertyContract[] = [
      { name: 'hostOnlyRangeProp', labelKey: 'Host.rangeProp', valueType: 'string', edit: 'auto' },
    ]
    const hostEvents = [{ eventName: 'hostRangeEvent', eventLabel: 'Host range event' }]
    const hostStyles: ComponentStyleContract[] = [{ className: 'hostRangeStyle', labelKey: 'Host.rangeStyle' }]

    for (const type of SIX) {
      const canonical = type === 'input-datetime-range' ? 'input-date-range' : undefined
      expect(resolveEditorProperties({ type, getHostProperties: () => [] })).toMatchObject({ source: 'host', properties: [] })
      expect(resolveEditorProperties({ type, getHostProperties: () => hostProps }).properties.map((p) => p.name)).toEqual([
        'hostOnlyRangeProp',
      ])
      expect(resolveEditorEvents({ type, getHostEvents: () => [], includeGeneric: true })).toMatchObject({
        source: 'host',
        events: [],
      })
      expect(
        resolveEditorEvents({ type, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map((e) => e.eventName),
      ).toEqual(['hostRangeEvent'])
      expect(resolveEditorStyles({ type, getHostStyles: () => [] })).toMatchObject({ source: 'host', styles: [] })
      expect(resolveEditorStyles({ type, getHostStyles: () => hostStyles }).styles.map((s) => s.className)).toEqual([
        'hostRangeStyle',
      ])
      if (canonical) {
        expect(
          resolveEditorProperties({ type, getHostProperties: (t) => (t === canonical ? hostProps : undefined) }).properties.map(
            (p) => p.name,
          ),
        ).toEqual(['hostOnlyRangeProp'])
        expect(
          resolveEditorEvents({
            type,
            getHostEvents: (t) => (t === canonical ? hostEvents : undefined),
            includeGeneric: true,
          }).events?.map((e) => e.eventName),
        ).toEqual(['hostRangeEvent'])
        expect(resolveEditorProperties({ type }).source).toBe('contract')
        expect(resolveEditorProperties({ type }).properties).toHaveLength(66)
        expect(resolveEditorEvents({ type, includeGeneric: true }).source).toBe('contract')
        expect(resolveEditorEvents({ type, includeGeneric: true }).events?.map((e) => e.eventName)).toEqual([
          'change',
          'focus',
          'blur',
          'click',
          'mouseenter',
          'mouseleave',
        ])
        expect(resolveEditorStyles({ type })).toMatchObject({ source: 'contract', styles: [] })
      }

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
      expect(m.getPluginProperties(type)?.map((p) => p.name)).toEqual(['hostOnlyRangeProp'])
      expect(m.getPluginEvents(type)?.map((e) => e.eventName)).toEqual(['hostRangeEvent'])
      expect(m.getPluginStyles(type)?.map((s) => s.className)).toEqual(['hostRangeStyle'])
      expect(m.getPropertyContractDiagnostics()).toEqual([])
      expect(m.getStyleContractDiagnostics()).toEqual([])
      expect(m.getEventContractDiagnostics()).toEqual([])
      expect(eventsForType(type).map((e) => e.name)).toEqual([
        'change',
        'focus',
        'blur',
        'click',
        'mouseenter',
        'mouseleave',
      ])
    }
  })

  it('keeps submit/reset legacy fallback and other unmigrated components absent', () => {
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).events?.map((e) => e.eventName)).toEqual([
      'click',
      'mouseenter',
      'mouseleave',
    ])
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).events?.map((e) => e.eventName)).toEqual([
      'click',
      'mouseenter',
      'mouseleave',
    ])
    expect(ns.getComponentContract('condition-builder').status).toBe('absent')
    expect(ns.getComponentContract('json-schema').status).toBe('absent')
    expect(ns.getComponentContract('crud2').status).toBe('absent')
  })
})
