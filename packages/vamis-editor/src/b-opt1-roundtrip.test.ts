// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { cleanNodeSourceValue } from './node-source'
import { runOptCase } from './b-opt1-roundtrip-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-Opt1 A/B and B->A->B fidelity group A', () => {
  it.each([
  { canonical: 'select', bOnlyPropName: 'showInvalidMatch', bWrite: { kind: 'switch', name: 'showInvalidMatch', expectValue: true }, excludeOptionValues: { selectMode: ['tree'] }, extraInitial: { overlay: { width: 220, align: 'right' } }, innerSelector: '.vamis-select' },
  { canonical: 'select', type: 'multi-select', bOnlyPropName: 'showInvalidMatch', bWrite: { kind: 'switch', name: 'showInvalidMatch', expectValue: true }, extraInitial: { multiple: true, value: 'a,b' }, innerSelector: '.vamis-select' },
  { canonical: 'checkboxes', bOnlyPropName: 'defaultCheckAll', bWrite: { kind: 'switch', name: 'defaultCheckAll', expectValue: true }, excludeOptionValues: { optionType: ['button'] }, innerSelector: '.vamis-checkboxes' },
  ])('roundtrips $canonical ($type) without editor source changes', async (c) => {
    const { res, initial } = await runOptCase(c as never)
    expect(res.aPropNames).not.toContain(c.bOnlyPropName)
    expect(res.managerB2.schema.mode).toBe('legacy-unknown-mode')
    expect(cleanNodeSourceValue(res.managerB2.schema.unknownOptField)).toEqual({ z: 0, f: false, s: '', n: null, arr: [1, '2', null] })
    expect(cleanNodeSourceValue(res.managerB2.schema.onEvent)).toEqual(cleanNodeSourceValue(initial.onEvent))
    expect(cleanNodeSourceValue(res.managerB2.schema.themeCss)).toEqual(cleanNodeSourceValue(initial.themeCss))
    expect(cleanNodeSourceValue(res.managerB2.schema.wrapperCustomStyle)).toEqual(cleanNodeSourceValue(initial.wrapperCustomStyle))
    if ((c as { excludeStyles?: readonly string[] }).excludeStyles?.length) {
      expect(res.aStyleNames).not.toContain('radiosShowClassName')
      expect(res.b1StyleNames).toHaveLength(4)
      expect(res.b2StyleNames).toHaveLength(4)
    } else {
      expect(res.b1StyleNames).toEqual([])
      expect(res.aStyleNames).toEqual([])
    }
    expect(res.managerB2.getPropertyContractDiagnostics()).toEqual([])
    expect(res.managerB2.getStyleContractDiagnostics()).toEqual([])
    expect(res.managerB2.getEventContractDiagnostics()).toEqual([])
  }, 120000)
})

describe('B-Opt1 A/B and B->A->B fidelity group B', () => {
  it.each([
  { canonical: 'radios', bOnlyPropName: 'optionClassName', bWrite: { kind: 'input', name: 'optionClassName', value: 'b-only-opt-cls', expectValue: 'b-only-opt-cls' }, excludeOptionValues: { optionType: ['button'] }, excludeStyles: ['radiosShowClassName'], innerSelector: '.vamis-radios' },
  { canonical: 'button-group-select', bOnlyPropName: 'block', bWrite: { kind: 'switch', name: 'block', expectValue: true }, excludeOptionValues: { btnLevel: ['danger'] }, innerSelector: '[data-vamis-button-group]' },
  { canonical: 'list-select', bOnlyPropName: 'submitOnDBClick', bWrite: { kind: 'switch', name: 'submitOnDBClick', expectValue: true }, excludeOptionValues: { size: ['full'] }, extraInitial: { itemSchema: { type: 'tpl', tpl: '${label}', meta: { a: [0, false] } } }, innerSelector: '.vamis-list-select' },
  ])('roundtrips $canonical ($type) without editor source changes', async (c) => {
    const { res, initial } = await runOptCase(c as never)
    expect(res.aPropNames).not.toContain(c.bOnlyPropName)
    expect(res.managerB2.schema.mode).toBe('legacy-unknown-mode')
    expect(cleanNodeSourceValue(res.managerB2.schema.unknownOptField)).toEqual({ z: 0, f: false, s: '', n: null, arr: [1, '2', null] })
    expect(cleanNodeSourceValue(res.managerB2.schema.onEvent)).toEqual(cleanNodeSourceValue(initial.onEvent))
    expect(cleanNodeSourceValue(res.managerB2.schema.themeCss)).toEqual(cleanNodeSourceValue(initial.themeCss))
    expect(cleanNodeSourceValue(res.managerB2.schema.wrapperCustomStyle)).toEqual(cleanNodeSourceValue(initial.wrapperCustomStyle))
    if ((c as { excludeStyles?: readonly string[] }).excludeStyles?.length) {
      expect(res.aStyleNames).not.toContain('radiosShowClassName')
      expect(res.b1StyleNames).toHaveLength(4)
      expect(res.b2StyleNames).toHaveLength(4)
    } else {
      expect(res.b1StyleNames).toEqual([])
      expect(res.aStyleNames).toEqual([])
    }
    expect(res.managerB2.getPropertyContractDiagnostics()).toEqual([])
    expect(res.managerB2.getStyleContractDiagnostics()).toEqual([])
    expect(res.managerB2.getEventContractDiagnostics()).toEqual([])
  }, 120000)
})

