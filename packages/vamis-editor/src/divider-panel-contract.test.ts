import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { DIVIDER_CONTRACT, DIVIDER_PROPERTIES, getComponentContract } from '@maxid-open/vamis/contracts'
import { buildPanelBody } from './panel-metadata'
import { panelBodyForType, fieldsForType, typeProps } from './panels'
import { composePropertyContractPanel, resolveEditorProperties } from './property-contract'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { CONTRACT_PROPERTY_READONLY_TYPE } from './contract-readonly'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'divider', name: 'Divider', component: { name: 'DividerPanelStub' } })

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

function tabsOf(body: SchemaObject[]) {
  const root = body.find((n) => n.type === 'tabs' && Array.isArray(n.tabs))!
  return root.tabs as SchemaObject[]
}

describe('P-DIV buildDividerPanel contract references and style layout', () => {
  it('replaces handwritten property/options/default lists with explicit contract-property refs and keeps original conditions', () => {
    const raw = buildPanelBody('divider', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    const propNames = DIVIDER_PROPERTIES.map((p) => p.name)
    const handFields = rawNodes.filter(
      (n) => n.type !== 'contract-property' && n.type !== 'contract-style' && typeof n.name === 'string' && propNames.includes(n.name),
    )
    expect(handFields).toEqual([])

    const refs = rawNodes.filter((n) => n.type === 'contract-property')
    expect(refs.map((r) => r.name)).toEqual(['title', 'lineStyle', 'direction', 'titlePosition', 'color'])
    expect(refs.find((r) => r.name === 'titlePosition')?.hiddenOn).toBe("direction === 'vertical'")
    expect(refs.find((r) => r.name === 'title')?.customField).toMatchObject({ type: 'input-text' })
    expect(rawNodes.filter((n) => n.type === 'select' && ['lineStyle', 'direction', 'titlePosition'].includes(String(n.name)))).toEqual([])

    const rawStyleRefs = rawNodes.filter((n) => n.type === 'contract-style').map((n) => n.className)
    expect(rawStyleRefs).toEqual(['titleWrapperControlClassName', 'titleControlClassName'])
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.title'))).toBe(false)
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('wrapperCustomStyle'))).toBe(false)
  })

  it('composes clean unique properties (placed + auto-collected rotate/titleClassName) and two real themeCss regions in build and Manager paths', () => {
    const raw = buildPanelBody('divider', { composeContractProperties: false, composeContractStyles: false })!
    const propsRes = resolveEditorProperties({ type: 'divider' })
    const pComp = composePropertyContractPanel(raw, propsRes.properties, {
      type: 'divider',
      autoCollect: true,
      enabled: true,
      strict: false,
    })
    const styleRes = resolveEditorStyles({ type: 'divider' })
    const sComp = composeStyleContractPanel(pComp.body, styleRes.styles, {
      type: 'divider',
      autoCollect: true,
      enabled: true,
      strict: false,
    })
    expect(pComp.diagnostics).toEqual([])
    expect(sComp.diagnostics).toEqual([])
    expect(sComp.consumed).toEqual(['titleWrapperControlClassName', 'titleControlClassName'])

    for (const body of [buildPanelBody('divider', { schema: { type: 'divider', title: '标题' } })!]) {
      const nodes = allNodes(body)
      for (const name of DIVIDER_CONTRACT.properties!.map((p) => p.name)) {
        const writable = nodes.filter((n) => n.name === name)
        expect(writable, name).toHaveLength(1)
      }
      const lineStyle = nodes.find((n) => n.name === 'lineStyle')!
      expect(lineStyle.type).toBe('select')
      expect(lineStyle.options.map((o: { value: string }) => o.value)).toEqual(['solid', 'dashed'])
      expect(lineStyle.value).toBeUndefined()
      expect(nodes.find((n) => n.name === 'rotate')?.type).toBe('input-number')
      expect(nodes.find((n) => n.name === 'titleClassName')?.type).toBe('input-text')
      for (const name of ['rotate', 'titleClassName']) {
        expect(nodes.find((n) => n.name === name)?.value).toBeUndefined()
      }

      const propsTab = tabsOf(body).find((t) => t.__editorId === 'properties')!
      const otherGroups = (propsTab.body as SchemaObject[]).filter((g) => g.__editorId === 'other-properties')
      expect(otherGroups).toHaveLength(1)
      expect((otherGroups[0].body as SchemaObject[]).map((n) => n.name)).toEqual(['rotate', 'titleClassName'])
      const basicGroup = (propsTab.body as SchemaObject[]).find((g) => g.__editorId === 'basic')!
      expect((basicGroup.body as SchemaObject[]).map((n) => n.name)).toEqual([
        'title',
        'lineStyle',
        'direction',
        'titlePosition',
      ])

      for (const cn of ['titleWrapperControlClassName', 'titleControlClassName']) {
        expect(nodes.filter((n) => n.__editorId === `contract-style:base:${cn}`)).toHaveLength(1)
        const fields = nodes.filter((n) => n.type === 'theme-base-fields' && n.classname === cn)
        expect(fields).toHaveLength(1)
        for (const cfg of fields[0].fieldConfigs as Array<{ baseName: string }>) {
          expect(cfg.baseName.startsWith(`themeCss.${cn}.`)).toBe(true)
        }
      }
      expect(nodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(2)
      expect(nodes.some((n) => typeof n.name === 'string' && n.name.startsWith('wrapperCustomStyle['))).toBe(false)
    }

    const objectTitleBody = buildPanelBody('divider', { schema: { type: 'divider', title: { type: 'tpl', tpl: '对象标题' } } })!
    const objectNodes = allNodes(objectTitleBody)
    expect(objectNodes.filter((n) => n.type === CONTRACT_PROPERTY_READONLY_TYPE && n.fieldName === 'title')).toHaveLength(1)
    expect(objectNodes.filter((n) => n.name === 'title')).toHaveLength(0)

    const manager = new EditorManager({ autoFocus: true }, { type: 'divider', label: 'Divider' })
    manager.buildPanels()
    manager.getPluginProperties('divider')
    manager.getPluginStyles('divider')
    const managerBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getPluginProperties('divider')?.map((p) => p.name)).toEqual(DIVIDER_PROPERTIES.map((p) => p.name))
    const mNodes = allNodes(managerBody)
    for (const prop of DIVIDER_PROPERTIES) {
      expect(mNodes.filter((n) => n.name === prop.name), `manager ${prop.name}`).toHaveLength(1)
    }
    for (const cn of ['titleWrapperControlClassName', 'titleControlClassName']) {
      expect(mNodes.filter((n) => n.type === 'theme-base-fields' && n.classname === cn)).toHaveLength(1)
    }

    expect(fieldsForType('divider').map((f) => f.key)).toHaveLength(new Set(fieldsForType('divider').map((f) => f.key)).size)
    expect(typeProps.divider.map((f) => f.key)).toHaveLength(new Set(typeProps.divider.map((f) => f.key)).size)
    expect(getComponentContract('divider').status).toBe('found')
    expect(panelBodyForType('divider')).toBeTruthy()
  })
})
