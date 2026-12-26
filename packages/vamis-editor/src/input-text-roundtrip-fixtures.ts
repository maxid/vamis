import type { LocaleConfig } from '@maxid-open/vamis-core'
import type { ComponentContract, createComponentContractQuery } from '@maxid-open/vamis/contracts'
import {
  INPUT_TEXT_EVENTS,
  INPUT_TEXT_PROPERTIES,
  INPUT_TEXT_STYLES,
} from '../../vamis/src/renderers/InputText.meta'
import { INPUT_TEXT_EVENT_LOCALES } from '../../vamis/src/renderers/InputText.locale'

export type InputTextRoundtripVariant = 'A' | 'B'

export const INPUT_TEXT_ROUNDTRIP_A_PROPERTY_NAMES = INPUT_TEXT_PROPERTIES.map((p) => p.name).filter(
  (name) => name !== 'inputControlClassName' && name !== 'nativeInputClassName',
)

export const INPUT_TEXT_ROUNDTRIP_A_STYLE_NAMES = ['inputControlClassName']

export function createInputTextRoundtripParts(variant: InputTextRoundtripVariant): {
  contract: ComponentContract
  locales: Record<string, LocaleConfig>
} {
  const isB = variant === 'B'
  return {
    contract: isB
      ? {
          protocol: 1,
          type: 'input-text',
          scenarioTypes: ['input-password'],
          properties: INPUT_TEXT_PROPERTIES,
          styles: INPUT_TEXT_STYLES,
          events: INPUT_TEXT_EVENTS,
        }
      : {
          protocol: 1,
          type: 'input-text',
          scenarioTypes: ['input-password'],
          properties: INPUT_TEXT_PROPERTIES.filter((p) =>
            (INPUT_TEXT_ROUNDTRIP_A_PROPERTY_NAMES as readonly string[]).includes(p.name),
          ),
          styles: INPUT_TEXT_STYLES.filter((s) => INPUT_TEXT_ROUNDTRIP_A_STYLE_NAMES.includes(s.className)),
          events: INPUT_TEXT_EVENTS,
        },
    locales: {
      'zh-CN': { ...INPUT_TEXT_EVENT_LOCALES['zh-CN'] },
      'en-US': { ...INPUT_TEXT_EVENT_LOCALES['en-US'] },
    },
  }
}

export function createInputTextRoundtripContracts(
  variant: InputTextRoundtripVariant,
  factory: typeof createComponentContractQuery,
) {
  const { contract, locales } = createInputTextRoundtripParts(variant)
  const query = factory([{ contract, locales }])
  return {
    getComponentContract: query.getComponentContract,
    getComponentContractLocales: query.getComponentContractLocales,
  }
}
