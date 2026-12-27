import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'

describe('B-FormCore canonical form contract', () => {
  it('exposes form via public query with 4 API data source properties, empty styles/events and pure exports', () => {
    const lookup = ns.getComponentContract('form')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('form')
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.type).toBe('form')
    expect(lookup.contract.properties?.map((p) => p.name).slice(0, 4)).toEqual(['initApi', 'api', 'initAsyncApi', 'asyncApi'])
    for (const p of (lookup.contract.properties || []).slice(0, 4)) {
      expect(p).toMatchObject({ valueType: 'object', edit: 'custom' })
    }
    expect(Array.isArray(lookup.contract.styles)).toBe(true)
    expect(Array.isArray(lookup.contract.events)).toBe(true)

    const localeLookup = ns.getComponentContractLocales('form')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    expect(localeLookup.locales['zh-CN']['Form.property.initApi']).toBe('初始化接口')
    expect(localeLookup.locales['en-US']['Form.property.api']).toBe('Submit API')

    const bag = ns as unknown as Record<string, any>
    expect(lookup.contract).toBe(bag.FORM_CONTRACT)
    expect(localeLookup.locales).toBe(bag.FORM_LOCALES)
    for (const key of Object.keys(bag.FORM_NON_PROPERTY_FIELDS)) {
      expect(['initApi', 'api', 'initAsyncApi', 'asyncApi']).not.toContain(key)
    }
  })
})

describe('B-FormCore form basic and submit/leave audited properties', () => {
  it('declares 11 basic and 14 submit/leave properties with dynamic defaults, accepts false and core locale single source', () => {
    const lookup = ns.getComponentContract('form')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const expectedNew = [
      'title', 'name', 'data', 'inheritData', 'canAccessSuperData', 'autoFocus', 'static', 'staticOn', 'lazyLoad', 'debug', 'debugConfig',
      'submitText', 'submitOnChange', 'submitOnInit', 'reset', 'resetAfterSubmit', 'preventEnterSubmit', 'closeDialogOnSubmit',
      'trimValues', 'redirect', 'reload', 'target', 'promptPageLeave', 'promptPageLeaveMessage', 'messages',
    ]
    const names = lookup.contract.properties?.map((p) => p.name) || []
    for (const n of expectedNew) expect(names).toContain(n)
    expect(new Set(names).size).toBe(names.length)

    const byName = new Map(lookup.contract.properties?.map((p) => [p.name, p]))
    expect(byName.get('title')).toMatchObject({ valueType: 'string', edit: 'auto', accepts: [false] })
    expect(byName.get('title')?.defaultValue).toBeUndefined()
    expect(byName.get('submitText')?.defaultValue).toBeUndefined()
    expect(byName.get('canAccessSuperData')).toMatchObject({ valueType: 'boolean', edit: 'auto', defaultValue: true })
    expect(byName.get('closeDialogOnSubmit')).toMatchObject({ valueType: 'boolean', edit: 'auto', defaultValue: true })
    expect(byName.get('data')).toMatchObject({ valueType: 'object', edit: 'custom' })
    expect(byName.get('messages')).toMatchObject({ valueType: 'object', edit: 'custom' })

    const localeLookup = ns.getComponentContractLocales('form')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    for (const coreKey of ['Form.submit', 'Form.title', 'Form.validateFailed', 'Form.saveFailed', 'Form.submitWithoutApi', 'Form.promptPageLeave', 'fetchFailed']) {
      expect(localeLookup.locales['zh-CN'][coreKey]).toBeUndefined()
      expect(localeLookup.locales['en-US'][coreKey]).toBeUndefined()
    }
  })
})

describe('B-FormCore form complete 62-property audit list', () => {
  it('declares exact 62 unique top-level properties in canonical order with disjoint NON_PROPERTY owners and full bilingual options', () => {
    const lookup = ns.getComponentContract('form')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const expected62 = [
      'initApi', 'api', 'initAsyncApi', 'asyncApi',
      'title', 'name', 'data', 'inheritData', 'canAccessSuperData', 'autoFocus', 'static', 'staticOn', 'lazyLoad', 'debug', 'debugConfig',
      'submitText', 'submitOnChange', 'submitOnInit', 'reset', 'resetAfterSubmit', 'preventEnterSubmit', 'closeDialogOnSubmit',
      'trimValues', 'redirect', 'reload', 'target', 'promptPageLeave', 'promptPageLeaveMessage', 'messages',
      'rules', 'onValidate', 'validateOnChange', 'trackExpression', 'persistData', 'persistDataKeys', 'clearPersistDataAfterSubmit',
      'initFetch', 'initFetchOn', 'interval', 'silentPolling', 'stopAutoRefreshWhen', 'checkInterval', 'initCheckInterval', 'finishedField', 'initFinishedField',
      'body', 'actions', 'wrapperComponent', 'mode', 'columnCount', 'wrapWithPanel', 'affixFooter', 'labelAlign', 'labelWidth', 'labelOverflow', 'horizontal',
      'panelClassName', 'headerClassName', 'titleClassName', 'bodyClassName', 'footerWrapClassName', 'actionsClassName',
    ]
    expect(expected62).toHaveLength(62)
    expect(lookup.contract.properties?.map((p) => p.name)).toEqual(expected62)

    const byName = new Map(lookup.contract.properties?.map((p) => [p.name, p]))
    expect(byName.get('persistData')?.defaultValue).toBeUndefined()
    expect(byName.get('clearPersistDataAfterSubmit')).toMatchObject({ valueType: 'boolean', edit: 'auto', defaultValue: true })
    expect(byName.get('checkInterval')?.defaultValue).toBeUndefined()
    expect(byName.get('mode')?.options?.map((o) => o.value)).toEqual(['normal', 'horizontal', 'inline', 'row'])
    expect(byName.get('labelAlign')?.options?.map((o) => o.value)).toEqual(['left', 'right'])
    expect(byName.get('labelOverflow')?.options?.map((o) => o.value)).toEqual(['default', 'ellipsis'])
    expect(byName.get('wrapperComponent')?.options?.map((o) => o.value)).toEqual(['form', 'div'])
    expect(byName.get('affixFooter')).toMatchObject({ valueType: 'boolean', edit: 'auto', accepts: ['always'] })
    expect(byName.get('labelWidth')).toMatchObject({ valueType: 'string', edit: 'custom', accepts: [false] })

    const bag = ns as unknown as Record<string, any>
    for (const key of Object.keys(bag.FORM_NON_PROPERTY_FIELDS)) expect(expected62).not.toContain(key)
    for (const requiredOwner of ['type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'visible', 'visibleOn', 'disabled', 'controls', 'formControlClassName', 'itemClassName', 'itemLabelClassName']) {
      expect(bag.FORM_NON_PROPERTY_FIELDS[requiredOwner], requiredOwner).toBeTruthy()
    }

    const localeLookup = ns.getComponentContractLocales('form')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
  })
})
