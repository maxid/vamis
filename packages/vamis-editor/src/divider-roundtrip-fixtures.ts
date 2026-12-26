import type { LocaleConfig } from '@maxid-open/vamis-core'
import type { ComponentContract, createComponentContractQuery } from '@maxid-open/vamis/contracts'
import { DIVIDER_EVENTS, DIVIDER_PROPERTIES, DIVIDER_STYLES } from '../../vamis/src/renderers/Divider.meta'
import { DIVIDER_EVENT_LOCALES } from '../../vamis/src/renderers/Divider.locale'

export type DividerRoundtripVariant = 'A' | 'B'

export const DIVIDER_ROUNDTRIP_A_PROPERTY_NAMES = ['lineStyle', 'direction', 'color', 'title', 'titlePosition'] as const
export const DIVIDER_ROUNDTRIP_A_STYLE_NAMES = ['titleControlClassName'] as const

export function createDividerRoundtripParts(variant: DividerRoundtripVariant): {
  contract: ComponentContract
  locales: Record<string, LocaleConfig>
} {
  const isB = variant === 'B'
  return {
    contract: isB
      ? {
          protocol: 1,
          type: 'divider',
          properties: DIVIDER_PROPERTIES,
          styles: DIVIDER_STYLES,
          events: DIVIDER_EVENTS,
        }
      : {
          protocol: 1,
          type: 'divider',
          properties: DIVIDER_PROPERTIES.filter((p) => (DIVIDER_ROUNDTRIP_A_PROPERTY_NAMES as readonly string[]).includes(p.name)),
          styles: DIVIDER_STYLES.filter((s) => (DIVIDER_ROUNDTRIP_A_STYLE_NAMES as readonly string[]).includes(s.className)),
          events: DIVIDER_EVENTS,
        },
    locales: {
      'zh-CN': { ...DIVIDER_EVENT_LOCALES['zh-CN'] },
      'en-US': { ...DIVIDER_EVENT_LOCALES['en-US'] },
    },
  }
}

export function createDividerRoundtripContracts(
  variant: DividerRoundtripVariant,
  factory: typeof createComponentContractQuery,
) {
  const { contract, locales } = createDividerRoundtripParts(variant)
  const query = factory([{ contract, locales }])
  return {
    getComponentContract: query.getComponentContract,
    getComponentContractLocales: query.getComponentContractLocales,
  }
}
