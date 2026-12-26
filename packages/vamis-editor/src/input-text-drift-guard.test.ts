import { describe, expect, it } from 'vitest'
import { INPUT_TEXT_CONTRACT, selectContractEvents } from '@maxid-open/vamis/contracts'
import { evaluateContractDrift } from '../../../scripts/component-contract-drift.mjs'

function buildScenarioInput() {
  const types = ['input-text', 'input-password']
  const expectedEventsByType: Record<string, string[]> = {}
  for (const type of types) {
    expectedEventsByType[type] = selectContractEvents(INPUT_TEXT_CONTRACT, type).map((event) => event.eventName)
  }
  return {
    canonicals: [
      {
        canonicalType: 'input-text',
        contract: { ...INPUT_TEXT_CONTRACT, properties: [], styles: [] },
        contractLookup: { status: 'found', requestedType: 'input-text', canonicalType: 'input-text', contract: INPUT_TEXT_CONTRACT },
        indexTypes: types,
        lookupsByType: Object.fromEntries(
          types.map((type) => [
            type,
            { status: 'found', requestedType: type, canonicalType: 'input-text', contract: INPUT_TEXT_CONTRACT },
          ]),
        ),
        localeStatus: 'found',
        localeDiagnostics: [],
        runtimeStyles: { canDetermine: true, keys: [], files: ['form/InputText.vue'] },
        panels: [],
        events: [
          {
            type: 'input-text',
            source: 'contract',
            eventNames: [...expectedEventsByType['input-text']],
            eventOptionNames: [...expectedEventsByType['input-text']],
            managerEvents: [...expectedEventsByType['input-text']],
          },
          {
            type: 'input-password',
            source: 'contract',
            eventNames: [...expectedEventsByType['input-password']],
            eventOptionNames: [...expectedEventsByType['input-password']],
            managerEvents: [...expectedEventsByType['input-password']],
          },
        ],
        expectedEventsByType,
      },
    ],
  }
}

describe('P-IT scenario-aware drift guard event checks', () => {
  it('accepts per-scenario contract event sets and rejects password events leaking into plain input-text or missing from password', () => {
    const ok = evaluateContractDrift(buildScenarioInput())
    expect(ok.errors).toEqual([])

    const leaked = buildScenarioInput()
    leaked.canonicals[0].events[0].eventNames.push('review')
    leaked.canonicals[0].events[0].eventOptionNames.push('review')
    leaked.canonicals[0].events[0].managerEvents.push('review')
    const leakedResult = evaluateContractDrift(leaked)
    expect(leakedResult.errors.some((e: string) => e.includes('[event.contract.mismatch]') && e.includes('input-text'))).toBe(true)

    const missingPwd = buildScenarioInput()
    missingPwd.canonicals[0].events[1].eventNames = ['change', 'focus', 'blur', 'clear']
    expect(evaluateContractDrift(missingPwd).errors.some((e: string) => e.includes('[event.contract.mismatch]'))).toBe(true)

    const legacySource = buildScenarioInput()
    legacySource.canonicals[0].events[0].source = 'legacy'
    expect(evaluateContractDrift(legacySource).errors.some((e: string) => e.includes('[event.source]'))).toBe(true)
  })
})
