// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { cleanNodeSourceValue } from './node-source'
import { runOptCase } from './b-opt1-roundtrip-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-Opt2 A/B and B->A->B fidelity (units 1-4)', () => {
  it.each([
    { canonical: 'picker', bOnlyPropName: 'embed', bWrite: { kind: 'switch', name: 'embed', expectValue: true }, excludeOptionValues: { modalMode: ['drawer'] }, innerSelector: '.vamis-picker__control' },
    { canonical: 'input-city', bOnlyPropName: 'allowStreet', bWrite: { kind: 'switch', name: 'allowStreet', expectValue: true }, innerSelector: '.vamis-city-picker' },
    { canonical: 'input-tree', bOnlyPropName: 'showOutline', bWrite: { kind: 'switch', name: 'showOutline', expectValue: true }, innerSelector: '.vamis-input-tree__control' },
    { canonical: 'tree-select', bOnlyPropName: 'showOutline', bWrite: { kind: 'switch', name: 'showOutline', expectValue: true }, innerSelector: '.vamis-tree-select' },
  ])('roundtrips $canonical without editor source changes', async (c) => {
    const { res, initial } = await runOptCase(c as never)
    expect(res.aPropNames).not.toContain(c.bOnlyPropName)
    expect(res.managerB2.schema.mode).toBe('legacy-unknown-mode')
    expect(cleanNodeSourceValue(res.managerB2.schema.unknownOptField)).toEqual({ z: 0, f: false, s: '', n: null, arr: [1, '2', null] })
    expect(cleanNodeSourceValue(res.managerB2.schema.onEvent)).toEqual(cleanNodeSourceValue(initial.onEvent))
    expect(cleanNodeSourceValue(res.managerB2.schema.themeCss)).toEqual(cleanNodeSourceValue(initial.themeCss))
    expect(cleanNodeSourceValue(res.managerB2.schema.wrapperCustomStyle)).toEqual(cleanNodeSourceValue(initial.wrapperCustomStyle))
    expect(res.b1StyleNames).toEqual([])
    expect(res.aStyleNames).toEqual([])
    expect(res.b2StyleNames).toEqual([])
    expect(res.managerB2.getPropertyContractDiagnostics()).toEqual([])
    expect(res.managerB2.getStyleContractDiagnostics()).toEqual([])
    expect(res.managerB2.getEventContractDiagnostics()).toEqual([])
  }, 120000)
})

describe('B-Opt2 A/B and B->A->B fidelity (units 5-7)', () => {
  it.each([
    { canonical: 'nested-select', bOnlyPropName: 'hideNodePathLabel', bWrite: { kind: 'switch', name: 'hideNodePathLabel', expectValue: true }, innerSelector: '.vamis-nested-select' },
    { canonical: 'chained-select', bOnlyPropName: 'mobileUI', bWrite: { kind: 'switch', name: 'mobileUI', expectValue: true }, innerSelector: '.vamis-chained-select' },
    { canonical: 'location-picker', bOnlyPropName: 'onlySelectCurrentLoc', bWrite: { kind: 'switch', name: 'onlySelectCurrentLoc', expectValue: true }, innerSelector: '.vamis-location-picker' },
  ])('roundtrips $canonical without editor source changes', async (c) => {
    const { res, initial } = await runOptCase(c as never)
    expect(res.aPropNames).not.toContain(c.bOnlyPropName)
    expect(res.managerB2.schema.mode).toBe('legacy-unknown-mode')
    expect(cleanNodeSourceValue(res.managerB2.schema.unknownOptField)).toEqual({ z: 0, f: false, s: '', n: null, arr: [1, '2', null] })
    expect(cleanNodeSourceValue(res.managerB2.schema.onEvent)).toEqual(cleanNodeSourceValue(initial.onEvent))
    expect(cleanNodeSourceValue(res.managerB2.schema.themeCss)).toEqual(cleanNodeSourceValue(initial.themeCss))
    expect(cleanNodeSourceValue(res.managerB2.schema.wrapperCustomStyle)).toEqual(cleanNodeSourceValue(initial.wrapperCustomStyle))
    expect(res.b1StyleNames).toEqual([])
    expect(res.aStyleNames).toEqual([])
    expect(res.b2StyleNames).toEqual([])
    expect(res.managerB2.getPropertyContractDiagnostics()).toEqual([])
    expect(res.managerB2.getStyleContractDiagnostics()).toEqual([])
    expect(res.managerB2.getEventContractDiagnostics()).toEqual([])
  }, 120000)
})