describe('B-Opt1 A/B and B->A->B fidelity group C', () => {
  it.each([
  { canonical: 'chart-radios', bOnlyPropName: 'showTooltipOnHighlight', bWrite: { kind: 'switch', name: 'showTooltipOnHighlight', expectValue: true }, excludeOptionValues: { mode: ['row'] }, extraInitial: { chartValueField: 'score', config: { seriesLabel: { show: false }, keepArr: [0, false] } }, innerSelector: '.vamis-chart-radios' },
  { canonical: 'input-tag', bOnlyPropName: 'enableBatchAdd', bWrite: { kind: 'switch', name: 'enableBatchAdd', expectValue: true }, excludeOptionValues: { size: ['full'] }, extraInitial: { max: 0, optionsTip: false, separator: ';' }, innerSelector: '.vamis-input-tag' },
  { canonical: 'matrix-checkboxes', bOnlyPropName: 'yCheckAll', bWrite: { kind: 'switch', name: 'yCheckAll', expectValue: true }, excludeOptionValues: { textAlign: ['right'] }, extraInitial: { columns: [{ label: '列1', extraC: [0, false] }], rows: [{ label: '行1' }], value: [[{ checked: false, custom: 0 }]], options: undefined }, innerSelector: '.vamis-matrix' },
  ])('roundtrips $canonical ($type) without editor source changes', async (c) => {
    const { res, initial } = await runOptCase(c as never)
    expect(res.aPropNames).not.toContain(c.bOnlyPropName)
    expect(res.managerB2.schema.mode).toBe('legacy-unknown-mode')
    expect(cleanNodeSourceValue(res.managerB2.schema.unknownOptField)).toEqual({ z: 0, f: false, s: '', n: null, arr: [1, '2', null] })
    expect(cleanNodeSourceValue(res.managerB2.schema.onEvent)).toEqual(cleanNodeSourceValue(initial.onEvent))
    expect(cleanNodeSourceValue(res.managerB2.schema.themeCss)).toEqual(cleanNodeSourceValue(initial.themeCss))
    expect(cleanNodeSourceValue(res.managerB2.schema.wrapperCustomStyle)).toEqual(cleanNodeSourceValue(initial.wrapperCustomStyle))
    if ((c as { excludeStyles?: readonly string[] }).excludeStyles?.length) {
      expect(res.aStyleNames).not.toContain('radiosShowClassName')
      expect(res.b1StyleNames).toHaveLength(4)
      expect(res.b2StyleNames).toHaveLength(4)
    } else {
      expect(res.b1StyleNames).toEqual([])
      expect(res.aStyleNames).toEqual([])
    }
    expect(res.managerB2.getPropertyContractDiagnostics()).toEqual([])
    expect(res.managerB2.getStyleContractDiagnostics()).toEqual([])
    expect(res.managerB2.getEventContractDiagnostics()).toEqual([])
  }, 120000)
})
