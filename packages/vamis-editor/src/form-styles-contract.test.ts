import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'

const EIGHT_REGIONS = [
  'panelClassName',
  'formControlClassName',
  'headerControlClassName',
  'headerTitleControlClassName',
  'bodyControlClassName',
  'actionsControlClassName',
  'itemClassName',
  'itemLabelClassName',
]

describe('B-FormCore FORM_CUSTOM_STYLE_CLASSES 8 style regions contract', () => {
  it('declares all 8 real useCustomStyle regions with states/capabilities/unique wrapperCustomStyle selectors and bilingual labels', () => {
    const lookup = ns.getComponentContract('form')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const styles = lookup.contract.styles || []
    expect(styles.map((s) => s.className)).toEqual(EIGHT_REGIONS)
    for (const s of styles) {
      expect(s.labelKey).toBe(`Form.style.${s.className}`)
      const noFocusedHeaders = ['headerControlClassName', 'headerTitleControlClassName']
      const expectedStates = noFocusedHeaders.includes(s.className)
        ? ['default', 'hover', 'active']
        : ['default', 'hover', 'active', 'focused']
      expect(s.states).toEqual(expectedStates)
      expect(s.states).not.toContain('disabled')
      expect(s.capabilities?.length).toBeGreaterThan(0)
    }

    const panelStyle = styles.find((s) => s.className === 'panelClassName')!
    expect(panelStyle.selectors).toEqual([
      { labelKey: 'Form.style.selector.root', selector: 'root', isRoot: true },
    ])
    const selectorKeys = styles.flatMap((s) => (s.selectors || []).map((sel) => (sel.isRoot ? 'root' : sel.selector)))
    expect(new Set(selectorKeys).size).toBe(selectorKeys.length)
    for (const sel of styles.flatMap((s) => s.selectors || [])) {
      expect(sel.labelKey.length).toBeGreaterThan(0)
    }

    const propNames = (lookup.contract.properties || []).map((p) => p.name)
    const bag = ns as unknown as Record<string, any>
    expect(propNames).toContain('panelClassName') // author string class, separate from themeCss.panelClassName
    for (const themeOnly of ['formControlClassName', 'headerControlClassName', 'headerTitleControlClassName', 'bodyControlClassName', 'actionsControlClassName', 'itemClassName', 'itemLabelClassName']) {
      expect(propNames).not.toContain(themeOnly)
      expect(bag.FORM_NON_PROPERTY_FIELDS[themeOnly]).toBeTruthy()
    }
    expect(bag.FORM_STYLES).toBe(lookup.contract.styles)

    const localeLookup = ns.getComponentContractLocales('form')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    expect(localeLookup.locales['zh-CN']['Form.style.panelClassName']).toBe('Panel样式')
    expect(localeLookup.locales['en-US']['Form.style.panelClassName']).toBe('Panel style')
  })
})
