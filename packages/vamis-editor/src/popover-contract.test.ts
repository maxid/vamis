import { describe, expect, it } from 'vitest'
import { resolveRenderer } from '@maxid-open/vamis-core'
import { getComponentContract, getComponentContractLocales, validateComponentContractLocales } from '@maxid-open/vamis/contracts'
import { RENDERER_DEFS } from '../../vamis/src/renderer-defs'
import { resolveEditorEvents, eventsForType } from './event-actions'
import * as pmNs from './panel-metadata'
import { POP_OVER_NON_PROPERTY_FIELDS } from '@maxid-open/vamis/contracts'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { composePropertyContractPanel, resolveEditorProperties } from './property-contract'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { paletteGroups } from './palette'
import { EditorManager } from './manager'
import './builtins'

describe('B-F01 popOver host-attribute contract public query', () => {
  it('resolves both popOver and popover to canonical popover without registering renderer/palette/panel/events/styles', () => {
    for (const requested of ['popOver', 'popover', 'POPOVER']) {
      const lookup = getComponentContract(requested)
      expect(lookup.status, requested).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.requestedType).toBe(requested)
      expect(lookup.canonicalType).toBe('popover')
      expect(lookup.contract.type).toBe('popover')
    }
    expect(RENDERER_DEFS.some((d) => d.type.toLowerCase() === 'popover')).toBe(false)
    expect(resolveRenderer('popover')).toBeNull()
    expect(resolveRenderer('popOver')).toBeNull()
    expect(pmNs.hasDedicatedPanel('popover')).toBe(false)
    expect(pmNs.hasDedicatedPanel('popOver')).toBe(false)
    expect(pmNs.dedicatedPanelTypes()).not.toContain('popover')
    const paletteTypes = paletteGroups.flatMap((g) => g.items.map((i) => i.type))
    expect(paletteTypes).not.toContain('popover')
    expect(paletteTypes).not.toContain('popOver')

    const lookup = getComponentContract('popOver')
    if (lookup.status !== 'found') return
    const contract = lookup.contract
    expect(contract.properties?.map((p) => p.name)).toEqual(expect.arrayContaining([
      'popOver', 'popOverEnable', 'popOverEnableOn', 'textOverflow',
    ]))
    expect(contract.properties?.length).toBeGreaterThanOrEqual(4)
    expect(contract.events).toEqual([])
    expect(contract.styles).toEqual([])
    for (const t of ['popover', 'popOver']) {
      const ev = resolveEditorEvents({ type: t, includeGeneric: true })
      expect(ev.source).toBe('contract')
      expect(ev.events).toEqual([])
      expect(eventsForType(t)).toEqual([])
      const m = new EditorManager({ autoFocus: true }, { type: 'tpl', tpl: '宿主文本', popOver: { body: '浮层' } })
      expect(m.getPluginEvents(t)).toEqual([])
    }
    const locales = getComponentContractLocales('popOver')
    expect(locales.status).toBe('found')
    if (locales.status === 'found') {
      expect(validateComponentContractLocales(contract, locales.locales)).toEqual([])
      expect(Object.keys(locales.locales['zh-CN'])).toEqual(Object.keys(locales.locales['en-US']))
    }
  })

  it('audits popOver.<key> nested owner levels separately from top-level host flags and exposes a non-palette host property layout slot', () => {
    const lookup = getComponentContract('popover')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const props = lookup.contract.properties || []
    expect(props.map((p) => p.name)).toEqual([
      'popOver', 'popOverEnable', 'popOverEnabled', 'popOverEnableOn', 'textOverflow',
    ])
    for (const key of ['trigger', 'showIcon', 'title', 'body', 'position', 'mode', 'offset', 'popOverClassName']) {
      expect(POP_OVER_NON_PROPERTY_FIELDS[key]?.owner, key).toContain(`popOver.${key}`)
      expect(POP_OVER_NON_PROPERTY_FIELDS[key]?.owner, key).not.toBe('')
    }
    for (const key of ['type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent']) {
      expect(POP_OVER_NON_PROPERTY_FIELDS[key]?.owner, key).toBeTruthy()
    }
    expect(Object.keys(POP_OVER_NON_PROPERTY_FIELDS).filter((k) => props.some((p) => p.name === k))).toEqual([])

    expect(typeof (pmNs as unknown as Record<string, unknown>).popOverHostPropertyPanelLayout).toBe('function')
    const layout = (pmNs as unknown as { popOverHostPropertyPanelLayout: () => SchemaObject[] }).popOverHostPropertyPanelLayout()
    const resolved = resolveEditorProperties({ type: 'popOver' })
    expect(resolved.source).toBe('contract')
    const comp = composePropertyContractPanel(layout, resolved.properties, { type: 'popOver', autoCollect: true, strict: true })
    expect(comp.diagnostics).toEqual([])
    const flat: SchemaObject[] = []
    const walk = (nodes: unknown) => {
      if (!Array.isArray(nodes)) return
      for (const n of nodes as SchemaObject[]) {
        flat.push(n)
        walk(n.body)
        if (Array.isArray(n.tabs)) for (const t of n.tabs as SchemaObject[]) walk(t.body)
      }
    }
    walk(comp.body)
    for (const name of ['popOver', 'popOverEnable', 'popOverEnabled', 'popOverEnableOn', 'textOverflow']) {
      expect(flat.filter((n) => n.__editorContractField === name), name).toHaveLength(1)
    }
    expect(flat.some((n) => n.type === 'contract-property')).toBe(false)
    const sComp = composeStyleContractPanel(comp.body, resolveEditorStyles({ type: 'popOver' }).styles, { type: 'popOver', autoCollect: true, strict: true })
    expect(sComp.diagnostics).toEqual([])
    const locales = getComponentContractLocales('popover')
    if (locales.status === 'found') {
      expect(validateComponentContractLocales(lookup.contract, locales.locales)).toEqual([])
      expect(Object.keys(locales.locales['zh-CN'])).toEqual(Object.keys(locales.locales['en-US']))
    }
  })
})
