import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { registerRenderer } from '@maxid-open/vamis-core'
import { getComponentContract, getComponentContractLocales, validateComponentContractLocales } from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'custom', name: 'Custom', component: { name: 'CustomContractStub' } })

function allNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    allNodes(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) allNodes(tab?.body, out)
  }
  return out
}

describe('B-F01 custom contract', () => {
  it('registers core custom html/body/lifecycle hook properties with custom non-stringifying edit and 3 self-dispatched mouse events', () => {
    const lookup = getComponentContract('custom')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const contract = lookup.contract
    expect(contract.type).toBe('custom')
    const props = contract.properties || []
    expect(props.map((p) => p.name)).toEqual(expect.arrayContaining(['html', 'body', 'onMount', 'onUpdate', 'onUnmount']))
    expect(props.length).toBeGreaterThanOrEqual(5)
    expect(props.find((p) => p.name === 'html')).toMatchObject({ valueType: 'string', edit: 'custom' })
    for (const k of ['onMount', 'onUpdate', 'onUnmount']) expect(props.find((p) => p.name === k)).toMatchObject({ edit: 'custom' })
    expect(props[1]).toMatchObject({ name: 'body', valueType: 'schema', edit: 'custom' })
    expect(contract.styles).toEqual([])
    expect(contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolveEditorEvents({ type: 'custom', includeGeneric: true }).source).toBe('contract')
    const locales = getComponentContractLocales('custom')
    if (locales.status === 'found') expect(validateComponentContractLocales(contract, locales.locales)).toEqual([])
  })

  it('adds name/value/id/wrapperComponent/inline/cssVars (11 total) with NON_PROPERTY owners and zero overlap', async () => {
    const ns = await import('@maxid-open/vamis/contracts')
    const nonProp = (ns as unknown as Record<string, any>).CUSTOM_NON_PROPERTY_FIELDS as Record<string, { owner: string; reason: string }>
    const lookup = getComponentContract('custom')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const props = lookup.contract.properties || []
    expect(props.map((p) => p.name)).toEqual([
      'html', 'body', 'onMount', 'onUpdate', 'onUnmount',
      'name', 'value', 'id', 'wrapperComponent', 'inline', 'cssVars',
    ])
    expect(props.find((p) => p.name === 'cssVars')).toMatchObject({ valueType: 'object', edit: 'custom' })
    expect(props.find((p) => p.name === 'value')?.edit).toBe('custom')
    for (const key of ['type', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'onChange', 'visible', 'visibleOn']) {
      expect(nonProp[key]?.owner, key).toBeTruthy()
    }
    expect(nonProp.className.owner).toContain('rootClass')
    expect(nonProp.onEvent.reason).toContain('wrap:false')
    expect(Object.keys(nonProp).filter((k) => props.some((p) => p.name === k))).toEqual([])
    const locales = getComponentContractLocales('custom')
    expect(locales.status).toBe('found')
    if (locales.status === 'found') {
      expect(validateComponentContractLocales(lookup.contract, locales.locales)).toEqual([])
      expect(Object.keys(locales.locales['zh-CN'])).toEqual(Object.keys(locales.locales['en-US']))
    }
  })

  it('builds dedicated custom contract panel with textarea string editors, function/complex readonly cards and zero diagnostics', () => {
    expect(hasDedicatedPanel('custom')).toBe(true)
    const raw = buildPanelBody('custom', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-property')).toHaveLength(10)
    expect(rawNodes.some((n) => n.type !== 'contract-property' && n.name === 'inline')).toBe(false)
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const built = buildPanelBody('custom', {
      schema: { type: 'custom', html: '<b>甲</b>', onMount: 'dom.dataset.x=1' },
    })!
    const bNodes = allNodes(built)
    for (const name of ['html', 'body', 'onMount', 'onUpdate', 'onUnmount', 'name', 'value', 'id', 'wrapperComponent', 'inline', 'cssVars']) {
      expect(bNodes.filter((n) => n.__editorContractField === name), name).toHaveLength(1)
    }
    expect(bNodes.find((n) => n.__editorContractField === 'html')?.type).toBe('textarea')
    expect(bNodes.find((n) => n.__editorContractField === 'onMount')?.type).toBe('textarea')
    expect(bNodes.find((n) => n.__editorContractField === 'inline')?.type).toBe('switch')

    const fn = () => 'keep-fn-ref'
    const fnBody = buildPanelBody('custom', { schema: { type: 'custom', onMount: fn, value: { complex: true } } })!
    const fnNodes = allNodes(fnBody)
    expect(fnNodes.find((n) => n.__editorContractField === 'onMount')?.type).toBe('contract-property-readonly')
    expect(fnNodes.find((n) => n.__editorContractField === 'value')?.type).toBe('contract-property-readonly')

    const manager = new EditorManager({ autoFocus: true }, { type: 'custom', html: '<i>自绘</i>' })
    manager.buildPanels()
    manager.getPluginProperties('custom')
    manager.getPluginStyles('custom')
    manager.getPluginEvents('custom')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    for (const name of ['html', 'body', 'onMount', 'onUpdate', 'onUnmount', 'name', 'value', 'id', 'wrapperComponent', 'inline', 'cssVars']) {
      expect(allNodes(mBody).filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginEvents('custom')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    void fn
  })
})
