// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'fieldset', alias: ['fieldSet'], name: 'FieldSet', component: { name: 'FieldSetPanelStub' } })

function allNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    allNodes(item.body, out)
    if (Array.isArray(item.tabs)) {
      for (const tab of item.tabs as SchemaObject[]) allNodes(tab?.body, out)
    }
  }
  return out
}

const PROPS_15 = [
  'title', 'collapsable', 'collapsed', 'titlePosition', 'collapseTitle',
  'mountOnEnter', 'unmountOnExit', 'showArrow', 'expandIcon', 'subFormMode',
  'headingClassName', 'bodyClassName', 'body', 'label', 'mode',
]

describe('B-FormCore fieldset dedicated contract panel', () => {
  it('uses 15 contract-property refs with zero hand-written duplicates, disabled in state group, alias panel and zero diagnostics', () => {
    expect(hasDedicatedPanel('fieldset')).toBe(true)
    expect(hasDedicatedPanel('fieldSet')).toBe(true)
    const raw = buildPanelBody('fieldset', { composeContractProperties: false, composeContractStyles: false })!
    expect(raw).toBeTruthy()
    const rawNodes = allNodes(raw)
    for (const name of PROPS_15.filter((n) => n !== 'headingClassName')) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ref ${name}`).toHaveLength(1)
    }
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'headingClassName')).toHaveLength(0)
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)
    expect(rawNodes.filter((n) => n.name === 'collapseHeader' || n.name === 'subFormHorizontal' || n.name === 'controls')).toHaveLength(0)

    for (const type of ['fieldset', 'fieldSet']) {
      const built = buildPanelBody(type)!
      const bNodes = allNodes(built)
      for (const name of PROPS_15) {
        expect(bNodes.filter((n) => n.__editorContractField === name), `${type} built ${name}`).toHaveLength(1)
      }
      expect(bNodes.filter((n) => n.name === 'disabled')).toHaveLength(1)
      expect(bNodes.filter((n) => n.name === 'disabled')[0].__editorContractField).toBeUndefined()
      expect(bNodes.some((n) => n.fieldName === 'expandIcon' && n.type === 'contract-property-readonly')).toBe(true)
      expect(bNodes.some((n) => n.fieldName === 'body' && n.type === 'contract-property-readonly')).toBe(true)

      const manager = new EditorManager({ autoFocus: true }, { type, title: '字段集', collapsable: true })
      manager.buildPanels()
      manager.getPluginProperties(type)
      manager.getPluginStyles(type)
      manager.getPluginEvents(type)
      const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
      expect(mBody.length).toBeGreaterThan(0)
      const mNodes = allNodes(mBody)
      for (const name of PROPS_15) {
        expect(mNodes.filter((n) => n.__editorContractField === name), `${type} manager ${name}`).toHaveLength(1)
      }
      expect(manager.getPropertyContractDiagnostics()).toEqual([])
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getEventContractDiagnostics()).toEqual([])
      expect(manager.getPluginEvents(type)?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
      expect(manager.getPluginStyles(type)).toEqual([])
    }

    for (const keys of [fieldsForType('fieldset').map((f) => f.key), (typeProps.fieldset || []).map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
