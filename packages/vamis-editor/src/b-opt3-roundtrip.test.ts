// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { cleanNodeSourceValue } from './node-source'
import { runOptCase } from './b-opt1-roundtrip-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-Opt3 A/B and B->A->B fidelity (units 1-2)', () => {
  it.each([
    { canonical: 'transfer', bOnlyPropName: 'showArrow', bWrite: { kind: 'switch', name: 'showArrow', expectValue: true }, innerSelector: '.vamis-transfer' },
    { canonical: 'transfer-picker', bOnlyPropName: 'readOnly', bWrite: { kind: 'switch', name: 'readOnly', expectValue: true }, innerSelector: '.vamis-transfer-picker' },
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

describe('B-Opt3 A/B and B->A->B fidelity (units 3-4)', () => {
  it.each([
    { canonical: 'tabs-transfer', bOnlyPropName: 'onlyChildren', bWrite: { kind: 'switch', name: 'onlyChildren', expectValue: true }, innerSelector: '.vamis-tabs-transfer' },
    { canonical: 'tabs-transfer-picker', bOnlyPropName: 'readOnly', bWrite: { kind: 'switch', name: 'readOnly', expectValue: true }, innerSelector: '.vamis-transfer-picker' },
  ])('roundtrips $canonical without editor source changes', async (c) => {
    const { res, initial } = await runOptCase(c as never)
    expect(res.aPropNames).not.toContain(c.bOnlyPropName)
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
