import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { ACTION_PROPERTIES } from '../../vamis/src/renderers/Action.meta'
import { getComponentContract, getComponentContractLocales, validateComponentContractLocales } from '@maxid-open/vamis/contracts'
import { DROPDOWN_BUTTON_NON_PROPERTY_FIELDS } from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'dropdown-button', name: 'DropdownButton', component: { name: 'DropdownButtonContractStub' } })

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

describe('B-F01 dropdown-button contract', () => {
  it('reuses Action button shared level/size/label/icon/block fragment values with DropdownButton labelKeys and 3 host events', () => {
    const lookup = getComponentContract('dropdown-button')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const contract = lookup.contract
    expect(contract.type).toBe('dropdown-button')
    const props = contract.properties || []
    expect(props.map((p) => p.name)).toEqual(expect.arrayContaining(['buttons', 'body', 'label', 'level', 'size', 'icon', 'rightIcon', 'block', 'iconOnly']))
    expect(props.length).toBeGreaterThanOrEqual(9)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const name of ['label', 'level', 'size', 'icon', 'rightIcon', 'block', 'iconOnly']) {
      expect(byName[name].labelKey, name).toBe(`DropdownButton.property.${name}`)
    }
    expect(byName.label.accepts).toEqual([false])
    const actionLevelVals = ACTION_PROPERTIES.find((p) => p.name === 'level')!.options!.map((o) => o.value)
    const actionSizeVals = ACTION_PROPERTIES.find((p) => p.name === 'size')!.options!.map((o) => o.value)
    expect(byName.level.options?.map((o) => o.value)).toEqual(actionLevelVals)
    expect(byName.size.options?.map((o) => o.value)).toEqual(actionSizeVals)
    expect(byName.btnLevel).toBeUndefined()
    expect(byName.actionType).toBeUndefined()
    expect(contract.styles).toEqual([])
    expect(contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const locales = getComponentContractLocales('dropdown-button')
    if (locales.status === 'found') {
      expect(validateComponentContractLocales(contract, locales.locales)).toEqual([])
      expect(Object.keys(locales.locales['zh-CN'])).toEqual(Object.keys(locales.locales['en-US']))
    }
  })

  it('adds menu/trigger/tooltip/popOver/mobile/vendor fields (27 total) and excludes unconsumed Action root and unmounted themeCss', () => {
    const lookup = getComponentContract('dropdown-button')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const props = lookup.contract.properties || []
    expect(props.map((p) => p.name)).toEqual([
      'buttons', 'body', 'label', 'level', 'size', 'icon', 'rightIcon', 'block', 'iconOnly',
      'hideCaret', 'trigger', 'align', 'defaultIsOpened', 'closeOnClick', 'closeOnOutside',
      'btnClassName', 'menuClassName',
      'tooltip', 'disabledTip', 'title', 'tooltipPlacement', 'placement', 'tooltipTrigger', 'tooltipRootClose',
      'popOverContainerSelector', 'vendor', 'mobileUI',
    ])
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.trigger.options?.map((o) => o.value)).toEqual(['click', 'hover'])
    expect(byName.align.options?.map((o) => o.value)).toEqual(['left', 'right'])
    expect(byName.tooltipPlacement.options?.map((o) => o.value)).toEqual(['top', 'bottom', 'left', 'right'])
    expect(byName.closeOnOutside.defaultValue).toBe(true)
    for (const p of props.filter((x) => x.name !== 'closeOnOutside')) expect(p.defaultValue, p.name).toBeUndefined()
    for (const name of ['actionType', 'api', 'dialog', 'drawer', 'url', 'activeLevel']) {
      expect(byName[name], `must not mix Action capability ${name}`).toBeUndefined()
    }

    const nonProp = DROPDOWN_BUTTON_NON_PROPERTY_FIELDS
    for (const key of ['disabled', 'activeLevel', 'actionType', 'api', 'enterable', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'visible', 'visibleOn', 'type', 'id']) {
      expect(nonProp[key]?.owner, key).toBeTruthy()
    }
    expect(nonProp.themeCss.reason).toContain('buttonStateFunc')
    expect(Object.keys(nonProp).filter((k) => props.some((p) => p.name === k))).toEqual([])
    const locales = getComponentContractLocales('dropdown-button')
    expect(locales.status).toBe('found')
    if (locales.status === 'found') {
      expect(validateComponentContractLocales(lookup.contract, locales.locales)).toEqual([])
      expect(Object.keys(locales.locales['zh-CN'])).toEqual(Object.keys(locales.locales['en-US']))
    }
  })

  it('replaces handwritten LEVEL_OPTIONS/SIZE_OPTIONS/options panels with 22 contract refs, one buttons list-items and 0 diagnostics', () => {
    const names = (getComponentContract('dropdown-button') as unknown as { contract: { properties: { name: string }[] } }).contract.properties.map((p) => p.name)
    expect(names).toHaveLength(27)
    const raw = buildPanelBody('dropdown-button', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-property')).toHaveLength(22)
    expect(rawNodes.filter((n) => n.type === 'list-items-editor' && n.name === 'buttons')).toHaveLength(1)
    for (const name of ['level', 'size', 'trigger', 'align', 'label', 'closeOnOutside']) {
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.type !== 'list-items-editor' && n.name === name), name).toHaveLength(0)
    }
    expect(rawNodes.some((n) => n.type === 'theme-base-fields' || n.type === 'json')).toBe(false)

    const built = buildPanelBody('dropdown-button', { schema: { type: 'dropdown-button', label: '菜单按钮' } })!
    const bNodes = allNodes(built)
    expect(bNodes.some((n) => n.type === 'contract-property' || n.type === 'theme-base-fields')).toBe(false)
    expect(bNodes.filter((n) => n.type === 'list-items-editor' && n.name === 'buttons')).toHaveLength(1)
    for (const name of names.filter((n) => n !== 'buttons')) {
      expect(bNodes.filter((n) => n.__editorContractField === name), `b ${name}`).toHaveLength(1)
    }
    expect(bNodes.find((n) => n.name === 'closeOnOutside')?.value).toBe(true)

    const labelObj = allNodes(buildPanelBody('dropdown-button', { schema: { type: 'dropdown-button', label: { type: 'tpl', tpl: '复杂文案' } } as unknown as SchemaObject })!)
      .find((n) => n.__editorContractField === 'label')
    expect(labelObj?.type).toBe('contract-property-readonly')

    const manager = new EditorManager({ autoFocus: true }, { type: 'dropdown-button', label: '下拉', buttons: [{ type: 'button', label: '甲' }] })
    manager.buildPanels()
    manager.getPluginProperties('dropdown-button')
    manager.getPluginStyles('dropdown-button')
    manager.getPluginEvents('dropdown-button')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = allNodes(mBody)
    expect(mNodes.filter((n) => n.type === 'list-items-editor' && n.name === 'buttons')).toHaveLength(1)
    for (const name of names.filter((n) => n !== 'buttons')) {
      expect(mNodes.filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginEvents('dropdown-button')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    for (const keys of [legacyFieldsForPanel('dropdown-button')?.map((f) => f.key), (typeProps['dropdown-button'] || []).map((f) => f.key), fieldsForType('dropdown-button').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe((keys || []).length)
    }
  })
})
