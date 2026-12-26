import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { registerRenderer } from '@maxid-open/vamis-core'
import {
  TABS_CONTRACT,
  TABS_LOCALES,
  TABS_NON_PROPERTY_FIELDS,
  TABS_PROPERTIES,
  TABS_STYLES,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import { buildPanelBody } from './panel-metadata'
import { composePropertyContractPanel, resolveEditorProperties } from './property-contract'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'tabs', name: 'Tabs', component: { name: 'TabsStyleStub' } })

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

describe('B-L02 tabs top-level style contract and appearance cleanup', () => {
  it('declares only the 3 real top-level TABS_CUSTOM_STYLE_CLASSES regions with exact states and 4 non-colliding wrapperCustomStyle selectors, keeping panelControlClassName nested', () => {
    expect(TABS_STYLES.map((s) => s.className)).toEqual([
      'titleControlClassName', 'toolbarControlClassName', 'contentControlClassName',
    ])
    expect(TABS_CONTRACT.styles).toBe(TABS_STYLES)
    expect(TABS_STYLES[0].states).toEqual(['default', 'hover', 'focused', 'disabled'])
    expect(TABS_STYLES[0].states).not.toContain('active')
    expect(TABS_STYLES[1].states).toEqual(['default'])
    expect(TABS_STYLES[2].states).toEqual(['default'])
    expect(TABS_STYLES.every((s) => !s.className.includes('panel'))).toBe(true)
    expect(TABS_PROPERTIES.some((p) => p.name === 'panelControlClassName')).toBe(false)
    expect(TABS_NON_PROPERTY_FIELDS['tabs[i].themeCss'].owner).toContain('panelControlClassName')
    expect(validateComponentContractLocales(TABS_CONTRACT, TABS_LOCALES)).toEqual([])

    const extra4 = ['collapseOnExceed', 'linksClassName', 'toolbarClassName', 'contentClassName']
    expect(TABS_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(extra4))
    expect(TABS_PROPERTIES.find((p) => p.name === 'collapseOnExceed')).toMatchObject({ valueType: 'number', edit: 'auto' })
    expect(TABS_PROPERTIES.find((p) => p.name === 'collapseOnExceed')?.defaultValue).toBeUndefined()

    const raw = buildPanelBody('tabs', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const cn of TABS_STYLES.map((s) => s.className)) {
      expect(rawNodes.filter((n) => n.type === 'contract-style' && n.className === cn)).toHaveLength(1)
    }
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.'))).toBe(false)
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('wrapperCustomStyle'))).toBe(false)
    for (const cn of ['linksClassName', 'toolbarClassName', 'contentClassName']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === cn)).toHaveLength(1)
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === cn)).toHaveLength(0)
    }

    const pComp = composePropertyContractPanel(raw, resolveEditorProperties({ type: 'tabs' }).properties || [], {
      type: 'tabs', autoCollect: true, enabled: true, strict: false,
    })
    expect(pComp.diagnostics).toEqual([])
    const sComp = composeStyleContractPanel(pComp.body, resolveEditorStyles({ type: 'tabs' }).styles || [], {
      type: 'tabs', autoCollect: true, enabled: true, strict: false,
    })
    expect(sComp.diagnostics).toEqual([])
    expect(sComp.consumed).toEqual(['titleControlClassName', 'toolbarControlClassName', 'contentControlClassName'])

    for (const nodes of [sComp.body, buildPanelBody('tabs', { schema: { type: 'tabs' } })!]) {
      const ns = allNodes(nodes)
      expect(ns.filter((n) => n.type === 'contract-style')).toHaveLength(0)
      for (const cn of ['titleControlClassName', 'toolbarControlClassName', 'contentControlClassName']) {
        expect(ns.filter((n) => n.type === 'theme-base-fields' && n.classname === cn)).toHaveLength(1)
      }
      for (const fieldName of ['wrapperCustomStyle[root]', 'wrapperCustomStyle[.vamis-tabs__text]', 'wrapperCustomStyle[.vamis-tabs__toolbar]', 'wrapperCustomStyle[.vamis-tabs__content]']) {
        expect(ns.filter((n) => n.name === fieldName)).toHaveLength(1)
      }
      for (const cn of ['linksClassName', 'toolbarClassName', 'contentClassName']) {
        expect(ns.filter((n) => n.name === cn)).toHaveLength(1)
      }
      const titleFields = ns.find((n) => n.type === 'theme-base-fields' && n.classname === 'titleControlClassName')!
      expect((titleFields.stateOptions as Array<{ value: string }>).map((o) => o.value)).toEqual(['default', 'hover', 'focused', 'disabled'])
      const configs = ns.filter((n) => n.type === 'theme-base-fields').flatMap((n) => (n.fieldConfigs as Array<{ baseName: string }>).map((c) => c.baseName))
      for (const cn of ['titleControlClassName', 'toolbarControlClassName', 'contentControlClassName']) {
        expect(configs).toContain(`themeCss.${cn}.background`)
      }
    }

    const manager = new EditorManager({ autoFocus: true }, { type: 'tabs', id: 'tabs-style-panel', label: 'Tabs' })
    manager.buildPanels()
    manager.getPluginProperties('tabs')
    manager.getPluginStyles('tabs')
    manager.getPluginEvents('tabs')
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(allNodes(mBody).filter((n) => n.type === 'theme-base-fields')).toHaveLength(3)
  })
})
