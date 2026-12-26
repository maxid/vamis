import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import {
  DIVIDER_CONTRACT,
  DIVIDER_EVENT_LOCALES,
  DIVIDER_NON_PROPERTY_FIELDS,
  DIVIDER_PROPERTIES,
  DIVIDER_STYLES,
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'

const SEVEN_NAMES = ['lineStyle', 'direction', 'color', 'rotate', 'title', 'titleClassName', 'titlePosition']

describe('P-DIV Divider canonical contract and locales', () => {
  it('registers divider as an independent protocol 1 canonical contract with all 7 seed properties and no static defaults', () => {
    expect(DIVIDER_CONTRACT.protocol).toBe(1)
    expect(DIVIDER_CONTRACT.type).toBe('divider')
    const lookup = getComponentContract('divider')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('divider')
    expect(lookup.contract).toBe(DIVIDER_CONTRACT)

    expect(DIVIDER_PROPERTIES.map((p) => p.name)).toEqual(SEVEN_NAMES)
    const byName = new Map(DIVIDER_PROPERTIES.map((p) => [p.name, p]))
    for (const name of ['lineStyle', 'direction', 'color', 'rotate', 'titleClassName', 'titlePosition']) {
      expect(byName.get(name)?.edit, name).toBe('auto')
      expect(byName.get(name)?.defaultValue, name).toBeUndefined()
      expect(byName.get(name)?.labelKey).toBe(`Divider.property.${name}`)
    }
    expect(byName.get('lineStyle')).toMatchObject({
      valueType: 'string',
      options: [
        { value: 'solid' },
        { value: 'dashed' },
      ],
    })
    expect(byName.get('direction')).toMatchObject({
      valueType: 'string',
      options: [
        { value: 'horizontal' },
        { value: 'vertical' },
      ],
    })
    expect(byName.get('titlePosition')).toMatchObject({
      valueType: 'string',
      options: [
        { value: 'left' },
        { value: 'center' },
        { value: 'right' },
      ],
    })
    expect(byName.get('color')?.valueType).toBe('string')
    expect(byName.get('rotate')?.valueType).toBe('number')
    expect(byName.get('titleClassName')?.valueType).toBe('string')
    expect(byName.get('title')).toMatchObject({ valueType: 'schema', edit: 'custom' })
    expect(byName.get('title')?.defaultValue).toBeUndefined()
  })

  it('declares only real themeCss regions without wrapperCustomStyle selectors and complete zh/en metadata locales without runtime text', () => {
    expect(DIVIDER_STYLES.map((s) => s.className)).toEqual([
      'titleWrapperControlClassName',
      'titleControlClassName',
    ])
    for (const style of DIVIDER_STYLES) {
      expect(style.selectors ?? []).toEqual([])
      expect(style.className).not.toBe('className')
    }
    const wrapper = DIVIDER_STYLES.find((s) => s.className === 'titleWrapperControlClassName')!
    expect(wrapper.states).toEqual(['default'])
    expect(wrapper.capabilities).toEqual(['border'])
    const control = DIVIDER_STYLES.find((s) => s.className === 'titleControlClassName')!
    expect(control.states).toEqual(['default'])
    expect(control.capabilities).toEqual(['font', 'background'])

    const eventNames = (DIVIDER_CONTRACT.events || []).map((e) => e.eventName)
    expect(eventNames).toEqual(['click', 'mouseenter', 'mouseleave'])
    for (const event of DIVIDER_CONTRACT.events || []) {
      expect(JSON.stringify(event.dataSchema)).toContain('nativeEvent')
    }

    const localeLookup = getComponentContractLocales('divider')
    expect(localeLookup.status).toBe('found')
    expect(validateComponentContractLocales(DIVIDER_CONTRACT, DIVIDER_EVENT_LOCALES)).toEqual([])
    if (localeLookup.status !== 'found') return
    expect(Object.keys(localeLookup.locales['zh-CN'])).toEqual(Object.keys(localeLookup.locales['en-US']))
    for (const key of Object.keys(DIVIDER_EVENT_LOCALES['zh-CN'])) {
      expect(key.startsWith('Divider.runtime.')).toBe(false)
      if (key.includes('.option.')) continue
      expect(DIVIDER_EVENT_LOCALES['zh-CN'][key]).not.toBe(DIVIDER_EVENT_LOCALES['en-US'][key])
    }

    const nonPropKeys = Object.keys(DIVIDER_NON_PROPERTY_FIELDS)
    expect(nonPropKeys.length).toBeGreaterThan(0)
    for (const key of nonPropKeys) {
      expect(SEVEN_NAMES.includes(key)).toBe(false)
      expect(DIVIDER_NON_PROPERTY_FIELDS[key]).toMatchObject({
        owner: expect.any(String),
        reason: expect.any(String),
      })
    }
    for (const required of ['type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent']) {
      expect(nonPropKeys).toContain(required)
    }
  })

  it('does not register divider metadata locales at pure import time and only registers them when editor resolves the contract', async () => {
    expect(makeTranslator('zh-CN')('Divider.property.lineStyle')).toBe('Divider.property.lineStyle')
    expect(makeTranslator('en-US')('Divider.event.click')).toBe('Divider.event.click')

    const { resolveEditorProperties } = await import('./property-contract')
    const resolved = resolveEditorProperties({ type: 'divider' })
    expect(resolved.source).toBe('contract')
    expect(makeTranslator('zh-CN')('Divider.property.lineStyle')).toBe('线型')
    expect(makeTranslator('en-US')('Divider.property.lineStyle')).toBe('Line style')
  })
})
