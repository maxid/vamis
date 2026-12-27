// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'group', name: 'Group', component: { name: 'GroupContractPanelStub' } })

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

function collectNames(nodes: unknown): string[] {
  return allNodes(nodes)
    .filter((n) => n.type !== 'contract-property' && n.type !== 'contract-property-readonly' && typeof n.name === 'string' && n.name)
    .map((n) => String(n.name))
}

describe('B-FormCore canonical group dedicated contract panel', () => {
  it('replaces the pre-migration dynamic fallback with contract refs, keeps common state group and zero diagnostics on both paths', () => {
    const props14 = [
      'body', 'direction', 'gap', 'subFormMode',
      'label', 'description', 'labelRemark', 'remark',
      'mode', 'labelAlign', 'labelWidth', 'labelOverflow', 'labelClassName', 'inputClassName',
    ]
    expect(hasDedicatedPanel('group')).toBe(true)
    const raw = buildPanelBody('group', { composeContractProperties: false, composeContractStyles: false })!
    expect(raw).toBeTruthy()
    const rawNodes = allNodes(raw)
    for (const name of props14.filter((n) => n !== 'labelClassName')) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ref ${name}`).toHaveLength(1)
    }
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'labelClassName')).toHaveLength(0)
    expect(rawNodes.filter((n) => n.name === 'name' || n.name === 'themeCss' || n.name === 'wrapperCustomStyle')).toHaveLength(0)

    const built = buildPanelBody('group')!
    const bNodes = allNodes(built)
    for (const name of props14) {
      expect(bNodes.filter((n) => n.__editorContractField === name), `built ${name}`).toHaveLength(1)
    }
    expect(bNodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)
    expect(bNodes.some((n) => n.name === 'labelRemark' && n.type === 'remark-switch-control')).toBe(true)
    expect(bNodes.some((n) => n.name === 'remark' && n.type === 'remark-switch-control')).toBe(true)

    const tabs = (built[0].tabs as SchemaObject[])
    const propTab = tabs.find((t) => t.__editorId === 'properties')!
    const groups = propTab.body as SchemaObject[]
    const state = groups.find((g) => g.title === '状态')!
    expect(state).toBeTruthy()
    const propNames = allNodes(propTab.body)
      .filter((n) => typeof n.name === 'string' && n.name && n.type !== 'contract-property')
      .map((n) => String(n.name))
    expect(new Set(propNames).size, `duplicate prop names: ${propNames.join(',')}`).toBe(propNames.length)

    const manager = new EditorManager({ autoFocus: true }, { type: 'group', label: '表单组', direction: 'vertical' })
    manager.buildPanels()
    manager.getPluginProperties('group')
    manager.getPluginStyles('group')
    manager.getPluginEvents('group')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(mBody.length).toBeGreaterThan(0)
    const mNodes = allNodes(mBody)
    for (const name of props14) {
      expect(mNodes.filter((n) => n.__editorContractField === name), `manager ${name}`).toHaveLength(1)
    }
    expect(mNodes.find((n) => n.__editorContractField === 'labelClassName')?.__editorContractAuto).toBe(true)
    expect(mNodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginProperties('group')?.map((p) => p.name)).toEqual(props14)
    expect(manager.getPluginStyles('group')).toEqual([])
    expect(manager.getPluginEvents('group')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    for (const keys of [fieldsForType('group').map((f) => f.key), (typeProps.group || []).map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
    expect(collectNames(raw).filter((n) => props14.includes(n))).toEqual([])
  })
})
