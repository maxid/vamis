// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'
import { BUILTIN_PLUGIN_EVENTS, eventOptionFor, eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import './builtins'

describe('B-FormCore CC-06 step 2 form legacy event cleanup', () => {
  it('exposes 11 proprietary + 3 host mouse contract events and removes TYPE/BUILTIN/KNOWN legacy sources and plugin events', () => {
    const lookup = ns.getComponentContract('form')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const fourteen = [
      'inited', 'change', 'formItemValidateSucc', 'formItemValidateError', 'validateSucc', 'validateError',
      'submit', 'submitSucc', 'submitFail', 'initApiFinished', 'asyncApiFinished',
      'click', 'mouseenter', 'mouseleave',
    ]
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(fourteen)
    const clickEv = lookup.contract.events?.find((e) => e.eventName === 'click')
    const rootProps = (clickEv?.dataSchema?.[0] as { properties: Record<string, any> }).properties
    expect(rootProps.context.properties).toHaveProperty('nativeEvent')

    expect('form' in BUILTIN_PLUGIN_EVENTS).toBe(false)
    const resolved = resolveEditorEvents({ type: 'form', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.events?.map((e) => e.eventName)).toEqual(fourteen)
    expect(eventsForType('form').map((e) => e.name)).toEqual(fourteen)
    expect(eventOptionFor('formItemValidateSucc', 'unmigrated-unknown-type').label).toBe('formItemValidateSucc')
    expect(eventOptionFor('inited', 'form').label).toBe('表单初始化完成')

    const localeLookup = ns.getComponentContractLocales('form')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    expect(localeLookup.locales['zh-CN']['Form.event.data.nativeEvent']).toBeTruthy()
    expect(localeLookup.locales['en-US']['Form.event.click']).toBe('Click')

    const manager = new EditorManager({ autoFocus: true }, { type: 'form', label: '表单' })
    manager.getPluginEvents('form')
    expect(manager.getPluginEvents('form')?.map((e) => e.eventName)).toEqual(fourteen)
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.plugins.filter((p) => p.rendererName === 'form' && p.events !== undefined)).toHaveLength(0)

    manager.pluginEvents.form = [{ eventName: 'onlyHost', eventLabel: '宿主自定义' }]
    expect(manager.getPluginEvents('form')?.map((e) => e.eventName)).toEqual(['onlyHost'])
    manager.pluginEvents.form = []
    expect(manager.getPluginEvents('form')).toEqual([])

    expect(resolveEditorEvents({ type: 'crud' }).source).toBe('contract')
    expect(resolveEditorEvents({ type: 'page' }).source).toBe('contract')
    expect(resolveEditorEvents({ type: 'page' }).events?.map((event) => event.eventName)).toEqual([
      'init',
      'inited',
      'pullRefresh',
      'click',
      'mouseenter',
      'mouseleave',
    ])
    expect(resolveEditorEvents({ type: 'submit' }).source).toBe('legacy')
  })
})
