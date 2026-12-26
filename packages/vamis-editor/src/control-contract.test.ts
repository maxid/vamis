import { describe, expect, it } from 'vitest'
import { registerRenderer, makeTranslator, type SchemaObject } from '@maxid-open/vamis-core'
import * as C from '@maxid-open/vamis/contracts'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'control', name: 'Control', component: { name: 'ControlContractStub' } })

describe('G4 Control canonical contract', () => {
  it('composes FormItem fragment without placeholder once, owns body/control schema properties and descriptionClassName style, and takes over real host events from contract without generic duplication', () => {
    const m = C as Record<string, any>
    expect(typeof m.createControlProperties).toBe('function')
    const contract = m.CONTROL_CONTRACT
    expect(contract).toBeDefined()
    expect(contract.protocol).toBe(1)
    expect(contract.type).toBe('control')

    const props = m.CONTROL_PROPERTIES as Array<{ name: string; labelKey: string; valueType: string; edit: string }>
    const expectedFormItem = m.createFormItemProperties({ exclude: ['placeholder'] }).filter(
      (p: { name: string }) => p.name !== 'name',
    )
    expect(props.map((p) => p.name)).toEqual([
      'name',
      'body',
      'control',
      ...expectedFormItem.map((p: { name: string }) => p.name),
    ])
    expect(new Set(props.map((p) => p.name)).size).toBe(props.length)
    expect(props.find((p) => p.name === 'placeholder')).toBeUndefined()

    const fiByName = new Map(m.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    for (const p of props) {
      if (p.name === 'body' || p.name === 'control') {
        expect(p.valueType).toBe('schema')
        expect(p.edit).toBe('custom')
        expect(p.labelKey).toBe(`Control.property.${p.name}`)
      } else {
        expect(p).toEqual(fiByName.get(p.name))
      }
    }

    const again = m.createControlProperties()
    again[0].name = 'MUTATED'
    expect(m.createControlProperties()[0].name).toBe('name')

    expect(contract.styles.map((s: { className: string }) => s.className)).toEqual(['descriptionClassName'])
    expect(contract.events.map((e: { eventName: string }) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const lookup = C.getComponentContract('control')
    expect(lookup.status).toBe('found')
    if (lookup.status === 'found') expect(lookup.canonicalType).toBe('control')
    const localeLookup = C.getComponentContractLocales('control')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status === 'found') {
      expect(C.validateComponentContractLocales(contract, localeLookup.locales)).toEqual([])
    }

    const nonProps = m.CONTROL_NON_PROPERTY_FIELDS as Record<string, { owner: string; reason: string }>
    for (const key of Object.keys(nonProps)) {
      expect(props.map((p) => p.name)).not.toContain(key)
    }
    expect(nonProps).toHaveProperty('placeholder')

    const resolved = resolveEditorEvents({ type: 'control', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(eventsForType('control', makeTranslator('zh-CN')).map((e) => e.label)).toEqual(['点击', '鼠标移入', '鼠标移出'])
    expect(eventsForType('control', makeTranslator('en-US')).map((e) => e.label)).toEqual(['Click', 'Mouse enter', 'Mouse leave'])

    const manager = new EditorManager({ autoFocus: true }, { type: 'control', body: { type: 'tpl', tpl: 'x' } as SchemaObject })
    expect(manager.getPluginEvents('control')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(manager.getEventContractDiagnostics()).toEqual([])
  })
})
