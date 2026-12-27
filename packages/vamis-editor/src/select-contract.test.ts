import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const SELECT_OWN_PROPS = [
  'selectMode', 'searchResultMode', 'searchResultColumns', 'columns', 'menuTpl', 'maxTagCount', 'valuesNoWrap',
  'defaultCheckAll', 'checkAllLabel', 'createBtnLabel', 'optionLabel', 'noResultsText', 'searchPlaceholder',
  'showInvalidMatch', 'virtualThreshold', 'itemHeight', 'overlay', 'popOverContainerSelector', 'mobileUI',
  'loading', 'loadingConfig', 'overflowTagPopover', 'optionClassName', 'mobileClassName', 'editable', 'removable',
  'addApi', 'addControls', 'addDialog', 'editApi', 'editControls', 'editDialog', 'editInitApi', 'deleteApi',
  'deleteConfirmText', 'deferApi', 'deferField', 'onlyChildren', 'autoCheckChildren', 'initiallyOpen',
  'unfoldedLevel', 'itemActions', 'leftOptions', 'leftDefaultValue', 'leftMode', 'rightMode',
  'clearValueOnSourceChange', 'unique', 'initFetch', 'initFetchOn', 'value', 'resetValue',
]

const SELECT_EVENTS = [
  'change', 'focus', 'blur', 'addConfirm', 'editConfirm', 'deleteConfirm', 'deferLoadFinished',
  'click', 'mouseenter', 'mouseleave',
]

describe('B-Opt1 U1 select canonical contract', () => {
  it('exposes pure canonical contract/locales with G4 single-source composition, scenario alias and exact event set', () => {
    expect(makeTranslator('zh-CN')('Select.property.selectMode')).toBe('Select.property.selectMode')
    expect(makeTranslator('zh-CN')('Select.runtime.noResultsText')).toBe('Select.runtime.noResultsText')

    const lookup = ns.getComponentContract('select')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('select')
    expect(lookup.contract).toBe(bag.SELECT_CONTRACT)
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.type).toBe('select')
    expect(lookup.contract.scenarioTypes).toEqual(['multi-select'])

    const aliasLookup = ns.getComponentContract('multi-select')
    expect(aliasLookup.status).toBe('found')
    if (aliasLookup.status === 'found') {
      expect(aliasLookup.canonicalType).toBe('select')
      expect(aliasLookup.contract).toBe(lookup.contract)
    }

    const loc = ns.getComponentContractLocales('select')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.SELECT_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    for (const key of Object.keys(loc.locales['zh-CN'])) {
      expect(typeof loc.locales['zh-CN'][key]).toBe('string')
      expect(loc.locales['zh-CN'][key].length).toBeGreaterThan(0)
      expect(loc.locales['en-US'][key].length).toBeGreaterThan(0)
    }
    expect(loc.locales['zh-CN']['Select.runtime.noResultsText']).toBe('未找到任何结果')
    expect(loc.locales['en-US']['Select.runtime.noResultsText']).toBe('No results found')

    const props = lookup.contract.properties || []
    expect(props).toHaveLength(106)
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(106)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(76)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(30)

    const fi = ns.createFormItemProperties()
    const opts = ns.createOptionsProperties()
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const shared of [...fi, ...opts]) {
      expect(byName[shared.name], `shared ${shared.name}`).toEqual(shared)
      expect(names.filter((n) => n === shared.name)).toHaveLength(1)
    }
    for (const own of SELECT_OWN_PROPS) {
      expect(byName[own], `own ${own}`).toBeTruthy()
      expect(byName[own].labelKey.startsWith('Select.property.')).toBe(true)
      expect(byName[own].labelKey.startsWith('Options.property.')).toBe(false)
      expect(byName[own].labelKey.startsWith('FormItem.property.')).toBe(false)
    }
    expect(byName.selectMode.options?.map((o) => o.value)).toEqual(['list', 'group', 'table', 'tree', 'chained', 'associated'])
    expect(byName.searchResultMode.options?.map((o) => o.value)).toEqual(['list', 'group', 'table', 'tree', 'chained', 'associated'])
    expect(byName.leftMode.options?.map((o) => o.value)).toEqual(['list', 'tree'])
    expect(byName.rightMode.options?.map((o) => o.value)).toEqual(['list', 'table', 'tree', 'chained'])
    expect(byName.maxTagCount.editorPrecision).toBe(0)
    expect(byName.onlyChildren.defaultValue).toBeUndefined()
    expect(byName.autoCheckChildren.defaultValue).toBe(true)
    expect(byName.initiallyOpen.defaultValue).toBe(true)
    expect(byName.value.defaultValue).toBeUndefined()
    expect(byName.readOnly).toBeUndefined()

    expect(lookup.contract.styles).toEqual([])
    expect(bag.SELECT_STYLES).toEqual([])
    const nonProp = bag.SELECT_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['type', 'id', 'readOnly', 'readOnlyOn', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'multipleX']) {
      if (key === 'multipleX') continue
      expect(nonProp, `nonProp ${key}`).toHaveProperty(key)
    }
    expect(nonProp).toHaveProperty('themeCss.selectControlClassName')
    expect(nonProp).toHaveProperty('overlay.width')

    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(SELECT_EVENTS)
    const eventsByName = Object.fromEntries((lookup.contract.events || []).map((e) => [e.eventName, e]))
    const changeDataProps = (eventsByName.change.dataSchema?.[0] as any).properties.data.properties
    expect(Object.keys(changeDataProps).sort()).toEqual(['items', 'options', 'selectedItems', 'value'].sort())
    expect((eventsByName.change.dataSchema?.[0] as any).properties.context).toBeUndefined()
    const addConfirmProps = (eventsByName.addConfirm.dataSchema?.[0] as any).properties.data.properties
    expect(addConfirmProps.item).toBeTruthy()
    expect(addConfirmProps.selectedItems).toBeUndefined()
    expect(addConfirmProps.options).toBeTruthy()
    expect(addConfirmProps.value).toBeTruthy()
  })
})
