// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import {
  GRID_2D_CONTRACT,
  GRID_2D_PROPERTIES,
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, panelBodyForType, typeProps } from './panels'
import { composePropertyContractPanel, resolveEditorProperties } from './property-contract'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { buildPanelData, collectPanelFields, convertPanelWriteValue } from './SchemaControls.vue'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'grid-2d', name: 'Grid2D', component: { name: 'Grid2DContractStub' } })

function allNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes) {
    if (!item || typeof item !== 'object') continue
    out.push(item as SchemaObject)
    allNodes(item.body, out)
    if (Array.isArray(item.tabs)) {
      for (const tab of item.tabs as SchemaObject[]) allNodes(tab?.body, out)
    }
  }
  return out
}

describe('B-L01 CCP-007 Grid2D canonical contract', () => {
  it('registers protocol 1 canonical grid-2d with initial custom string/number properties, explicit empty styles and complete locale packs', () => {
    const lookup = getComponentContract('grid-2d')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('grid-2d')
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.type).toBe('grid-2d')
    expect(lookup.contract.styles).toEqual([])

    const props = lookup.contract.properties || []
    for (const name of ['gap', 'rowHeight', 'width']) {
      const p = props.find((item) => item.name === name)!
      expect(p, name).toMatchObject({ labelKey: `Grid2D.property.${name}`, valueType: 'string', edit: 'custom' })
      expect(p.defaultValue).toBeUndefined()
    }

    const localeLookup = getComponentContractLocales('grid-2d')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    const zh = localeLookup.locales['zh-CN']
    const en = localeLookup.locales['en-US']
    expect(Object.keys(zh)).toEqual(Object.keys(en))
    for (const key of Object.keys(zh)) {
      expect(zh[key].trim().length).toBeGreaterThan(0)
      expect(en[key].trim().length).toBeGreaterThan(0)
      expect(zh[key]).not.toBe(en[key])
    }
  })

  it('creates dedicated contract-ref grid-2d panel with numeric-string union customField controls, once-only pipes, empty styles and zero build/Manager diagnostics', () => {
    expect(GRID_2D_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(['gap', 'rowHeight', 'width', 'gapRow']))
    expect(hasDedicatedPanel('grid-2d')).toBe(true)
    expect(panelBodyForType('grid-2d')).toBeTruthy()

    const raw = buildPanelBody('grid-2d', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const name of ['gap', 'rowHeight', 'width', 'gapRow']) {
      const refs = rawNodes.filter((n) => n.type === 'contract-property' && n.name === name)
      expect(refs, name).toHaveLength(1)
      expect(refs[0].customField).toMatchObject({ type: 'input-text' })
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === name)).toEqual([])
    }

    const propsRes = resolveEditorProperties({ type: 'grid-2d' })
    expect(propsRes.source).toBe('contract')
    const pComp = composePropertyContractPanel(raw, propsRes.properties, { type: 'grid-2d', autoCollect: true, enabled: true, strict: false })
    const styleRes = resolveEditorStyles({ type: 'grid-2d' })
    const sComp = composeStyleContractPanel(pComp.body, styleRes.styles, { type: 'grid-2d', autoCollect: true, enabled: true, strict: false })
    expect(pComp.diagnostics).toEqual([])
    expect(sComp.diagnostics).toEqual([])
    expect(sComp.consumed).toEqual([])

    const built = buildPanelBody('grid-2d', { schema: { type: 'grid-2d' } })!
    const bNodes = allNodes(built)
    for (const name of ['gap', 'rowHeight', 'width', 'gapRow']) {
      const found = bNodes.filter((n) => n.name === name)
      expect(found, name).toHaveLength(1)
      expect(found[0].type).toBe('input-text')
      expect(typeof found[0].pipeOut).toBe('function')
      expect(found[0].value).toBeUndefined()

      const spy = vi.spyOn(found[0], 'pipeOut' as never)
      expect(convertPanelWriteValue(found[0], '24', {})).toEqual({ ok: true, value: 24 })
      expect(spy).toHaveBeenCalledTimes(1)
      expect(convertPanelWriteValue(found[0], '1.5rem', {})).toEqual({ ok: true, value: '1.5rem' })
      expect(spy).toHaveBeenCalledTimes(2)
      expect(convertPanelWriteValue(found[0], '', {})).toEqual({ ok: true, value: undefined })
      expect(spy).toHaveBeenCalledTimes(3)
      spy.mockRestore()
    }

    const root = built.find((n) => n.type === 'tabs' && Array.isArray(n.tabs))!
    const propTab = (root.tabs as SchemaObject[]).find((t) => (t.__editorId ? t.__editorId === 'properties' : t.title === '属性'))!
    const stateGroup = (propTab.body as SchemaObject[]).find((g) => (g.__editorId === 'state' || g.title === '状态'))!
    expect(stateGroup).toBeTruthy()
    const fields = collectPanelFields(propTab.body)
    const visibleNode = fields.get('visible')!
    const pipeInSpy = vi.spyOn(visibleNode, 'pipeIn')
    const panelData = buildPanelData(fields, { visible: false })
    expect(pipeInSpy).toHaveBeenCalledTimes(1)
    expect(panelData.visible).toBe(false)
    pipeInSpy.mockRestore()
    expect(allNodes(built).some((n) => n.type === 'theme-base-fields')).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'grid-2d', label: '二维网格' })
    manager.buildPanels()
    manager.getPluginProperties('grid-2d')
    manager.getPluginStyles('grid-2d')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    for (const name of ['gap', 'rowHeight', 'width', 'gapRow']) {
      expect(allNodes(mBody).filter((n) => n.name === name), `manager ${name}`).toHaveLength(1)
    }
    expect(manager.getPluginStyles('grid-2d')).toEqual([])
    expect(manager.getPluginProperties('grid-2d')).toHaveLength(GRID_2D_PROPERTIES.length)

    const legacyKeys = (legacyFieldsForPanel('grid-2d') || []).map((f) => f.key)
    expect(new Set(legacyKeys).size).toBe(legacyKeys.length)
    const tpKeys = typeProps['grid-2d'].map((f) => f.key)
    expect(new Set(tpKeys).size).toBe(tpKeys.length)
    const ftKeys = fieldsForType('grid-2d').map((f) => f.key)
    expect(new Set(ftKeys).size).toBe(ftKeys.length)
    expect(GRID_2D_CONTRACT.properties).toBe(GRID_2D_PROPERTIES)
  })
})
