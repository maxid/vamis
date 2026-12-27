import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'
import { eventsForType, flattenEventVariables, resolveEditorEvents } from './event-actions'

function dataProps(event: { dataSchema?: readonly Record<string, unknown>[] }) {
  const root = event.dataSchema?.[0] as { properties?: Record<string, Record<string, any>> } | undefined
  return root?.properties?.data
}

describe('B-FormCore form 11 proprietary + host mouse event contract', () => {
  it('declares the first 6 lifecycle/change/validation events with real store.data/extra payloads and bilingual dataSchema titles', () => {
    const lookup = ns.getComponentContract('form')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const six = ['inited', 'change', 'formItemValidateSucc', 'formItemValidateError', 'validateSucc', 'validateError']
    expect(lookup.contract.events?.map((e) => e.eventName).slice(0, 6)).toEqual(six)
    const byEvent = new Map(lookup.contract.events?.map((e) => [e.eventName, e]))
    for (const e of (lookup.contract.events || []).slice(0, 6)) {
      expect(e.eventLabel).toMatch(/^Form\.event\./)
      expect(e.description).toMatch(/^Form\.event\./)
      expect(dataProps(e)?.title).toBe('Form.event.data.formData')
    }
    const succProps = dataProps(byEvent.get('formItemValidateSucc')!)?.properties
    expect(Object.keys(succProps)).toEqual(['__formName', '__formValue'])
    expect(succProps.__formName.type).toBe('string')
    expect(succProps.__formValue.type).toBeUndefined()
    const errProps = dataProps(byEvent.get('formItemValidateError')!)?.properties
    expect(Object.keys(errProps)).toEqual(['__formName', '__formValue', '__errors'])
    expect(errProps.__errors.type).toBe('string')
    const initedProps = dataProps(byEvent.get('inited')!)?.properties
    expect(initedProps.error.type).toBe('boolean')
    expect(initedProps).toHaveProperty('responseData')
    expect(initedProps).toHaveProperty('responseStatus')
    expect(initedProps).toHaveProperty('responseMsg')

    const localeLookup = ns.getComponentContractLocales('form')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])

    const resolved = resolveEditorEvents({ type: 'form', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.events?.map((e) => e.eventName).slice(0, 6)).toEqual(six)
    const menu = eventsForType('form')
    expect(menu.map((m) => m.name).slice(0, 6)).toEqual(six)
    const errOpt = menu.find((m) => m.name === 'formItemValidateError')!
    expect(flattenEventVariables(errOpt.dataSchema).map((h) => h.path)).toEqual(['data', 'data.__formName', 'data.__formValue', 'data.__errors'])
    expect(flattenEventVariables(errOpt.dataSchema).every((h) => h.title && !h.title.startsWith('Form.event.'))).toBe(true)
  })
})

describe('B-FormCore form submit and remote completion events', () => {
  it('declares all 11 proprietary events with exact submitSucc/submitFail/initApiFinished fields, __trigger and no validateFail or false strongDesc', () => {
    const lookup = ns.getComponentContract('form')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const eleven = [
      'inited', 'change', 'formItemValidateSucc', 'formItemValidateError', 'validateSucc', 'validateError',
      'submit', 'submitSucc', 'submitFail', 'initApiFinished', 'asyncApiFinished',
    ]
    expect(lookup.contract.events?.map((e) => e.eventName).slice(0, 11)).toEqual(eleven)
    expect(lookup.contract.events?.some((e) => e.eventName === 'validateFail')).toBe(false)
    const byEvent = new Map(lookup.contract.events?.map((e) => [e.eventName, e]))
    for (const e of lookup.contract.events || []) expect(e.strongDesc).toBeUndefined()

    const succ = dataProps(byEvent.get('submitSucc')!)?.properties
    expect(Object.keys(succ)).toEqual(['result'])
    const fail = dataProps(byEvent.get('submitFail')!)?.properties
    expect(Object.keys(fail)).toEqual(['error', 'result', 'responseData', 'responseStatus', 'responseMsg', 'errorInfo'])
    expect(fail.responseStatus.type).toBe('number')
    expect(fail.responseMsg.type).toBe('string')
    expect(fail.errorInfo.type).toBe('object')
    expect(dataProps(byEvent.get('submit')!)?.properties).toBeUndefined()
    expect(dataProps(byEvent.get('asyncApiFinished')!)?.properties).toBeUndefined()
    const trig = dataProps(byEvent.get('initApiFinished')!)?.properties?.__trigger
    expect(trig?.type).toBe('string')
    expect(trig?.enum).toEqual(['init', 'reload'])

    const submitDescZh = (ns.getComponentContractLocales('form') as any).locales['zh-CN']['Form.event.submit.description']
    const submitDescEn = (ns.getComponentContractLocales('form') as any).locales['en-US']['Form.event.submit.description']
    expect(submitDescZh).toContain('prevent')
    expect(submitDescEn.toLowerCase()).toContain('prevent')

    const localeLookup = ns.getComponentContractLocales('form')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
  })
})
