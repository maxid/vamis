import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { EditorManager } from './manager'
import { eventsForType, resolveEditorEvents } from './event-actions'
import './builtins'

function collectNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    collectNodes(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) collectNodes(tab?.body, out)
  }
  return out
}

const bag = ns as unknown as Record<string, any>

const OWN_ARRAY = [
  'value',
  'items',
  'item',
  'scaffold',
  'addable',
  'removable',
  'addButtonText',
  'deleteApi',
  'deleteConfirmText',
  'draggable',
  'draggableTip',
  'minLength',
  'maxLength',
  'joinValues',
  'delimiter',
  'addButtonClassName',
  'itemClassName',
  'itemsWrapperClassName',
]

describe('B-FormB2 input-array pure contract', () => {
  it('exposes pure canonical contract/locales with 36 G4 props + 17 audited Combo-owned props, forced flat/multiple in NON_PROPERTY and 3 host mouse events', () => {
    const lookup = ns.getComponentContract('input-array')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-array')
    expect(lookup.contract).toBe(bag.INPUT_ARRAY_CONTRACT)
    expect(lookup.contract.type).toBe('input-array')

    const loc = ns.getComponentContractLocales('input-array')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_ARRAY_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(54)
    for (const own of OWN_ARRAY) expect(names).toContain(own)
    for (const forced of ['flat', 'multiple', 'multiLine']) expect(names).not.toContain(forced)
    for (const g4 of ['name', 'label', 'placeholder', 'description', 'size', 'required', 'validations']) expect(names).toContain(g4)

    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const own of OWN_ARRAY) expect(byName[own].labelKey.startsWith('InputArray.property.')).toBe(true)
    expect(byName.placeholder.labelKey).toBe('FormItem.property.placeholder')
    for (const c of ['items', 'item', 'scaffold', 'value', 'deleteApi']) expect(byName[c].edit, c).toBe('custom')
    for (const b of ['addable', 'removable', 'draggable', 'joinValues']) expect(byName[b].edit).toBe('auto')
    expect(byName.addable.defaultValue).toBe(true)
    expect(byName.removable.defaultValue).toBe(true)
    expect(byName.joinValues.defaultValue).toBeUndefined()
    expect(byName.minLength.editorPrecision).toBe(0)
    expect(byName.maxLength.editorPrecision).toBe(0)

    const nonProp = bag.INPUT_ARRAY_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['type', 'flat', 'multiple', 'multiLine', 'addBtnText', 'themeCss', 'wrapperCustomStyle', 'onEvent']) {
      expect(nonProp).toHaveProperty(key)
    }
  })
})

describe('B-FormB2 input-array dedicated contract panel', () => {
  it('replaces non-dedicated fallback with ref/autoCollect panel, readonly complex controls and zero diagnostics on both paths', async () => {
    registerRenderer({ type: 'input-array', name: 'InputArray', component: { name: 'InputArrayPanelStub' } })
    expect(hasDedicatedPanel('input-array')).toBe(true)
    const allNames = ns.getComponentContract('input-array')
    if (allNames.status !== 'found') return
    const propNames = allNames.contract.properties!.map((p) => p.name)
    const explicitOwn = OWN_ARRAY.filter((n) => n !== 'draggableTip')

    const raw = buildPanelBody('input-array', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectNodes(raw)
    for (const name of explicitOwn) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ref ${name}`).toHaveLength(1)
    }
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'draggableTip')).toHaveLength(0)
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    const rawHandwritten = collectNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property' && n.panelCustomControl !== true,
    )
    expect(rawHandwritten).toEqual([])

    const builtNodes = collectNodes(buildPanelBody('input-array')!)
    for (const name of propNames) {
      expect(builtNodes.filter((n) => n.__editorContractField === name), `built ${name}`).toHaveLength(1)
    }
    for (const complex of ['value', 'items', 'item', 'scaffold']) {
      expect(builtNodes.find((n) => n.__editorContractField === complex)?.type, complex).toBe('contract-property-readonly')
    }
    expect(builtNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.'))).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'input-array', name: 'arr1', value: ['a', ''], items: { type: 'input-text', name: 'item' }, minLength: 0 })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectNodes(mBody)
    for (const name of propNames) {
      expect(mNodes.filter((n) => n.__editorContractField === name), `manager ${name}`).toHaveLength(1)
    }
    expect(manager.getPluginProperties('input-array')).toHaveLength(54)
    expect(manager.getPluginStyles('input-array')).toEqual([])
    expect(manager.getPluginEvents('input-array')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(resolveEditorEvents({ type: 'input-array', includeGeneric: true }).source).toBe('contract')
    expect(eventsForType('input-array').map((e) => e.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
  })
})
