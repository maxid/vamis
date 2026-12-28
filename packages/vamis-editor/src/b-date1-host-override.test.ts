// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract, ComponentStyleContract } from '@maxid-open/vamis/contracts'
import * as ns from '@maxid-open/vamis/contracts'
import { EditorManager } from './manager'
import { resolveEditorProperties } from './property-contract'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorStyles } from './style-contract'
import './builtins'

const SIX = ['input-date', 'input-datetime', 'input-time', 'input-month', 'input-quarter', 'input-year']

describe('B-Date1 host properties/events/styles override priority and legacy fallback', () => {
  it('honors host explicit arrays and [] on both resolver and EditorManager paths for all 6 types', () => {
    const hostProps: ComponentPropertyContract[] = [
      { name: 'hostOnlyDateProp', labelKey: 'Host.dateProp', valueType: 'string', edit: 'auto' },
    ]
    const hostEvents = [{ eventName: 'hostDateEvent', eventLabel: 'Host date event' }]
    const hostStyles: ComponentStyleContract[] = [{ className: 'hostDateStyle', labelKey: 'Host.dateStyle' }]

    for (const type of SIX) {
      expect(resolveEditorProperties({ type, getHostProperties: () => [] })).toMatchObject({ source: 'host', properties: [] })
      expect(resolveEditorProperties({ type, getHostProperties: () => hostProps }).properties.map((p) => p.name)).toEqual(['hostOnlyDateProp'])
      expect(resolveEditorEvents({ type, getHostEvents: () => [], includeGeneric: true })).toMatchObject({ source: 'host', events: [] })
      expect(resolveEditorEvents({ type, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map((e) => e.eventName)).toEqual(['hostDateEvent'])
      expect(resolveEditorStyles({ type, getHostStyles: () => [] })).toMatchObject({ source: 'host', styles: [] })
      expect(resolveEditorStyles({ type, getHostStyles: () => hostStyles }).styles.map((s) => s.className)).toEqual(['hostDateStyle'])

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
      expect(m.getPluginProperties(type)?.map((p) => p.name)).toEqual(['hostOnlyDateProp'])
      expect(m.getPluginEvents(type)?.map((e) => e.eventName)).toEqual(['hostDateEvent'])
      expect(m.getPluginStyles(type)?.map((s) => s.className)).toEqual(['hostDateStyle'])
      expect(m.getPropertyContractDiagnostics()).toEqual([])
      expect(m.getStyleContractDiagnostics()).toEqual([])
      expect(m.getEventContractDiagnostics()).toEqual([])
      expect(eventsForType(type).map((e) => e.name)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    }
  })

  it('lets host canonical input-date properties/events/styles override the datetime/time aliases and keeps submit/reset legacy', () => {
    const hostProps: ComponentPropertyContract[] = [
      { name: 'hostCanonicalDateProp', labelKey: 'Host.dateProp', valueType: 'string', edit: 'auto' },
    ]
    const hostEvents = [{ eventName: 'hostCanonicalDateEvent', eventLabel: 'Host canonical date event' }]
    for (const alias of ['input-datetime', 'input-time']) {
      expect(resolveEditorProperties({ type: alias, getHostProperties: (type) => (type === 'input-date' ? hostProps : undefined) }).properties.map((p) => p.name)).toEqual(['hostCanonicalDateProp'])
      expect(resolveEditorEvents({ type: alias, getHostEvents: (type) => (type === 'input-date' ? hostEvents : undefined), includeGeneric: true }).events?.map((e) => e.eventName)).toEqual(['hostCanonicalDateEvent'])
      expect(resolveEditorProperties({ type: alias }).source).toBe('contract')
      expect(resolveEditorProperties({ type: alias }).properties).toHaveLength(66)
      expect(resolveEditorEvents({ type: alias, includeGeneric: true }).source).toBe('contract')
      expect(resolveEditorStyles({ type: alias })).toMatchObject({ source: 'contract', styles: [] })
    }

    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(ns.getComponentContract('input-date-range')).toMatchObject({ status: 'found', canonicalType: 'input-date-range' })
    expect(ns.getComponentContract('input-datetime-range')).toMatchObject({
      status: 'found',
      canonicalType: 'input-date-range',
    })
    expect(ns.getComponentContract('input-month-range')).toMatchObject({
      status: 'found',
      canonicalType: 'input-month-range',
    })
    expect(ns.getComponentContract('condition-builder').status).toBe('absent')
  })
})
