import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract, getComponentContractLocales, validateComponentContractLocales } from '@maxid-open/vamis/contracts'
import { BREADCRUMB_NON_PROPERTY_FIELDS } from '@maxid-open/vamis/contracts'
import { buildPanelBody } from './panel-metadata'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'breadcrumb', name: 'Breadcrumb', component: { name: 'BreadcrumbContractStub' } })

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

describe('B-F01 breadcrumb contract', () => {
  it('registers canonical breadcrumb core item/source/separator/maxLength properties with dynamic defaults and 3 host mouse events', () => {
    const lookup = getComponentContract('breadcrumb')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const contract = lookup.contract
    expect(contract.type).toBe('breadcrumb')
    const props = contract.properties || []
    expect(props.map((p) => p.name)).toEqual(expect.arrayContaining([
      'items', 'links', 'options', 'separator', 'source', 'labelMaxLength',
    ]))
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const name of ['items', 'links', 'options']) expect(byName[name]).toMatchObject({ valueType: 'array', edit: 'custom' })
    expect(byName.source).toMatchObject({ valueType: 'schema', edit: 'custom' })
    expect(byName.separator).toMatchObject({ valueType: 'string', edit: 'auto' })
    expect(byName.labelMaxLength).toMatchObject({ valueType: 'number', edit: 'auto' })
    expect(props.every((p) => p.defaultValue === undefined)).toBe(true)
    expect(contract.styles).toEqual([])
    expect(contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const locales = getComponentContractLocales('breadcrumb')
    expect(locales.status).toBe('found')
    if (locales.status === 'found') {
      expect(validateComponentContractLocales(contract, locales.locales)).toEqual([])
    }
  })

  it('adds audited non-seed tooltipPosition, four class fields, popOverContainerSelector and complete NON_PROPERTY owners', () => {
    const lookup = getComponentContract('breadcrumb')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const props = lookup.contract.properties || []
    expect(props.map((p) => p.name)).toEqual([
      'items', 'links', 'options', 'source', 'separator', 'labelMaxLength',
      'tooltipPosition', 'itemClassName', 'separatorClassName',
      'dropdownClassName', 'dropdownItemClassName', 'popOverContainerSelector',
    ])
    const tipPos = props.find((p) => p.name === 'tooltipPosition')!
    expect(tipPos.options?.map((o) => o.value)).toEqual(['top', 'bottom', 'left', 'right'])
    expect(tipPos.defaultValue).toBeUndefined()
    expect(BREADCRUMB_NON_PROPERTY_FIELDS.style.owner).toContain('styleToComponent')
    expect(BREADCRUMB_NON_PROPERTY_FIELDS).toHaveProperty('mouseEnterDelay')
    for (const key of ['className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'visible', 'visibleOn', 'mouseEnterDelay', 'mouseLeaveDelay']) {
      expect(BREADCRUMB_NON_PROPERTY_FIELDS[key]?.owner, key).toBeTruthy()
    }
    expect(Object.keys(BREADCRUMB_NON_PROPERTY_FIELDS).filter((k) => props.some((p) => p.name === k))).toEqual([])
    const locales = getComponentContractLocales('breadcrumb')
    expect(locales.status).toBe('found')
    if (locales.status !== 'found') return
    expect(validateComponentContractLocales(lookup.contract, locales.locales)).toEqual([])
    expect(Object.keys(locales.locales['zh-CN'])).toEqual(Object.keys(locales.locales['en-US']))
  })

  it('replaces handwritten text/json panel with contract refs and readonly complex items with zero diagnostics', () => {
    const names = (getComponentContract('breadcrumb') as unknown as { contract: { properties: { name: string }[] } }).contract.properties.map((p) => p.name)
    expect(names).toHaveLength(12)
    const raw = buildPanelBody('breadcrumb', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const name of names) {
      if (name === 'popOverContainerSelector') {
        expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name)).toHaveLength(0)
      } else {
        expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ref ${name}`).toHaveLength(1)
      }
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === name), `raw hand ${name}`).toHaveLength(0)
    }
    expect(rawNodes.some((n) => n.type === 'json' || n.type === 'theme-base-fields')).toBe(false)

    const built = buildPanelBody('breadcrumb', { schema: { type: 'breadcrumb', items: [{ label: '首页', href: '/' }] } })!
    const bNodes = allNodes(built)
    for (const name of names) {
      expect(bNodes.filter((n) => n.__editorContractField === name), `built ${name}`).toHaveLength(1)
    }
    expect(bNodes.filter((n) => n.__editorContractField === 'items')[0]?.type).toBe('contract-property-readonly')
    const srcNode = bNodes.find((n) => n.__editorContractField === 'source')!
    expect(srcNode.type).toBe('input-text')

    const manager = new EditorManager({ autoFocus: true }, { type: 'breadcrumb', items: [{ label: '首页' }] })
    manager.buildPanels()
    manager.getPluginProperties('breadcrumb')
    manager.getPluginStyles('breadcrumb')
    manager.getPluginEvents('breadcrumb')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = allNodes(mBody)
    for (const name of names) {
      expect(mNodes.filter((n) => n.__editorContractField === name), `mgr ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginEvents('breadcrumb')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
  })
})
