import type { LocaleConfig } from '@maxid-open/vamis-core'
import type { ComponentContract, createComponentContractQuery } from '@maxid-open/vamis/contracts'
import { CONTROL_EVENTS, CONTROL_PROPERTIES } from '../../vamis/src/renderers/Control.meta'
import { CONTROL_STYLES } from '../../vamis/src/renderers/Control.meta'
import { CONTROL_LOCALES } from '../../vamis/src/renderers/Control.locale'

export type G4RoundtripVariant = 'A' | 'B'

export function createG4RoundtripParts(variant: G4RoundtripVariant): {
  contract: ComponentContract
  locales: Record<string, LocaleConfig>
} {
  if (variant === 'B') {
    return {
      contract: {
        protocol: 1,
        type: 'control',
        properties: CONTROL_PROPERTIES,
        styles: CONTROL_STYLES,
        events: CONTROL_EVENTS,
      },
      locales: { 'zh-CN': { ...CONTROL_LOCALES['zh-CN'] }, 'en-US': { ...CONTROL_LOCALES['en-US'] } },
    }
  }
  return {
    contract: {
      protocol: 1,
      type: 'control',
      properties: CONTROL_PROPERTIES
        .filter((p) => p.name !== 'labelOverflow' && p.name !== 'size')
        .map((p) =>
          p.name === 'mode'
            ? { ...p, options: (p.options || []).filter((o) => o.value !== 'row') }
            : p,
        ),
      styles: [],
      events: CONTROL_EVENTS,
    },
    locales: { 'zh-CN': { ...CONTROL_LOCALES['zh-CN'] }, 'en-US': { ...CONTROL_LOCALES['en-US'] } },
  }
}

export function createG4RoundtripContracts(variant: G4RoundtripVariant, factory: typeof createComponentContractQuery) {
  const { contract, locales } = createG4RoundtripParts(variant)
  const query = factory([{ contract, locales }])
  return {
    getComponentContract: query.getComponentContract,
    getComponentContractLocales: query.getComponentContractLocales,
  }
}
